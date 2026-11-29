// Kab Tak? API: one Lambda function behind a Lambda Function URL.
//
//   POST   /case        create a case            -> 201 { id, token }
//   GET    /case/{id}   read a case               -> 200 { id, type, fields, linkedFrom, createdAt, updatedAt }
//   PUT    /case/{id}   update (needs token)      -> 200 { ok: true }
//   DELETE /case/{id}   delete (needs token)      -> 204
//
// Security notes
// - Only an allow-listed set of non-personal fields per case type is accepted; anything else is rejected.
// - The edit/delete token is random, returned once, and stored only as a SHA-256 hash.
// - Items expire automatically (DynamoDB TTL on `expiresAt`).
// - CORS is configured on the Function URL itself (see docs/DEPLOY.md), not here, to avoid duplicate headers.
// - Logs contain the route and status only, never request bodies.

import { randomBytes, createHash, timingSafeEqual } from "node:crypto";

const TTL_DAYS = Number(process.env.TTL_DAYS || 400);
const MAX_BODY = 4096;
const ID_RE = /^[A-Za-z0-9_-]{12}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const text = (max) => (v) => typeof v === "string" && v.trim().length > 0 && v.length <= max && !/[\u0000-\u001f<>]/.test(v);
const date = (v) => {
  if (typeof v !== "string" || !DATE_RE.test(v)) return false;
  const t = Date.parse(`${v}T00:00:00Z`);
  return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === v && t > Date.UTC(2005, 9, 1) && t < Date.now() + 2 * 86400000;
};
const oneOf = (...vals) => (v) => vals.includes(v);
const bool = (v) => typeof v === "boolean";

// Mirrors the non-private fields in frontend/data/rules.json.
const SCHEMA = {
  rti_reply: {
    required: ["authority", "receivedDate", "replyStatus"],
    fields: { authority: text(120), receivedDate: date, lifeLiberty: bool, viaApio: bool, replyStatus: oneOf("none", "unsatisfactory", "satisfied"), replyDate: date },
  },
  rti_first_appeal: {
    required: ["authority", "filedDate", "decisionStatus"],
    fields: { authority: text(120), filedDate: date, decisionStatus: oneOf("none", "unsatisfactory", "satisfied"), decisionDate: date },
  },
  udid: {
    required: ["authority", "applicationDate", "udidStatus"],
    fields: { authority: text(120), applicationDate: date, udidStatus: oneOf("none", "satisfied") },
  },
  scholarship: {
    required: ["scheme", "authority", "verifiedDate", "payStatus"],
    fields: { scheme: oneOf("postmatric", "prematric", "yasasvi", "state", "other"), authority: text(120), institute: text(120), verifiedDate: date, payStatus: oneOf("none", "satisfied") },
  },
};

export function validateCase(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return "Send a JSON object.";
  const s = SCHEMA[body.type];
  if (!s) return "Unknown case type.";
  const f = body.fields;
  if (!f || typeof f !== "object" || Array.isArray(f)) return "Missing case details.";
  for (const k of Object.keys(f)) {
    if (!s.fields[k]) return `Field not allowed: ${k}`.slice(0, 80);
    if (!s.fields[k](f[k])) return `Invalid value for ${k}.`;
  }
  for (const k of s.required) if (f[k] === undefined) return `Missing ${k}.`;
  if (body.linkedFrom !== undefined && body.linkedFrom !== null && !ID_RE.test(body.linkedFrom)) return "Invalid linked case.";
  return null;
}

