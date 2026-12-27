"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { call, day, sendFile, size, url, type Item, type Phone, type State } from "./api";
import { Cord } from "./cord";

export default function Page() {
  const [s, setState] = useState<State | null>(null);
  const [lost, setLost] = useState("");
  const [pairing, setPairing] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [said, say] = useState("");
  useEffect(() => {
    const e = new EventSource("/api/events");
    e.onmessage = (m) => { setState(JSON.parse(m.data)); setLost(""); };
    e.onerror = () => setLost("PC Link is not running. Start it again in the terminal, and this page comes back by itself.");
    return () => e.close();
  }, []);
  useEffect(() => { if (said) { const t = setTimeout(() => say(""), 5000); return () => clearTimeout(t); } }, [said]);
  const count = s?.phones.length ?? 0;
  const was = useRef<number | null>(null);
  useEffect(() => { if (s && was.current !== null && count > was.current) setPairing(false); if (s) was.current = count; }, [count, s]);
  if (!s) return <main className="blank">{lost || "Starting"}</main>;
  const phone = s.phones.find((p) => p.id === picked) ?? s.phones.find((p) => p.online) ?? s.phones[0];
  const running = s.transfers.find((t) => t.state === "running");
  return (
    <>
      {lost && <div className="lost" role="alert">{lost}</div>}
      <header className="link">
        <div className="end"><small>This PC</small><strong>{s.name}</strong></div>
        <div className="mid">
          <Cord state={phone?.online ? "linked" : s.server.server === "online" ? "looking" : "cut"} busy={running?.way} />
          <span role="status">{!phone ? "No phone yet" : phone.online ? (phone.route === "nearby" ? "Direct, same network" : "Direct, over the internet") : s.server.server === "online" ? "Waiting for the phone" : "Cannot reach the connection server"}</span>
        </div>
        <div className="end right">
          <small>{phone?.online && phone.battery != null ? `${phone.battery}% battery` : "Phone"}</small>
          {s.phones.length > 1 ? <select aria-label="Phone" value={phone?.id} onChange={(e) => setPicked(e.target.value)}>{s.phones.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select> : <strong>{phone?.name ?? "Not paired"}</strong>}
        </div>
      </header>
      {!phone || pairing ? <Pair first={!phone} close={() => setPairing(false)} /> : (
        <main className="work">
          <Browser key={phone.id} phone={phone} />
          <aside>
            <Send phone={phone} say={say} />
            <Texts s={s} phone={phone} say={say} />
            <Transfers s={s} />
            <Shared s={s} say={say} />
            <section>
              <h2>Phones</h2>
              <ul className="plain">{s.phones.map((p) => <li key={p.id}><span>{p.name}<small>{p.online ? "Linked now" : `Paired ${day(p.added)}`}</small></span><button className="quiet" onClick={() => confirm(`Remove ${p.name}? It will need a new code to connect again.`) && call("DELETE", `phones/${p.id}`)}>Remove</button></li>)}</ul>
              <button onClick={() => setPairing(true)}>Pair another phone</button>
            </section>
          </aside>
        </main>
      )}
      <div className="said" role="status">{said}</div>
    </>
  );
}

function Pair({ first, close }: { first: boolean; close: () => void }) {
  const [p, setP] = useState<{ qr: string; link: string; until: number } | null>(null);
  const [left, setLeft] = useState(300);
  const [copied, setCopied] = useState(false);
  const fresh = useCallback(() => { setCopied(false); call<{ qr: string; link: string; until: number }>("POST", "pair").then(setP); }, []);
  useEffect(() => { fresh(); }, [fresh]);
  useEffect(() => { const t = setInterval(() => p && setLeft(Math.max(0, Math.round((p.until - Date.now()) / 1000))), 500); return () => clearInterval(t); }, [p]);
  return (
    <main className="pair">
      <div>
        <h1>Scan this with your phone</h1>
        <p>Open the PC Link app and point it at the code. The two devices then trust each other, and no one else gets in. There is no account to make.</p>
        <p className="soft">{left > 0 ? `Works once, for ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")} more.` : "This code has expired."}</p>
        <div className="acts">
          {left === 0 && <button className="main" onClick={fresh}>Show a new code</button>}
          <button onClick={() => p && navigator.clipboard.writeText(p.link).then(() => setCopied(true))}>{copied ? "Copied" : "Copy as text"}</button>
          {!first && <button onClick={close}>Back</button>}
        </div>
      </div>
      <div className={left ? "qr" : "qr old"} role="img" aria-label="Pairing code" dangerouslySetInnerHTML={{ __html: p?.qr ?? "" }} />
    </main>
  );
}

function Browser({ phone }: { phone: Phone }) {
  const [tab, setTab] = useState<"recent" | "files">("recent");
  const [path, setPath] = useState("/");
  const [items, setItems] = useState<Item[] | null>(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState<number | null>(null);
  const [again, setAgain] = useState(0);
  useEffect(() => {
    if (!phone.online) return;
    let live = true;
    setItems(null); setError("");
    (tab === "recent" ? call<Item[]>("GET", `phones/${phone.id}/recent`) : call<Item[]>("GET", `phones/${phone.id}/list?p=${encodeURIComponent(path)}`).then((l) => l.map((i) => ({ ...i, path: (path === "/" ? "" : path) + "/" + i.name }))))
      .then((l) => live && setItems(l), (e) => live && setError(e.message));
    return () => { live = false; };
  }, [phone.id, phone.online, tab, path, again]);
  const files = (items ?? []).filter((i) => !i.dir);
  const crumbs = path.split("/").filter(Boolean);
  return (
    <section className="browser">
      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === "recent"} onClick={() => setTab("recent")}>Camera and videos</button>
        <button role="tab" aria-selected={tab === "files"} onClick={() => setTab("files")}>Folders</button>
      </div>
      {tab === "files" && crumbs.length > 0 && <nav className="crumbs" aria-label="Folder"><button onClick={() => setPath("/")}>{phone.name}</button>{crumbs.map((c, i) => <button key={i} onClick={() => setPath("/" + crumbs.slice(0, i + 1).join("/"))}>{c}</button>)}</nav>}
      {!phone.online ? <Note title={`${phone.name} is not linked`}>Open the PC Link app on it. Its photos and folders appear here as soon as it connects.</Note>
        : error ? <Note title="Could not open this">{error}<br /><button onClick={() => setAgain(again + 1)}>Try again</button></Note>
        : !items ? <div className="grid" aria-busy="true">{Array.from({ length: 12 }, (_, i) => <span key={i} className="wait" />)}</div>
        : !items.length ? <Note title="Nothing here yet">{tab === "recent" ? "Allow photos in the app on your phone to see them here." : path === "/" ? "Choose which folders to share in the app on your phone." : "This folder is empty."}</Note>
        : tab === "recent" ? <div className="grid">{items.map((i, n) => <button key={i.path} title={i.name} onClick={() => setOpen(n)}><Thumb phone={phone.id} item={i} />{i.kind === "video" && <em>Video</em>}</button>)}</div>
        : <ul className="rows">{items.map((i) => <li key={i.path}><button onClick={() => (i.dir ? setPath(i.path) : setOpen(files.indexOf(i)))}>
            <span className={i.dir ? "pic dir" : "pic"}>{i.kind === "image" || i.kind === "video" ? <Thumb phone={phone.id} item={i} /> : i.dir ? "" : (i.name.includes(".") ? i.name.split(".").pop()! : "file").slice(0, 4)}</span>
            <b>{i.name}</b><small>{i.dir ? "Folder" : size(i.size ?? 0)}</small><small>{i.time ? day(i.time) : ""}</small></button></li>)}</ul>}
      {open !== null && files[open] && <Viewer phone={phone.id} items={files} at={open} go={setOpen} />}
    </section>
  );
}
const Note = ({ title, children }: { title: string; children: React.ReactNode }) => <div className="note"><h2>{title}</h2><p>{children}</p></div>;
function Thumb({ phone, item }: { phone: string; item: Item }) {
  const [bad, setBad] = useState(false);
  return bad ? <span className="bad">{item.name}</span> : <img loading="lazy" decoding="async" src={url(phone, "thumb", item.path)} alt={item.name} onError={() => setBad(true)} />;
}

function Viewer({ phone, items, at, go }: { phone: string; items: Item[]; at: number; go: (n: number | null) => void }) {
  const box = useRef<HTMLDialogElement>(null);
  const [bad, setBad] = useState(false);
  const i = items[at];
  useEffect(() => { box.current?.showModal(); }, []);
  useEffect(() => { setBad(false); }, [at]);
  const src = url(phone, "file", i.path);
  return (
    <dialog ref={box} className="viewer" onClose={() => go(null)} aria-label={i.name} onKeyDown={(e) => { if ((e.target as HTMLElement).tagName === "VIDEO") return; if (e.key === "ArrowLeft" && at) go(at - 1); if (e.key === "ArrowRight" && at < items.length - 1) go(at + 1); }}>
      <div className="bar"><span><b>{i.name}</b><small>{size(i.size ?? 0)}. Playing from the phone, not saved here.</small></span><a className="button main" href={url(phone, "file", i.path, true)} download>Save to PC</a><button onClick={() => box.current?.close()}>Close</button></div>
      <div className="stage" key={i.path}>
        {bad || i.kind === "file" ? <p>{i.kind === "file" ? "Save it to the PC to open it." : "This browser cannot show this format. Save it to open it with another program."}</p>
          : i.kind === "image" ? <img src={src} alt={i.name} onError={() => setBad(true)} /> : i.kind === "video" ? <video src={src} controls autoPlay onError={() => setBad(true)} /> : <audio src={src} controls autoPlay onError={() => setBad(true)} />}
      </div>
      <div className="bar low"><button disabled={!at} onClick={() => go(at - 1)}>Previous</button><small>{at + 1} of {items.length}</small><button disabled={at === items.length - 1} onClick={() => go(at + 1)}>Next</button></div>
    </dialog>
  );
}

function Send({ phone, say }: { phone: Phone; say: (t: string) => void }) {
  const [over, setOver] = useState(false);
  const queue = useRef(Promise.resolve());
  const send = useCallback((list: Iterable<File>) => { for (const f of list) queue.current = queue.current.then(() => sendFile(phone.id, f)).catch((e) => say(`${f.name}: ${e.message}`)); }, [phone.id, say]);
  useEffect(() => {
    const on = (e: DragEvent) => { if (!e.dataTransfer?.types.includes("Files")) return; e.preventDefault(); setOver(e.type === "dragover"); if (e.type === "drop" && phone.online) send([...e.dataTransfer.files]); };
    for (const t of ["dragover", "drop", "dragleave"] as const) addEventListener(t, on);
    return () => { for (const t of ["dragover", "drop", "dragleave"] as const) removeEventListener(t, on); };
  }, [phone.online, send]);
  return (
    <label className={`drop ${over ? "over" : ""} ${phone.online ? "" : "off"}`}>
      <b>Send files to {phone.name}</b><span>{phone.online ? "Drop them anywhere on this page, or click to choose." : "Available when the phone is linked."}</span>
      <input type="file" multiple disabled={!phone.online} onChange={(e) => { send([...(e.target.files ?? [])]); e.target.value = ""; }} />
    </label>
  );
}

function Texts({ s, phone, say }: { s: State; phone: Phone; say: (t: string) => void }) {
  const [text, setText] = useState("");
  const send = () => call("POST", `phones/${phone.id}/text`, { text }).then(() => { setText(""); say(`Copied on ${phone.name}`); }, (e) => say(e.message));
  return (
    <section>
      <h2>Clipboard</h2>
      <label className="switch"><input type="checkbox" role="switch" checked={s.clipboard.on} onChange={(e) => call("POST", "settings", { clipboard: e.target.checked }).catch((x) => say(x.message))} /><span>Same clipboard on both<small>{s.clipboard.works === false ? "What you copy on the phone arrives here. PC Link cannot see what you copy on this PC. On Linux, install xclip and start PC Link again." : "What you copy here is ready to paste on the phone. The other way, select text on the phone and choose Copy to PC."}</small></span></label>
      <form onSubmit={(e) => { e.preventDefault(); if (text.trim()) send(); }}>
        <textarea aria-label="Text for the phone" rows={2} value={text} placeholder="Paste here to copy it on the phone" onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && text.trim()) send(); }} />
        <button disabled={!phone.online || !text.trim()}>Copy to phone</button>
      </form>
      {s.texts.slice(0, 4).map((t) => <div className="got" key={t.at}><p>{t.text}</p><button className="quiet" onClick={() => navigator.clipboard.writeText(t.text).then(() => say("Copied"))}>Copy</button></div>)}
    </section>
  );
}

