/** Drawings in the style of the phone app: thin lines, one soft blue, and the colours of the file types. */
const COLORS: Record<string, string> = { PDF: "#f08a84", DOC: "#7fb0f5", MP4: "#c39bf0", XLS: "#7fcf9d" };
const Sheet = ({ kind }: { kind: string }) => <g><path d="M5 2h16l9 9v24a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V5a3 3 0 0 1 3-3z" fill={`color-mix(in srgb, ${COLORS[kind]} 20%, #1b1e21)`} /><path d="M21 2l9 9h-6a3 3 0 0 1-3-3z" fill={COLORS[kind]} opacity=".6" /><text x="16" y="29" textAnchor="middle" fontSize="9" fontWeight="500" fill={COLORS[kind]}>{kind}</text></g>;

const ICONS = {
  clip: "M8.5 5.5A2.500 2.500 0 0 0 6 8v9.500A2.500 2.500 0 0 0 8.500 20h7a2.500 2.500 0 0 0 2.500-2.500V8a2.500 2.500 0 0 0-2.500-2.500M10.500 3.500h3a1 1 0 0 1 1 1V6a1 1 0 0 1-1 1h-3a1 1 0 0 1-1-1V4.500a1 1 0 0 1 1-1zM9.500 11.500h5M9.500 15h3",
  screen: "M5.700 5h12.600a2.200 2.200 0 0 1 2.200 2.200v7.100a2.200 2.200 0 0 1-2.200 2.200H5.700a2.200 2.200 0 0 1-2.200-2.200V7.200A2.200 2.200 0 0 1 5.700 5zM9 20h6",
  again: "M19 12a7 7 0 1 1-2.100-5M19 4v4h-4",
  link: "M10 14l4-4M8.500 11.500l-2 2a3 3 0 0 0 4.200 4.200l2-2M15.500 12.500l2-2a3 3 0 0 0-4.200-4.200l-2 2",
};
export const Icon = ({ name }: { name: keyof typeof ICONS }) => <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[name]} /></svg>;
export const Mark = () => <svg className="mark" viewBox="9 17 46 30" aria-hidden="true"><path d="M15 41c10 0 8-18 17-18s7 18 17 18" /><circle cx="15" cy="41" r="5" /><circle cx="49" cy="41" r="5" /></svg>;

/** The laptop, and files that leave it along a dotted line. */
const Laptop = ({ way, box, className, label }: { way: string; box: string; className: string; label?: string }) => (
  <svg className={className} viewBox={box} role={label && "img"} aria-label={label} aria-hidden={!label}>
    <rect className="shell" x="70" y="40" width="720" height="450" rx="28" /><path className="line" d="M10 530h840" />
    {([["PDF", 150, 110, "Timetable"], ["MP4", 290, 110, "Lecture 12"], ["XLS", 150, 290, "Lab marks"], ["DOC", 290, 290, "Notes"]] as const).map(([k, x, y, n]) => <g key={k} transform={`translate(${x} ${y})`}><g transform="scale(2.300)"><Sheet kind={k} /></g><text className="name" x="38" y="122" textAnchor="middle">{n}</text></g>)}
    <path className="dots" d={way} /><circle className="dot" cx="560" cy="265" r="9" />
    {["PDF", "MP4", "DOC"].map((k, i) => <g key={k} className="fly" style={{ offsetPath: `path("${way}")`, animationDelay: `${i * -2.4}s` }}><g transform="translate(-27 -32) scale(1.600)"><Sheet kind={k} /></g></g>)}
  </svg>);
/** Files move from the laptop into the phone: to the side on a wide screen, down on a narrow one. */
export const Hero = () => (
  <div className="stage">
    <Laptop className="wide" box="0 0 1200 600" way="M560 265C690 265 700 180 820 180S950 250 1010 250" label="Files move from a laptop straight into the PC Link app on a phone." />
    <Laptop className="tall" box="0 20 860 690" way="M560 265C560 440 430 480 430 720" />
    <div className="phone"><img src="/app-files.webp" width={780} height={1688} alt="The Files screen of the phone app, with folders and files from the PC" /></div>
  </div>
);
