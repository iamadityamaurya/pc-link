/**
 * Introduces a PC and its phones, then gets out of the way. It sees only sealed messages and stores nothing.
 * One Durable Object per PC. It sleeps while nobody talks, so a PC that waits all day costs next to nothing.
 */
import { DurableObject } from "cloudflare:workers";
import { ROOM, checkClaim, randomId } from "@pc-link/core";

const MAX_MESSAGE = 32 * 1024;
const MAX_PHONES = 8;
const MAX_PER_PHONE = 200; // messages in one connection. A link needs about 20

export default {
  async fetch(req, env) {
    const m = /^\/v1\/(pc|phone)\/([^/]+)$/.exec(new URL(req.url).pathname);
    if (!m || !ROOM.test(m[2])) return new Response("PC Link connection server\n", { status: m ? 400 : 200 });
    if (req.headers.get("Upgrade") !== "websocket") return new Response("WebSocket only\n", { status: 426 });
    return env.ROOMS.get(env.ROOMS.idFromName(m[2])).fetch(req);
  },
};

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong")); // answered without waking up
  }
  pc() { return this.ctx.getWebSockets("pc").find((w) => w.deserializeAttachment()?.ok); }

  fetch(req) {
    const [, , role, room] = new URL(req.url).pathname.split("/");
    if (role === "phone" && this.ctx.getWebSockets("phone").length >= MAX_PHONES) return new Response("Busy\n", { status: 503 });
    if (role === "pc" && this.ctx.getWebSockets("pc").length >= 4) return new Response("Busy\n", { status: 503 });
    const [theirs, mine] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(mine, [role]);
    if (role === "pc") {
      const nonce = randomId(24);
      mine.serializeAttachment({ role, room, nonce });
      mine.send(JSON.stringify({ t: "prove", nonce }));
    } else {
      mine.serializeAttachment({ role, id: randomId(9), n: 0 });
      mine.send(JSON.stringify({ t: "welcome", online: Boolean(this.pc()) }));
    }
    return new Response(null, { status: 101, webSocket: theirs });
  }

  webSocketMessage(ws, data) {
    if (typeof data !== "string" || data.length > MAX_MESSAGE) return ws.close(1009, "too large");
    let m;
    try { m = JSON.parse(data); } catch { return ws.close(1007, "bad message"); }
    const a = ws.deserializeAttachment();
    if (a.role === "pc" && !a.ok) {
      if (m.t !== "claim" || !checkClaim(a.room, a.nonce, m.key, m.sig)) return ws.close(4003, "wrong key");
      this.pc()?.close(4000, "replaced");
      ws.serializeAttachment({ role: "pc", ok: true });
      ws.send(JSON.stringify({ t: "welcome" }));
      for (const p of this.ctx.getWebSockets("phone")) p.send(JSON.stringify({ t: "pc", online: true }));
    } else if (a.role === "pc") {
      if (m.t !== "to") return;
      const p = this.ctx.getWebSockets("phone").find((w) => w.deserializeAttachment().id === m.id);
      p?.send(JSON.stringify({ t: "msg", d: String(m.d) }));
    } else {
      if (++a.n > MAX_PER_PHONE) return ws.close(1008, "too many messages");
      ws.serializeAttachment(a);
      if (m.t === "msg") this.pc()?.send(JSON.stringify({ t: "from", id: a.id, k: String(m.k), d: String(m.d) }));
    }
  }
  webSocketClose(ws) { this.gone(ws); }
  webSocketError(ws) { this.gone(ws); }
  gone(ws) {
    const a = ws.deserializeAttachment();
    if (a?.role === "phone") this.pc()?.send(JSON.stringify({ t: "leave", id: a.id }));
    if (a?.ok && !this.ctx.getWebSockets("pc").some((w) => w !== ws && w.deserializeAttachment()?.ok))
      for (const p of this.ctx.getWebSockets("phone")) p.send(JSON.stringify({ t: "pc", online: false }));
  }
}