function Transfers({ s }: { s: State }) {
  if (!s.transfers.length) return null;
  return (
    <section>
      <h2>Transfers</h2>
      <ul className="moves">{s.transfers.slice(0, 6).map((t) => { const pct = t.size ? Math.round((t.got / t.size) * 100) : 100; return (
        <li key={t.id} className={t.state}><b title={t.name}>{t.name}</b><small>{t.way === "in" ? "From phone" : "To phone"}, {t.state === "running" ? `${pct}% of ${size(t.size)}` : t.state === "done" ? size(t.size) : "stopped. Send it again to continue"}</small>{t.state === "running" && <progress max={100} value={pct} />}</li>); })}</ul>
    </section>
  );
}

function Shared({ s, say }: { s: State; say: (t: string) => void }) {
  const [choosing, setChoosing] = useState(false);
  return (
    <section>
      <h2>Shared from this PC</h2>
      {s.folders.length ? <ul className="plain">{s.folders.map((f) => <li key={f.path}><span>{f.path.split(/[\\/]/).pop() || f.path}<small>{f.ok ? f.path : "Not available right now"}</small></span><button className="quiet" onClick={() => call("DELETE", `folders?p=${encodeURIComponent(f.path)}`)}>Stop</button></li>)}</ul>
        : <p className="soft">Nothing yet. Paired phones see only the folders you add here.</p>}
      <button onClick={() => setChoosing(true)}>Share a folder</button>
      <p className="soft small">Files from phones go to {s.receive}</p>
      {choosing && <Folders say={say} close={() => setChoosing(false)} />}
    </section>
  );
}
type Dir = { at: string; places: { name: string; path: string }[]; up: string | null; folders: { name: string; path: string }[] };
function Folders({ close, say }: { close: () => void; say: (t: string) => void }) {
  const box = useRef<HTMLDialogElement>(null);
  const [d, setD] = useState<Dir | null>(null);
  const [error, setError] = useState("");
  const go = (p = "") => call<Dir>("GET", `browse?p=${encodeURIComponent(p)}`).then((x) => { setD(x); setError(""); }, () => setError("That folder cannot be opened"));
  useEffect(() => { box.current?.showModal(); go(); }, []);
  return (
    <dialog ref={box} className="folders" onClose={close} aria-label="Share a folder">
      <h2>Share a folder</h2>
      <div className="places">{d?.places.map((x) => <button key={x.path} aria-pressed={d.at === x.path} onClick={() => go(x.path)}>{x.name}</button>)}</div>
      <p className="soft" role="status">{error || d?.at}</p>
      <div className="list">{d?.up && <button onClick={() => go(d.up!)}>Up one folder</button>}{d?.folders.map((f) => <button key={f.path} onClick={() => go(f.path)}>{f.name}</button>)}</div>
      <div className="acts"><button className="main" disabled={!d} onClick={() => call("POST", "folders", { path: d!.at }).then(() => box.current?.close(), (e) => { setError(e.message); say(e.message); })}>Share {d?.at === "/" ? "whole computer" : d?.at.split(/[\\/]/).pop() || d?.at}</button><button onClick={() => box.current?.close()}>Cancel</button></div>
    </dialog>
  );
}
