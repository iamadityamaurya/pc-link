/** Makes PC Link a normal program on this PC: it runs in the background, starts with the computer, and has an icon in the apps menu. */
import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { config, DIR, save, WINDOWS } from "./config.js";

const MAC = process.platform === "darwin";
const HOME = os.homedir();
const MAIN = path.join(path.dirname(fileURLToPath(import.meta.url)), "main.js");
const ICON = path.join(path.dirname(MAIN), "..", "ui", "icon.svg");
const LOG = path.join(DIR, "pc-link.log");
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
export const port = () => config.port || 8787;
const page = () => `http://localhost:${port()}/?key=${config.token}`;

/** Asks the control page something. Resolves to the status code, or 0 when nothing answers. */
const ask = (method, at) => new Promise((done) => {
  const r = http.request({ host: "127.0.0.1", port: port(), method, path: at, timeout: 3000, headers: { Host: `localhost:${port()}`, Origin: `http://localhost:${port()}`, Cookie: `pclink${port()}=${config.token}` } }, (res) => { res.resume(); done(res.statusCode); });
  r.on("error", () => done(0)).on("timeout", () => { r.destroy(); done(0); }).end();
});
/** Whether the PC Link with these settings is running. Only that one knows the key. */
export const running = async () => (await ask("GET", "/?key=" + config.token)) === 302;
const until = async (want, ms) => { for (const end = Date.now() + ms; Date.now() < end; await sleep(200)) if ((await running()) === want) return true; return false; };

export function browse(url) {
  const [c, a] = WINDOWS ? ["rundll32", ["url.dll,FileProtocolHandler", url]] : [MAC ? "open" : "xdg-open", [url]];
  spawn(c, a, { stdio: "ignore", detached: true }).on("error", () => {}).unref();
}
async function start() {
  if (await running()) return true;
  spawn(process.execPath, [MAIN, "background"], { cwd: HOME, detached: true, stdio: "ignore", windowsHide: true }).unref();
  return until(true, 20_000);
}
export async function open(show = true) {
  if (!(await start())) throw new Error(`PC Link did not start. See ${LOG}`);
  if (show) browse(page());
}
export async function stop() {
  if (!(await running())) return true;
  await ask("POST", "/api/quit");
  return until(false, 5000);
}

/** Keeps the program running, and starts it again after a crash. */
export async function background() {
  if (await running()) return;
  if (MAC) process.env.PATH = [process.env.PATH, "/opt/homebrew/bin", "/usr/local/bin"].join(":"); // programs started at login get a short list
  let child;
  for (const s of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(s, () => { child?.kill("SIGTERM"); setTimeout(() => process.exit(0), 500); });
  for (let wait = 1000; ; wait = Math.min(wait * 2, 60_000)) {
    const log = fs.openSync(LOG, "w", 0o600);
    const from = Date.now();
    child = spawn(process.execPath, [MAIN, "--no-open"], { cwd: HOME, stdio: ["ignore", log, log], windowsHide: true });
    const code = await new Promise((done) => child.on("exit", done).on("error", () => done(1)));
    fs.closeSync(log);
    if (code === 0 || await running()) return;
    if (Date.now() - from > 60_000) wait = 1000;
    await sleep(wait);
  }
}

const free = (n) => new Promise((done) => { const s = net.createServer(); s.once("error", () => done(false)); s.listen(n, "127.0.0.1", () => s.close(() => done(true))); });
const xml = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const write = (f, text, mode) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text, { mode }); };
const powershell = (script, env) => { const r = spawnSync("powershell", ["-NoProfile", "-NonInteractive", "-Command", "$ErrorActionPreference='Stop';" + script], { env: { ...process.env, ...env }, encoding: "utf8", windowsHide: true }); if (r.status !== 0) throw new Error("Windows refused the shortcut: " + (r.stderr || r.error?.message)); };

const xdg = (name, back) => process.env[name] || path.join(HOME, back);
/** The two entries of this system: the icon in the apps menu, and the start with the computer. */
const PLACES = WINDOWS ? ["Programs\\PC Link.lnk", "Programs\\Startup\\PC Link.lnk"].map((f) => path.join(process.env.APPDATA || HOME, "Microsoft\\Windows\\Start Menu", f))
  : MAC ? [path.join(HOME, "Applications/PC Link.app"), path.join(HOME, "Library/LaunchAgents/dev.pclink.plist")]
  : [path.join(xdg("XDG_DATA_HOME", ".local/share"), "applications/pc-link.desktop"), path.join(xdg("XDG_CONFIG_HOME", ".config"), "autostart/pc-link.desktop")];

