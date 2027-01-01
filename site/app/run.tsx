"use client";
import { useEffect, useState } from "react";
import { Copy } from "./copy";

const AT = "https://pclink.adityamaurya.dev/install";
const ALL = [
  ["Windows", `irm ${AT}.ps1 | iex`, "Open the Start menu, type PowerShell and press Enter. Paste this there."],
  ["Mac", `curl -fsSL ${AT}.sh | sh`, "Press Cmd and Space, type Terminal and press Enter. Paste this there."],
  ["Linux", `(curl -fsSL ${AT}.sh || wget -qO- ${AT}.sh) | sh`, "Open your terminal and paste this there."],
] as const;
/** The one command for the visitor's system. The others are one tap away. */
export function Run() {
  const [at, setAt] = useState(0);
  useEffect(() => { const u = navigator.userAgent; if (/Mac OS X/.test(u) && !/iPhone|iPad/.test(u)) setAt(1); else if (/Linux|X11/.test(u) && !/Android/.test(u)) setAt(2); }, []);
  const [, run, how] = ALL[at];
  return (
    <div className="run">
      <div className="os" role="group" aria-label="Your PC">{ALL.map(([name], i) => <button key={name} aria-pressed={i === at} onClick={() => setAt(i)}>{name}</button>)}</div>
      <p>{how}</p>
      <div className="cmd"><code>{run}</code><Copy key={at} text={run} /></div>
    </div>
  );
}
