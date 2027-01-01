/** Runs everything with a simulated phone and takes pictures of the control page. node test/shots.mjs <data dir> <picture dir> */
import { spawn } from "node:child_process"; import fs from "node:fs"; import WebSocket from "ws"; import { TestPhone } from "./phone.mjs"; import { sendFile } from "@pc-link/core";
const [D, OUT] = process.argv.slice(2); const sl = (ms) => new Promise((r) => setTimeout(r, ms)); const kids = [];
const run = (c, a, o = {}) => { const k = spawn(c, a, { stdio: "ignore", detached: true, ...o }); kids.push(k); return k; };
const cwd = new URL("..", import.meta.url).pathname;
/** Lists visible texts with less contrast to their background than 4.5 to 1, the usual limit for small text. */
const FAINT = `const cv=document.createElement("canvas").getContext("2d",{willReadFrequently:true});
const rgb=(c)=>{cv.clearRect(0,0,1,1);cv.fillStyle=c;cv.fillRect(0,0,1,1);const d=cv.getImageData(0,0,1,1).data;return [d[0],d[1],d[2],d[3]/255]};
const over=(a,b)=>[0,1,2].map(i=>a[i]*a[3]+b[i]*(1-a[3])).concat(1);
const lum=(c)=>{const [r,g,b]=c.map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*r+.7152*g+.0722*b};
const out=[];for(const e of document.querySelectorAll("body *")){const t=[...e.childNodes].filter(n=>n.nodeType===3&&n.textContent.trim()).map(n=>n.textContent.trim()).join(" ");if(!t||!e.checkVisibility({opacityProperty:true,visibilityProperty:true})||e.closest(":disabled,svg,script,style"))continue;
const layers=[];for(let p=e;p;p=p.parentElement){const c=rgb(getComputedStyle(p).backgroundColor);if(c[3])layers.push(c);if(c[3]===1)break}let bg=[255,255,255,1];for(const l of layers.reverse())bg=over(l,bg);
const a=lum(over(rgb(getComputedStyle(e).color),bg)),b=lum(bg),r=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);if(r<4.5)out.push(t.slice(0,30)+" "+r.toFixed(1))}return out.join(" | ")||"none"`;
try {
  run("npx", ["wrangler", "dev", "--port", "8799", "--local"], { cwd: cwd + "signal", env: { ...process.env, WRANGLER_SEND_METRICS: "false", CI: "1" } });
  for (let i = 0; i < 100; i++) { if ((await fetch("http://localhost:8799").catch(() => 0)).ok) break; await sl(200); }
  run("node", ["pc/src/main.js", "--no-open", "--port", "8788"], { cwd, env: { ...process.env, PCLINK_HOME: D + "/home", PCLINK_SERVER: "http://localhost:8799" } });
  for (let i = 0; i < 50 && !fs.existsSync(D + "/home/config.json"); i++) await sl(100); await sl(1200);
  const c = JSON.parse(fs.readFileSync(D + "/home/config.json"));
  run("google-chrome", ["--headless=new", "--remote-debugging-port=9378", `--user-data-dir=${D}/chrome`, "--no-first-run", "--window-size=1360,860", "about:blank"]);
  let tabs; for (let i = 0; i < 40 && !tabs; i++) { await sl(250); tabs = await fetch("http://127.0.0.1:9378/json").then((r) => r.json()).catch(() => null); }
  const ws = new WebSocket(tabs.find((t) => t.type === "page").webSocketDebuggerUrl); await new Promise((r) => ws.on("open", r));
  let n = 0; const w = new Map(); ws.on("message", (d) => { const m = JSON.parse(d); if (m.id) w.get(m.id)(m); if (m.method === "Runtime.exceptionThrown") console.log("PAGE ERROR", m.params.exceptionDetails.exception?.description); if (m.method === "Log.entryAdded" && m.params.entry.level === "error") console.log("LOG", m.params.entry.text, m.params.entry.url); });
  const cdp = (method, params = {}) => new Promise((r) => { w.set(++n, r); ws.send(JSON.stringify({ id: n, method, params })); });
  const ev = async (e) => (await cdp("Runtime.evaluate", { expression: `(async()=>{${e}})()`, awaitPromise: true, returnByValue: true })).result.result.value;
  const shot = async (name) => fs.writeFileSync(`${OUT}/${name}.png`, Buffer.from((await cdp("Page.captureScreenshot")).result.data, "base64"));
  const click = (t) => ev(`[...document.querySelectorAll("button")].find(b=>(b.getAttribute("aria-label")||b.textContent).trim().startsWith(${JSON.stringify(t)})).click()`);
  for (const x of ["Page", "Runtime", "Log"]) await cdp(x + ".enable");
  const size = (width, height, mobile = false) => cdp("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile });
  await size(1360, 860); await cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "light" }] });
  await cdp("Page.navigate", { url: `http://localhost:8788/?key=${c.token}` }); await sl(1800); await shot("1-pair");
  await click("Copy code"); const link = (await (await fetch("http://localhost:8788/api/pair", { method: "POST", headers: { Cookie: "pclink8788=" + c.token, Origin: "http://localhost:8788" } })).json()).link;
  const phone = new TestPhone(link, { dir: D + "/phone", name: "Galaxy S23" }); await phone.open(); await phone.pair(); const rpc = await phone.link(); await sl(600);
  await fetch("http://localhost:8788/api/folders", { method: "POST", headers: { Cookie: "pclink8788=" + c.token, Origin: "http://localhost:8788" }, body: JSON.stringify({ path: D + "/share" }) });
  await fetch("http://localhost:8788/api/settings", { method: "POST", headers: { Cookie: "pclink8788=" + c.token, Origin: "http://localhost:8788" }, body: JSON.stringify({ receive: D + "/got" }) });
  await rpc.request("text", { text: "https://example.com/an-article-from-the-phone" }); await sendFile(rpc, { name: "holiday.zip", size: 2_000_000 }, async (a, b) => Buffer.alloc(b));
  sendFile(rpc, { name: "lecture-recording.mp4", size: 90_000_000 }, async (a, b) => { await sl(60); return Buffer.alloc(b); }).catch(() => {});
  // the same phone, paired a second time, and not here now
  const again = (await (await fetch("http://localhost:8788/api/pair", { method: "POST", headers: { Cookie: "pclink8788=" + c.token, Origin: "http://localhost:8788" } })).json()).link;
  const old = new TestPhone(again, { dir: D + "/phone", name: "Galaxy S23" }); await old.open(); await old.pair(); old.close();
  const faint = async (at) => console.log("hard to read,", at + ":", await ev(FAINT));
  await sl(1500); await shot("2-recent"); await faint("light");
  await click("Phone:"); await sl(300); await shot("8-menu"); await faint("menu"); await ev(`document.querySelector("#phones").hidePopover()`);
  await click("Remove"); await sl(300); await shot("9-remove"); await faint("remove"); await click("Keep"); await click("Folders"); await sl(400); await click("Documents"); await sl(500); await shot("3-files");
  for (const [n, f] of [["11-pdf", "Report.pdf"], ["12-text", "Notes.txt"], ["13-document", "Report.docx"]]) { await ev(`[...document.querySelectorAll(".rows button")].find(b=>b.textContent.includes("${f}"))?.click()`); await sl(1800); await shot(n); await faint(f); await ev(`document.querySelector("dialog").close()`); await sl(200); }
  await click("Photos"); await sl(700); await ev(`document.querySelector(".grid button:has(em)").click()`); await sl(1500);
  console.log("video:", await ev(`const v=document.querySelector("video"); v.currentTime=20; await new Promise(r=>{v.onseeked=r;setTimeout(r,4000)}); return JSON.stringify({t:v.currentTime,w:v.videoWidth,err:v.error?.message})`)); await shot("4-video");
  await ev(`document.querySelector("dialog").close()`); await click("Share a folder"); await sl(500); await shot("5-share"); await ev(`document.querySelector("dialog").close()`);
  await cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "dark" }] }); await sl(300); await shot("6-dark"); await faint("dark"); await click("Phone:"); await sl(300); await shot("10-menu-dark"); await faint("menu, dark");
  await ev(`document.querySelector("#phones").hidePopover()`); await size(400, 860, true); await sl(400); await shot("7-narrow"); console.log("overflow:", await ev("return document.documentElement.scrollWidth>innerWidth"));
  phone.close();
} finally { for (const k of kids) try { process.kill(-k.pid); } catch {} setTimeout(() => process.exit(), 300); }
