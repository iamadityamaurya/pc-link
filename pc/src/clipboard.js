/** Puts text on this PC's clipboard when a tool for it exists. The control page shows the text either way. */
import { spawn } from "node:child_process";
const TOOLS = process.platform === "win32" ? [["powershell", ["-NoProfile", "-Command", "[Console]::InputEncoding=[Text.Encoding]::UTF8; Set-Clipboard -Value ([Console]::In.ReadToEnd())"]]]
  : process.platform === "darwin" ? [["pbcopy", []]] : [["wl-copy", []], ["xclip", ["-selection", "clipboard"]], ["xsel", ["-ib"]]];
export async function copy(text) {
  for (const [cmd, args] of TOOLS) {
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
