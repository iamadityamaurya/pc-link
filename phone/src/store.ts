import { useSyncExternalStore } from 'react';
import type { State } from './types';

let state: State = { link: 'starting', pcName: '', transfers: [], texts: [], folders: [], photos: false, clipboard: true, auto: false, how: false, stay: true };
const heard = new Set<() => void>();
export const get = () => state;
export function set(part: Partial<State>) { state = { ...state, ...part }; heard.forEach((f) => f()); }
export const listen = (f: () => void) => void heard.add(f);
export const useStore = () => useSyncExternalStore((f) => { heard.add(f); return () => heard.delete(f); }, get, get);
let timer: ReturnType<typeof setTimeout> | undefined;
/** A short message at the bottom of the screen. */
export function say(said: string) { clearTimeout(timer); set({ said }); timer = setTimeout(() => set({ said: undefined }), 3500); }
export const messageOf = (e: unknown) => ((e as { user?: boolean })?.user ? (e as Error).message : 'That did not work. Try again.');
