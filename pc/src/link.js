/** Keeps this PC reachable through the connection server, and holds one direct link per paired phone. */
import { EventEmitter } from "node:events";
import WebSocket from "ws";
import * as rtc from "node-datachannel";
import { Rpc, receiveInto, roomOf, signClaim, seal, open, randomId, sameSecret, pairLink, clipFits } from "@pc-link/core";
import { config, save } from "./config.js";
import * as files from "./files.js";
import { startScreen } from "./screen.js";
import { copy, watch } from "./clipboard.js";

export const events = new EventEmitter();
export const phones = new Map(); // id -> Phone, only those with a live link
export const status = { server: "connecting" };
export const texts = []; // latest texts sent by phones
const room = roomOf(config.sign.pub);
const changed = () => events.emit("change");
const isPrivate = (a) => /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|127\.|::1$|fe80:|f[cd][0-9a-f]{2}:)/i.test(a || "");
/** Two internet (IPv6) addresses of one home or hotspot: the first half is the same. */
export const sameNet = (a, b) => { const half = (s) => { const [h, t] = String(s || "").split("::"); const g = h.split(":"); if (!s?.includes(":")) return; if (t !== undefined) while (g.length < 8 - (t ? t.split(":").length : 0)) g.push("0"); return g.slice(0, 4).map((x) => parseInt(x || "0", 16)).join(":"); }; const x = half(a); return Boolean(x) && x === half(b); };

// ---- pairing: one code at a time, 5 minutes, 5 tries, used once ----
let pairing = null;
export function startPairing() {
  // A second open page shows the same code. A new one would make the first page's code useless.
  if (!pairing || pairing.tries <= 0 || pairing.until < Date.now() + 60_000) pairing = { secret: randomId(18), until: Date.now() + 5 * 60_000, tries: 5 };
  return { link: pairLink({ server: config.server, room, key: config.box.pub, secret: pairing.secret }), until: pairing.until };
}
export const stopPairing = () => { pairing = null; };
function tryPair(key, m) {
  if (!pairing || pairing.until < Date.now() || pairing.tries-- <= 0) return { type: "refused", why: "This code has expired. Show a new one on the PC." };
  if (!sameSecret(m.secret, pairing.secret)) return { type: "refused", why: "This code is not right." };
  pairing = null;
  if (!config.phones.some((p) => p.key === key)) config.phones.push({ id: randomId(6), key, name: String(m.name || "Phone").slice(0, 40), added: Date.now() });
  save();
  events.emit("paired");
  changed();
  return { type: "paired", name: config.name };
}
export function forget(id) {
  config.phones = config.phones.filter((p) => p.id !== id);
  save();
  phones.get(id)?.close();
  changed();
}

// ---- the clipboard, the same on this PC and its phones. The newest copy wins ----
export const clipboard = { works: null }; // null until known
const clip = { text: "", at: 0, has: new Set() }; // the newest copy, and the phones that have it
const plain = (t) => t.replace(/\r\n/g, "\n");
const setClip = (text, at, from) => { Object.assign(clip, { text: plain(text), at, has: new Set(from ? [from] : []) }); for (const p of phones.values()) giveClip(p); };
function giveClip(p) {
  const { text, at, has } = clip;
  if (config.clipboard === false || !at || has.has(p.id)) return;
  p.rpc.request("clip", { text, at }).then(() => has.add(p.id), () => {}); // tried again at the next link
}
async function takeClip({ id: from, skew }, { text, at: then }) {
  if (config.clipboard === false || typeof text !== "string" || !text || !clipFits(text)) return { copied: false };
  if (plain(text) === clip.text) { clip.has.add(from); return { copied: true }; }
  const at = Math.min(Date.now(), Number(then) + skew) || 0;
  if (at < clip.at) return { copied: false };
  setClip(text, at, from);
  return { copied: await copy(text) };
}
export function shareClipboard(on) {
  config.clipboard = Boolean(on);
  if (!on) Object.assign(clip, { text: "", at: 0, has: new Set() });
  save();
  changed();
}
export async function startClipboard() {
  clipboard.works = await watch((text) => { if (config.clipboard !== false && plain(text) !== clip.text && clipFits(text)) setClip(text, Date.now()); });
  changed();
}

