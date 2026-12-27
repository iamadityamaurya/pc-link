# PC Link v2: plan

One link between a phone and a PC, usable in both directions, from the same Wi-Fi or across the internet.
The PC needs no installed app: one terminal command, then the browser. The phone has a real app.

## What makes it different
1. **Open, don't copy.** Files stay where they are. A 10 GB film plays on a phone with 2 GB free, because only the part being watched is sent.
2. **No account, and a server that knows nothing.** Pairing is a QR code. Setup messages are encrypted between the two devices, so whoever runs the server cannot read them or pose as your PC.
3. **Both ways, same features.** The phone opens PC files; the PC browser opens phone files.
4. **The cord.** Both screens show the link itself as a line between the two device names: solid when direct, dashed while searching, cut when it fails. It also says whether you are on the same network.

## Parts
| Folder | What | Runs on |
|---|---|---|
| `core/` | Pairing, encryption of setup messages, request protocol. Plain JavaScript shared by all | everywhere |
| `signal/` | Introduces the devices. Stores nothing | Cloudflare Workers free plan |
| `pc/` | Terminal program: link, files, screen, and the local control page | Node 20+, Linux and Windows |
| `web/` | Control page, Next.js static export served by `pc/` on localhost | PC browser |
| `phone/` | Android app, React Native (Expo) | phone |

## Security
- The PC has a signing key (proves it owns its room on the server) and a box key (encrypts to each phone). The room name is the hash of the signing key, so the server needs no database.
- The QR code holds the room, the PC's box key and a one-time secret (5 minutes, 5 tries). The phone answers with its own key, encrypted.
- Every offer and answer is encrypted and signed for one phone and one attempt, so replays fail. WebRTC then encrypts the data itself.
- The control page listens on 127.0.0.1 only, needs a token, and checks the Host header.
- Each device shares only the folders its owner chose. Nothing can be changed or deleted remotely, only added to the receive folder.

## Low storage
- Files stream in blocks, thumbnails have a size cap, and unfinished transfers resume instead of starting over.
- The server keeps nothing. The control page is static files.

## Steps
1. Link, files both ways, transfers that resume, clipboard, PC screen on the phone. **This version.**
2. Keep the phone linked while the app is closed (Android foreground service). **Done.** Phone notifications on the PC.
3. Phone screen on the PC, optional own relay (TURN) for networks that block direct links.
4. Mac, and an iPhone app with the smaller set iOS allows.

## Known limits
- Without a relay some networks cannot connect. The app says so instead of hanging.
- Android lets an app read the clipboard only while it is in front, so phone copies reach the PC with one tap, or when the app is opened.
- The background service holds no wake lock. A sleeping phone may lose the link, and links again when it wakes.
