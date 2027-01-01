/**
 * Gives PC files a web address on this phone (127.0.0.1), so the video player and images can open and seek in them.
 * Blocks are fetched when the player asks. Nothing is written to storage. The address holds a random token.
 */
import TcpSocket from 'react-native-tcp-socket';
import { randomId } from '@pc-link/core';
import { need } from './link';
import { native } from './native';
import type { Item } from './types';

const TYPES: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', avif: 'image/avif', heic: 'image/heic', bmp: 'image/bmp', mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', mkv: 'video/x-matroska', '3gp': 'video/3gpp', mp3: 'audio/mpeg', m4a: 'audio/mp4', flac: 'audio/flac', ogg: 'audio/ogg', opus: 'audio/ogg', wav: 'audio/wav', aac: 'audio/aac' };
const BLOCK = 512 * 1024;
let base = '';
type Socket = ReturnType<typeof TcpSocket.createConnection>;

export function startLocal() {
  const token = randomId(18);
  return new Promise<void>((ok) => {
    const server = TcpSocket.createServer((socket) => {
      let head = '';
      let done = false;
      socket.on('error', () => socket.destroy());
      socket.on('data', (d) => {
        if (done) return;
        head += typeof d === 'string' ? d : d.toString('latin1');
        if (head.length > 16_384) return void socket.destroy();
        if (!head.includes('\r\n\r\n')) return;
        done = true;
        answer(socket as Socket, head, token).catch(() => socket.destroy());
      });
    });
    server.on('error', () => ok());
    server.listen({ port: 0, host: '127.0.0.1' }, () => { base = `http://127.0.0.1:${server.address()?.port}/${token}`; ok(); });
  });
}
const write = (s: Socket, b: string | Uint8Array) => new Promise<void>((ok, no) => { if (s.destroyed) return no(new Error('gone')); s.write(b, undefined, (e) => (e ? no(e) : ok())); });
async function answer(s: Socket, head: string, token: string) {
  const [method, target] = head.split(' ');
  const m = /^\/([^/]+)\/(thumb|file)\?p=(.*)$/.exec(target);
  if (!m || m[1] !== token || (method !== 'GET' && method !== 'HEAD')) { await write(s, 'HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n'); return void s.end(); }
  const path = decodeURIComponent(m[3]);
  const rpc = need();
  if (m[2] === 'thumb') {
    const { bytes } = await rpc.collect('thumb', { path });
    await write(s, `HTTP/1.1 200 OK\r\nContent-Type: image/jpeg\r\nContent-Length: ${bytes.length}\r\nConnection: close\r\n\r\n`);
    await write(s, bytes);
    return void s.end();
  }
  const info = await rpc.request('info', { path });
  const r = /\r\nrange: *bytes=(\d*)-(\d*)/i.exec(head);
  const ranged = Boolean(r && (r[1] || r[2]));
  let at = 0;
  let end = info.size - 1;
  if (ranged) { if (r![1]) { at = Number(r![1]); if (r![2]) end = Math.min(end, Number(r![2])); } else at = Math.max(0, info.size - Number(r![2])); }
  if (ranged && at > end) { await write(s, `HTTP/1.1 416 Range Not Satisfiable\r\nContent-Range: bytes */${info.size}\r\nContent-Length: 0\r\nConnection: close\r\n\r\n`); return void s.end(); }
  const type = TYPES[path.split('.').pop()!.toLowerCase()] ?? 'application/octet-stream';
  await write(s, `HTTP/1.1 ${ranged ? '206 Partial Content' : '200 OK'}\r\nContent-Type: ${type}\r\nContent-Length: ${end - at + 1}\r\nAccept-Ranges: bytes\r\n${ranged ? `Content-Range: bytes ${at}-${end}/${info.size}\r\n` : ''}Cache-Control: no-store\r\nConnection: close\r\n\r\n`);
  let gone = method === 'HEAD';
  s.on('close', () => (gone = true));
  while (at <= end && !gone) {
    const { bytes } = await rpc.collect('read', { path, offset: at, length: Math.min(BLOCK, end - at + 1) });
    if (!bytes.length) break;
    await write(s, bytes); // resolves when the system took it, so a paused player stops the flow
    at += bytes.length;
  }
  if (!s.destroyed) s.end();
}
/** Opens a PC file in another app. Parts come when that app asks, so a large file opens at once. False when no app can show it. */
export const look = (i: Item) => native.look(fileUrl(i.path), i.name, i.size ?? 0);
export const thumbUrl = (path: string) => `${base}/thumb?p=${encodeURIComponent(path)}`;
export const fileUrl = (path: string) => `${base}/file?p=${encodeURIComponent(path)}`;
