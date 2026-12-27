/** The direct link to the PC. The server is used only to find each other, and is left as soon as the link stands. */
import { AppState, Platform } from 'react-native';
import * as Battery from 'expo-battery';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { MediaStream, RTCIceCandidate, RTCPeerConnection, RTCSessionDescription } from 'react-native-webrtc';
import { Rpc, newBoxKeys, open, randomId, readPairLink, seal, useRandom } from '@pc-link/core';
import { get, messageOf, say, set } from './store';
import { handlers, loadShares } from './serve';
import { startLocal } from './local';
import { giveClip, giveTapped, setSkew, startClip } from './clip';
import { native } from './native';
import { moveOut } from './receive';
import { applyStay, startStay } from './stay';
import type { Item } from './types';

useRandom((n: number) => Crypto.getRandomBytes(n));
type Pc = { server: string; room: string; key: string; name: string };
type Message = { type: string; sid?: string; pid?: string; sdp?: string; candidate?: string; mid?: string; ice?: string[]; why?: string; unpaired?: boolean; name?: string };
const STORE = 'pc-link';
const model = String((Platform.constants as { Model?: string }).Model || 'Phone');

let me: { pub: string; secret: string };
let pc: Pc | null = null;
let ws: WebSocket | null = null;
let peer: RTCPeerConnection | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
let retry = 3000;
export let rpc: Rpc | null = null;
export let screenStream: MediaStream | null = null;

const remember = () => SecureStore.setItemAsync(STORE, JSON.stringify({ me, pc }));
let started: Promise<void> | undefined;
export const start = () => (started ??= begin()); // the screen and the background service both call this
async function begin() {
  const saved = JSON.parse((await SecureStore.getItemAsync(STORE)) || 'null');
  me = saved?.me ?? newBoxKeys();
  pc = saved?.pc ?? null;
  if (!saved) await remember();
  await loadShares();
  await startLocal();
  await startClip();
  await startStay();
  AppState.addEventListener('change', (s) => { if (s === 'active' && pc && get().link !== 'linked') { retry = 3000; connect(); } });
  native.addListener('wake', wake);
  void applyStay(Boolean(pc));
  void moveOut();
  if (pc) { set({ pcName: pc.name }); connect(); } else set({ link: 'unpaired' });
}

const send = (v: object, to: Pc) => { if (ws?.readyState === 1) ws.send(JSON.stringify({ t: 'msg', k: me.pub, d: seal(v, to.key, me.secret) })); };
/** Opens the server connection for one PC. Only messages that the PC itself sealed get through. */
function openServer(to: Pc, on: { online: (yes: boolean) => void; message: (m: Message) => void; closed: () => void }) {
  closeServer();
  const s = (ws = new WebSocket(`${to.server.replace(/^http/, 'ws')}/v1/phone/${to.room}`));
  s.onmessage = ({ data }) => {
    if (ws !== s) return;
    let m;
    try { m = JSON.parse(String(data)); } catch { return; }
    if (m.t === 'welcome' || m.t === 'pc') on.online(Boolean(m.online));
    if (m.t === 'msg') { const v = open(m.d, to.key, me.secret) as Message | null; if (v) on.message(v); }
  };
  s.onclose = () => { if (ws === s) { ws = null; on.closed(); } };
}
function closeServer() { const s = ws; ws = null; s?.close(); }

// ---- pairing ----
export async function pair(text: string): Promise<void> {
  const q = readPairLink(text);
  if (!q) throw Object.assign(new Error('That is not a PC Link code.'), { user: true });
  dropLink();
  const to: Pc = { server: q.server, room: q.room, key: q.key, name: 'PC' };
  try {
    await new Promise<void>((ok, no) => {
      const fail = (m: string) => no(Object.assign(new Error(m), { user: true }));
      const t = setTimeout(() => fail('The PC did not answer. Check that PC Link is running on it.'), 15_000);
      openServer(to, {
        online: (yes) => (yes ? send({ type: 'pair', secret: q.secret, name: model }, to) : fail('That PC is not reachable right now.')),
        message: (m) => { clearTimeout(t); if (m.type === 'paired') { to.name = m.name || 'PC'; ok(); } else if (m.type === 'refused') fail(m.why || 'The PC refused.'); },
        closed: () => fail('Cannot reach the connection server.'),
      });
    });
  } catch (e) { closeServer(); throw e; }
  pc = to;
  await remember();
  set({ pcName: to.name });
  void applyStay(true);
  connect();
}
export async function unpair(why?: string) {
  pc = null;
  void applyStay(false);
  dropLink();
  await remember();
  set({ link: 'unpaired', pcName: '', why });
}

