import QRCode from "qrcode";
import { Hero, Icon, Mark } from "./art";
import { Run } from "./run";

const REPO = "https://github.com/iamadityamaurya/pc-link";
const FILES = `${REPO}/releases/latest/download`;
const APK = `${FILES}/pc-link.apk`;
export default async function Page() {
  const qr = await QRCode.toString(APK, { type: "svg", margin: 0, errorCorrectionLevel: "L" });
  return (
    <>
      <header><a className="logo" href="#"><Mark />PC Link</a><a href={REPO}>GitHub</a></header>
      <div className="hero">
        <h1>Your PC and phone, linked.</h1>
        <div className="acts"><p>Files, photos, clipboard and screen. Direct and free.</p><a className="button main" href="#get">Get PC Link</a></div>
      </div>
      <Hero />

      <main>
        <section className="shots" aria-label="The phone app">
          <figure><figcaption><h2>See your PC’s photos</h2><p>They load as you scroll. Nothing fills up your phone.</p></figcaption><div className="phone"><img src="/app-photos.webp" width={780} height={1688} alt="Photos from the PC in the phone app" loading="lazy" /></div></figure>
          <figure><figcaption><h2>Send anything back</h2><p>Any file, any size. Tap, pick, done.</p></figcaption><div className="phone"><img src="/app-share.webp" width={780} height={1688} alt="Sending files to the PC in the phone app" loading="lazy" /></div></figure>
        </section>
        <section className="more" aria-label="What else it does">
          {([["clip", "Copy here, paste there", "One clipboard for both"], ["screen", "Watch your PC live", "From the sofa, or from anywhere"], ["again", "Big files don’t start over", "They go on where they stopped"], ["link", "Stays linked", "Also when the app is closed"]] as const).map(([i, h, p]) => <div key={i}><Icon name={i} /><div><h3>{h}</h3><p>{p}</p></div></div>)}
        </section>
      </main>

      <section className="get" id="get">
        <h2>Set it up once</h2>
        <ol>
          <li><h3>Run this once on your PC</h3><Run /><small>Then it starts with your PC and opens from your apps menu</small></li>
          <li><h3>Get the Android app</h3><div className="row"><div className="qr" role="img" aria-label="Code that opens the app download on your phone" dangerouslySetInnerHTML={{ __html: qr }} /><a className="button" href={APK}>Download</a></div><small>Android 8 or newer, 45 MB</small></li>
          <li><h3>Scan to pair</h3><svg className="scan" viewBox="0 0 220 130" aria-hidden="true"><rect x="12" y="14" width="116" height="78" rx="9" /><path d="M2 104h136" /><path className="code" d="M46 30h18v18H46zM76 30h18v18H76zM46 60h18v18H46zM76 60h7v7h-7zM87 71h7v7h-7z" /><rect x="158" y="24" width="52" height="98" rx="12" /><path className="aim" d="M170 62v-8h8M190 54h8v8M198 84v8h-8M178 92h-8v-8" /></svg><small>No account needed</small></li>
        </ol>
      </section>

      <footer>
        <p className="big">Your files never touch a server.</p>
        <div><p>Early version. Works on Linux with Android. Windows and Mac are new, and some mobile networks block direct links.</p>
        <nav><a href={REPO}>Source code</a><a href={`${REPO}/issues`}>Report a problem</a><a href={`${REPO}/blob/main/LICENSE`}>MIT licence</a></nav></div>
      </footer>
    </>
  );
}
