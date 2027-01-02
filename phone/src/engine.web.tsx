/** Browser preview only: the same functions as engine.ts with made-up data. Never part of the phone app. */
import { View } from 'react-native';
import { get, say, set } from './store';
import { pic as draw } from './pics';
import type { Item, LinkState } from './types';

const q = new URLSearchParams(location.search);
const pic = (n: number) => `data:image/svg+xml,${encodeURIComponent(draw(n))}`;
const now = Date.now(), ago = (d: number) => now - d * 864e5;
const media: Item[] = Array.from({ length: 22 }, (_, i) => ({ name: i % 5 === 2 ? `Clip ${i}.mp4` : `IMG_20${i}.jpg`, path: `/Pictures/${i}`, size: 3.2e6 + i * 1e5, time: now - i * 9e7, kind: i % 5 === 2 ? 'video' : 'image' }));
const tree: Record<string, Item[]> = {
  '/': ['Pictures', 'Films', 'College'].map((name) => ({ name, path: '/' + name, dir: true })),
  '/College': [...['Assignments', 'Semester 5'].map((name) => ({ name, path: '/College/' + name, dir: true })), ...([['Timetable.pdf', 1.2e6], ['Notes on operating systems.docx', 88e3], ['Lecture 12 recording.mp4', 1.84e9], ['Lab marks.xlsx', 24e3], ['Group project.pptx', 8.4e6], ['Assignment 3.pdf', 640e3], ['Field trip.zip', 212e6]] as const).map(([name, size], i): Item => ({ name, path: name.endsWith('mp4') ? '/Pictures/7' : '/College/' + name, size, time: ago(i * 2 + 1), kind: name.endsWith('mp4') ? 'video' : 'file' }))],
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
export const look = (i: Item) => !/recording|docx/.test(i.name);
export const pickAndSend = async () => {};
export const saveToPhone = (_: Item) => {};
export const cancelTransfer = (id: number) => set({ transfers: get().transfers.filter((t) => t.id !== id) });
export const addFolder = async () => {};
export const removeFolder = (_: string) => {};
export const allowPhotos = async () => set({ photos: true });
export const setStay = (stay: boolean) => set({ stay });
export const setClipboard = (clipboard: boolean) => set({ clipboard });
export const setAuto = () => set({ auto: !get().auto });
export const openInfo = () => {};
export const showHow = (how: boolean) => set({ how });
export const offerAuto = () => { if (q.has('how')) showHow(true); };
export const ScreenView = (_: { stream: unknown }) => <View style={{ flex: 1, backgroundColor: '#355070' }} />;
