/**
 * What the paired PC may open on this phone: photos and videos if allowed, and the folders its owner picked.
 * Android itself keeps the app inside those folders. The PC can only read, and add files through "write".
 */
import * as Clipboard from 'expo-clipboard';
import { Directory, File, FileMode, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { AssetField, MediaType, Query, Asset, getPermissionsAsync, requestPermissionsAsync } from 'expo-media-library';
import { createVideoPlayer } from 'expo-video';
import { receiveInto, type Context } from '@pc-link/core';
import { get, say, set } from './store';
import { takeClip } from './clip';
import { incoming } from './receive';
import { track } from './transfers';
import type { Folder } from './types';

const fail = (m: string): never => { throw Object.assign(new Error(m), { user: true }); };
const kindOf = (n: string) => (/\.(jpe?g|png|webp|gif|avif|bmp|heic)$/i.test(n) ? 'image' : /\.(mp4|mkv|webm|mov|avi|m4v|3gp)$/i.test(n) ? 'video' : /\.(mp3|m4a|flac|ogg|opus|wav|aac)$/i.test(n) ? 'audio' : 'file');

// ---- what is shared ----
const list = new File(Paths.document, 'shared.json');
const ALLOWED = ['photo', 'video'] as const;
export async function loadShares() {
  let folders: Folder[] = [];
  try { if (list.exists) folders = JSON.parse(await list.text()); } catch {}
  const p = await getPermissionsAsync(false, [...ALLOWED]);
  set({ folders: folders.filter((f) => { try { return new Directory(f.uri).exists; } catch { return false; } }), photos: p.granted || p.accessPrivileges === 'limited' });
}
const keep = (folders: Folder[]) => { set({ folders }); found.clear(); if (!list.exists) list.create(); list.write(JSON.stringify(folders)); };
export async function addFolder() {
  let dir: Directory;
  try { dir = await Directory.pickDirectoryAsync(); } catch { return; } // closed without choosing
  const folders = get().folders;
  if (folders.some((f) => f.uri === dir.uri)) return;
  let name = dir.name || 'Folder';
  for (let i = 2; folders.some((f) => f.name === name); i++) name = `${dir.name} (${i})`;
  keep([...folders, { name, uri: dir.uri }]);
}
export const removeFolder = (uri: string) => keep(get().folders.filter((f) => f.uri !== uri));
export async function allowPhotos() {
  const p = await requestPermissionsAsync(false, [...ALLOWED]);
  const photos = p.granted || p.accessPrivileges === 'limited';
  set({ photos });
  if (!photos) say('Allow photos for PC Link in the Android settings');
}

// ---- finding files. Photos are "/@photo/<id>/<name>", the rest "/<folder>/..." ----
const found = new Map<string, File | Directory>();
async function find(path: string): Promise<File | Directory> {
  const parts = String(path).split('/').filter(Boolean);
  if (parts[0] === '@photo') {
    if (!get().photos) fail('Photos are not shared');
    const known = found.get(path);
    if (known) return known;
    const f = new File(await new Asset(parts[1].replace(/\|/g, '/')).getUri());
    remember(path, f);
    return f;
  }
  const root = get().folders.find((f) => f.name === parts[0]);
  if (!root) return fail('That folder is not shared');
  const known = found.get(path);
  if (known) return known;
  let at: File | Directory = new Directory(root.uri);
  for (const name of parts.slice(1)) {
    const next: File | Directory | undefined = at instanceof Directory && !name.startsWith('.') ? at.list().find((e) => e.name === name) : undefined;
    if (!next) return fail('Not found');
    at = next;
  }
  remember(path, at);
  return at;
}
function remember(path: string, f: File | Directory) { found.set(path, f); if (found.size > 200) found.delete(found.keys().next().value!); }
const file = async (path: string) => { const f = await find(path); return f instanceof File ? f : fail('Not a file'); };
const nameOf = (path: string) => path.split('/').pop()!;

// ---- small previews, two at a time so the phone stays quick ----
let busy = 0;
const line: (() => void)[] = [];
async function thumb(path: string) {
  const f = await file(path);
  const kind = kindOf(nameOf(path));
  if (kind !== 'image' && kind !== 'video') fail('No preview');
  if (busy >= 2) await new Promise<void>((r) => line.push(r)); else busy++;
  try {
    let source: Parameters<typeof ImageManipulator.manipulate>[0] = f.uri;
    if (kind === 'video') {
      const player = createVideoPlayer(f.uri);
      try { source = (await player.generateThumbnailsAsync(1, { maxWidth: 320, maxHeight: 320 }))[0]; } finally { player.release(); }
    }
    const small = await (await ImageManipulator.manipulate(source).resize({ width: 320 }).renderAsync()).saveAsync({ compress: 0.6, format: SaveFormat.JPEG });
    const out = new File(small.uri);
    try { return await out.bytes(); } finally { out.delete(); }
  } finally {
    const next = line.shift();
    if (next) next(); else busy--;
  }
}

export const handlers = (about: { model: string; battery: () => Promise<number> }) => ({
  hi: async () => ({ now: Date.now(), model: about.model, battery: await about.battery().catch(() => undefined) }),
  list: async ({ path }: { path: string }, { json }: Context) => {
    if (!String(path).split('/').some(Boolean)) return void (await json(get().folders.map((f) => ({ name: f.name, dir: true }))));
    const d = await find(path);
    if (!(d instanceof Directory)) return void fail('Not a folder');
    const out = [];
    for (const e of (d as Directory).list().slice(0, 2000)) {
      if (e.name.startsWith('.')) continue;
      if (e instanceof Directory) out.push({ name: e.name, dir: true });
      else out.push({ name: e.name, size: e.size, time: e.lastModified ?? undefined, kind: kindOf(e.name) });
    }
    out.sort((a, b) => Number(Boolean(b.dir)) - Number(Boolean(a.dir)) || a.name.localeCompare(b.name));
    await json(out);
  },
  recent: async (_: object, { json }: Context) => {
    if (!get().photos) return void (await json([]));
    const all = await new Query().within(AssetField.MEDIA_TYPE, [MediaType.IMAGE, MediaType.VIDEO]).orderBy({ key: AssetField.CREATION_TIME, ascending: false }).limit(500).exeForMetadata();
    await json(all.map((a) => ({ path: `/@photo/${a.id.replace(/\//g, '|')}/${a.filename ?? 'photo'}`, name: a.filename ?? 'photo', time: a.creationTime ?? a.modificationTime ?? 0, kind: a.mediaType === MediaType.VIDEO ? 'video' : 'image' })));
  },
  info: async ({ path }: { path: string }) => { const f = await file(path); return { size: f.size, time: f.lastModified, name: nameOf(path), kind: kindOf(nameOf(path)) }; },
  thumb: async ({ path }: { path: string }, { send }: Context) => { await send(await thumb(path)); },
  read: async ({ path, offset, length }: { path: string; offset: number; length: number }, { send }: Context) => {
    const h = (await file(path)).open(FileMode.ReadOnly);
    try {
      h.offset = Math.max(0, Number(offset) || 0);
      let left = Math.min(Math.max(0, Number(length) || 0), 4 * 1024 * 1024);
      while (left > 0) {
        const b = await h.readBytes(Math.min(left, 240 * 1024));
        if (!b.length || !(await send(b))) return;
        left -= b.length;
      }
    } finally { h.close(); }
  },
  write: async (a: { name: string; size: number; stamp?: string }, ctx: Context) => {
    const f = await incoming(a);
    const t = track('in', f.name, a.size);
    try {
      await receiveInto({ write: async (b: Uint8Array, at: number) => { await f.write(b); t.move(at + b.length); } }, a.size, f.start, ctx);
      const saved = await f.finish();
      t.end('done');
      return { saved };
    } catch (e) { f.pause(); t.end('stopped'); throw e; }
  },
  text: async ({ text }: { text: string }) => {
    const t = String(text).slice(0, 20_000);
    set({ texts: [{ text: t, at: Date.now() }, ...get().texts].slice(0, 10) });
    await Clipboard.setStringAsync(t);
    say('Text from the PC is on your clipboard');
    return { copied: true };
  },
  clip: (m: { text: string; at: number }) => takeClip(m),
});
