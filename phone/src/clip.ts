/**
 * The same clipboard on phone and PC. The newest copy wins.
 * Android lets an app read the clipboard only while it is in front, so what was copied elsewhere goes out when PC Link is opened.
 */
import { AppState } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import * as SecureStore from 'expo-secure-store';
import { requireNativeModule } from 'expo';
import { clipFits } from '@pc-link/core';
import { rpc } from './link';
import { get, say, set } from './store';

/** `peek` does not read the text, so Android shows no "pasted from your clipboard" message for it. */
const native = requireNativeModule<{ peek(): { time: number; text: boolean; secret: boolean } | null; text(): string | null }>('PcLinkClip');
const STORE = 'pc-link-clip';
let seen = 0; // time of the last clipboard entry that was dealt with. What was there before the first start stays here
let at = 0; // when the newest text known to both was copied
let busy = false;
let skew = 0; // this phone's clock minus the PC's
export const setSkew = (ms: number) => { skew = ms; };

const keep = () => SecureStore.setItemAsync(STORE, JSON.stringify({ seen, at, on: get().clipboard }));
export async function startClip() {
  try { const v = JSON.parse((await SecureStore.getItemAsync(STORE)) || '{}'); seen = v.seen ?? Date.now(); at = v.at ?? 0; set({ clipboard: v.on !== false }); } catch {}
  Clipboard.addClipboardListener(() => void giveClip());
  AppState.addEventListener('focus', () => void giveClip()); // "active" comes before Android allows reading
}
export function setClipboard(clipboard: boolean) {
  set({ clipboard });
  if (clipboard) seen = native.peek()?.time ?? seen; // what was copied while it was off stays here
  void keep();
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
export async function takeClip({ text, at: then }: { text: string; at: number }) {
  if (!get().clipboard || typeof text !== 'string' || !text || !clipFits(text)) return { copied: false };
  const when = Math.min(Date.now(), Number(then) + skew) || 0;
  // A copy that waited while the app was paused arrives just before Android lets the app look at the clipboard here.
  if (Date.now() - when > 3000) for (let i = 0; i < 10 && !native.peek(); i++) await new Promise((r) => setTimeout(r, 150));
  const mine = native.peek()?.time ?? 0;
  if (when < (mine > seen ? mine : at)) return { copied: false };
  seen = Date.now() + 5000; // the change made here is not a copy by the owner
  try { await Clipboard.setStringAsync(text); at = when; } finally { seen = Date.now(); }
  void keep();
  return { copied: true };
}