// ---- one phone ----
class Phone {
  constructor(entry, sid, say) {
    this.id = entry.id;
    this.sid = sid; // the phone's attempt
    this.pid = randomId(12); // mine. Answers must name both
    this.say = (m) => say({ ...m, sid, pid: this.pid });
    this.live = false;
    this.skew = 0; // this PC's clock minus the phone's
    const pc = (this.pc = new rtc.PeerConnection("phone", { iceServers: config.ice, maxMessageSize: 262144 }));
    pc.onLocalDescription((sdp, type) => this.say({ type, sdp, ice: config.ice }));
    pc.onLocalCandidate((candidate, mid) => this.say({ type: "candidate", candidate, mid }));
    pc.onStateChange((s) => { if (s === "failed" || s === "closed") this.close(); });
    const video = new rtc.Video("video", "SendOnly");
    video.addH264Codec(96);
    video.addSSRC(42, "pc-link", "screen", "screen");
    this.track = pc.addTrack(video);
    this.track.setMediaHandler(new rtc.RtcpNackResponder());
    const dc = (this.dc = pc.createDataChannel("pc-link"));
    dc.setBufferedAmountLowThreshold(512 * 1024);
    this.rpc = new Rpc({
      send: (m) => { if (!(typeof m === "string" ? dc.sendMessage(m) : dc.sendMessageBinary(m)) && !dc.isOpen()) throw new Error("closed"); },
      buffered: () => (dc.isOpen() ? dc.bufferedAmount() : 0),
    }, this.handlers());
    dc.onBufferedAmountLow(() => this.rpc.drained());
    dc.onMessage((m) => this.rpc.receive(typeof m === "string" ? m : new Uint8Array(m.buffer ?? m, m.byteOffset ?? 0, m.byteLength)));
    dc.onClosed(() => this.close());
    dc.onOpen(() => {
      if (this.closed) return;
      this.live = true;
      clearTimeout(this.timer);
      const old = phones.get(this.id);
      phones.set(this.id, this);
      if (old && old !== this) old.close();
      const pair = pc.getSelectedCandidatePair();
      this.route = isPrivate(pair?.remote?.address) || sameNet(pair?.local?.address, pair?.remote?.address) ? "nearby" : "internet";
      changed();
      this.rpc.request("hi").then((r) => { this.about = { model: r.model, battery: r.battery }; if (Number.isFinite(r.now)) this.skew = Date.now() - r.now; changed(); }, () => {}).then(() => giveClip(this));
    });
    this.timer = setTimeout(() => this.close(), 45_000);
    pc.setLocalDescription();
  }
  answer(m) {
    try {
      if (m.type === "answer") this.pc.setRemoteDescription(m.sdp, "answer");
      else if (m.type === "candidate" && m.candidate) this.pc.addRemoteCandidate(m.candidate, m.mid || "0");
    } catch (e) { console.error("[link]", e.message); }
  }
  handlers() {
    return {
      hi: () => ({ now: Date.now(), name: config.name, os: process.platform, route: this.route }),
      list: async ({ path }, { json }) => void (await json(await files.list(path || "/"))),
      recent: async (_, { json }) => void (await json(await files.recent())),
      info: ({ path }) => files.info(path),
      thumb: async ({ path }, { send }) => void (await send(await files.thumb(path))),
      read: async ({ path, offset, length }, { send }) => void (await files.read(path, offset, length, send)),
      write: async (args, ctx) => {
        const f = await files.incoming(this.id, args);
        const t = track(this.id, "in", String(args.name), Number(args.size));
        try {
          await receiveInto({ write: async (b, at) => { await f.write(b, at); t.move(at + b.length); } }, Number(args.size), f.start, ctx);
          const saved = await f.finish();
          t.end("done", saved);
          return { saved };
        } catch (e) { await f.pause(); t.end("stopped"); throw e; }
      },
      text: async ({ text }) => {
        text = String(text).slice(0, 20_000);
        texts.unshift({ from: this.id, text, at: Date.now() });
        texts.length = Math.min(texts.length, 20);
        const copied = await copy(text);
        changed();
        return { copied };
      },
      clip: (m) => takeClip(this, m),
      screen: async (_, { job, say }) => {
        let end;
        const over = new Promise((r) => (end = r));
        const s = await startScreen((p) => { try { if (this.track.isOpen()) this.track.sendMessageBinary(p); } catch {} }, (state) => { say({ state }); if (state === "denied" || state === "stopped") end({ state }); });
        this.screen = true; changed();
        job.stop = () => s.stop();
        if (job.cancelled) s.stop();
        try { return await over; } finally { this.screen = false; changed(); }
      },
    };
  }
  close() {
    if (this.closed) return;
    this.closed = true;
    clearTimeout(this.timer);
    this.rpc.close();
    if (phones.get(this.id) === this) phones.delete(this.id);
    if (attempts.get(this.id) === this) attempts.delete(this.id);
    setTimeout(() => { try { this.pc.close(); } catch {} }, 0);
    changed();
  }
}
const attempts = new Map(); // id -> the newest Phone, live or still connecting