// ---- the link ----
function dropLink() {
  clearTimeout(timer);
  closeServer();
  const [p, r] = [peer, rpc];
  peer = rpc = screenStream = null;
  r?.close();
  p?.close();
}
function again(link: 'failed' | 'looking') {
  dropLink();
  set({ link });
  if (AppState.currentState !== 'active' && !get().stay) return; // comes back when the app is opened
  timer = setTimeout(connect, retry);
  retry = Math.min(retry * 2, 60_000);
}
/** The phone woke up or changed networks. A link that looks alive may be gone by now, so it has to answer. */
export async function wake() {
  if (!pc || !get().stay) return;
  const r = rpc;
  if (r) {
    const ok = await Promise.race([r.request('hi').then(() => true, () => false), new Promise((f) => setTimeout(() => f(false), 4000))]);
    if (ok || rpc !== r) return;
  } else if (Date.now() - tried < 8000) return; // already on it
  retry = 3000;
  connect();
}
let tried = 0;
export function connect() {
  if (!pc) return;
  tried = Date.now();
  const to = pc;
  dropLink();
  set({ link: 'looking', why: undefined });
  let sid = '';
  let pid = '';
  let waiting: Message[] = []; // candidates that came before the offer was in place
  openServer(to, {
    online: (yes) => {
      if (rpc) return;
      if (!yes) { clearTimeout(timer); return set({ link: 'offline' }); }
      peer?.close(); peer = null; waiting = [];
      sid = randomId(12);
      set({ link: 'looking' });
      send({ type: 'hello', sid }, to);
      clearTimeout(timer);
      timer = setTimeout(() => again('failed'), 25_000);
    },
    message: async (m) => {
      if (m.type === 'refused') return m.unpaired ? void unpair(m.why) : again('failed');
      if (m.sid !== sid) return;
      try {
        if (m.type === 'offer') {
          pid = m.pid!;
          const p = (peer = new RTCPeerConnection({ iceServers: (m.ice ?? []).map((urls) => ({ urls })) }));
          wire(p, (v) => send({ ...v, sid, pid }, to));
          await p.setRemoteDescription(new RTCSessionDescription({ type: 'offer', sdp: m.sdp! }));
          await p.setLocalDescription(await p.createAnswer());
          if (peer !== p) return;
          send({ type: 'answer', sdp: p.localDescription!.sdp, sid, pid }, to);
          for (const c of waiting.splice(0)) await p.addIceCandidate(new RTCIceCandidate({ candidate: c.candidate!, sdpMid: c.mid }));
        } else if (m.type === 'candidate') {
          if (m.pid === pid && peer?.remoteDescription) await peer.addIceCandidate(new RTCIceCandidate({ candidate: m.candidate!, sdpMid: m.mid }));
          else waiting.push(m);
        }
      } catch (e) { console.warn('[link]', e); }
    },
    closed: () => { if (!rpc) again('looking'); },
  });
}
function wire(p: RTCPeerConnection, post: (v: object) => void) {
  p.addEventListener('icecandidate', (e) => { const c = e.candidate; if (c?.candidate && peer === p) post({ type: 'candidate', candidate: c.candidate, mid: c.sdpMid }); });
  p.addEventListener('track', (e) => { if (e.track) screenStream = e.streams[0] ?? new MediaStream([e.track]); });
  p.addEventListener('connectionstatechange', () => { if (peer === p && p.connectionState === 'failed') again(rpc ? 'looking' : 'failed'); });
  p.addEventListener('datachannel', (e) => {
    const dc = e.channel;
    dc.binaryType = 'arraybuffer';
    dc.bufferedAmountLowThreshold = 256 * 1024;
    const r = new Rpc({ send: (m: string | Uint8Array) => dc.send(m as string), buffered: () => (dc.readyState === 'open' ? dc.bufferedAmount : 0) }, handlers({ model, battery: async () => Math.round((await Battery.getBatteryLevelAsync()) * 100) }));
    dc.addEventListener('message', (ev) => r.receive(typeof ev.data === 'string' ? ev.data : new Uint8Array(ev.data as ArrayBuffer)));
    dc.addEventListener('bufferedamountlow', () => r.drained());
    dc.addEventListener('close', () => { if (peer === p) again('looking'); });
    const ready = () => {
      if (peer !== p || rpc === r) return;
      rpc = r;
      clearTimeout(timer);
      retry = 3000;
      set({ link: 'linked', route: undefined });
      r.request('hi').then((h) => {
        if (Number.isFinite(h.now)) setSkew(Date.now() - h.now);
        void giveTapped().then(giveClip);
        set({ route: h.route, pcName: h.name });
        if (pc && pc.name !== h.name) { pc.name = h.name; remember(); }
      }, () => {});
      setTimeout(() => { if (rpc === r) closeServer(); }, 5000); // late candidates still get through
    };
    if (dc.readyState === 'open') ready(); else dc.addEventListener('open', ready);
  });
}
export function need(): Rpc { if (!rpc) throw Object.assign(new Error('Not connected to the PC'), { user: true }); return rpc; }

// ---- what the screens ask for ----
export async function rpcList(path: string): Promise<Item[]> {
  const l = (await need().json('list', { path })) as Item[];
  return l.map((i) => ({ ...i, path: (path === '/' ? '' : path) + '/' + i.name }));
}
export const rpcRecent = async (): Promise<Item[]> => need().json('recent') as Promise<Item[]>;
export async function sendText(text: string) {
  try { const r = await need().request('text', { text }); say(r.copied ? 'Copied on the PC' : 'Shown on the PC'); return true; } catch (e) { say(messageOf(e)); return false; }
}
let screenJob = 0;
/** `on` gets "asking", "streaming", "denied", "stopped" or a message. */
export function startScreen(on: (state: string) => void) {
  try {
    const r = need();
    const job = r.request('screen', {}, { note: (m) => m.state && on(m.state) });
    screenJob = job.id;
    job.then(() => on('stopped'), (e) => on(e.message === 'Cancelled' ? 'stopped' : messageOf(e)));
  } catch (e) { on(messageOf(e)); }
}
export const stopScreen = () => rpc?.cancel(screenJob);
