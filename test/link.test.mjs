import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import crypto from "node:crypto"; import { spawn } from "node:child_process";
import WebSocket from "ws"; import { TestPhone } from "./phone.mjs"; import { sendFile, randomId, seal, open, newBoxKeys, encode, decode, readPairLink } from "@pc-link/core";
const T = fs.mkdtempSync(path.join(os.tmpdir(), "pclink-")); const PORT = 8788; const S = "http://localhost:8799"; const O = `http://localhost:${PORT}`;
for (const d of ["share/sub", "phone/Camera", "phone/Docs", "home", "outside"]) fs.mkdirSync(`${T}/${d}`, { recursive: true });
const big = crypto.randomBytes(20_000_000); fs.writeFileSync(T + "/share/big.bin", big); fs.writeFileSync(T + "/share/.hidden", "x"); fs.writeFileSync(T + "/outside/secret.txt", "x"); fs.symlinkSync(T + "/outside", T + "/share/way-out");
fs.writeFileSync(T + "/phone/Docs/doc.bin", big.subarray(0, 5_000_000));
const sha = (b) => crypto.createHash("sha256").update(b).digest("hex"); const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const signal = spawn("npx", ["wrangler", "dev", "--port", "8799", "--local"], { cwd: new URL("../signal", import.meta.url).pathname, stdio: "ignore", detached: true, env: { ...process.env, WRANGLER_SEND_METRICS: "false", CI: "1" } });
let pc, H; const env = { ...process.env, PCLINK_HOME: T + "/home", PCLINK_SCREEN_TEST: "1", PCLINK_SERVER: S, PATH: T + "/bin:" + process.env.PATH, DISPLAY: ":99", WAYLAND_DISPLAY: "" };
// a stand-in clipboard, so that tests never touch the real one
const BOARD = T + "/board"; fs.mkdirSync(T + "/bin"); fs.writeFileSync(BOARD, "from before"); fs.writeFileSync(BOARD + ".types", "UTF8_STRING");
fs.writeFileSync(T + "/bin/xclip", `#!/bin/sh\ncase "$*" in *TARGETS*) cat "${BOARD}.types";; *-o*) cat "${BOARD}";; *) cat > "${BOARD}.new"; mv "${BOARD}.new" "${BOARD}";; esac\n`, { mode: 0o755 });
const board = () => fs.readFileSync(BOARD, "utf8"); const copyOnPc = (t, types = "UTF8_STRING") => { fs.writeFileSync(BOARD + ".types", types); fs.writeFileSync(BOARD, t); };
const api = (p, o = {}) => fetch(O + p, { ...o, headers: { ...H, Origin: O, ...o.headers } });
const start = async () => { pc = spawn("node", ["pc/src/main.js", "--no-open", "--port", PORT], { cwd: new URL("..", import.meta.url).pathname, env, stdio: ["ignore", "pipe", "inherit"] }); for (let i = 0; i < 60; i++) { await sl(100); if (H && (await api("/api/browse?p=/").catch(() => 0)).ok) break; if (!H && fs.existsSync(T + "/home/config.json")) H = { Cookie: `pclink${PORT}=` + JSON.parse(fs.readFileSync(T + "/home/config.json")).token }; } };
const pairLink = async () => (await (await api("/api/pair", { method: "POST" })).json()).link;
test.before(async () => { for (let i = 0; i < 100; i++) { if ((await fetch(S).catch(() => 0)).ok) break; await sl(200); } await start(); const c = JSON.parse(fs.readFileSync(T + "/home/config.json")); await api("/api/settings", { method: "POST", body: JSON.stringify({ receive: T + "/got" }) }); assert.equal(c.folders.length, 0); await sl(700); });
test.after(() => { pc?.kill(); try { process.kill(-signal.pid); } catch {} fs.rmSync(T, { recursive: true, force: true }); setTimeout(() => process.exit(), 500); });
let phone, rpc;
test("bytes, sealing and pairing links", () => {
  for (const n of [0, 1, 2, 3, 32, 100]) { const b = crypto.randomBytes(n); assert.deepEqual(Buffer.from(decode(encode(b))), b); assert.equal(encode(b), b.toString("base64url")); }
  const a = newBoxKeys(), b = newBoxKeys(), c = newBoxKeys(); const s = seal({ x: "é" }, b.pub, a.secret);
  assert.deepEqual(open(s, a.pub, b.secret), { x: "é" }); assert.equal(open(s, c.pub, b.secret), null); assert.equal(open(s.slice(0, -2) + "AA", a.pub, b.secret), null); assert.equal(readPairLink("pclink://pair?s=http://x/evil&r=1"), null);
});
test("control page refuses strangers", async () => {
  assert.equal((await fetch(O + "/api/browse?p=/")).status, 401); assert.equal((await fetch(O + "/")).status, 401);
  assert.equal((await api("/api/pair", { method: "POST", headers: { Origin: "http://evil.example" } })).status, 403);
  const http = await import("node:http"); const code = await new Promise((r) => http.get({ port: PORT, path: "/api/browse", headers: { ...H, Host: "evil.example" } }, (x) => r(x.statusCode))); assert.equal(code, 403);
});
test("nobody else can take the PC's room", async () => {
  const room = readPairLink(await pairLink()).room; const { newSignKeys, signClaim } = await import("@pc-link/core"); const k = newSignKeys(); const ws = new WebSocket(`ws://localhost:8799/v1/pc/${room}`);
  const code = await new Promise((r) => { ws.on("message", (d) => ws.send(JSON.stringify({ t: "claim", key: k.pub, sig: signClaim(JSON.parse(d).nonce, k.secret) }))); ws.on("close", r); }); assert.equal(code, 4003);
});
test("pairing: wrong codes, one use, unpaired phones", async () => {
  const link = await pairLink(); const bad = new TestPhone(link, { dir: T + "/phone" }); await bad.open(); await assert.rejects(bad.link(), /not paired/); assert.equal((await bad.pair("wrong")).type, "refused"); bad.close();
  phone = new TestPhone(link, { dir: T + "/phone" }); assert.equal((await phone.open()).online, true); assert.equal((await phone.pair()).type, "paired");
  const late = new TestPhone(link, { dir: T + "/phone" }); await late.open(); assert.equal((await late.pair()).type, "refused"); late.close();
});
test("link, and nothing is shared at first", async () => { rpc = await phone.link(); assert.deepEqual(await rpc.json("list", { path: "/" }), []); await sl(300); await api("/api/folders", { method: "POST", body: JSON.stringify({ path: T + "/share" }) }); assert.deepEqual((await rpc.json("list", { path: "/" })).map((x) => x.name), ["share"]); });
test("a whole disk can be shared, but never PC Link's keys", async () => {
  const d = await (await api("/api/browse")).json(); assert.equal(d.places[0].name, "Home"); if (process.platform !== "win32") assert.ok(d.places.some((x) => x.path === "/"));
  const post = (p) => api("/api/folders", { method: "POST", body: JSON.stringify({ path: p }) });
  const del = (p) => api("/api/folders?p=" + encodeURIComponent(p), { method: "DELETE" });
  assert.notEqual((await post(T + "/home")).status, 200);
  assert.equal((await post(T)).status, 200);
  const top = "/" + T.split("/").pop();
  assert.ok(!(await rpc.json("list", { path: top })).some((x) => x.name === "home"));
  for (const p of ["/home", "/home/config.json"]) await assert.rejects(rpc.json("list", { path: top + p }));
  await assert.rejects(rpc.collect("read", { path: top + "/home/config.json", offset: 0, length: 100 }), /Not allowed/);
  await del(T);
  assert.equal((await post("/")).status, 200);
  assert.ok((await rpc.json("list", { path: "/Computer" })).some((x) => x.name === "usr"));
  await assert.rejects(rpc.collect("read", { path: "/Computer" + T + "/home/config.json", offset: 0, length: 100 }), /Not allowed/);
  await assert.rejects(rpc.json("list", { path: "/Computer/proc" }), /Not allowed/);
  await del("/");
});
test("phone reads PC files, and only shared ones", async () => {
  assert.deepEqual((await rpc.json("list", { path: "/share" })).map((x) => x.name), ["sub", "big.bin"]);
  for (const p of ["/share/../outside/secret.txt", "/share/.hidden", "/share/way-out/secret.txt", "/etc/passwd", "/share/..", "/share/sub/../../outside/secret.txt"]) await assert.rejects(rpc.request("read", { path: p, offset: 0, length: 9 }), undefined, p);
  const parts = []; for (let o = 0; o < big.length; o += 1048576) parts.push((await rpc.collect("read", { path: "/share/big.bin", offset: o, length: 1048576 })).bytes); assert.equal(sha(Buffer.concat(parts)), sha(big));
});
test("unknown and inherited operations are refused", async () => { for (const op of ["nope", "constructor", "__proto__"]) await assert.rejects(rpc.request(op)); });
test("upload stops, resumes after reconnecting, and never replaces a file", async () => {
  let first = 0; const f = { name: "../../up.bin", size: big.length, stamp: 1 }; const job = sendFile(rpc, f, async (at, n) => big.subarray(at, at + n), (g) => { if (g > 6e6 && !first) { first = g; phone.close(); } }); await assert.rejects(job); assert.ok(first);
  await sl(800); await phone.open(); rpc = await phone.link(); let began = -1; const r = await sendFile(rpc, f, async (at, n) => { if (began < 0) began = at; return big.subarray(at, at + n); });
  assert.ok(began > 4e6, "continued at " + began); assert.equal(r.saved, "up.bin"); assert.equal(sha(fs.readFileSync(T + "/got/up.bin")), sha(big));
  const again = await sendFile(rpc, { ...f, size: 5, stamp: 2 }, async () => Buffer.from("hello")); assert.equal(again.saved, "up (1).bin"); assert.equal((await sendFile(rpc, { name: "empty", size: 0 }, async () => Buffer.alloc(0))).saved, "empty"); assert.deepEqual(fs.readdirSync(T + "/got").sort(), ["empty", "up (1).bin", "up.bin"]);
});
let id;
test("PC browser reads phone files, with ranges", async () => {
  id = JSON.parse(fs.readFileSync(T + "/home/config.json")).phones[0].id; assert.deepEqual((await (await api(`/api/phones/${id}/list?p=/`)).json()).map((x) => x.name), ["Camera", "Docs"]);
  assert.equal(sha(Buffer.from(await (await api(`/api/phones/${id}/file?p=/Docs/doc.bin`)).arrayBuffer())), sha(big.subarray(0, 5_000_000)));
  const r = await api(`/api/phones/${id}/file?p=/Docs/doc.bin`, { headers: { Range: "bytes=1500000-1500009" } }); assert.equal(r.status, 206); assert.deepEqual(Buffer.from(await r.arrayBuffer()), big.subarray(1500000, 1500010)); assert.match(r.headers.get("content-disposition"), /attachment/);
});
test("PDF and text show in the page, documents open on the PC, and nothing else does", { skip: process.platform !== "linux" }, async () => {
  const docs = { "a.pdf": "%PDF-1.4", "a.txt": "<b>hi</b>", "a.html": "<script>1</script>", "a b.docx": "doc", "run.desktop": "x", "a.docm": "x" }; for (const [n, v] of Object.entries(docs)) fs.writeFileSync(`${T}/phone/Docs/${n}`, v);
  const head = async (n, save = "") => { const r = await api(`/api/phones/${id}/file?p=/Docs/${n}${save}`); await r.arrayBuffer(); return [r.headers.get("content-type"), r.headers.get("content-disposition")?.slice(0, 10), /sandbox/.test(r.headers.get("content-security-policy"))]; };
  assert.deepEqual(await head("a.pdf"), ["application/pdf", undefined, false]); assert.deepEqual(await head("a.pdf", "&save=1"), ["application/octet-stream", "attachment", true]);
  assert.deepEqual(await head("a.txt"), ["text/plain; charset=utf-8", undefined, true]); assert.deepEqual(await head("a.html"), ["application/octet-stream", "attachment", true]);
  fs.writeFileSync(T + "/bin/xdg-open", `#!/bin/sh\nprintf %s "$1" > "${T}/opened"\n`, { mode: 0o755 }); const open = (n) => api(`/api/phones/${id}/open?p=${encodeURIComponent("/Docs/" + n)}`, { method: "POST" });
  for (const n of ["run.desktop", "a.docm", "a.html"]) assert.equal((await open(n)).status, 400); assert.ok(!fs.existsSync(T + "/opened"));
  assert.equal((await open("a b.docx")).status, 200); await sl(400); const at = fs.readFileSync(T + "/opened", "utf8"); assert.match(at, /home\/open\/f-\w+\/a b\.docx$/); assert.equal(fs.readFileSync(at, "utf8"), "doc");
});
test("PC browser sends a file and text", async () => { const r = await (await api(`/api/phones/${id}/send?name=a.bin&size=${big.length}`, { method: "POST", body: big })).json(); assert.equal(r.saved, "a.bin"); assert.equal(sha(fs.readFileSync(T + "/phone/Received/a.bin")), sha(big)); await api(`/api/phones/${id}/text`, { method: "POST", body: JSON.stringify({ text: "hi ✓" }) }); assert.deepEqual(phone.texts, ["hi ✓"]); });
test("the clipboard is the same on both, and the newest copy wins", { skip: process.platform !== "linux" }, async () => {
  const hour = () => Date.now() + 3600_000; // the phone's clock is an hour ahead
  const seen = () => phone.clips.map((c) => c.text); const set = (clipboard) => api("/api/settings", { method: "POST", body: JSON.stringify({ clipboard }) });
  assert.deepEqual(seen(), [], "what was there at the start stays on the PC");
  copyOnPc("one ✓"); await sl(1500); assert.deepEqual(seen(), ["one ✓"]);
  copyOnPc("password", "UTF8_STRING\nx-kde-passwordManagerHint"); await sl(1500); assert.deepEqual(seen(), ["one ✓"], "secrets stay");
  assert.equal((await rpc.request("clip", { text: "two", at: hour() })).copied, true); assert.equal(board(), "two"); await sl(1500); assert.deepEqual(seen(), ["one ✓"], "no echo");
  assert.equal((await rpc.request("clip", { text: "old", at: hour() - 60_000 })).copied, false); assert.equal(board(), "two");
  assert.equal((await rpc.request("clip", { text: "x".repeat(200_001), at: hour() })).copied, false);
  phone.close(); await sl(300); copyOnPc("while away"); await sl(1500); await phone.open(); rpc = await phone.link(); await sl(500); assert.equal(seen().at(-1), "while away"); assert.ok(Date.now() - phone.clips.at(-1).at > 500);
  await set(false); copyOnPc("private"); await sl(1500); assert.equal((await rpc.request("clip", { text: "three", at: hour() })).copied, false); assert.equal(board(), "private");
  await set(true); await sl(1300); assert.equal(seen().at(-1), "while away"); copyOnPc("last"); await sl(1500); assert.equal(seen().at(-1), "last");
});
test("screen stream starts and stops", { skip: process.platform !== "linux" }, async () => { let st = []; const j = rpc.request("screen", {}, { note: (r) => r.state && st.push(r.state) }); j.catch(() => {}); await sl(3500); assert.ok(phone.frames > 100, "packets " + phone.frames); rpc.cancel(j.id); await sl(700); const n = phone.frames; await sl(500); assert.equal(phone.frames, n); assert.ok(st.includes("streaming")); });
test("a removed phone is cut off", async () => { await api(`/api/phones/${id}`, { method: "DELETE" }); await sl(500); assert.ok(rpc.closed); await assert.rejects(phone.link(), /not paired/); phone.close(); });
