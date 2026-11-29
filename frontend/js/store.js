// Case storage.
// - Private fields (names, application numbers, what you asked for) stay in this browser only.
// - Public fields (case type, dates, office name, status) go to the server when API_BASE is set,
//   so the private link works from any device.
// - With no API_BASE, everything stays in this browser.

import { API_BASE } from "./config.js";

const ID_RE = /^[A-Za-z0-9_-]{12}$/;

function read(key, fallback, area = localStorage) {
  try {
    const raw = area.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}
function write(key, value, area = localStorage) {
  try {
    area.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export const remoteEnabled = () => Boolean(API_BASE);
export const isValidId = (id) => ID_RE.test(id || "");

function newId() {
  const bytes = crypto.getRandomValues(new Uint8Array(9));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_");
}

async function call(method, path, { body, token } = {}) {
  const headers = {};
  if (body) headers["content-type"] = "application/json";
  if (token) headers["x-case-token"] = token;
  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  } catch {
    const err = new Error("Can't reach the Kab Tak? server. Check your connection and try again.");
    err.offline = true;
    throw err;
  }
  if (res.status === 404) throw new Error("not_found");
  if (res.status === 429) throw new Error("Too many requests right now. Wait a minute and try again.");
  if (!res.ok) {
    let msg = "The server couldn't save this. Try again.";
    try { const j = await res.json(); if (j && typeof j.error === "string") msg = j.error; } catch { /* keep default */ }
    throw new Error(msg);
  }
  return res.status === 204 ? null : res.json();
}

// ---------- Drafts (unsaved, this tab only) ----------
export const getDraft = () => read("kt.draft", null, sessionStorage);
export const setDraft = (d) => write("kt.draft", d, sessionStorage);
export const clearDraft = () => { try { sessionStorage.removeItem("kt.draft"); } catch { /* ignore */ } };

// ---------- Profile for letters (this device only) ----------
export const getProfile = () => read("kt.profile", {});
export const setProfile = (p) => write("kt.profile", p);
export const forgetProfile = () => { try { localStorage.removeItem("kt.profile"); } catch { /* ignore */ } };

// ---------- Cases ----------
export const getPrivate = (id) => read("kt.private", {})[id] || null;

export function listLocal() {
  const all = read("kt.cases", {});
  return Object.values(all).sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));
}

function putLocal(rec, priv, token) {
  const all = read("kt.cases", {});
  all[rec.id] = rec;
  write("kt.cases", all);
  const p = read("kt.private", {});
  p[rec.id] = priv || {};
  write("kt.private", p);
  if (token) {
    const t = read("kt.tokens", {});
    t[rec.id] = token;
    write("kt.tokens", t);
  }
}

export async function saveNew(type, fields, priv, linkedFrom, { localOnly = false } = {}) {
  const now = new Date().toISOString();
  if (!localOnly && remoteEnabled() && navigator.onLine !== false) {
    try {
      const r = await call("POST", "/case", { body: { type, fields, linkedFrom: linkedFrom || undefined } });
      putLocal({ id: r.id, type, fields, linkedFrom: linkedFrom || null, createdAt: now, updatedAt: now, remote: true }, priv, r.token);
      return { id: r.id, remote: true };
    } catch (e) {
      if (!e.offline) throw e;
      // No connection: fall through and keep the case on this device.
    }
  }
  const id = newId();
  putLocal({ id, type, fields, linkedFrom: linkedFrom || null, createdAt: now, updatedAt: now, remote: false }, priv);
  return { id, remote: false, offline: remoteEnabled() && !localOnly };
}

export async function update(id, type, fields, priv) {
  const all = read("kt.cases", {});
  const rec = all[id];
  if (!rec) throw new Error("This case was saved on another device, so it can only be changed there. Start a new case instead.");
  if (rec.remote) {
    const token = read("kt.tokens", {})[id];
    if (!token) throw new Error("This device doesn't have permission to change this case.");
    await call("PUT", `/case/${id}`, { body: { type, fields }, token });
  }
  putLocal({ ...rec, type, fields, updatedAt: new Date().toISOString() }, priv);
}

export async function load(id) {
  if (!isValidId(id)) return null;
  const local = read("kt.cases", {})[id];
  const priv = read("kt.private", {})[id] || {};
  const canEdit = Boolean(local) && (!local.remote || Boolean(read("kt.tokens", {})[id]));
  if (remoteEnabled() && (!local || local.remote)) {
    try {
      const r = await call("GET", `/case/${id}`);
      return { record: { ...r, remote: true }, priv, canEdit };
    } catch (e) {
      if (e.message === "not_found") return local ? { record: local, priv, canEdit } : null;
      if (local) return { record: local, priv, canEdit, offline: true };
      throw e;
    }
  }
  return local ? { record: local, priv, canEdit } : null;
}

export async function remove(id) {
  const all = read("kt.cases", {});
  const rec = all[id];
  if (rec && rec.remote) {
    const token = read("kt.tokens", {})[id];
    if (token) await call("DELETE", `/case/${id}`, { token });
  }
  delete all[id];
  write("kt.cases", all);
  const p = read("kt.private", {}); delete p[id]; write("kt.private", p);
  const t = read("kt.tokens", {}); delete t[id]; write("kt.tokens", t);
}

// Anonymous public totals. Returns null when there's no server or it can't be reached.
export async function getStats() {
  if (!remoteEnabled()) return null;
  try { return await call("GET", "/stats"); } catch { return null; }
}
