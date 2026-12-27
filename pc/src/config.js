/** Settings of this PC: its keys, paired phones and shared folders. One file, readable only by its owner. */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { newBoxKeys, newSignKeys, randomId } from "@pc-link/core";

const HOME = os.homedir();
export const WINDOWS = process.platform === "win32";
export const DIR = process.env.PCLINK_HOME || (WINDOWS ? path.join(process.env.APPDATA || HOME, "pc-link") : path.join(process.env.XDG_CONFIG_HOME || path.join(HOME, ".config"), "pc-link"));
const FILE = path.join(DIR, "config.json");
export const DEFAULT_SERVER = process.env.PCLINK_SERVER || "https://link-server.adityamaurya.dev"; // only introduces the devices; run your own with signal/

export const save = () => {
  fs.writeFileSync(FILE + ".tmp", JSON.stringify(config, null, 2), { mode: 0o600 });
  fs.renameSync(FILE + ".tmp", FILE);
};
fs.mkdirSync(DIR, { recursive: true, mode: 0o700 });
export const config = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, "utf8")) : {
  name: os.hostname(),
  server: DEFAULT_SERVER,
  sign: newSignKeys(),
  box: newBoxKeys(),
  token: randomId(24),
  folders: [], // nothing is shared until the owner chooses it
  receive: path.join(HOME, "Downloads", "PC Link"),
  phones: [], // { id, key, name, added }
  ice: ["stun:stun.cloudflare.com:3478", "stun:stun.l.google.com:19302"],
};
if (!fs.existsSync(FILE)) save();
