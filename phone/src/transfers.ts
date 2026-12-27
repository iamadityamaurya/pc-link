/** Files on their way, in both directions, one after another. A stopped one continues where it was. */
import { File, FileMode } from 'expo-file-system';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { sendFile } from '@pc-link/core';
import { get, messageOf, set } from './store';
import { need } from './link';
import { incoming } from './receive';
import type { Item, Transfer } from './types';

let next = 1;
let line: Promise<unknown> = Promise.resolve();
const stops = new Map<number, () => void>();
const change = (id: number, part: Partial<Transfer>) => {
  set({ transfers: get().transfers.map((t) => (t.id === id ? { ...t, ...part } : t)) });
  if (get().transfers.some((t) => t.state === 'running')) activateKeepAwakeAsync('transfer').catch(() => {}); else deactivateKeepAwake('transfer').catch(() => {});
};
export function track(way: 'in' | 'out', name: string, size: number, state: Transfer['state'] = 'running') {
  const id = next++;
  set({ transfers: [{ id, way, name, size, got: 0, state }, ...get().transfers].slice(0, 30) });
  let told = 0;
  return {
    id,
    move: (got: number) => { if (Date.now() - told > 150 || got === size) { told = Date.now(); change(id, { got }); } },
    end: (s: Transfer['state'], why?: string, retry?: () => void) => change(id, { state: s, why, retry }),
    run: () => change(id, { state: 'running' }),
  };
}
export function cancelTransfer(id: number) { stops.get(id)?.(); set({ transfers: get().transfers.filter((t) => t.id !== id) }); }

type Work = (t: ReturnType<typeof track>, stopped: () => boolean) => Promise<void>;
function queue(way: 'in' | 'out', name: string, size: number, work: Work) {
  const t = track(way, name, size, 'waiting');
  let off = false;
  stops.set(t.id, () => { off = true; });
  line = line.then(async () => {
    if (off) return;
    t.run();
    try { await work(t, () => off); t.end('done'); } catch (e) {
      t.end('stopped', messageOf(e), () => { cancelTransfer(t.id); queue(way, name, size, work); });
    } finally { stops.delete(t.id); }
  });
}

export async function pickAndSend() {
  const r = await File.pickFileAsync({ multipleFiles: true });
  if (r.canceled) return;
  for (const f of r.result) {
    queue('out', f.name, f.size, async (t) => {
      const h = f.open(FileMode.ReadOnly);
      try {
        const rpc = need();
        const job = sendFile(rpc, { name: f.name, size: f.size, stamp: f.lastModified ?? 0 }, async (at: number, n: number) => { h.offset = at; return h.readBytes(n); }, t.move);
        const before = stops.get(t.id);
        stops.set(t.id, () => { before?.(); rpc.cancel(job.id); });
        await job;
      } finally { h.close(); }
    });
  }
}

/** Copies a PC file to this phone. */
export function saveToPhone(i: Item) {
  queue('in', i.name, i.size ?? 0, async (t, stopped) => {
    const f = await incoming({ name: i.name, size: i.size ?? 0, stamp: `${i.path}|${i.time}` });
    try {
      for (let at = f.start; at < (i.size ?? 0); ) {
        if (stopped()) throw new Error('stopped');
        const { bytes } = await need().collect('read', { path: i.path, offset: at, length: 1024 * 1024 });
        if (!bytes.length) throw Object.assign(new Error('The file changed on the PC'), { user: true });
        await f.write(bytes);
        t.move((at += bytes.length));
      }
      await f.finish();
    } catch (e) { f.pause(); throw e; }
  });
}
