#!/usr/bin/env node
import { parseArgs } from "node:util";
import QRCode from "qrcode";

const HELP = `
PC Link: your phone and this PC, linked directly.

  pc-link                 start, and open the control page
  pc-link --pair          also show a pairing code here in the terminal
  pc-link share <folder>  let paired phones open a folder

  pc-link setup           run in the background, start with the computer, add an icon to the apps menu
  pc-link open            open the control page, and start PC Link if needed
  pc-link stop            stop it
  pc-link remove          undo setup; paired phones and settings stay

  --port <n>       control page port (8787)
  --server <url>   connection server to use from now on
  --no-open        do not open the browser
`;
const { values: o, positionals: [cmd, arg] } = parseArgs({ allowPositionals: true, options: { port: { type: "string" }, server: { type: "string" }, "no-open": { type: "boolean" }, pair: { type: "boolean" }, help: { type: "boolean", short: "h" } } });
if (o.help) { console.log(HELP); process.exit(0); }

const { config, save } = await import("./config.js");
if (process.platform === "win32") delete process.env.PSModulePath; // set by a newer PowerShell, it breaks the built-in one that PC Link uses
if (o.server) {
  if (!/^https:\/\/[^/\s]+$|^http:\/\/(localhost|127\.0\.0\.1|10\.[\d.]+|192\.168\.[\d.]+|172\.[\d.]+)(:\d+)?$/.test(o.server)) { console.error("The server must be an https address without a path."); process.exit(1); }
  config.server = o.server; save();
}
const app = await import("./setup.js");
if (["setup", "open", "stop", "remove", "background"].includes(cmd)) {
  try { await (cmd === "setup" || cmd === "open" ? app[cmd](!o["no-open"]) : app[cmd]()); } catch (e) { console.error(e.message); process.exit(1); }
  process.exit(0);
}
const files = await import("./files.js");
if (cmd === "share") {
  try { files.share(arg || "."); } catch (e) { console.error(e.message); process.exit(1); }
  console.log("Shared folders:\n  " + config.folders.join("\n  ") + "\nRestart PC Link if it is running."); process.exit(0);
}
if (cmd) { console.log(HELP); process.exit(1); }

const link = await import("./link.js");
const { serve } = await import("./http.js");
const port = Number(o.port ?? app.port());
try { await serve(port); } catch (e) { console.error(e.code === "EADDRINUSE" ? `Port ${port} is in use. Is PC Link already running? Otherwise try --port ${port + 1}` : e.message); process.exit(1); }
files.cleanParts().catch(() => {});
link.connect();
link.startClipboard();

const page = `http://localhost:${port}/?key=${config.token}`;
console.log(`\n  PC Link is on.\n\n  Control page   ${page}\n  Stop           Ctrl+C\n`);
if (o.pair) {
  const p = link.startPairing();
  console.log(await QRCode.toString(p.link, { type: "terminal", small: true, errorCorrectionLevel: "L" }), `\n  Scan this in the PC Link app within 5 minutes, or paste:\n  ${p.link}\n`);
}
let was = "";
link.events.on("change", () => {
  if (link.status.server === "connecting") return;
  const now = link.status.server + "|" + config.phones.filter((p) => link.phones.has(p.id)).map((p) => p.name).join(", ");
  if (now === was) return;
  was = now;
  const [server, names] = now.split("|");
  console.log(`  ${new Date().toLocaleTimeString()}  ${server === "online" ? "Reachable" : "Cannot reach the connection server, trying again"}${names ? ", linked with " + names : ""}`);
});
if (!o["no-open"]) {
  app.browse(page);
}
const quit = () => { link.shutdown(); setTimeout(() => process.exit(0), 300); };
for (const s of ["SIGINT", "SIGTERM"]) process.on(s, quit);
link.events.on("quit", quit);
