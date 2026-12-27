export type Phone = { id: string; name: string; added: number; online: boolean; route?: "nearby" | "internet"; battery?: number; screen: boolean };
export type Transfer = { id: number; phone: string; way: "in" | "out"; name: string; size: number; got: number; state: "running" | "done" | "stopped"; at: number };
export type State = { name: string; server: { server: string; url: string }; receive: string; folders: { path: string; ok: boolean }[]; phones: Phone[]; transfers: Transfer[]; texts: { from: string; text: string; at: number }[]; clipboard: { on: boolean; works: boolean | null } };
export type Item = { name: string; path: string; dir?: boolean; size?: number; time?: number; kind?: "image" | "video" | "audio" | "file" };

export async function call<T = unknown>(method: string, path: string, body?: unknown): Promise<T> {
  const r = await fetch("/api/" + path, { method, body: body === undefined ? undefined : JSON.stringify(body) }).catch(() => { throw new Error("PC Link has stopped. Start it again in the terminal."); });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || "Something went wrong");
  return j;
}
export const url = (phone: string, op: string, path: string, save = false) => `/api/phones/${phone}/${op}?p=${encodeURIComponent(path)}${save ? "&save=1" : ""}`;
export function sendFile(phone: string, f: File) {
  return fetch(`/api/phones/${phone}/send?name=${encodeURIComponent(f.name)}&size=${f.size}&stamp=${f.lastModified}`, { method: "POST", body: f }).then(async (r) => { if (!r.ok) throw new Error((await r.json()).error); });
}
export const size = (n: number) => { const u = ["B", "KB", "MB", "GB", "TB"]; let i = 0; while (n >= 1000 && i < 4) { n /= 1000; i++; } return `${i && n < 10 ? n.toFixed(1) : Math.round(n)} ${u[i]}`; };
export const day = (t: number) => new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
