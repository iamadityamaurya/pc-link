/** Files coming in. A part file grows in the app's own folder, so an interrupted one continues. Finished ones go to the gallery or to Downloads/PC Link. */
import { File, Directory, FileMode, Paths } from 'expo-file-system';
import { Asset, requestPermissionsAsync } from 'expo-media-library';
import { native } from './native';

const PARTS = new Directory(Paths.document, 'parts');
export const RECEIVED = new Directory(Paths.document, 'Received');
const active = new Set<string>();
const fail = (m: string): never => { throw Object.assign(new Error(m), { user: true }); };
const clean = (n: string) => String(n).split(/[\\/]/).pop()!.replace(/[\x00-\x1f<>:"|?*]/g, '').replace(/^\.+/, '').slice(-160) || 'file';
function hash(s: string) { let a = 0x811c9dc5, b = 0x1b873593; for (let i = 0; i < s.length; i++) { a = Math.imul(a ^ s.charCodeAt(i), 0x01000193); b = Math.imul(b ^ s.charCodeAt(i), 0x85ebca6b) ^ (b >>> 13); } return (a >>> 0).toString(16) + (b >>> 0).toString(16); }

/** Never asks for a permission, so a file also arrives while the app is closed. */
async function keep(f: File, name: string) {
  try { if (!(await native.keep(decodeURIComponent(f.uri.replace(/^file:\/\//, '')), name))) return false; } catch (e) { console.warn('[keep]', e); return false; }
  f.delete();
  return true;
}
/** Earlier versions left files in the app's own folder, where nobody could open them. */
export async function moveOut() { if (RECEIVED.exists) for (const f of RECEIVED.list()) if (f instanceof File) await keep(f, f.name); }

export async function incoming({ name, size, stamp }: { name: string; size: number; stamp?: string | number }) {
  if (!Number.isSafeInteger(size) || size < 0) fail('Bad size');
  const shown = clean(name);
  const id = hash([name, size, stamp].join('|'));
  if (active.has(id)) fail('This file is already on its way');
  if (!PARTS.exists) PARTS.create({ intermediates: true });
  const week = Date.now() - 7 * 86400_000;
  for (const e of PARTS.list()) if (e instanceof File && !active.has(e.name.replace('.part', '')) && (e.lastModified ?? week) < week) e.delete();
  const part = new File(PARTS, id + '.part');
  if (!part.exists) part.create();
  if (part.size > size) { part.delete(); part.create(); }
  const start = part.size;
  if (size - start > Paths.availableDiskSpace - 300e6) fail('Not enough free space on the phone');
  active.add(id);
  const h = part.open(FileMode.ReadWrite);
  h.offset = start;
  return {
    name: shown, start,
    write: (b: Uint8Array) => h.writeBytes(b),
    async finish() {
      h.close();
      active.delete(id);
      if (await keep(part, shown)) return shown;
      if (!RECEIVED.exists) RECEIVED.create({ intermediates: true });
      const dot = shown.lastIndexOf('.');
      const [base, ext] = dot > 0 ? [shown.slice(0, dot), shown.slice(dot)] : [shown, ''];
      let to = new File(RECEIVED, shown);
      for (let i = 1; to.exists; i++) to = new File(RECEIVED, `${base} (${i})${ext}`);
      await part.move(to);
      const saved = new File(RECEIVED, to.name);
      if (/\.(jpe?g|png|webp|gif|heic|mp4|m4v|mov|webm|3gp|mkv)$/i.test(saved.name)) {
        try { // the gallery makes its own copy, so ours can go
          const p = await requestPermissionsAsync(false, ['photo', 'video']);
          if (p.granted || p.accessPrivileges === 'limited') { await Asset.create(saved.uri); const n = saved.name; saved.delete(); return n; }
        } catch (e) { console.warn('[gallery]', e); }
      }
      return saved.name;
    },
    pause() { active.delete(id); try { h.close(); } catch {} },
  };
}
