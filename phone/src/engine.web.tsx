/** Browser preview only: the same functions as engine.ts with made-up data. Never part of the phone app. */
import { View } from 'react-native';
import { get, say, set } from './store';
import type { Item, LinkState } from './types';

const q = new URLSearchParams(location.search);
const pic = (n: number) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300"><rect width="300" height="300" fill="hsl(${n * 47} 45% 62%)"/><circle cx="${60 + ((n * 53) % 180)}" cy="90" r="34" fill="hsl(${n * 47 + 40} 80% 85%)"/><path d="M0 ${200 + (n % 3) * 15}L110 130L190 210L250 160L300 210V300H0z" fill="hsl(${n * 47 + 190} 35% 28%)"/></svg>`)}`;
const media: Item[] = Array.from({ length: 22 }, (_, i) => ({ name: i % 5 === 2 ? `Clip ${i}.mp4` : `IMG_20${i}.jpg`, path: `/Pictures/${i}`, size: 3.2e6 + i * 1e5, time: 1.79e12 - i * 9e7, kind: i % 5 === 2 ? 'video' : 'image' }));
const tree: Record<string, Item[]> = {
  '/': ['Pictures', 'Films', 'College'].map((name) => ({ name, path: '/' + name, dir: true })),
  '/College': [{ name: 'Semester 5', path: '/College/Semester 5', dir: true }, { name: 'Assignment 3.pdf', path: '/College/a', size: 1.2e6, time: 1.79e12, kind: 'file' }, { name: 'Lecture 12 recording.mp4', path: '/Pictures/7', size: 1.84e9, time: 1.785e12, kind: 'video' }, { name: 'Notes on operating systems.docx', path: '/College/n', size: 88e3, time: 1.78e12, kind: 'file' }],
};
export let screenStream: unknown = null;
export async function start() {
  const link = (q.get('link') ?? 'linked') as LinkState;
  set({ link, pcName: 'Nitro', route: 'nearby', photos: q.has('photos'), folders: [{ name: 'Documents', uri: '1' }] });
  if (q.has('busy')) set({ transfers: [{ id: 1, way: 'out', name: 'Holiday clip.mp4', size: 412e6, got: 171e6, state: 'running' }, { id: 2, way: 'in', name: 'Slides.pptx', size: 8.4e6, got: 3e6, state: 'stopped', why: 'The connection was lost', retry() {} }, { id: 3, way: 'in', name: 'Assignment 3.pdf', size: 1.2e6, got: 1.2e6, state: 'done' }] });
}
export const connect = () => set({ link: 'looking' });
export const pair = async (_: string) => { throw Object.assign(new Error('That is not a PC Link code.'), { user: true }); };
export const unpair = async () => set({ link: 'unpaired' });
export const rpcList = async (p: string) => tree[p] ?? media;
export const rpcRecent = async () => media;
export const sendText = async (_: string) => { say('Copied on the PC'); return true; };
export const startScreen = (on: (s: string) => void) => { screenStream = {}; setTimeout(() => on('streaming'), 300); };
export const stopScreen = () => {};
export const thumbUrl = (p: string) => pic(Number(p.split('/').pop()) || 0);
export const fileUrl = thumbUrl;
export const pickAndSend = async () => {};
export const saveToPhone = (_: Item) => {};
export const cancelTransfer = (id: number) => set({ transfers: get().transfers.filter((t) => t.id !== id) });
export const addFolder = async () => {};
export const removeFolder = (_: string) => {};
export const allowPhotos = async () => set({ photos: true });
export const setStay = (stay: boolean) => set({ stay });
export const setClipboard = (clipboard: boolean) => set({ clipboard });
export const ScreenView = (_: { stream: unknown }) => <View style={{ flex: 1, backgroundColor: '#355070' }} />;
