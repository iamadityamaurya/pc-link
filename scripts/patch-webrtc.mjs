/** Lets a PC link that uses the phone's own hotspot. Runs after "npm install".
 * Android does not list that hotspot as a network, and WebRTC's network monitor then gives it no UDP socket. Without the monitor, WebRTC asks the system for all addresses itself.
 * react-native-webrtc 155 has no option for it. */
import fs from "node:fs"; import path from "node:path";
const f = path.join(import.meta.dirname, "../node_modules/react-native-webrtc/android/src/main/java/com/oney/WebRTCModule/WebRTCModule.java");
const at = "        mFactory = PeerConnectionFactory.builder()\n";
const to = "        PeerConnectionFactory.Options pcLink = new PeerConnectionFactory.Options();\n        pcLink.disableNetworkMonitor = true;\n" + at + "                           .setOptions(pcLink)\n";
if (fs.existsSync(f)) { // not there when only the PC part is installed
  const t = fs.readFileSync(f, "utf8");
  if (!t.includes(to)) {
    if (t.split(at).length !== 2) throw new Error("react-native-webrtc changed. Check scripts/patch-webrtc.mjs");
    fs.writeFileSync(f, t.replace(at, to));
  }
}
