"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { call, day, sendFile, size, url, type Item, type Phone, type State } from "./api";
import { Cord } from "./cord";
import { Badge, Icon } from "./icons";

export default function Page() {
  const [s, setState] = useState<State | null>(null);
  const [lost, setLost] = useState("");
  const [pairing, setPairing] = useState(false);
  const [leaving, setLeaving] = useState<Phone | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [said, say] = useState("");
  useEffect(() => {
    const e = new EventSource("/api/events");
    e.onmessage = (m) => { setState(JSON.parse(m.data)); setLost(""); };
    e.onerror = () => setLost("PC Link is not running. Start it from your apps menu, or in the terminal, and this page comes back by itself.");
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
      <header className={`link ${phone?.online ? "on" : ""}`}>
        <div className="end"><Icon name="pc" /><strong title={s.name}>{s.name}</strong></div>
        <div className="mid">
          <Cord state={phone?.online ? "linked" : s.server.server === "online" ? "looking" : "cut"} busy={running?.way} />
          <span role="status">{!phone ? "" : phone.online ? (phone.route === "nearby" ? "Direct link" : "Direct over the internet") : s.server.server === "online" ? "Waiting for the phone" : "Offline"}</span>
        </div>
        <div className="end right">
          {s.phones.length > 1 ? <PhoneMenu phones={s.phones} now={phone} pick={setPicked} /> : <strong>{phone?.name ?? "No phone"}</strong>}
          {phone?.online && phone.battery != null && <span className="cell" role="img" aria-label={`${phone.battery}% battery`}><i style={{ width: `${phone.battery}%` }} /></span>}
          <Icon name="phone" />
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
              <h2>Phones<button className="round" aria-label="Pair another phone" title="Pair another phone" onClick={() => setPairing(true)}><Icon name="add" /></button></h2>
              <ul className="plain">{s.phones.map((p) => <li key={p.id}><span className={p.online ? "badge sky" : "badge"}><Icon name="phone" /></span><span className="name"><b>{p.name}</b><small>{p.online ? "Linked" : `Paired ${day(p.added)}`}</small></span><button className="round" aria-label={`Remove ${p.name}`} title="Remove" onClick={() => setLeaving(p)}><Icon name="close" /></button></li>)}</ul>
            </section>
          </aside>
        </main>
      )}
      {leaving && <Leave phone={leaving} close={() => setLeaving(null)} say={say} />}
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
        <h1>Scan with the PC Link app</h1>
        <p>{left > 0 ? `Valid for ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` : "This code has expired."}</p>
        <div className="acts">
          {left === 0 && <button className="main" onClick={fresh}>Show a new code</button>}
          <button onClick={() => p && navigator.clipboard.writeText(p.link).then(() => setCopied(true))}>{copied ? "Copied" : "Copy code"}</button>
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
        <button role="tab" aria-selected={tab === "recent"} onClick={() => setTab("recent")}>Photos</button>
        <button role="tab" aria-selected={tab === "files"} onClick={() => setTab("files")}>Folders</button>
      </div>
      {tab === "files" && crumbs.length > 0 && <nav className="crumbs" aria-label="Folder"><button onClick={() => setPath("/")}>{phone.name}</button>{crumbs.map((c, i) => <button key={i} onClick={() => setPath("/" + crumbs.slice(0, i + 1).join("/"))}>{c}</button>)}</nav>}
      {!phone.online ? <Note title="Phone not linked">Open PC Link on it.</Note>
        : error ? <Note title="Could not open this">{error}<br /><button onClick={() => setAgain(again + 1)}>Try again</button></Note>
        : !items ? <div className="grid" aria-busy="true">{Array.from({ length: 12 }, (_, i) => <span key={i} className="wait" />)}</div>
        : !items.length ? <Note title="Nothing here yet">{tab === "recent" ? "Allow photos in the app, under Share." : path === "/" ? "Choose folders in the app, under Share." : "This folder is empty."}</Note>
        : tab === "recent" ? <div className="grid">{items.map((i, n) => <button key={i.path} title={i.name} onClick={() => setOpen(n)}><Thumb phone={phone.id} item={i} />{i.kind === "video" && <em aria-label="Video"><svg viewBox="0 0 24 24"><path d="M8 5l11 7-11 7z" /></svg></em>}</button>)}</div>
        : <ul className="rows">{items.map((i) => <li key={i.path}><button onClick={() => (i.dir ? setPath(i.path) : setOpen(files.indexOf(i)))}>
            {i.kind === "image" || i.kind === "video" ? <span className="badge"><Thumb phone={phone.id} item={i} /></span> : <Badge name={i.name} kind={i.kind} dir={i.dir} />}
            <b>{i.name}</b><small>{i.dir ? "" : size(i.size ?? 0)}</small><small>{i.time ? day(i.time) : ""}</small></button></li>)}</ul>}
      {open !== null && files[open] && <Viewer phone={phone.id} items={files} at={open} go={setOpen} />}
    </section>
  );
}
const Note = ({ title, children }: { title: string; children: React.ReactNode }) => <div className="note"><h2>{title}</h2><p>{children}</p></div>;
function Thumb({ phone, item }: { phone: string; item: Item }) {
  const [bad, setBad] = useState(false);
  return bad ? <span className="bad">{item.name}</span> : <img loading="lazy" decoding="async" src={url(phone, "thumb", item.path)} alt={item.name} onError={() => setBad(true)} />;
}

