/** One icon set for the page: 24 px, round 2.2 px lines. */
const D = {
  pc: "M4 5h16v11H4zM2 20h20", phone: "M7 2.500h10v19H7zM11 18.500h2", up: "M12 19V5M6 11l6-6 6 6", copy: "M9 9h11v11H9zM5 15H4V4h11v1", clip: "M8 5H5v16h14V5h-3M9 3h6v4H9z", folder: "M3 7v12h18V8h-9l-2-3H3z", add: "M12 5v14M5 12h14",
  open: "M6 9l6 6 6-6", close: "M6 6l12 12M18 6L6 18", check: "M5 12.500l5 5L19 7", back: "M15 5l-7 7 7 7", next: "M9 5l7 7-7 7", save: "M12 4v11M6.500 10l5.500 5.500L17.500 10M5 20h14", down: "M12 5v14M6 13l6 6 6-6", photo: "M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4", home: "M4 11l8-7 8 7v9H4z", disk: "M4 6h16v12H4zM8 14h.1M12 14h4",
};
export type IconName = keyof typeof D;
export const Icon = ({ name }: { name: IconName }) => <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d={D[name]} /></svg>;
/** A coloured tile that shows what a file is. */
const TONE: Record<string, string> = { image: "sky", video: "orange", audio: "ink" };
export const Badge = ({ name, kind, dir }: { name: string; kind?: string; dir?: boolean }) => <span className={`badge ${dir ? "dir" : TONE[kind ?? ""] ?? ""}`}>{dir ? <Icon name="folder" /> : (name.includes(".") ? name.split(".").pop()! : "file").slice(0, 4)}</span>;
