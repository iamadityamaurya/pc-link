/** A stand-in phone for tests: speaks the same protocol as the app, serves a folder of test files. */
import fs from "node:fs"; import path from "node:path"; import WebSocket from "ws"; import * as rtc from "node-datachannel";
import { Rpc, receiveInto, readPairLink, newBoxKeys, seal, open, randomId } from "@pc-link/core";
export class TestPhone {
  constructor(link, { dir, keys = newBoxKeys(), name = "Test phone" } = {}) { this.at = readPairLink(link); this.keys = keys; this.name = name; this.dir = dir; this.texts = []; this.clips = []; this.frames = 0; }
  open() { return new Promise((ok, no) => { const ws = this.ws = new WebSocket(`${this.at.server.replace(/^http/, "ws")}/v1/phone/${this.at.room}`); ws.on("error", no); ws.on("message", (d) => { const m = JSON.parse(d); if (m.t === "welcome") ok(m); if (m.t === "msg") this.onMsg?.(open(m.d, this.at.key, this.keys.secret)); }); }); }
  say(v) { this.ws.send(JSON.stringify({ t: "msg", k: this.keys.pub, d: seal(v, this.at.key, this.keys.secret) })); }
  pair(secret = this.at.secret) { return new Promise((ok) => { this.onMsg = ok; this.say({ type: "pair", secret, name: this.name }); }); }
  link() {
    return new Promise((ok, no) => {
      const sid = randomId(12); let pc, pid; const t = setTimeout(() => no(new Error("no link")), 15000);
      this.onMsg = (m) => {
        if (m?.type === "refused") return no(new Error(m.why));
        if (!m || m.sid !== sid) return;
        if (m.type === "offer") {
          pid = m.pid; pc = this.pc = new rtc.PeerConnection("t", { iceServers: [], maxMessageSize: 262144 });
          pc.onLocalDescription((sdp, type) => this.say({ type, sdp, sid, pid })); pc.onLocalCandidate((candidate, mid) => this.say({ type: "candidate", candidate, mid, sid, pid }));
          pc.onTrack((tr) => { this.track = tr; tr.onMessage(() => this.frames++); });
          pc.onDataChannel((dc) => {
            dc.setBufferedAmountLowThreshold(512 * 1024);
            const rpc = this.rpc = new Rpc({ send: (x) => (typeof x === "string" ? dc.sendMessage(x) : dc.sendMessageBinary(x)), buffered: () => (dc.isOpen() ? dc.bufferedAmount() : 0) }, this.handlers());
            dc.onBufferedAmountLow(() => rpc.drained()); dc.onMessage((x) => rpc.receive(typeof x === "string" ? x : new Uint8Array(x.buffer ?? x, x.byteOffset ?? 0, x.byteLength))); dc.onClosed(() => rpc.close());
            clearTimeout(t); ok(rpc);
          });
          pc.setRemoteDescription(m.sdp, "offer");
        } else if (m.type === "candidate" && m.pid === pid) pc.addRemoteCandidate(m.candidate, m.mid);
      };
      this.say({ type: "hello", sid });
    });
  }
  handlers() {
    const real = (p) => path.join(this.dir, p); const kind = (n) => (/jpg|png/.test(n) ? "image" : /mp4/.test(n) ? "video" : "file");
    const item = (d, n) => { const s = fs.statSync(path.join(d, n)); return s.isDirectory() ? { name: n, dir: true, time: s.mtimeMs } : { name: n, size: s.size, time: s.mtimeMs, kind: kind(n) }; };
    return {
      hi: () => ({ now: Date.now() + 3600_000, model: this.name, battery: 72 }),
      list: async ({ path: p }, { json }) => void (await json(fs.readdirSync(real(p)).map((n) => item(real(p), n)))),
      recent: async (_, { json }) => void (await json(fs.readdirSync(real("/Camera")).filter((n) => !n.endsWith(".thumb")).map((n) => ({ ...item(real("/Camera"), n), path: "/Camera/" + n })))),
      info: ({ path: p }) => ({ ...item(path.dirname(real(p)), path.basename(p)) }),
      thumb: async ({ path: p }, { send }) => void (await send(fs.readFileSync(real(p).replace(/\.mp4$/, ".thumb").replace(/^(.*)\/Camera\/(.*)$/, "$1/Camera/$2")))),
      read: async ({ path: p, offset, length }, { send }) => { const h = fs.openSync(real(p)); const b = Buffer.alloc(length); const n = fs.readSync(h, b, 0, length, offset); fs.closeSync(h); await send(b.subarray(0, n)); },
      write: async ({ name, size }, ctx) => { fs.mkdirSync(this.dir + "/Received", { recursive: true }); const h = fs.openSync(this.dir + "/Received/" + name, "w"); await receiveInto({ write: (b, at) => fs.writeSync(h, b, 0, b.length, at) }, size, 0, ctx); fs.closeSync(h); return { saved: name }; },
      clip: ({ text, at }) => { this.clips.push({ text, at }); return { copied: true }; },
      text: ({ text }) => { this.texts.push(text); return { copied: true }; },
    };
  }
  close() { this.pc?.close(); this.ws?.close(); }
}