// the same lists as in pc/src/http.js
const TEXT = /\.(txt|md|log|csv|tsv|json|xml|ya?ml|ini|srt|vtt|tex|c|h|cpp|java|kt|py|js|ts|css|sql|sh)$/i;
const OFFICE = /\.(docx?|xlsx?|pptx?|od[tsp]|rtf|epub)$/i;
function OpenHere({ phone, item }: { phone: string; item: Item }) {
  const [said, setSaid] = useState("");
  const open = () => { setSaid("Opening"); call("POST", `phones/${phone}/open?p=${encodeURIComponent(item.path)}`).then(() => setSaid("Opened on this PC"), (e) => setSaid(e.message)); };
  return <div className="here"><Badge name={item.name} kind={item.kind} /><button className="main" disabled={said === "Opening"} onClick={open}>Open</button><p role="status">{said}</p></div>;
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
      <div className="bar"><span><b>{i.name}</b><small>{size(i.size ?? 0)}</small></span><a className="button main" href={url(phone, "file", i.path, true)} download><Icon name="save" />Save</a><button className="round" aria-label="Close" onClick={() => box.current?.close()}><Icon name="close" /></button></div>
      <div className="stage" key={i.path}>
        {i.kind === "file" && /\.pdf$/i.test(i.name) ? <iframe src={src} title={i.name} />
          : i.kind === "file" && TEXT.test(i.name) && (i.size ?? 0) < 5e6 ? <iframe className="text" src={src} title={i.name} sandbox="" />
          : i.kind === "file" && OFFICE.test(i.name) ? <OpenHere phone={phone} item={i} />
          : bad || i.kind === "file" ? <p>{i.kind === "file" ? "Save it to open it." : "This browser cannot show this format. Save it instead."}</p>
          : i.kind === "image" ? <img src={src} alt={i.name} onError={() => setBad(true)} /> : i.kind === "video" ? <video src={src} controls autoPlay onError={() => setBad(true)} /> : <audio src={src} controls autoPlay onError={() => setBad(true)} />}
      </div>
      <div className="bar low"><button className="round" aria-label="Previous" disabled={!at} onClick={() => go(at - 1)}><Icon name="back" /></button><small>{at + 1} of {items.length}</small><button disabled={at === items.length - 1} className="round" aria-label="Next" onClick={() => go(at + 1)}><Icon name="next" /></button></div>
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
      <i><Icon name="up" /></i><b>Send files</b><span>{phone.online ? "Drop or choose" : "Phone not linked"}</span>
      <input type="file" multiple disabled={!phone.online} onChange={(e) => { send([...(e.target.files ?? [])]); e.target.value = ""; }} />
    </label>
  );
}

function Texts({ s, phone, say }: { s: State; phone: Phone; say: (t: string) => void }) {
  const [text, setText] = useState("");
  const send = () => call("POST", `phones/${phone.id}/text`, { text }).then(() => { setText(""); say(`Copied on ${phone.name}`); }, (e) => say(e.message));
  return (
    <section>
      <h2>Clipboard<input type="checkbox" role="switch" aria-label="Same clipboard on both" title="Same clipboard on both" checked={s.clipboard.on} onChange={(e) => call("POST", "settings", { clipboard: e.target.checked }).catch((x) => say(x.message))} /></h2>
      {s.clipboard.on && s.clipboard.works === false && <p className="soft small">PC Link cannot see what you copy here. On Linux, install xclip and start it again.</p>}
      <form onSubmit={(e) => { e.preventDefault(); if (text.trim()) send(); }}>
        <textarea aria-label="Text for the phone" rows={1} value={text} placeholder="Text for the phone" onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && text.trim()) { e.preventDefault(); send(); } }} />
        <button className="round main" aria-label="Copy to phone" title="Copy to phone" disabled={!phone.online || !text.trim()}><Icon name="up" /></button>
      </form>
      {s.texts.slice(0, 4).map((t) => <div className="got" key={t.at}><p>{t.text}</p><button className="round" aria-label="Copy" title="Copy" onClick={() => navigator.clipboard.writeText(t.text).then(() => say("Copied"))}><Icon name="copy" /></button></div>)}
    </section>
  );
}

