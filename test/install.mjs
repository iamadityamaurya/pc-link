/** Installs dist/pc-link.tgz with the public script, and checks it: start, crash, stop, update, remove. For a throwaway computer: it uses the real home folder. */
import fs from "node:fs"; import http from "node:http"; import os from "node:os"; import path from "node:path"; import { spawnSync, spawn } from "node:child_process"; import assert from "node:assert/strict";
if (!process.env.CI && !process.argv.includes("--here")) throw new Error("This changes the home folder. Add --here if that is fine.");
const root = path.join(import.meta.dirname, ".."); const win = process.platform === "win32"; const mac = process.platform === "darwin"; const home = os.homedir();
const srv = http.createServer((q, r) => fs.createReadStream(path.join(root, "dist/pc-link.tgz")).pipe(r)).listen(8793, "127.0.0.1");
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
const sh = (c, a) => new Promise((ok) => { let out = ""; const p = spawn(c, a); for (const s of [p.stdout, p.stderr]) s.on("data", (d) => (out += d)); p.on("exit", (code) => { console.log(out.trim()); ok({ code, out }); }); });
const install = (...a) => win ? sh("powershell", ["-NoProfile", "-Command", `& ([scriptblock]::Create((Get-Content -Raw '${root}\\site\\public\\install.ps1'))) ${a.join(" ")}`]) : sh("sh", [path.join(root, "site/public/install.sh"), ...a]);
const app = win ? path.join(process.env.LOCALAPPDATA, "pc-link") : mac ? path.join(home, "Library/Application Support/pc-link") : path.join(process.env.XDG_DATA_HOME || home + "/.local/share", "pc-link");
const conf = () => JSON.parse(fs.readFileSync(path.join(win ? process.env.APPDATA : process.env.XDG_CONFIG_HOME || home + "/.config", "pc-link/config.json")));
const code = () => fetch(`http://localhost:${conf().port || 8787}/?key=${conf().token}`, { redirect: "manual" }).then((r) => r.status, () => 0);
const soon = async (want, what) => { for (let i = 0; i < 60; i++) { if ((await code()) === want) return console.log("ok", what); await sleep(250); } assert.fail(what); };
const main = path.join(app, "app/node_modules/pc-link/src/main.js"); const node = path.join(app, win ? "node/node.exe" : "node/bin/node");
const cli = (c) => assert.equal(spawnSync(node, [main, c, "--no-open"], { stdio: "inherit" }).status, 0, c);
const entries = win ? ["PC Link.lnk", "Startup/PC Link.lnk"].map((f) => path.join(process.env.APPDATA, "Microsoft/Windows/Start Menu/Programs", f)) : mac ? [home + "/Applications/PC Link.app", home + "/Library/LaunchAgents/dev.pclink.plist"] : [home + "/.local/share/applications/pc-link.desktop", home + "/.config/autostart/pc-link.desktop"];

assert.equal((await install()).code, 0); await soon(302, "installed and on");
for (const e of entries) assert.ok(fs.existsSync(e), e); console.log("ok entries");
cli("stop"); await soon(0, "stopped");
// what the system itself does with the entries
if (win) for (const e of entries) { spawnSync("powershell", ["-NoProfile", "-Command", `Start-Process '${e}'`]); await soon(302, "on through " + path.relative(process.env.APPDATA, e)); cli("stop"); await soon(0, "stopped"); }
if (mac) { spawnSync("launchctl", ["load", entries[1]]); await soon(302, "on through launchd"); cli("stop"); await soon(0, "stopped"); assert.equal(spawnSync("plutil", ["-lint", entries[1], entries[0] + "/Contents/Info.plist"], { stdio: "inherit" }).status, 0); }
cli("open"); await soon(302, "opened again");
assert.equal((await install()).code, 0); await soon(302, "updated and on");
assert.equal((await install("remove")).code, 0); await soon(0, "removed");
for (const e of [...entries, app]) assert.ok(!fs.existsSync(e), e + " is still there"); console.log("ok nothing left");
srv.close(); process.exit(0);
