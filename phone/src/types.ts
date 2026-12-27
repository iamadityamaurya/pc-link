export type Item = { name: string; path: string; dir?: boolean; size?: number; time?: number; kind?: 'image' | 'video' | 'audio' | 'file' };
export type LinkState = 'starting' | 'unpaired' | 'looking' | 'offline' | 'linked' | 'failed';
export type Transfer = { id: number; way: 'in' | 'out'; name: string; size: number; got: number; state: 'waiting' | 'running' | 'done' | 'stopped'; why?: string; retry?: () => void };
export type Folder = { name: string; uri: string };
export type State = {
  link: LinkState; pcName: string; route?: 'nearby' | 'internet'; why?: string;
  transfers: Transfer[]; texts: { text: string; at: number }[]; folders: Folder[]; photos: boolean;
  clipboard: boolean; // the same clipboard on phone and PC
  auto: boolean; // copies on the phone go out by themselves
  how: boolean; // the pop-up that explains how to turn that on
  stay: boolean; // keep the link while the app is closed
  said?: string;
};