function Transfers({ s }: { s: State }) {
  if (!s.transfers.length) return null;
  return (
    <section>
      <h2>Transfers</h2>
      <ul className="moves">{s.transfers.slice(0, 6).map((t) => { const pct = t.size ? Math.round((t.got / t.size) * 100) : 100; return (
        <li key={t.id} className={t.state}><span className={`badge ${t.state === "running" ? "orange" : ""}`} role="img" aria-label={t.way === "in" ? "From the phone" : "To the phone"}><Icon name={t.state === "done" ? "check" : t.way === "in" ? "down" : "up"} /></span><span className="name"><b title={t.name}>{t.name}</b>{t.state === "running" ? <progress max={100} value={pct} /> : <small>{t.state === "done" ? size(t.size) : "Stopped. Send it again to continue"}</small>}</span>{t.state === "running" && <small>{pct}%</small>}</li>); })}</ul>
    </section>
  );
}

function Shared({ s, say }: { s: State; say: (t: string) => void }) {
  const [choosing, setChoosing] = useState(false);
  return (
    <section>
      <h2>Shared folders<button className="round" aria-label="Share a folder" title="Share a folder" onClick={() => setChoosing(true)}><Icon name="add" /></button></h2>
      {s.folders.length ? <ul className="plain">{s.folders.map((f) => <li key={f.path}><Badge name="" dir /><span className="name"><b>{f.path.split(/[\\/]/).pop() || "Whole computer"}</b><small>{f.ok ? f.path : "Not available right now"}</small></span><button className="round" aria-label={`Stop sharing ${f.path}`} title="Stop sharing" onClick={() => call("DELETE", `folders?p=${encodeURIComponent(f.path)}`)}><Icon name="close" /></button></li>)}</ul>
        : <button className="empty" onClick={() => setChoosing(true)}>Share a folder with the phone</button>}
      <p className="soft small">Received files: {s.receive}</p>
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
      <div className="places">{d?.places.map((x) => <button key={x.path} aria-pressed={d.at === x.path} onClick={() => go(x.path)}><Icon name={x.name === "Home" ? "home" : x.name === "Whole computer" ? "pc" : "disk"} />{x.name}</button>)}</div>
      <p className="soft" role="status">{error || d?.at}</p>
      <div className="list">{d?.up && <button onClick={() => go(d.up!)}><span className="badge"><Icon name="back" /></span>Back</button>}{d?.folders.map((f) => <button key={f.path} onClick={() => go(f.path)}><Badge name="" dir /><b>{f.name}</b><Icon name="next" /></button>)}</div>
      <div className="acts"><button className="main" disabled={!d} onClick={() => call("POST", "folders", { path: d!.at }).then(() => box.current?.close(), (e) => { setError(e.message); say(e.message); })}>Share {d?.at === "/" ? "whole computer" : d?.at.split(/[\\/]/).pop() || d?.at}</button><button onClick={() => box.current?.close()}>Cancel</button></div>
    </dialog>
  );
}

function Leave({ phone, close, say }: { phone: Phone; close: () => void; say: (m: string) => void }) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => { box.current?.showModal(); }, []);
  return (
    <dialog ref={box} className="ask" onClose={close} aria-label={`Remove ${phone.name}`}>
      <h2>Remove {phone.name}?</h2>
      <p>{phone.online ? "It is linked now." : `Paired ${day(phone.added)}, not linked now.`} To link it again, scan a new code.</p>
      <div className="acts"><button autoFocus onClick={() => box.current?.close()}>Keep</button><button className="main" onClick={() => call("DELETE", `phones/${phone.id}`).then(() => box.current?.close(), (e) => say(e.message))}>Remove</button></div>
    </dialog>
  );
}

function PhoneMenu({ phones, now, pick }: { phones: Phone[]; now?: Phone; pick: (id: string) => void }) {
  const menu = useRef<HTMLDivElement>(null);
  const place = (e: { currentTarget: HTMLElement }) => {
    const r = e.currentTarget.getBoundingClientRect();
    menu.current!.style.top = `${r.bottom + 12}px`;
    menu.current!.style.right = `${Math.max(10, innerWidth - r.right - 12)}px`;
  };
  return <>
    <button className="which" popoverTarget="phones" aria-label={`Phone: ${now?.name}. Choose another`} onClick={place}><strong>{now?.name}</strong><Icon name="open" /></button>
    <div id="phones" popover="auto" ref={menu} className="menu">
      {phones.map((p) => <button key={p.id} aria-pressed={p.id === now?.id} onClick={() => { pick(p.id); menu.current?.hidePopover(); }}>
        <span className={p.online ? "badge sky" : "badge"}><Icon name="phone" /></span><span className="name"><b>{p.name}</b><small>{p.online ? "Linked" : `Not linked, paired ${day(p.added)}`}</small></span>
      </button>)}
    </div>
  </>;
}
