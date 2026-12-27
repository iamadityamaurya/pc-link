# PC Link

Open your PC on your phone, and your phone on your PC. Files, photos, videos, text and the live PC screen, over a direct encrypted link. No account, and no app to install on the PC: it runs from the terminal and opens in the browser.

**[Website](https://pclink-app.vercel.app)**. **Early version.** See [PLAN.md](PLAN.md) for the design, limits and next steps.

## Use it
1. On the PC, with [Node.js](https://nodejs.org) 20 or newer, run this. The control page opens in the browser:

       npx https://github.com/iamadityamaurya/pc-link/releases/latest/download/pc-link.tgz

2. On an Android phone (8 or newer), install [pc-link.apk](https://github.com/iamadityamaurya/pc-link/releases/latest/download/pc-link.apk) and scan the code from the control page.
3. On the control page, choose which PC folders to share. In the app, under Share, choose what the PC may open.

The two share one clipboard for text: copy on one, paste on the other. What you copy on the PC arrives also when the app is closed. Android lets only the open app read the clipboard, so from the phone it takes one tap: select text and choose **Copy to PC**, or use the button in PC Link's notification. Opening the app also works. Copies that a password manager marks as secret are left out, and each side can turn it off. On Linux with GNOME or X11 this needs `xclip`, elsewhere `wl-clipboard`.

Previews need `ffmpeg` on the PC. The live screen needs GStreamer with x264 on Linux, `ffmpeg` on Windows.

**Tested so far:** Linux with one Android phone. Windows is untested, and Mac cannot show its screen yet.

## The connection server
It only introduces the two devices: it passes on sealed setup messages it cannot read, and stores nothing. PC Link uses `link-server.adityamaurya.dev` unless you give it another one. To run your own, `signal/` works on the Cloudflare Workers free plan:

    cd signal && npx wrangler deploy
    cd .. && npm start -w pc -- --server https://<your worker address>

To try everything on one Wi-Fi without deploying:

    cd signal && npx wrangler dev --ip 0.0.0.0 --port 8799
    npm start -w pc -- --server http://<this PC's Wi-Fi address>:8799

## Work on it
Start with `npm install`, `npm run build -w web` and `npm start -w pc`.

- `npm test`: link, pairing, access rules, resuming and streaming, with a simulated phone.
- `npm run dev -w web`: control page. `cd phone && npx expo start --web`: phone screens with made-up data (`?link=failed`, `?busy`).
- Android app: `cd phone && npx expo prebuild -p android && cd android && ./gradlew assembleRelease`, then `scripts/sign-apk.sh` with your own key.
- `npm run pack`: the PC program as one file, `dist/pc-link.tgz`.
- `site/`: the public website.

## Licence
[MIT](LICENSE)
