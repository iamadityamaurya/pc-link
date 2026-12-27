export type User = Error & { user?: boolean };
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Reply = any;
export type Context = { job: { cancelled: boolean; stop?: () => void; bytes?: (b: Uint8Array) => void }; send(b: Uint8Array): Promise<boolean>; say(body: object): void; json(v: unknown): Promise<boolean> };
export class Rpc {
  constructor(channel: { send(m: string | Uint8Array): void; buffered(): number }, handlers: Record<string, (args: any, ctx: Context) => unknown>);
  closed: boolean;
  request(op: string, args?: object, on?: { bytes?: (b: Uint8Array) => void; note?: (r: Reply) => void }): Promise<Reply> & { id: number };
  collect(op: string, args?: object): Promise<{ bytes: Uint8Array; reply: Reply }>;
  json(op: string, args?: object): Promise<unknown>;
  cancel(id: number): void;
  receive(m: string | Uint8Array): void;
  drained(): void;
  close(): void;
}
export function receiveInto(sink: { write(b: Uint8Array, at: number): unknown }, size: number, start: number, ctx: Context): Promise<void>;
export function sendFile(rpc: Rpc, f: { name: string; size: number; stamp?: string | number }, read: (at: number, n: number) => Promise<Uint8Array>, onProgress?: (got: number) => void): Promise<Reply> & { id: number };
export function clipFits(text: string): boolean;
export function encode(b: Uint8Array): string;
export function decode(s: string): Uint8Array;
export function useRandom(fill: (n: number) => Uint8Array): void;
export function randomId(n?: number): string;
export type Keys = { pub: string; secret: string };
export function newBoxKeys(): Keys;
export function newSignKeys(): Keys;
export function roomOf(signPub: string): string;
export function seal(value: unknown, theirPub: string, mySecret: string): string;
export function open(sealed: string, theirPub: string, mySecret: string): unknown | null;
export function pairLink(p: { server: string; room: string; key: string; secret: string }): string;
export function readPairLink(s: string): { server: string; room: string; key: string; secret: string } | null;
