/**
 * Requests over one data channel, the same in both directions. Text messages are JSON, binary ones carry file data.
 *   { q: id, op, ...args }   a request          { r: id, done | error | ... }   a reply
 *   [0][id u32][bytes]       data for a request I made      [1][id u32][bytes]   data I send with my request
 * `channel` needs: send(string | Uint8Array), buffered(), and it calls rpc.receive(message).
 */
export const PIECE = 60 * 1024;
const HIGH = 2 * 1024 * 1024;
/** One message must hold a whole copied text. Longer ones are left out, because half a text would be worse than none. */
export const clipFits = (text) => text.length <= 200_000 && new TextEncoder().encode(JSON.stringify(text)).length <= 200_000;
const user = (m) => Object.assign(new Error(m), { user: true });

export class Rpc {
  constructor(channel, handlers) {
    this.channel = channel;
    this.handlers = handlers;
    this.next = 1;
    this.mine = new Map(); // my requests: id -> { ok, fail, bytes, note }
    this.theirs = new Map(); // their requests: id -> { cancelled, bytes }
    this.waiters = [];
    this.closed = false;
  }

  request(op, args = {}, { bytes, note } = {}) {
    const id = this.next++;
    const p = new Promise((ok, fail) => {
      if (this.closed) return fail(user("Not connected"));
      this.mine.set(id, { ok, fail, bytes, note });
      try { this.channel.send(JSON.stringify({ q: id, op, ...args })); } catch { this.mine.delete(id); fail(user("Not connected")); }
    });
    p.id = id;
    return p;
  }
  async collect(op, args) {
    const parts = [];
    let n = 0;
    const reply = await this.request(op, args, { bytes: (b) => { parts.push(b.slice()); n += b.length; } });
    const all = new Uint8Array(n);
    n = 0;
    for (const p of parts) { all.set(p, n); n += p.length; }
    return { bytes: all, reply };
  }
  async json(op, args) { return JSON.parse(new TextDecoder().decode((await this.collect(op, args)).bytes)); }
  cancel(id) {
    const w = this.mine.get(id);
    if (!w) return;
    this.mine.delete(id);
    try { this.channel.send(JSON.stringify({ c: id })); } catch {}
    w.fail(user("Cancelled"));
  }
  /** Sends data that belongs to my request, and waits while the channel is full. */
  push(id, b) { return this.#bytes(1, id, b); }

  async #bytes(kind, id, b) {
    if (this.closed) return false;
    const out = new Uint8Array(5 + b.length);
    out[0] = kind;
    new DataView(out.buffer).setUint32(1, id);
    out.set(b, 5);
    try { this.channel.send(out); } catch { return false; }
    while (!this.closed && this.channel.buffered() > HIGH) await new Promise((r) => this.waiters.push(r));
    return !this.closed;
  }
  /** The channel calls this when its buffer has room again. */
  drained() { for (const w of this.waiters.splice(0)) w(); }

  receive(m) {
    if (this.closed) return;
    if (typeof m !== "string") {
      if (m.length < 5) return;
      const id = new DataView(m.buffer, m.byteOffset, m.length).getUint32(1);
      const b = m.subarray(5);
      return m[0] === 0 ? this.mine.get(id)?.bytes?.(b) : this.theirs.get(id)?.bytes?.(b);
    }
    let r;
    try { r = JSON.parse(m); } catch { return; }
    if (Number.isInteger(r?.q)) return void this.#serve(r);
    if (Number.isInteger(r?.c)) { const t = this.theirs.get(r.c); if (t) { t.cancelled = true; t.stop?.(); } return; }
    const w = this.mine.get(r?.r);
    if (!w) return;
    if (r.error) { this.mine.delete(r.r); return w.fail(user(String(r.error))); }
    w.note?.(r);
    if (r.done) { this.mine.delete(r.r); w.ok(r); }
  }

  async #serve({ q: id, op, ...args }) {
    const say = (body) => { try { if (!this.closed) this.channel.send(JSON.stringify({ r: id, ...body })); } catch {} };
    if (this.theirs.has(id) || this.theirs.size >= 64) return say({ error: "Too many requests at once" });
    const job = { cancelled: false };
    this.theirs.set(id, job);
    try {
      const run = Object.hasOwn(this.handlers, op) ? this.handlers[op] : null;
      if (!run) throw user("The other device does not support this. Update PC Link on it.");
      const send = async (b) => {
        for (let i = 0; i < b.length; i += PIECE) if (job.cancelled || !(await this.#bytes(0, id, b.subarray(i, i + PIECE)))) return false;
        return !job.cancelled;
      };
      const out = await run(args, { job, send, say, json: (v) => send(new TextEncoder().encode(JSON.stringify(v))) });
      if (!job.cancelled) say({ ...(out || {}), done: true });
    } catch (e) {
      if (!e?.user) console.error("[request]", op, e?.message);
      if (!job.cancelled) say({ error: e?.user ? e.message : "The other device could not do that" });
    } finally {
      this.theirs.delete(id);
    }
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    for (const w of this.mine.values()) w.fail(user("The connection was lost"));
    this.mine.clear();
    for (const t of this.theirs.values()) { t.cancelled = true; t.stop?.(); }
    this.theirs.clear();
    this.drained();
  }
}

/** Receives one file for a "write" request: gives ordered pieces to `sink.write` and reports what was saved. */
export function receiveInto(sink, size, start, { job, say }) {
  return new Promise((ok, fail) => {
    let got = start;
    let told = start;
    let chain = Promise.resolve();
    let over = false;
    const end = (f, v) => { if (!over) { over = true; f(v); } };
    job.stop = () => chain.then(() => end(fail, user("Cancelled")));
    job.bytes = (b) => {
      const copy = b.slice();
      chain = chain.then(async () => {
        if (over) return;
        if (got + copy.length > size) throw user("More data than announced");
        await sink.write(copy, got);
        got += copy.length;
        if (got - told >= 512 * 1024 || got === size) { told = got; say({ got }); }
        if (got === size) end(ok);
      }).catch((e) => end(fail, e));
    };
    say({ ready: true, start });
    if (start === size) end(ok);
  });
}

/** Sends one file with a "write" request. `read(offset, length)` gives bytes. Resolves with the last reply. */
export function sendFile(rpc, { name, size, stamp }, read, onProgress = () => {}) {
  let got = 0;
  let over = false;
  let wake = () => {};
  const p = rpc.request("write", { name, size, stamp }, { note: (r) => {
    if (r.ready) { got = r.start; onProgress(got); pump(r.start); }
    if (r.got) { got = r.got; onProgress(got); wake(); }
  } });
  p.then(() => { over = true; wake(); }, () => { over = true; wake(); });
  async function pump(at) {
    try {
      while (at < size && !over) {
        while (at - got > 4 * 1024 * 1024 && !over) await new Promise((r) => (wake = r));
        const block = await read(at, Math.min(512 * 1024, size - at));
        if (!block.length) throw new Error("short read");
        for (let i = 0; i < block.length && !over; i += PIECE) await rpc.push(p.id, block.subarray(i, i + PIECE));
        at += block.length;
      }
    } catch { rpc.cancel(p.id); }
  }
  return p;
}