function addEntries() {
  const [menu, login] = PLACES;
  if (WINDOWS) {
    // conhost --headless runs a terminal program without a window
    for (const [file, cmd] of [[menu, "open"], [login, "background"]]) {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      powershell("$l=(New-Object -ComObject WScript.Shell).CreateShortcut($env:PL_FILE);$l.TargetPath=\"$env:SystemRoot\\System32\\conhost.exe\";$l.Arguments=$env:PL_ARGS;$l.WindowStyle=7;$l.Description='Your phone and this PC, linked';$l.Save()", { PL_FILE: file, PL_ARGS: `--headless "${process.execPath}" "${MAIN}" ${cmd}` });
    }
  } else if (MAC) {
    const sh = (s) => `'${s.replace(/'/g, `'\\''`)}'`;
    write(path.join(menu, "Contents/Info.plist"), `<?xml version="1.0" encoding="UTF-8"?>\n<plist version="1.0"><dict><key>CFBundleName</key><string>PC Link</string><key>CFBundleIdentifier</key><string>dev.pclink.open</string><key>CFBundleExecutable</key><string>pc-link</string><key>CFBundlePackageType</key><string>APPL</string><key>LSUIElement</key><true/></dict></plist>\n`);
    write(path.join(menu, "Contents/MacOS/pc-link"), `#!/bin/sh\nexec ${sh(process.execPath)} ${sh(MAIN)} open\n`, 0o755);
    write(login, `<?xml version="1.0" encoding="UTF-8"?>\n<plist version="1.0"><dict><key>Label</key><string>dev.pclink</string><key>ProgramArguments</key><array>${[process.execPath, MAIN, "background"].map((s) => `<string>${xml(s)}</string>`).join("")}</array><key>RunAtLoad</key><true/></dict></plist>\n`);
  } else {
    const q = (s) => `"${s.replace(/([\\"`$])/g, "\\$1").replace(/\\/g, "\\\\").replace(/%/g, "%%")}"`;
    const entry = (cmd, more) => `[Desktop Entry]\nType=Application\nName=PC Link\nComment=Your phone and this PC, linked\nExec=${q(process.execPath)} ${q(MAIN)} ${cmd}\nIcon=${ICON}\nTerminal=false\n${more}`;
    write(menu, entry("open", `Categories=Network;FileTransfer;\nActions=stop;\n\n[Desktop Action stop]\nName=Stop PC Link\nExec=${q(process.execPath)} ${q(MAIN)} stop\n`));
    write(login, entry("background", "NoDisplay=true\n"));
  }
}
/** What a Linux PC lacks for the clipboard and for small pictures of files. */
function lacks() {
  if (WINDOWS || MAC) return;
  const has = (c) => (process.env.PATH || "").split(":").some((d) => d && fs.existsSync(path.join(d, c)));
  const wayland = process.env.WAYLAND_DISPLAY && !/gnome/i.test(process.env.XDG_CURRENT_DESKTOP || "");
  const need = [...(wayland ? (has("wl-copy") ? [] : ["wl-clipboard"]) : has("xclip") ? [] : ["xclip"]), ...(has("ffmpeg") ? [] : ["ffmpeg"])];
  const how = [["apt-get", "sudo apt install"], ["dnf", "sudo dnf install"], ["pacman", "sudo pacman -S"], ["zypper", "sudo zypper install"]].find(([c]) => has(c))?.[1];
  if (need.length) return { need, how: how ? `${how} ${need.join(" ")}` : `install ${need.join(" and ")}` };
}

export async function setup(show) {
  if (!(await stop())) throw new Error("An older PC Link is running. Close it (Ctrl+C in its terminal) and run this again.");
  if (!(await free(port()))) {
    let n = 8787;
    while (!(await free(n))) if (++n > 8887) throw new Error("No free port for the PC Link page.");
    config.port = n;
  }
  save();
  addEntries();
  await open(show);
  const l = lacks();
  if (l) console.log(`\n  For the shared clipboard and file previews, also run:\n\n    ${l.how}\n`);
}
/** Takes away what setup made. Paired phones and settings stay. */
export async function remove() {
  await stop();
  for (const f of PLACES) fs.rmSync(f, { recursive: true, force: true });
}
