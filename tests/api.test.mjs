import { test } from "node:test";
import assert from "node:assert/strict";
import { makeHandler, memoryDb, validateCase, computeStats, resetStatsCache } from "../backend/lambda/index.mjs";

const db = memoryDb();
const handler = makeHandler(() => db);
const call = (method, path, body, headers = {}) =>
  handler({ rawPath: path, requestContext: { http: { method } }, headers, body: body === undefined ? undefined : JSON.stringify(body) });

const good = { type: "rti_reply", fields: { authority: "Test Office", receivedDate: "2026-10-01", replyStatus: "none" } };

test("create, read, update, delete with token", async () => {
  const c = await call("POST", "/case", good);
  assert.equal(c.statusCode, 201);
  const { id, token } = JSON.parse(c.body);
  assert.match(id, /^[A-Za-z0-9_-]{12}$/);

  const r = await call("GET", `/case/${id}`);
  assert.equal(r.statusCode, 200);
  const rec = JSON.parse(r.body);
  assert.equal(rec.fields.authority, "Test Office");
  assert.equal(rec.tokenHash, undefined, "token hash must never be returned");

  const bad = await call("PUT", `/case/${id}`, good, { "x-case-token": "wrong-token-wrong-token-wrong" });
  assert.equal(bad.statusCode, 403);

  const upd = await call("PUT", `/case/${id}`, { ...good, fields: { ...good.fields, replyStatus: "satisfied", replyDate: "2026-10-20" } }, { "x-case-token": token });
  assert.equal(upd.statusCode, 200);

  const delBad = await call("DELETE", `/case/${id}`, undefined, {});
  assert.equal(delBad.statusCode, 403);
  const del = await call("DELETE", `/case/${id}`, undefined, { "x-case-token": token });
  assert.equal(del.statusCode, 204);
  assert.equal((await call("GET", `/case/${id}`)).statusCode, 404);
});

test("rejects fields outside the allow-list (no personal data can be stored)", async () => {
  const r = await call("POST", "/case", { ...good, fields: { ...good.fields, name: "Priya" } });
  assert.equal(r.statusCode, 400);
});

test("rejects markup and bad values", () => {
  assert.ok(validateCase({ ...good, fields: { ...good.fields, authority: "<script>x</script>" } }));
  assert.ok(validateCase({ ...good, fields: { ...good.fields, receivedDate: "2026-02-30" } }));
  assert.ok(validateCase({ ...good, fields: { ...good.fields, replyStatus: "maybe" } }));
  assert.ok(validateCase({ type: "nope", fields: {} }));
  assert.equal(validateCase(good), null);
});

test("rejects oversized and malformed bodies, odd paths and methods", async () => {
  const big = await handler({ rawPath: "/case", requestContext: { http: { method: "POST" } }, body: "x".repeat(5000) });
  assert.equal(big.statusCode, 400);
  const notJson = await handler({ rawPath: "/case", requestContext: { http: { method: "POST" } }, body: "{oops" });
  assert.equal(notJson.statusCode, 400);
  assert.equal((await call("GET", "/case/../../etc")).statusCode, 404);
  assert.equal((await call("GET", "/case/short")).statusCode, 404);
  assert.equal((await call("PATCH", "/case")).statusCode, 405);
  assert.equal((await call("GET", "/admin")).statusCode, 404);
});

test("stats: anonymous totals only, counts past-deadline cases", async () => {
  resetStatsCache();
  await call("POST", "/case", { type: "rti_reply", fields: { authority: "A", receivedDate: "2026-01-01", replyStatus: "none" } });
  await call("POST", "/case", { type: "udid", fields: { authority: "B", applicationDate: "2026-01-01", udidStatus: "satisfied" } });
  const r = await call("GET", "/stats");
  assert.equal(r.statusCode, 200);
  const s = JSON.parse(r.body);
  assert.ok(s.total >= 2);
  assert.ok(s.pastDeadline >= 1);
  assert.ok(s.resolved >= 1);
  assert.ok(!r.body.includes("authority"), "no case details in stats");
  assert.equal((await call("POST", "/stats", {})).statusCode, 405);
});

test("stats: deadline maths", () => {
  const now = Date.parse("2026-03-11T10:00:00Z");
  const s = computeStats([
    { type: "rti_reply", data: JSON.stringify({ receivedDate: "2026-01-01", replyStatus: "none" }) },
    { type: "scholarship", data: JSON.stringify({ verifiedDate: "2026-03-01", payStatus: "none" }) },
    { type: "udid", data: "not json" },
  ], now);
  assert.equal(s.total, 2);
  assert.equal(s.pastDeadline, 1);
  assert.equal(s.avgDaysPastDeadline, 39);
});
