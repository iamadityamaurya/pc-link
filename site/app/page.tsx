import QRCode from "qrcode";
import { Copy } from "./copy";

const REPO = "https://github.com/iamadityamaurya/pc-link";
const FILES = `${REPO}/releases/latest/download`;
const APK = `${FILES}/pc-link.apk`;
const RUN = `npx ${FILES}/pc-link.tgz`;

const CAN = [
  ["Open PC folders on the phone", "Only the folders you choose. Videos play and seek straight from the PC, without copying them first."],
  ["Open phone photos on the PC", "They show up in the browser while the two are linked, even with the app closed. Save only the ones you want."],
  ["Send files both ways", "If the link drops halfway, the transfer continues where it stopped."],
  ["One clipboard", "Copy on the PC, paste on the phone, even with the app closed. From the phone it takes one tap."],
  ["Watch the PC screen", "Live on the phone. Viewing only: the phone cannot click or type."],
];

export default async function Page() {
  const qr = await QRCode.toString(APK, { type: "svg", margin: 0, errorCorrectionLevel: "L" });
  return (
    <>
      <header><strong>PC Link</strong><a href={REPO}>Source on GitHub</a></header>
      <main>
        <section className="hero">
          <h1><span>Your PC on your phone.</span> <span>Your phone on your PC.</span></h1>
          <p>Files, photos, videos and the live screen, over a direct encrypted link between the two. Free, open source, and there is no account to make.</p>
          <div className="acts"><a className="button main" href="#set-up">Set it up</a><a className="button" href={APK}>Download for Android</a></div>
        </section>

        <div className="stage" role="img" aria-label="A terminal on the PC, linked by an orange cord to the PC Link app on a phone">
          <div className="term"><i>On the PC</i><code><b>$</b> npx pc-link.tgz{"\n\n"}  PC Link is on.{"\n\n"}  Control page   http://localhost:8787{"\n"}  Stop           Ctrl+C{"\n\n"}  Reachable<span /></code></div>
          <svg className="cord" viewBox="0 0 400 120" preserveAspectRatio="none"><path d="M0 30 C 110 30, 130 100, 220 92 S 330 40, 400 40" /><path className="bead" d="M0 30 C 110 30, 130 100, 220 92 S 330 40, 400 40" /></svg>
          <picture className="phone"><source srcSet="/photos-dark.webp" media="(prefers-color-scheme: dark)" /><img src="/photos.webp" width={620} height={1363} alt="" /></picture>
        </div>

        <section id="set-up">
          <h2>Set it up</h2>
          <ol className="steps">
            <li><div><h3>Run this on your PC</h3><p>You need <a href="https://nodejs.org">Node.js</a> 20 or newer. It opens a page in your browser, and stops when you close the terminal.</p></div>
              <div className="cmd"><code>{RUN}</code><Copy text={RUN} /></div></li>
            <li><div><h3>Install the app on your phone</h3><p>Android 8 or newer, 45 MB. It is not from the Play Store, so Android asks you to allow the install.</p></div>
              <div className="get"><div className="qr" role="img" aria-label="Code that opens the app download on your phone" dangerouslySetInnerHTML={{ __html: qr }} /><div><p>Scan this with the phone's camera, or</p><a className="button" href={APK}>Download the APK</a></div></div></li>
            <li><div><h3>Link the two</h3><p>Tap <b>Scan the code</b> in the app and point it at the code on your PC. Then choose what each side may open.</p></div></li>
          </ol>
        </section>

        <section className="split">
          <h2>What you can do</h2>
          <dl>{CAN.map(([t, d]) => <div key={t}><dt>{t}</dt><dd>{d}</dd></div>)}</dl>
        </section>

        <section className="split">
          <h2>Where your files go</h2>
          <div className="prose">
            <p>From one device to the other, and nowhere else. A small server helps the two find each other, then steps out. It sees sealed messages it cannot read, and it stores nothing.</p>
            <p>Nothing is shared until you choose it. A paired phone can look and copy, but never change or delete what is on the PC.</p>
          </div>
        </section>

        <section className="split">
          <h2>What to know first</h2>
          <ul className="prose">
            <li>This is an early version. It has been used on Linux. Windows should work but has not been tested, and Mac cannot show its screen yet.</li>
            <li>The same Wi-Fi works best. Some mobile networks block direct links, and PC Link then says so instead of sending files through a server.</li>
            <li>To stay linked while the app is closed, Android shows a small notification. You can turn that off.</li>
            <li>Photo previews need <code>ffmpeg</code> on the PC. The live screen needs it on Windows, and GStreamer on Linux.</li>
            <li>There is no iPhone app.</li>
          </ul>
        </section>
      </main>
      <footer><span>Open source under the MIT licence.</span><a href={`${REPO}/issues`}>Report a problem</a></footer>
    </>
  );
}
