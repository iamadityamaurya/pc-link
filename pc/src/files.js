/**
 * Everything a phone may do with files on this PC. Paths look like "/Pictures/trip/a.jpg": the first part names
 * a shared folder. Hidden files, and links that lead out of a shared folder, are refused.
 */
import os from "node:os";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { spawn } from "node:child_process";
import { config, save, DIR } from "./config.js";

const IMAGE = /\.(jpe?g|png|webp|gif|avif|bmp|heic)$/i;
const VIDEO = /\.(mp4|mkv|webm|mov|avi|m4v|3gp)$/i;
const AUDIO = /\.(mp3|m4a|flac|ogg|opus|wav|aac)$/i;
export const kindOf = (n) => (IMAGE.test(n) ? "image" : VIDEO.test(n) ? "video" : AUDIO.test(n) ? "audio" : "file");
export const fail = (m) => { throw Object.assign(new Error(m), { user: true }); };
const hidden = (n) => n.startsWith(".") || /^(\$RECYCLE\.BIN|System Volume Information)$/i.test(n);

const inside = (dir, f) => { const r = path.relative(dir, f); return r !== ".." && !r.startsWith(".." + path.sep) && !path.isAbsolute(r); };
/** Never opened, even when a whole disk is shared: PC Link's own keys, and what Linux only pretends are files. */
const OWN = fs.realpathSync(DIR);
const closed = (f) => inside(OWN, f) || (process.platform !== "win32" && ["/proc", "/sys", "/dev"].some((d) => inside(d, f)));

// ---- shared folders ----
/** Disks without a label are mounted under a long number. Their size says more. */
function nameOf(dir) {
  const base = path.basename(dir) || dir.replace(/[\\/:]/g, "");
  if (!base) return "Computer";
  if (!/^([0-9A-F]{16}|[0-9A-F]{4}-[0-9A-F]{4}|[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12})$/.test(base)) return base;
  try { const d = fs.statfsSync(dir); return `Drive ${Math.round((d.blocks * d.bsize) / 1e9)} GB`; } catch { return base; }
}
export function roots() {
  const out = new Map();
  for (const d of config.folders) {
    try {
      const real = fs.realpathSync(d);
      if (!fs.statSync(real).isDirectory()) continue;
      const base = nameOf(real);
      let name = base;
      for (let i = 2; out.has(name); i++) name = `${base} (${i})`;
      out.set(name, real);
    } catch { /* unplugged or deleted */ }
  }
  return out;
}
export function share(dir) {
  const real = fs.realpathSync(path.resolve(String(dir)));
  if (!fs.statSync(real).isDirectory()) fail("That is not a folder");
  if (closed(real)) fail("That folder cannot be shared");
  if (!config.folders.includes(real)) { config.folders.push(real); save(); }
}
export function unshare(dir) { config.folders = config.folders.filter((d) => d !== dir); save(); }

export async function resolve(p) {
  const parts = String(p).split("/").filter(Boolean);
  if (parts.some((s) => hidden(s) || /[\0\\]/.test(s) || (process.platform === "win32" && s.includes(":")))) fail("Not allowed");
  const root = roots().get(parts[0]);
  if (!root) fail("That folder is not shared");
  const real = await fsp.realpath(path.join(root, ...parts.slice(1))).catch(() => fail("Not found"));
  const rel = path.relative(root, real);
  if (rel === ".." || rel.startsWith(".." + path.sep) || path.isAbsolute(rel) || rel.split(path.sep).some(hidden) || closed(real)) fail("Not allowed");
  return real;
}

