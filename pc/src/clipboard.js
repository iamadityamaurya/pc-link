/** This PC's clipboard: puts text on it, and tells when its owner copies something. */
import { spawn } from "node:child_process";

const WAYLAND = Boolean(process.env.WAYLAND_DISPLAY);
const X11 = Boolean(process.env.DISPLAY);
const SECRET = /x-kde-passwordManagerHint/i; // password managers mark their copies with this
let how = ""; // what reads the clipboard: "wl", "x11", "windows", or nothing

const WRITE = {
  windows: ["powershell", ["-NoProfile", "-Command", "[Console]::InputEncoding=[Text.Encoding]::UTF8; Set-Clipboard -Value ([Console]::In.ReadToEnd())"]],
  mac: ["pbcopy", []],
  wl: ["wl-copy", []],
  x11: ["xclip", ["-selection", "clipboard"]],
  xsel: ["xsel", ["-ib"]],
};
// On GNOME, wl-copy has to take the focus for a moment and xclip does not, so wl-copy comes first only where it can also watch.
const writers = () => process.platform === "win32" ? [WRITE.windows] : process.platform === "darwin" ? [WRITE.mac]
  : how === "wl" ? [WRITE.wl, WRITE.x11, WRITE.xsel] : [...(X11 ? [WRITE.x11, WRITE.xsel] : []), WRITE.wl];

export async function copy(text) {
  for (const [cmd, args] of writers()) {
    const ok = await new Promise((done) => {
      const c = spawn(cmd, args, { stdio: ["pipe", "ignore", "ignore"], windowsHide: true });
      c.on("error", () => done(false));
      c.stdin.on("error", () => {});
      c.on("exit", (code) => done(code === 0));
      setTimeout(() => done(true), 1500);
      c.stdin.end(text);
    });
    if (ok) return true;
  }
  return false;
}

/** Output of a short command. `missing` when it is not installed. */
const run = (cmd, args) => new Promise((done) => {
  const parts = [];
  const c = spawn(cmd, args, { stdio: ["ignore", "pipe", "ignore"], timeout: 2000 });
  c.on("error", () => done({ missing: true }));
  c.stdout.on("data", (b) => parts.push(b));
  c.on("close", (code) => done({ ok: code === 0, text: Buffer.concat(parts).toString("utf8") }));
});
const READ = {
  wl: { text: ["wl-paste", ["-n", "-t", "text"]], types: ["wl-paste", ["-l"]] },
  x11: { text: ["xclip", ["-o", "-selection", "clipboard", "-t", "UTF8_STRING"]], types: ["xclip", ["-o", "-selection", "clipboard", "-t", "TARGETS"]] },
};

/** Calls `on(text)` each time the owner copies text. What is there at the start, and copies marked as secret, are left out. Resolves to false where this PC cannot do it. */
export async function watch(on) {
  if (process.platform === "win32") return watchWindows(on);
  if (process.platform === "darwin") return false;
  let last;
  const look = async () => {
    const r = await run(...READ[how].text);
    if (!r.ok || !r.text) { last ??= ""; return !r.missing; } // empty, or something that is not text
    if (r.text === last) return true;
    const first = last === undefined;
    last = r.text;
    if (!first && !SECRET.test((await run(...READ[how].types)).text || "")) on(r.text);
    return true;
  };
  if (WAYLAND && await watchWayland(() => how && look())) { how = "wl"; return look(); }
  if (!X11) return false;
  how = "x11";
  if (!(await look())) { how = ""; return false; }
  const again = () => setTimeout(async () => { await look(); again(); }, 1000).unref();
  again();
  return true;
}
/** KDE, Sway and others report every change. GNOME does not, and wl-paste then stops at once. */
const watchWayland = (changed) => new Promise((done) => {
  const c = spawn("wl-paste", ["--watch", "echo"], { stdio: ["ignore", "pipe", "ignore"] });
  c.on("error", () => done(false));
  c.on("exit", () => done(false));
  c.stdout.on("data", changed);
  process.on("exit", () => c.kill());
  setTimeout(() => done(true), 1000);
});
const WINDOWS = `
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Windows.Forms
Add-Type -Namespace PcLink -Name Clip -MemberDefinition '[DllImport("user32.dll")] public static extern uint GetClipboardSequenceNumber();'
$parent=[Diagnostics.Process]::GetProcessById(${process.pid})
$n=[PcLink.Clip]::GetClipboardSequenceNumber()
[Console]::Out.WriteLine('ready')
while(-not $parent.HasExited){
  Start-Sleep -Milliseconds 500
  $now=[PcLink.Clip]::GetClipboardSequenceNumber()
  if($now -eq $n){continue}
  try{
    $d=[Windows.Forms.Clipboard]::GetDataObject()
    $secret=$d.GetDataPresent('ExcludeClipboardContentFromMonitorProcessing') -or $d.GetDataPresent('CanIncludeInClipboardHistory')
    if(-not $secret -and [Windows.Forms.Clipboard]::ContainsText()){
      [Console]::Out.WriteLine([Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes([Windows.Forms.Clipboard]::GetText())))
    }
    $n=$now
  }catch{}
}`;
const watchWindows = (on) => new Promise((done) => {
  const c = spawn("powershell", ["-NoProfile", "-STA", "-EncodedCommand", Buffer.from(WINDOWS, "utf16le").toString("base64")], { stdio: ["ignore", "pipe", "ignore"], windowsHide: true });
  let rest = "";
  c.on("error", () => done(false));
  c.on("exit", () => done(false));
  c.stdout.on("data", (b) => {
    const lines = (rest + b).split(/\r?\n/);
    rest = lines.pop();
    for (const l of lines) if (l === "ready") { how = "windows"; done(true); } else if (l) on(Buffer.from(l, "base64").toString("utf8"));
  });
});
