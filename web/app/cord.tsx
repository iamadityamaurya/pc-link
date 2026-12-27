/** The link itself, drawn as a cord between the two devices. Its shape says what the state is. */
export type CordState = "linked" | "looking" | "cut";
export function Cord({ state, busy }: { state: CordState; busy?: "in" | "out" | null }) {
  const path = "M4 22 C 90 22, 110 40, 200 40 S 310 22, 396 22";
  return (
    <svg className={`cord ${state}`} viewBox="0 0 400 48" preserveAspectRatio="none" aria-hidden="true">
      {state === "cut" ? <><path d="M4 22 C 70 22, 100 38, 168 42" /><path d="M232 42 C 300 38, 330 22, 396 22" /></> : <path d={path} />}
      {busy && state === "linked" && <path className={`bead ${busy}`} d={path} />}
    </svg>
  );
}
