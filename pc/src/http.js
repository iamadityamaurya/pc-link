/** The control page and its API. Only for this PC: loopback address, secret token, and a check of the Host header. */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import QRCode from "qrcode";
import { sendFile } from "@pc-link/core";
import { config, DIR, save } from "./config.js";
import { browse } from "./setup.js";
import * as files from "./files.js";
import * as link from "./link.js";

const UI = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "ui");
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".ico": "image/x-icon", ".txt": "text/plain; charset=utf-8", ".json": "application/json" };
const MEDIA = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif", avif: "image/avif", bmp: "image/bmp", heic: "image/heic", mp4: "video/mp4", m4v: "video/mp4", mov: "video/mp4", webm: "video/webm", mkv: "video/x-matroska", "3gp": "video/3gpp", mp3: "audio/mpeg", m4a: "audio/mp4", flac: "audio/flac", ogg: "audio/ogg", opus: "audio/ogg", wav: "audio/wav", aac: "audio/aac" };
const TEXT = /\.(txt|md|log|csv|tsv|json|xml|ya?ml|ini|srt|vtt|tex|c|h|cpp|java|kt|py|js|ts|css|sql|sh)$/i; // shown as plain text, never run
const OFFICE = /\.(docx?|xlsx?|pptx?|od[tsp]|rtf|epub)$/i; // opened in the program this PC has for it. No macros, no programs
const same = (a, b) => crypto.timingSafeEqual(crypto.createHash("sha256").update(a).digest(), crypto.createHash("sha256").update(b).digest());
const { fail } = files;

export const state = () => ({
  name: config.name, server: { ...link.status, url: config.server }, receive: config.receive,
  folders: config.folders.map((p) => ({ path: p, ok: fs.existsSync(p) })),
  phones: config.phones.map(({ id, name, added }) => { const p = link.phones.get(id); return { id, name, added, online: Boolean(p), route: p?.route, battery: p?.about?.battery, screen: Boolean(p?.screen) }; }),
  transfers: link.transfers, texts: link.texts,
  clipboard: { on: config.clipboard !== false, works: link.clipboard.works },
});

const json = (res, code, body) => { res.writeHead(code, { "Content-Type": "application/json", "Cache-Control": "no-store" }); res.end(JSON.stringify(body)); };
async function body(req) {
  let s = "";
  for await (const c of req) { s += c; if (s.length > 100_000) fail("Too large"); }
  return JSON.parse(s || "{}");
}
const phone = (id) => link.phones.get(id) || fail("The phone is not connected. Open PC Link on it.");

