/**
 * Who is who, and how setup messages are protected.
 * The PC owns a room on the server. The room name is a hash of its signing key, so only that PC can open it
 * and the server needs no list. Setup messages are encrypted between phone and PC with NaCl box.
 */
import nacl from "tweetnacl";
import { encode, decode, utf8, text, equal } from "./bytes.js";

/** React Native has no secure random source of its own: the app passes one in. */
export const useRandom = (fill) => nacl.setPRNG((x, n) => { x.set(fill(n)); });
export const randomId = (n = 16) => encode(nacl.randomBytes(n));

export const newBoxKeys = () => { const k = nacl.box.keyPair(); return { pub: encode(k.publicKey), secret: encode(k.secretKey) }; };
export const newSignKeys = () => { const k = nacl.sign.keyPair(); return { pub: encode(k.publicKey), secret: encode(k.secretKey) }; };
export const roomOf = (signPub) => encode(nacl.hash(decode(signPub)).subarray(0, 18));
export const ROOM = /^[A-Za-z0-9_-]{24}$/;

const CLAIM = "pc-link room ";
export const signClaim = (nonce, signSecret) => encode(nacl.sign.detached(utf8(CLAIM + nonce), decode(signSecret)));
export function checkClaim(room, nonce, signPub, sig) {
  try { return roomOf(signPub) === room && nacl.sign.detached.verify(utf8(CLAIM + nonce), decode(sig), decode(signPub)); } catch { return false; }
}

export function seal(value, theirPub, mySecret) {
  const nonce = nacl.randomBytes(24);
  const box = nacl.box(utf8(JSON.stringify(value)), nonce, decode(theirPub), decode(mySecret));
  const out = new Uint8Array(24 + box.length);
  out.set(nonce);
  out.set(box, 24);
  return encode(out);
}
/** The value, or null when the message is not from `theirPub` or was changed. */
export function open(sealed, theirPub, mySecret) {
  try {
    const b = decode(sealed);
    const plain = nacl.box.open(b.subarray(24), b.subarray(0, 24), decode(theirPub), decode(mySecret));
    return plain && JSON.parse(text(plain));
  } catch { return null; }
}
export const sameSecret = (a, b) => equal(nacl.hash(utf8(String(a))), nacl.hash(utf8(String(b))));

/** What the QR code holds. */
export const pairLink = ({ server, room, key, secret }) => `pclink://pair?s=${encodeURIComponent(server)}&r=${room}&k=${key}&t=${secret}`;
export function readPairLink(s) {
  const m = /^pclink:\/\/pair\/?\?(.+)$/.exec(String(s).trim());
  if (!m) return null;
  const q = {};
  for (const part of m[1].split("&")) { const i = part.indexOf("="); if (i > 0) { try { q[part.slice(0, i)] = decodeURIComponent(part.slice(i + 1)); } catch { return null; } } }
  if (!/^https?:\/\/[^\s/]+$/.test(q.s || "") || !ROOM.test(q.r || "") || !/^[A-Za-z0-9_-]{43}$/.test(q.k || "") || !q.t) return null;
  return { server: q.s, room: q.r, key: q.k, secret: q.t };
}
