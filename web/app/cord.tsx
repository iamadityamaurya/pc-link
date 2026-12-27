/** The link itself, drawn as a cord between the two devices. Its shape says what the state is. */
export type CordState = "linked" | "looking" | "cut";
export function Cord({ state, busy }: { state: CordState; busy?: "in" | "out" | null }) {
  const path = "M4 14 C 110 14, 110 46, 200 46 S 290 14, 396 14";
  return (
    <svg className={`cord ${state}`} viewBox="0 0 400 60" preserveAspectRatio="none" aria-hidden="true">
      {state === "cut" ? <><path d="M4 14 C 80 14, 100 40, 168 46" /><path d="M232 46 C 300 40, 320 14, 396 14" /></> : <path d={path} />}
      {busy && state === "linked" && <path className={`bead ${busy}`} d={path} />}
    </svg>
  );
}