/** Streams a phone's file block by block, so the browser can seek in a video without a copy of it. */
async function file(req, res, p, at, saving) {
  const info = await p.rpc.request("info", { path: at });
  const pdf = /\.pdf$/i.test(info.name);
  const type = pdf ? "application/pdf" : TEXT.test(info.name) ? "text/plain; charset=utf-8" : MEDIA[info.name.split(".").pop().toLowerCase()];
  let start = 0;
  let end = info.size - 1;
  const r = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || "");
  const ranged = Boolean(r && (r[1] || r[2]));
  if (ranged) {
    if (r[1]) { start = Number(r[1]); if (r[2]) end = Math.min(end, Number(r[2])); } else start = Math.max(0, info.size - Number(r[2]));
    if (start > end) { res.writeHead(416, { "Content-Range": `bytes */${info.size}` }); return res.end(); }
  }
  const save = saving || !type; // anything that is not media is only ever downloaded, never shown
  const h = { "Content-Type": save ? "application/octet-stream" : type, "Content-Length": end - start + 1, "Accept-Ranges": "bytes", "Cache-Control": "no-store", "Content-Security-Policy": pdf && !save ? "frame-ancestors 'self'" : "sandbox; default-src 'none'" }; // browsers refuse to show a PDF in a sandbox. It runs in their own closed viewer
  if (ranged) h["Content-Range"] = `bytes ${start}-${end}/${info.size}`;
  if (save) h["Content-Disposition"] = "attachment; filename*=UTF-8''" + encodeURIComponent(info.name).replace(/['()*]/g, (c) => "%" + c.charCodeAt(0).toString(16));
  res.writeHead(ranged ? 206 : 200, h);
  let gone = false;
  res.on("close", () => (gone = true));
  while (start <= end && !gone) {
    const want = Math.min(1024 * 1024, end - start + 1);
    const { bytes } = await p.rpc.collect("read", { path: at, offset: start, length: want });
    if (bytes.length !== want) return res.destroy();
    start += want;
    if (!res.write(bytes) && !gone) await new Promise((ok) => { res.once("drain", ok); res.once("close", ok); });
  }
  res.end();
}

/** Opens a phone's document in the program this PC has for it. The copy is temporary. */
async function openHere(p, at) {
  const info = await p.rpc.request("info", { path: at });
  if (!OFFICE.test(info.name)) fail("Save this file to open it");
  const dir = path.join(DIR, "open");
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  for (const d of fs.readdirSync(dir)) if (Date.now() - fs.statSync(path.join(dir, d)).mtimeMs > 86400_000) fs.rmSync(path.join(dir, d), { recursive: true, force: true });
  const f = path.join(fs.mkdtempSync(path.join(dir, "f-")), path.basename(info.name.replace(/[\\/:*?"<>|\x00-\x1f]/g, "_")));
  const out = await fs.promises.open(f, "wx", 0o600);
  try {
    for (let pos = 0; pos < info.size; ) {
      const { bytes } = await p.rpc.collect("read", { path: at, offset: pos, length: Math.min(1024 * 1024, info.size - pos) });
      if (!bytes.length) fail("The file changed on the phone");
      await out.write(bytes, 0, bytes.length, pos);
      pos += bytes.length;
    }
  } finally { await out.close(); }
  browse(f);
  return {};
}

/** Sends the request body to the phone as a file. The phone says where to continue, and the part it has is skipped. */
async function send(req, p, q) {
  const size = Number(q.get("size"));
  const name = String(q.get("name") || "file");
  if (!Number.isSafeInteger(size) || size < 0) fail("Bad size");
  const t = link.track(p.id, "out", name, size);
  const it = req[Symbol.asyncIterator]();
  let left = Buffer.alloc(0);
  let pos = 0;
  const read = async (at, n) => {
    for (;;) {
      if (pos < at) { const skip = Math.min(at - pos, left.length); left = left.subarray(skip); pos += skip; }
      if (pos === at && left.length) { const b = left.subarray(0, n); left = left.subarray(b.length); pos += b.length; return b; }
      const { value, done } = await it.next();
      if (done) return Buffer.alloc(0);
      left = value;
    }
  };
  const job = sendFile(p.rpc, { name, size, stamp: q.get("stamp") || "" }, read, t.move);
  req.on("close", () => { if (!req.complete) p.rpc.cancel(job.id); });
  try { const r = await job; t.end("done"); return { saved: r.saved }; } catch (e) { t.end("stopped"); throw e; }
}

async function api(req, res, url) {
  const q = url.searchParams;
  const [, , a, id, op] = url.pathname.split("/");
  const is = (m, name) => req.method === m && a === name;
  if (is("GET", "events")) {
    res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-store" });
    const tell = () => res.write(`data: ${JSON.stringify(state())}\n\n`);
    const beat = setInterval(() => res.write(":\n\n"), 25_000);
    link.events.on("change", tell);
    req.on("close", () => { clearInterval(beat); link.events.off("change", tell); });
    return tell();
  }
  if (is("POST", "pair")) {
    const p = link.startPairing();
    return json(res, 200, { ...p, qr: await QRCode.toString(p.link, { type: "svg", margin: 0, errorCorrectionLevel: "M" }) });
  }
  if (is("DELETE", "pair")) { link.stopPairing(); return json(res, 200, {}); }
  if (is("POST", "quit")) { json(res, 200, {}); return link.events.emit("quit"); }
  if (is("GET", "browse")) return json(res, 200, await files.browse(q.get("p")));
  if (is("POST", "folders")) { files.share((await body(req)).path); link.events.emit("change"); return json(res, 200, {}); }
  if (is("DELETE", "folders")) { files.unshare(q.get("p")); link.events.emit("change"); return json(res, 200, {}); }
  if (is("POST", "settings")) {
    const b = await body(req);
    if (b.name) config.name = String(b.name).slice(0, 40);
    if (b.receive) { if (!path.isAbsolute(b.receive)) fail("Give the full path"); config.receive = b.receive; }
    if (typeof b.clipboard === "boolean") link.shareClipboard(b.clipboard);
    save(); link.events.emit("change");
    return json(res, 200, {});
  }
  if (a === "phones" && id) {
    if (req.method === "DELETE" && !op) { link.forget(id); return json(res, 200, {}); }
    const p = phone(id);
    const at = q.get("p") || "/";
    if (req.method === "GET") {
      if (op === "list") return json(res, 200, await p.rpc.json("list", { path: at }));
      if (op === "recent") return json(res, 200, await p.rpc.json("recent"));
      if (op === "thumb") {
        const { bytes } = await p.rpc.collect("thumb", { path: at });
        res.writeHead(200, { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=3600" });
        return res.end(bytes);
      }
      if (op === "file") return file(req, res, p, at, q.has("save"));
    }
    if (req.method === "POST" && op === "text") return json(res, 200, await p.rpc.request("text", { text: String((await body(req)).text || "").slice(0, 20_000) }));
    if (req.method === "POST" && op === "open") return json(res, 200, await openHere(p, at));
    if (req.method === "POST" && op === "send") return json(res, 200, await send(req, p, q));
  }
  json(res, 404, { error: "Not found" });
}

export function serve(port) {
  const hosts = new Set([`localhost:${port}`, `127.0.0.1:${port}`]);
  const server = http.createServer(async (req, res) => {
    try {
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Referrer-Policy", "no-referrer");
      if (!hosts.has(req.headers.host)) return json(res, 403, { error: "Wrong address" }); // stops other sites from reaching in
      const url = new URL(req.url, "http://" + req.headers.host);
      const cookie = `pclink${port}`;
      const given = url.searchParams.get("key");
      if (url.pathname === "/" && given && same(given, config.token)) {
        res.writeHead(302, { "Set-Cookie": `${cookie}=${config.token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=31536000`, Location: "/" });
        return res.end();
      }
      const held = (req.headers.cookie || "").split(/;\s*/).find((c) => c.startsWith(cookie + "="))?.slice(cookie.length + 1);
      const ok = Boolean(held) && same(held, config.token);
      if (url.pathname.startsWith("/api/")) {
        if (!ok) return json(res, 401, { error: "Open PC Link from your apps menu, or the address shown in the terminal" });
        if (req.method !== "GET" && req.headers.origin !== url.origin) return json(res, 403, { error: "Wrong origin" });
        return await api(req, res, url);
      }
      if (url.pathname === "/" && !ok) { res.writeHead(401, { "Content-Type": "text/plain; charset=utf-8" }); return res.end("Open PC Link from your apps menu, or the full address that it shows in the terminal."); }
      const f = path.join(UI, path.normalize(decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname)));
      if (req.method !== "GET" || !f.startsWith(UI + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) return json(res, 404, { error: "Not found" });
      res.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream", "Cache-Control": f.includes("_next") ? "max-age=31536000, immutable" : "no-cache",
        "Content-Security-Policy": "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'" });
      fs.createReadStream(f).pipe(res);
    } catch (e) {
      if (!e.user) console.error("[page]", req.method, req.url.split("?")[0], e.message);
      if (res.headersSent) res.destroy(); else json(res, e.user ? 400 : 500, { error: e.user ? e.message : "Something went wrong" });
    }
  });
  server.requestTimeout = 0; // large uploads take long
  return new Promise((ok, no) => { server.once("error", no); server.listen(port, "127.0.0.1", () => ok(server)); });
}