// ---- transfers, for the control page ----
export const transfers = [];
let nextTransfer = 1;
export function track(phone, way, name, size) {
  const t = { id: nextTransfer++, phone, way, name, size, got: 0, state: "running", at: Date.now() };
  transfers.unshift(t);
  transfers.length = Math.min(transfers.length, 30);
  let told = 0;
  const tell = (now) => { if (now || Date.now() - told > 200) { told = Date.now(); changed(); } };
  tell(true);
  return { move: (got) => { t.got = got; tell(); }, end: (state, saved) => { t.state = state; if (saved) t.name = saved; tell(true); } };
}

// ---- the connection server ----
let ws = null;
let wait = 1000;
let stopped = false;
export function connect() {
  const s = (ws = new WebSocket(`${config.server.replace(/^http/, "ws")}/v1/pc/${room}`, { maxPayload: 64 * 1024, handshakeTimeout: 15_000 }));
  let heard = Date.now();
  const beat = setInterval(() => { if (Date.now() - heard > 100_000) return s.terminate(); if (s.readyState === 1) s.send("ping"); }, 45_000);
  const post = (m) => { if (s.readyState === 1) s.send(JSON.stringify(m)); };
  s.on("message", (data) => {
    heard = Date.now();
    const raw = String(data);
    if (raw === "pong") return;
    let m;
    try { m = JSON.parse(raw); } catch { return; }
    if (m.t === "prove") return post({ t: "claim", key: config.sign.pub, sig: signClaim(m.nonce, config.sign.secret) });
    if (m.t === "welcome") { wait = 1000; status.server = "online"; return changed(); }
    if (m.t !== "from") return;
    const v = open(m.d, m.k, config.box.secret); // proves the message comes from the owner of key m.k
    if (!v) return;
    const say = (x) => post({ t: "to", id: m.id, d: seal(x, m.k, config.box.secret) });
    if (v.type === "pair") return say(tryPair(m.k, v));
    const entry = config.phones.find((p) => p.key === m.k);
    if (!entry) return say({ type: "refused", why: "This phone is not paired with the PC any more.", unpaired: true });
    if (v.type === "hello") {
      const old = attempts.get(entry.id);
      if (old && !old.live) old.close();
      return void attempts.set(entry.id, new Phone(entry, String(v.sid), say));
    }
    const p = attempts.get(entry.id);
    if (p && v.sid === p.sid && v.pid === p.pid) p.answer(v);
  });
  s.on("error", (e) => { status.why = e.message; });
  s.on("close", (code) => {
    clearInterval(beat);
    if (stopped || ws !== s) return;
    status.server = "offline";
    changed();
    if (code === 4000) { console.log("PC Link was started a second time, so this one stops."); process.exit(0); }
    setTimeout(connect, wait);
    wait = Math.min(wait * 2, 60_000);
  });
}
export function shutdown() { stopped = true; for (const p of attempts.values()) p.close(); ws?.close(); }
