"use client";
import { useState } from "react";
export function Copy({ text }: { text: string }) {
  const [said, setSaid] = useState("");
  const copy = () => navigator.clipboard.writeText(text).then(() => setSaid("Copied"), () => setSaid("Select it and copy"));
  return <button className="copy" onClick={copy} onBlur={() => setSaid("")} aria-live="polite">{said || "Copy"}</button>;
}
