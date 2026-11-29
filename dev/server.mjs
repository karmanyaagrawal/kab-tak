// Local development server: serves the frontend with the same security headers as production
// and runs the real Lambda handler against an in-memory store at /api.
//
//   npm run dev                 -> http://localhost:8080  (cases saved through the local API)
//   npm run dev -- --no-api     -> browser-only mode, as if API_BASE were empty

import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { makeHandler, memoryDb } from "../backend/lambda/index.mjs";

const ROOT = fileURLToPath(new URL("../frontend/", import.meta.url));
const PORT = Number(process.env.PORT || 8080);
const USE_API = !process.argv.includes("--no-api");
const db = memoryDb();
const api = makeHandler(() => db);

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8", ".png": "image/png", ".webmanifest": "application/manifest+json" };

// Keep in sync with customHttp.yml.
const SECURITY = {
  "content-security-policy": "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self' https://*.lambda-url.ap-southeast-2.on.aws; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  "x-content-type-options": "nosniff",
  "referrer-policy": "no-referrer",
  "permissions-policy": "camera=(), microphone=(), geolocation=(), payment=()",
  "x-frame-options": "DENY",
};

createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  if (url.pathname.startsWith("/api/")) {
    if (!USE_API) { res.writeHead(404).end(); return; }
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const out = await api({
      rawPath: url.pathname.slice(4),
      requestContext: { http: { method: req.method } },
      headers: Object.fromEntries(Object.entries(req.headers)),
      body: chunks.length ? Buffer.concat(chunks).toString("utf8") : undefined,
    });
    res.writeHead(out.statusCode, out.headers).end(out.body);
    return;
  }
  if (url.pathname === "/js/config.js") {
    res.writeHead(200, { "content-type": TYPES[".js"], "cache-control": "no-store", ...SECURITY });
    res.end(`export const API_BASE = ${USE_API ? 'location.origin + "/api"' : '""'};\n`);
    return;
  }
  const rel = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, "");
  const file = join(ROOT, rel.endsWith("/") ? `${rel}index.html` : rel);
  if (!file.startsWith(ROOT)) { res.writeHead(403).end(); return; }
  try {
    const body = await readFile(file);
    res.writeHead(200, { "content-type": TYPES[extname(file)] || "application/octet-stream", ...SECURITY });
    res.end(body);
  } catch {
    res.writeHead(404, { "content-type": "text/plain" }).end("Not found");
  }
}).listen(PORT, () => console.log(`Kab Tak? on http://localhost:${PORT} ${USE_API ? "(local API on)" : "(browser-only mode)"}`));
