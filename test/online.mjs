/** Pairs and links a simulated phone with a running PC program. node test/online.mjs <pairing link> <empty folder> */
import { TestPhone } from "./phone.mjs"; import { createHash } from "node:crypto";
const t = Date.now(); const p = new TestPhone(process.argv[2], { dir: process.argv[3] });
console.log("PC online:", (await p.open()).online); console.log("pair:", (await p.pair()).type);
const rpc = await p.link(); console.log("linked after ms:", Date.now() - t); p.ws.close(); await new Promise((r) => setTimeout(r, 500));
const h = createHash("sha256"); for (let o = 0; o < 8e6; o += 1048576) h.update((await rpc.collect("read", { path: "/share/a.bin", offset: o, length: 1048576 })).bytes);
console.log("file with server disconnected:", h.digest("hex")); p.close(); setTimeout(() => process.exit(), 300);
