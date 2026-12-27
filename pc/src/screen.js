/** Live screen as H.264 in RTP packets. Linux asks the desktop (GStreamer), Windows uses ffmpeg. One viewer at a time. */
import dgram from "node:dgram";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const SCRIPT = path.join(path.dirname(fileURLToPath(import.meta.url)), "screencast.py");
const TEST = Boolean(process.env.PCLINK_SCREEN_TEST);
let current = null;

const viaFfmpeg = (port) => ["ffmpeg", ["-v", "error", "-f", "gdigrab", "-framerate", "30", "-i", "desktop", "-vf", "scale=1280:-2,format=yuv420p", "-c:v", "libx264", "-preset", "veryfast", "-tune", "zerolatency",
  "-profile:v", "baseline", "-b:v", "3500k", "-maxrate", "3500k", "-bufsize", "1000k", "-g", "45", "-bsf:v", "dump_extra", "-payload_type", "96", "-ssrc", "42", "-f", "rtp", `rtp://127.0.0.1:${port}?pkt_size=1180`]];

/** onState gets "asking", "streaming", "denied" or "stopped". */
export async function startScreen(onData, onState) {
  if (process.platform !== "linux" && process.platform !== "win32") throw Object.assign(new Error("Screen sharing works on Linux and Windows for now"), { user: true });
  current?.stop();
  const udp = dgram.createSocket("udp4");
  let last = "";
  const state = (s) => { if (s !== last) onState((last = s)); };
  const win = process.platform === "win32";
  udp.on("message", (p) => { if (win) { if (p.length < 12 || (p[1] >= 192 && p[1] <= 223)) return; state("streaming"); } onData(p); });
  await new Promise((ok, no) => { udp.once("error", no); udp.bind(0, "127.0.0.1", ok); });
  const port = udp.address().port;
  const [cmd, args] = win ? viaFfmpeg(port) : ["python3", [SCRIPT, String(port), ...(TEST ? ["--test"] : [])]];
  const child = spawn(cmd, args, { stdio: ["pipe", "ignore", "pipe"], windowsHide: true });
  child.stdin.on("error", () => {});
  child.stderr.on("data", (d) => {
    for (const line of String(d).split("\n")) {
      const w = line.trim();
      if (["asking", "streaming", "denied"].includes(w)) state(w);
      else if (w) console.error("[screen]", w);
    }
  });
  const end = () => { try { udp.close(); } catch {} if (current === me) current = null; if (last !== "denied") state("stopped"); };
  const me = { stop: () => { win ? child.kill() : child.stdin.end(); } };
  child.on("error", (e) => { console.error("[screen]", win ? "ffmpeg is needed for screen sharing:" : "", e.message); end(); });
  child.on("close", end);
  return (current = me);
}
