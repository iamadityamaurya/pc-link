/** Pictures of the phone screens from the browser preview. node test/phone-shots.mjs <exported web folder> <picture dir> */
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import { spawn } from "node:child_process"; import WebSocket from "ws";
const [DIR, OUT] = process.argv.slice(2), SCALE = Number(process.env.SCALE ?? 1); const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const srv = http.createServer((q, r) => { let f = path.join(DIR, decodeURIComponent(q.url.split("?")[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = DIR + "/index.html"; r.writeHead(200, { "Content-Type": { ".js": "text/javascript", ".html": "text/html", ".ttf": "font/ttf" }[path.extname(f)] ?? "application/octet-stream" }); fs.createReadStream(f).pipe(r); }).listen(8790 + 5);
const ch = spawn("google-chrome", ["--headless=new", "--remote-debugging-port=9379", `--user-data-dir=${DIR}-chrome`, "--no-first-run", "about:blank"], { stdio: "ignore" });
let tabs; for (let i = 0; i < 40 && !tabs; i++) { await sl(250); tabs = await fetch("http://127.0.0.1:9379/json").then((r) => r.json()).catch(() => null); }
const ws = new WebSocket(tabs.find((t) => t.type === "page").webSocketDebuggerUrl); await new Promise((r) => ws.on("open", r));
let n = 0; const w = new Map(); ws.on("message", (d) => { const m = JSON.parse(d); if (m.id) w.get(m.id)(m); if (m.method === "Runtime.exceptionThrown") console.log("PAGE ERROR", m.params.exceptionDetails.exception?.description?.slice(0, 300)); if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") console.log("CONSOLE", String(m.params.args[0]?.value).slice(0, 200)); });
const cdp = (method, params = {}) => new Promise((r) => { w.set(++n, r); ws.send(JSON.stringify({ id: n, method, params })); });
const ev = (e) => cdp("Runtime.evaluate", { expression: e, awaitPromise: true });
const tap = (t) => ev(`[...document.querySelectorAll('[role=tab],[role=button],[aria-label]')].find(b=>(b.getAttribute('aria-label')||b.textContent).startsWith(${JSON.stringify(t)})).click()`);
await cdp("Page.enable"); await cdp("Runtime.enable");
const go = async (name, q, taps = [], dark = false, [width, height] = [390, 844]) => {
  await cdp("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: SCALE, mobile: true }); await cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: dark ? "dark" : "light" }] });
  await cdp("Page.navigate", { url: "http://localhost:8795/" + q }); await sl(1100); for (const t of taps) { await tap(t); await sl(450); }
  fs.writeFileSync(`${OUT}/p-${name}.png`, Buffer.from((await cdp("Page.captureScreenshot")).result.data, "base64"));
};
await go("1-pair", "?link=unpaired"); await go("0-top", ""); await go("2-files", "", ["College"]); await go("14-search", "", ["College", "Search"]); await go("15-document", "", ["College", "DOCX"]); await go("16-share-end", "?busy", ["Share", "Unlink"]); await go("17-paste", "?link=unpaired", ["Paste"]); await go("3-photos", "", ["Photos"]); await go("4-share", "?busy", ["Share"]); await go("5-screen", "", ["Screen", "Watch"]); await go("6-failed", "?link=failed", [], true); await go("7-share-dark", "?busy", ["Share"], true); await go("8-viewer", "", ["Photos", "IMG_200"]); await go("10-how", "?how", ["Share", "Android blocks"]); await go("11-how-small", "?how", ["Share", "Android blocks"], true, [360, 640]); await go("12-how-first", "", ["Share", "Send my copies"]); await go("13-how-on", "", ["Share", "Send my copies", "Open settings"]); await go("9-wide", "", ["Screen", "Watch"], true, [844, 390]);
ch.kill(); srv.close(); process.exit();
