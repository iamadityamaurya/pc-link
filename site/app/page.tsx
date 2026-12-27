import QRCode from "qrcode";
import { Copy } from "./copy";
import { Scene } from "./scene";

const REPO = "https://github.com/iamadityamaurya/pc-link";
const FILES = `${REPO}/releases/latest/download`;
const APK = `${FILES}/pc-link.apk`;
const RUN = `npx ${FILES}/pc-link.tgz`;
const Mark = () => <svg className="mark" viewBox="0 0 40 28" aria-hidden="true"><path d="M7 7C7 26 33 2 33 21" /><circle cx="7" cy="7" r="5" /><circle cx="33" cy="21" r="5" /></svg>;

export default async function Page() {
  const qr = await QRCode.toString(APK, { type: "svg", margin: 0, errorCorrectionLevel: "L" });
  return (
    <>
      <div className="hero">
        <header><a className="logo" href="#"><Mark />PC Link</a><a href={REPO}>GitHub</a></header>
        <h1>Your PC and phone, linked.</h1>
        <p>Files, photos, clipboard and screen. Direct and free.</p>
        <div className="acts"><a className="button main" href="#get">Get PC Link</a></div>
        <Scene />
      </div>

      <main>
        <section className="tiles" aria-label="What it does">
          <article className="sky"><h2>Open each other’s files</h2><div className="page"><p><i /><i /><i /></p><img src="/page.webp" width={937} height={732} alt="Phone photos on the PC, in the browser" loading="lazy" /></div><div className="phone"><img src="/app.webp" width={780} height={1688} alt="PC photos in the phone app" loading="lazy" /></div></article>
          <article className="ink"><h2>Copy here. Paste there.</h2>
            <div className="clip" aria-hidden="true"><div className="keys"><kbd>Ctrl</kbd><kbd>C</kbd></div><div className="from"><mark>See you at 7, gate 4</mark></div><svg viewBox="0 0 60 90"><path d="M30 4C30 50 30 40 30 82" /></svg><div className="to"><b>Paste</b><span>See you at 7, gate 4</span></div></div></article>
          <article className="orange"><h2>Watch your PC live</h2>
            <div className="flat" aria-hidden="true"><div className="desk"><div className="win a"><i /><i /><i /><u /><u /><u /></div><div className="win b"><i /><i /><i /><div className="bars">{[38, 62, 48, 84, 70].map((h) => <s key={h} style={{ height: `${h}%` }} />)}</div></div><div className="dock"><i /><i /><i /><i /></div></div></div></article>
          <article className="grey"><h2>Big files pick up where they stopped</h2>
            <div className="sent" aria-hidden="true">{[["Holiday.mp4", "MP4", "1.8 GB", 68], ["Slides.pptx", "PPT", "24 MB", 100]].map(([n, k, s, p]) => <div key={n}><em>{k}</em><span><b>{n}</b><small>{p === 100 ? "Done" : `${p}% of ${s}`}</small><i><u style={{ width: `${p}%` }} /></i></span></div>)}</div></article>
        </section>
      </main>

      <section className="get" id="get">
        <h2>Three steps</h2>
        <ol>
          <li><h3>Run this on your PC</h3><div className="cmd"><code>{RUN}</code><Copy text={RUN} /></div><small>Needs <a href="https://nodejs.org">Node.js</a> 20 or newer</small></li>
          <li><h3>Get the Android app</h3><div className="row"><div className="qr" role="img" aria-label="Code that opens the app download on your phone" dangerouslySetInnerHTML={{ __html: qr }} /><a className="button" href={APK}>Download</a></div><small>Android 8 or newer, 45 MB</small></li>
          <li><h3>Scan to pair</h3><svg className="scan" viewBox="0 0 220 130" aria-hidden="true"><rect x="4" y="14" width="124" height="80" rx="9" /><path className="base" d="M0 98h132l-8 10H8z" /><g className="dots"><path d="M44 32h16v16H44zM72 32h16v16H72zM44 60h16v16H44zM72 60h7v7h-7zM81 69h7v7h-7z" /></g><rect className="ph" x="156" y="22" width="52" height="102" rx="12" /><path className="aim" d="M168 58v-8h8M188 50h8v8M196 82v8h-8M176 90h-8v-8" /><path className="ray" d="M136 54h14" /></svg><small>No account needed</small></li>
        </ol>
      </section>

      <footer>
        <p className="big">Your files never touch a server.</p>
        <div><p>Early version. Works on Linux with Android. Windows is untested, and some mobile networks block direct links.</p>
        <nav><a href={REPO}>Source code</a><a href={`${REPO}/issues`}>Report a problem</a><a href={`${REPO}/blob/main/LICENSE`}>MIT licence</a></nav></div>
      </footer>
    </>
  );
}
