// The opening animation: planks fly in from all around and become the ship of
// the logo, then the view passes through it into the app. The app loads
// underneath, so that it delays nothing.
import { useEffect, useState, type CSSProperties } from "react";
import { CARGO, CARGO_ON_TOP, CARGO_SIZE, HULL } from "@/components/common/Logo";

const [LEFT, MIDDLE, RIGHT] = CARGO;
const SPARKS = 14;

interface Plank {
  x: number; // on the grid of the logo
  y: number;
  tone: "cargo" | "top" | "new" | "hull";
}

/** The ship in planks: four for each container and two rows for the hull. */
const PLANKS: Plank[] = [
  ...([[LEFT, "cargo"], [MIDDLE, "cargo"], [RIGHT, "new"], [CARGO_ON_TOP, "top"]] as const).flatMap(([at, tone]) =>
    [0, 1, 2, 3].map((i) => ({ x: at.x + (i % 2) * 2.6, y: at.y + Math.floor(i / 2) * 2.6, tone })),
  ),
  ...[8, 7].flatMap((count, row) => Array.from({ length: count }, (_, i) => ({ x: 2 + row * 1.3 + i * 2.55, y: 14.8 + row * 3.1, tone: "hull" as const }))),
];

const onGrid = (n: number) => `${(n / 24) * 100}%`;

/** Where a plank comes from: another direction for each, some from farther away. */
function flight(i: number): CSSProperties {
  const angle = i * 2.4;
  const distance = 50 + ((i * 37) % 35);
  return {
    "--from-x": `${Math.cos(angle) * distance}vmin`,
    "--from-y": `${Math.sin(angle) * distance}vmin`,
    "--turn": `${400 - i * 20}deg`,
    "--delay": `${i * 8}ms`,
  } as CSSProperties;
}

export function LaunchScreen() {
  const [shown, setShown] = useState(() => !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  // a key goes straight to the app, as does a click, and does nothing else there: the app cannot be seen yet
  useEffect(() => {
    if (!shown) return;
    const skip = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setShown(false);
    };
    window.addEventListener("keydown", skip, true);
    return () => window.removeEventListener("keydown", skip, true);
  }, [shown]);
  if (!shown) return null;
  return (
    <div
      aria-hidden="true"
      className="launch-screen"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={() => setShown(false)}
      onAnimationEnd={(e) => e.target === e.currentTarget && setShown(false)}
    >
      <div className="launch-through">
        <div className="launch-ship">
          <svg viewBox="0 0 24 24" fill="currentColor" className="launch-whole">
            <path d={HULL} />
            <rect {...LEFT} {...CARGO_SIZE} className="launch-cargo" />
            <rect {...MIDDLE} {...CARGO_SIZE} className="launch-cargo" />
            <rect {...RIGHT} {...CARGO_SIZE} className="launch-new" />
            <rect {...CARGO_ON_TOP} {...CARGO_SIZE} className="launch-cargo launch-top" />
          </svg>
          {PLANKS.map((p, i) => (
            <span key={i} className={`launch-plank launch-${p.tone}`} style={{ left: onGrid(p.x), top: onGrid(p.y), ...flight(i) }} />
          ))}
          <span className="launch-ring" />
          {Array.from({ length: SPARKS }, (_, i) => (
            <span key={i} className="launch-spark" style={{ "--angle": `${(360 / SPARKS) * i}deg` } as CSSProperties} />
          ))}
        </div>
        <div className="launch-name ship-name font-display">Theseus</div>
      </div>
    </div>
  );
}
