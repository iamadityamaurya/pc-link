/**
 * The same clipboard on phone and PC. The newest copy wins.
 * Android lets an app read the clipboard only while it is in front, so what was copied elsewhere goes out when PC Link is opened,
 * or with one tap: the button in the notification, or "Copy to PC" in the menu for selected text.
 */
import { AppState, Linking, ToastAndroid } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import * as SecureStore from 'expo-secure-store';
import { clipFits } from '@pc-link/core';
import { rpc, wake } from './link';
import { later, native, type Given } from './native';
import { get, say, set } from './store';

const STORE = 'pc-link-clip';
let seen = 0; // time of the last clipboard entry that was dealt with. What was there before the first start stays here
let at = 0; // when the newest text known to both was copied
let busy = false;
let asked = true; // whether the owner has seen how to send copies by themselves. Told once
let skew = 0; // this phone's clock minus the PC's
export const setSkew = (ms: number) => { skew = ms; };

const keep = () => SecureStore.setItemAsync(STORE, JSON.stringify({ seen, at, on: get().clipboard, asked }));
export async function startClip() {
  try { const v = JSON.parse((await SecureStore.getItemAsync(STORE)) || '{}'); seen = v.seen ?? Date.now(); at = v.at ?? 0; asked = !!v.asked; set({ clipboard: v.on !== false }); } catch {}
  Clipboard.addClipboardListener(() => void giveClip());
  native.addListener('give', () => void giveTapped());
  const look = () => set({ auto: native.auto() });
  look();
  AppState.addEventListener('change', look);
  void giveTapped();
  AppState.addEventListener('focus', () => { const h = held; held = null; void (h ? takeClip(h, true) : Promise.resolve()).then(giveClip); }); // "active" comes before Android allows reading
}
/** Android has this switch, so the owner turns it on there. */
export function setAuto() { native.openAuto(); }
export const openInfo = () => void Linking.openSettings();
export const showHow = (how: boolean) => set({ how });
/** Shows the way to that switch once, after the first link. Later it is behind the switch in Share. */
export function offerAuto() {
  if (asked || !get().clipboard || native.auto()) return;
  asked = true;
  void keep();
  showHow(true);
}
export function setClipboard(clipboard: boolean) {
  set({ clipboard });
  if (clipboard) seen = native.peek()?.time ?? seen; // what was copied while it was off stays here
  void keep();
}

const tell = (m: string) => (AppState.currentState === 'active' ? say(m) : ToastAndroid.show(m, ToastAndroid.SHORT));
let tapped: Given | null = null; // sent with one tap, and not yet with the PC
/** Sends what the owner chose with one tap, now or as soon as the PC is there. */
export async function giveTapped() {
  const fresh = native.given();
  if (fresh?.auto && (!get().clipboard || fresh.time <= seen || !clipFits(fresh.text))) return; // off, or it came from the PC
  if (fresh && !fresh.text) return tell('There is no copied text');
  if (fresh) tapped = fresh;
  const t = tapped;
  if (!t) return;
  if (!clipFits(t.text)) { tapped = null; return tell('That text is too long for the PC clipboard'); }
  if (!rpc) { if (fresh) { if (!fresh.auto) tell('Waiting for the PC'); void wake(); } return; }
  try {
    const r = await rpc.request('clip', { text: t.text, at: t.time });
    if (tapped === t) tapped = null;
    if (r.copied) at = Math.max(at, t.time);
    if (!t.picked) seen = Math.max(seen, t.time);
    void keep();
    if (r.copied || !t.auto) tell(r.copied ? 'Copied on the PC' : 'The PC has a newer copy, or does not take copies');
  } catch {} // goes out at the next link
}

/** Sends what was copied on this phone, once. */
export async function giveClip() {
  if (busy || !rpc || !get().clipboard) return;
  const c = native.peek();
  if (!c || c.time <= seen) return;
  busy = true;
  try {
    const text = c.text && !c.secret ? native.text() : null;
    if (text && clipFits(text)) {
      const r = await rpc.request('clip', { text, at: c.time });
      if (r.copied) { at = c.time; say('Copied on the PC'); }
    } else if (text) say('That text is too long for the PC clipboard');
    seen = Math.max(seen, c.time);
    void keep();
  } catch { return; } finally { busy = false; } // stays unseen, and goes out at the next link
  void giveClip(); // copied again meanwhile
}
/** Takes what was copied on the PC. */
type Clip = { text: string; at: number };
let held: Clip | null = null; // an old copy that waits until the app may look whether there is a newer one here
export async function takeClip({ text, at: then }: Clip, own = false) {
  if (!get().clipboard || typeof text !== 'string' || !text || !clipFits(text)) return { copied: false };
  const when = Math.min(Date.now(), Number(then) + (own ? 0 : skew)) || 0;
  // A copy that waited while the app was paused arrives just before Android lets the app look at the clipboard here.
  if (Date.now() - when > 3000) for (let i = 0; i < 10 && !native.peek(); i++) await new Promise<void>((r) => later(r, 150));
  const here = native.peek();
  if (!here && AppState.currentState !== 'active' && Date.now() - when > 10 * 60_000) { held = { text, at: when }; return { copied: false }; }
  const mine = here?.time ?? 0;
  if (when < (mine > seen ? mine : at)) return { copied: false };
  seen = Date.now() + 5000; // the change made here is not a copy by the owner
  held = null;
  try { await Clipboard.setStringAsync(text); at = when; } finally { seen = Date.now(); }
  void keep();
  return { copied: true };
}