export async function list(p) {
  if (!String(p).split("/").some(Boolean)) return [...roots().keys()].map((name) => ({ name, dir: true }));
  const dir = await resolve(p);
  const out = [];
  for (const e of await fsp.readdir(dir, { withFileTypes: true })) {
    if (hidden(e.name) || closed(path.join(dir, e.name))) continue;
    try {
      if (e.isSymbolicLink()) await resolve(p + "/" + e.name);
      const s = await fsp.stat(path.join(dir, e.name));
      if (s.isDirectory()) out.push({ name: e.name, dir: true, time: s.mtimeMs });
      else if (s.isFile()) out.push({ name: e.name, size: s.size, time: s.mtimeMs, kind: kindOf(e.name) });
    } catch { /* unreadable, or a link that leads outside */ }
  }
  return out.sort((a, b) => Boolean(b.dir) - Boolean(a.dir) || a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" })).slice(0, 5000);
}

/** Folders of the system itself: open when shared, but not searched for photos. */
const SYSTEM = process.platform === "win32" ? /^[A-Z]:\\(Windows|Program Files( \(x86\))?|ProgramData)$/i : /^\/(bin|boot|etc|lib\w*|opt|sbin|snap|tmp|usr|var|System|Library|Applications)$/;
let recentCache = { at: 0 };
/** Newest photos and videos of all shared folders. */
export async function recent() {
  const key = config.folders.join("\n");
  if (Date.now() - recentCache.at < 20_000 && recentCache.key === key) return recentCache.items;
  const found = [];
  let budget = 60_000;
  const walk = async (dir, shown, depth) => {
    if (depth > 7) return;
    for (const e of await fsp.readdir(dir, { withFileTypes: true }).catch(() => [])) {
      if (--budget <= 0) return;
      if (hidden(e.name) || e.name === "node_modules" || closed(path.join(dir, e.name)) || SYSTEM.test(path.join(dir, e.name))) continue;
      if (e.isDirectory()) await walk(path.join(dir, e.name), shown + "/" + e.name, depth + 1);
      else if (e.isFile() && /image|video/.test(kindOf(e.name))) {
        const s = await fsp.stat(path.join(dir, e.name)).catch(() => null);
        if (s) found.push({ path: shown + "/" + e.name, name: e.name, size: s.size, time: s.mtimeMs, kind: kindOf(e.name) });
      }
    }
  };
  for (const [name, dir] of roots()) await walk(dir, "/" + name, 0);
  const items = found.sort((a, b) => b.time - a.time).slice(0, 500);
  recentCache = { at: Date.now(), key, items };
  return items;
}

export async function info(p) {
  const f = await resolve(p);
  const s = await fsp.stat(f);
  if (!s.isFile()) fail("Not a file");
  return { size: s.size, time: s.mtimeMs, name: path.basename(f), kind: kindOf(f) };
}

/** Reads at most 4 MB and gives it to `send` in blocks. */
export async function read(p, offset, length, send) {
  const h = await fsp.open(await resolve(p), "r");
  try {
    const s = await h.stat();
    if (!s.isFile()) fail("Not a file");
    let at = Math.max(0, Number(offset) || 0);
    const end = Math.min(s.size, at + Math.min(Math.max(0, Number(length) || 0), 4 * 1024 * 1024));
    while (at < end) {
      const buf = Buffer.allocUnsafe(Math.min(240 * 1024, end - at));
      const { bytesRead } = await h.read(buf, 0, buf.length, at);
      if (!bytesRead) break;
      at += bytesRead;
      if (!(await send(buf.subarray(0, bytesRead)))) return;
    }
  } finally {
    await h.close();
  }
}

// ---- thumbnails, three at a time, at most 60 MB on disk ----
const CACHE = path.join(DIR, "thumbs");
fs.mkdirSync(CACHE, { recursive: true, mode: 0o700 });
async function trim() {
  const all = [];
  for (const n of await fsp.readdir(CACHE)) { const s = await fsp.stat(path.join(CACHE, n)).catch(() => null); if (s) all.push({ n, size: s.size, time: s.mtimeMs }); }
  let total = all.reduce((t, f) => t + f.size, 0);
  for (const f of all.sort((a, b) => a.time - b.time)) { if (total < 60e6) break; await fsp.unlink(path.join(CACHE, f.n)).catch(() => {}); total -= f.size; }
}
trim().catch(() => {});
let made = 0;
let running = 0;
const queue = [];
const slot = () => new Promise((ok) => (running < 3 ? (running++, ok()) : queue.push(ok)));
const free = () => { const n = queue.shift(); if (n) n(); else running--; };
export async function thumb(p) {
  const f = await resolve(p);
  const kind = kindOf(f);
  if (kind !== "image" && kind !== "video") fail("No preview");
  const s = await fsp.stat(f);
  const out = path.join(CACHE, crypto.createHash("sha1").update(f + "|" + s.mtimeMs + "|" + s.size).digest("hex") + ".jpg");
  const cached = await fsp.readFile(out).catch(() => null);
  if (cached) return cached;
  await slot();
  const tmp = out + "." + crypto.randomBytes(4).toString("hex");
  try {
    const run = (seek) => new Promise((ok) => {
      const c = spawn("ffmpeg", ["-v", "error", "-nostdin", ...seek, "-protocol_whitelist", "file", "-i", "file:" + f, "-frames:v", "1", "-vf", "scale=320:320:force_original_aspect_ratio=increase,crop=320:320", "-q:v", "6", "-f", "image2", "-update", "1", "-y", tmp], { stdio: "ignore", windowsHide: true });
      const t = setTimeout(() => c.kill("SIGKILL"), 15_000);
      c.on("close", (code) => { clearTimeout(t); ok(code === 0 && fs.existsSync(tmp)); });
      c.on("error", () => { clearTimeout(t); ok(false); });
    });
    if (!((kind === "video" && (await run(["-ss", "1"]))) || (await run([])))) fail("No preview");
    await fsp.rename(tmp, out);
    if (++made % 200 === 0) trim().catch(() => {});
    return await fsp.readFile(out);
  } finally {
    fsp.unlink(tmp).catch(() => {});
    free();
  }
}

// ---- files from a phone. An interrupted one continues where it stopped ----
const PART = /^\.pclink-[0-9a-f]{40}\.part$/;
const active = new Set();
export async function cleanParts() {
  for (const n of await fsp.readdir(config.receive).catch(() => [])) {
    if (!PART.test(n)) continue;
    const f = path.join(config.receive, n);
    const s = await fsp.stat(f).catch(() => null);
    if (s && Date.now() - s.mtimeMs > 7 * 86400_000) await fsp.unlink(f).catch(() => {});
  }
}
const cleanName = (name) => {
  let n = String(name).split(/[\\/]/).pop().replace(/[\x00-\x1f<>:"|?*]/g, "").replace(/^\.+/, "").replace(/[. ]+$/, "").slice(-180);
  if (/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(n)) n = "_" + n;
  return n || "file";
};
export async function incoming(from, { name, size, stamp }) {
  size = Number(size);
  if (!Number.isSafeInteger(size) || size < 0) fail("Bad size");
  await fsp.mkdir(config.receive, { recursive: true });
  const id = crypto.createHash("sha1").update(JSON.stringify([from, String(name), size, String(stamp)])).digest("hex");
  if (active.has(id)) fail("This file is already on its way");
  active.add(id);
  try {
    const part = path.join(config.receive, `.pclink-${id}.part`);
    let start = (await fsp.stat(part).catch(() => null))?.size ?? 0;
    if (start > size) { await fsp.truncate(part, 0); start = 0; }
    const disk = await fsp.statfs(config.receive);
    if (size - start > disk.bavail * disk.bsize - 500e6) fail("Not enough free space on the PC");
    const h = await fsp.open(part, start ? "r+" : "w", 0o600);
    return {
      start,
      write: (b, at) => h.write(b, 0, b.length, at),
      async finish() {
        await h.close();
        const { name: base, ext } = path.parse(cleanName(name));
        for (let i = 0; ; i++) {
          const to = path.join(config.receive, i ? `${base} (${i})${ext}` : base + ext);
          try { await (await fsp.open(to, "wx", 0o644)).close(); } catch (e) { if (e.code === "EEXIST" && i < 1000) continue; throw e; }
          await fsp.rename(part, to);
          active.delete(id);
          return path.basename(to);
        }
      },
      async pause() { await h.close().catch(() => {}); active.delete(id); },
    };
  } catch (e) { active.delete(id); throw e; }
}

// ---- choosing folders on the control page (the owner only, never a phone) ----
async function places() {
  const home = os.homedir();
  const out = [{ name: "Home", path: home }];
  const add = (p, name = nameOf(p)) => out.push({ name, path: p });
  if (process.platform === "win32") { for (const l of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") if (await fsp.access(l + ":\\").then(() => true, () => false)) add(l + ":\\", `Drive ${l}:`); return out; }
  add("/", "Whole computer");
  const user = os.userInfo().username;
  for (const d of [`/run/media/${user}`, `/media/${user}`, "/mnt", "/Volumes"]) {
    const here = (await fsp.stat(d).catch(() => null))?.dev;
    for (const n of here === undefined ? [] : await fsp.readdir(d).catch(() => [])) { const p = path.join(d, n); const s = await fsp.stat(p).catch(() => null); if (s?.isDirectory() && s.dev !== here) add(p); }
  }
  return out;
}
export async function browse(dir) {
  const at = path.resolve(dir || os.homedir());
  const out = [];
  for (const e of await fsp.readdir(at, { withFileTypes: true })) if (e.isDirectory() && !hidden(e.name)) out.push(e.name);
  const up = path.dirname(at);
  return { at, up: up === at ? null : up, places: await places(), folders: out.sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" })).map((name) => ({ name, path: path.join(at, name) })) };
}