const b64url = (buf) => buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const hash = (token) => createHash("sha256").update(token).digest("hex");
function tokenMatches(token, storedHash) {
  if (typeof token !== "string" || token.length < 20 || token.length > 64 || !storedHash) return false;
  const a = Buffer.from(hash(token), "hex");
  const b = Buffer.from(storedHash, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

const json = (statusCode, body) => ({
  statusCode,
  headers: { "content-type": "application/json", "cache-control": "no-store", "x-content-type-options": "nosniff" },
  body: body === undefined ? "" : JSON.stringify(body),
});

function parseBody(event) {
  if (!event.body) return { error: "Empty request." };
  const raw = event.isBase64Encoded ? Buffer.from(event.body, "base64").toString("utf8") : event.body;
  if (raw.length > MAX_BODY) return { error: "Request too large." };
  try { return { value: JSON.parse(raw) }; } catch { return { error: "Request isn't valid JSON." }; }
}

// `db` is { get(id), put(item), update(id, item, tokenHash), remove(id, tokenHash) } so tests can swap in memory.
export function makeHandler(getDb) {
  return async (event) => {
    const method = event.requestContext?.http?.method || event.httpMethod || "GET";
    const path = (event.rawPath || event.path || "/").replace(/\/+$/, "") || "/";
    const m = path.match(/^\/case(?:\/([^/]+))?$/);
    let res;
    try {
      if (!m) res = json(404, { error: "Not found." });
      else {
        const id = m[1];
        if (id !== undefined && !ID_RE.test(id)) res = json(404, { error: "Not found." });
        else if (method === "POST" && !id) res = await create(getDb(), event);
        else if (method === "GET" && id) res = await read(getDb(), id);
        else if (method === "PUT" && id) res = await change(getDb(), id, event);
        else if (method === "DELETE" && id) res = await destroy(getDb(), id, event);
        else res = json(405, { error: "Method not allowed." });
      }
    } catch (e) {
      console.error(JSON.stringify({ route: `${method} ${m ? "/case" : "?"}`, error: e.name }));
      res = json(500, { error: "Something went wrong on our side. Try again." });
    }
    console.log(JSON.stringify({ route: `${method} ${m ? (m[1] ? "/case/{id}" : "/case") : "other"}`, status: res.statusCode }));
    return res;
  };
}

async function create(db, event) {
  const b = parseBody(event);
  if (b.error) return json(400, { error: b.error });
  const err = validateCase(b.value);
  if (err) return json(400, { error: err });
  const now = new Date();
  const token = b64url(randomBytes(24));
  for (let attempt = 0; attempt < 3; attempt++) {
    const id = b64url(randomBytes(9));
    const ok = await db.put({
      id,
      type: b.value.type,
      data: JSON.stringify(b.value.fields),
      linkedFrom: b.value.linkedFrom || null,
      tokenHash: hash(token),
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
      expiresAt: Math.floor(now.getTime() / 1000) + TTL_DAYS * 86400,
    });
    if (ok) return json(201, { id, token });
  }
  return json(500, { error: "Couldn't create a case ID. Try again." });
}

async function read(db, id) {
  const item = await db.get(id);
  if (!item || item.expiresAt * 1000 < Date.now()) return json(404, { error: "Not found." });
  return json(200, { id: item.id, type: item.type, fields: JSON.parse(item.data), linkedFrom: item.linkedFrom || null, createdAt: item.createdAt, updatedAt: item.updatedAt });
}

function tokenFrom(event) {
  const hdrs = event.headers || {};
  return hdrs["x-case-token"] || hdrs["X-Case-Token"];
}

async function change(db, id, event) {
  const item = await db.get(id);
  if (!item) return json(404, { error: "Not found." });
  if (!tokenMatches(tokenFrom(event), item.tokenHash)) return json(403, { error: "This device can't change this case." });
  const b = parseBody(event);
  if (b.error) return json(400, { error: b.error });
  if (b.value.type !== item.type) return json(400, { error: "Case type can't change." });
  const err = validateCase(b.value);
  if (err) return json(400, { error: err });
  const now = new Date();
  await db.update(id, { data: JSON.stringify(b.value.fields), updatedAt: now.toISOString(), expiresAt: Math.floor(now.getTime() / 1000) + TTL_DAYS * 86400 }, item.tokenHash);
  return json(200, { ok: true });
}

async function destroy(db, id, event) {
  const item = await db.get(id);
  if (!item) return json(204);
  if (!tokenMatches(tokenFrom(event), item.tokenHash)) return json(403, { error: "This device can't delete this case." });
  await db.remove(id, item.tokenHash);
  return json(204);
}

// ---------- DynamoDB store (AWS SDK v3 ships with the Node.js Lambda runtime) ----------
let dynamo;
async function dynamoDb() {
  const { DynamoDBClient, GetItemCommand, PutItemCommand, UpdateItemCommand, DeleteItemCommand } = await import("@aws-sdk/client-dynamodb");
  const client = new DynamoDBClient({});
  const TableName = process.env.TABLE_NAME || "kabtak-cases";
  const S = (v) => ({ S: String(v) });
  const fromItem = (it) => it && {
    id: it.id.S, type: it.type.S, data: it.data.S, linkedFrom: it.linkedFrom ? it.linkedFrom.S : null,
    tokenHash: it.tokenHash.S, createdAt: it.createdAt.S, updatedAt: it.updatedAt.S, expiresAt: Number(it.expiresAt.N),
  };
  return {
    async get(id) {
      const r = await client.send(new GetItemCommand({ TableName, Key: { id: S(id) }, ConsistentRead: true }));
      return fromItem(r.Item);
    },
    async put(item) {
      const Item = { id: S(item.id), type: S(item.type), data: S(item.data), tokenHash: S(item.tokenHash), createdAt: S(item.createdAt), updatedAt: S(item.updatedAt), expiresAt: { N: String(item.expiresAt) } };
      if (item.linkedFrom) Item.linkedFrom = S(item.linkedFrom);
      try {
        await client.send(new PutItemCommand({ TableName, Item, ConditionExpression: "attribute_not_exists(id)" }));
        return true;
      } catch (e) {
        if (e.name === "ConditionalCheckFailedException") return false;
        throw e;
      }
    },
    async update(id, u, tokenHash) {
      await client.send(new UpdateItemCommand({
        TableName, Key: { id: S(id) },
        UpdateExpression: "SET #d = :d, updatedAt = :u, expiresAt = :e",
        ConditionExpression: "tokenHash = :t",
        ExpressionAttributeNames: { "#d": "data" },
        ExpressionAttributeValues: { ":d": S(u.data), ":u": S(u.updatedAt), ":e": { N: String(u.expiresAt) }, ":t": S(tokenHash) },
      }));
    },
    async remove(id, tokenHash) {
      await client.send(new DeleteItemCommand({ TableName, Key: { id: S(id) }, ConditionExpression: "tokenHash = :t", ExpressionAttributeValues: { ":t": S(tokenHash) } }));
    },
  };
}

const lazyHandler = makeHandler(() => dynamo);
export const handler = async (event) => {
  if (!dynamo) dynamo = await dynamoDb();
  return lazyHandler(event);
};

// In-memory store for local development and tests.
export function memoryDb() {
  const m = new Map();
  return {
    async get(id) { return m.get(id) || null; },
    async put(item) { if (m.has(item.id)) return false; m.set(item.id, { ...item }); return true; },
    async update(id, u) { m.set(id, { ...m.get(id), ...u }); },
    async remove(id) { m.delete(id); },
  };
}
