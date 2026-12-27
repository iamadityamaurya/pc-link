/** Small byte helpers that behave the same in Node, browsers, Workers and React Native. */
const ABC = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const BACK = new Uint8Array(128).fill(255);
for (let i = 0; i < 64; i++) BACK[ABC.charCodeAt(i)] = i;

/** base64url without padding */
export function encode(b) {
  let s = "";
  for (let i = 0; i < b.length; i += 3) {
    const n = (b[i] << 16) | ((b[i + 1] ?? 0) << 8) | (b[i + 2] ?? 0);
    s += ABC[n >> 18] + ABC[(n >> 12) & 63];
    if (i + 1 < b.length) s += ABC[(n >> 6) & 63];
    if (i + 2 < b.length) s += ABC[n & 63];
  }
  return s;
}
export function decode(s) {
  if (typeof s !== "string" || s.length % 4 === 1) throw new Error("bad base64");
  const out = new Uint8Array(Math.floor((s.length * 3) / 4));
  let n = 0;
  let bits = 0;
  let at = 0;
  for (let i = 0; i < s.length; i++) {
    const v = BACK[s.charCodeAt(i)] ?? 255;
    if (v === 255) throw new Error("bad base64");
    n = ((n << 6) | v) & 0xffffff;
    bits += 6;
    if (bits >= 8) { bits -= 8; out[at++] = (n >> bits) & 255; }
  }
  return out;
}
export const utf8 = (s) => new TextEncoder().encode(s);
export const text = (b) => new TextDecoder().decode(b);
export function equal(a, b) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i];
  return d === 0;
}
