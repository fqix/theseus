// The planks of a workload in motion: a pod that is gone breaks up into bits
// that drift away, and the bits of a new one fly in and become its plank. It
// shows that pods are replaced one by one while the workload stays.
import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";

const SIZE = { width: 8, height: 14 }; // of a plank, as in global.css
const BITS = { columns: 3, rows: 4 };
const APART_MS = 320;
const TOGETHER_MS = 380;
const STAGGER_MS = 110;
const MAX_FLYING = 24; // planks at a time in the whole window: a large rollout is not worth a slow list

let flying = 0;

interface Place {
  left: number; // in the row
  top: number;
  color: string;
  starting: boolean;
}

/** Whether the row can be seen: not scrolled away, nor under a dialog or a drawer. */
function visible(row: HTMLElement): boolean {
  if (document.hidden) return false;
  const r = row.getBoundingClientRect();
  return row.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
}

/** Lets the bits of a plank at x, y (in the window) drift apart, or come together; returns how to stop it. */
function scatter(x: number, y: number, color: string, apart: boolean, delay: number): () => void {
  const layer = document.createElement("div");
  layer.className = "plank-bits";
  layer.setAttribute("aria-hidden", "true");
  layer.style.cssText = `left:${x}px;top:${y}px;color:${color}`;
  const w = SIZE.width / BITS.columns;
  const h = SIZE.height / BITS.rows;
  let last: Animation | undefined;
  for (let i = 0; i < BITS.columns * BITS.rows; i++) {
    const bit = document.createElement("span");
    bit.style.cssText = `left:${(i % BITS.columns) * w}px;top:${Math.floor(i / BITS.columns) * h}px;width:${w}px;height:${h}px`;
    layer.append(bit);
    const angle = i * 2.4 + x;
    const distance = 16 + ((i * 17) % 20);
    const away = {
      opacity: 0,
      transform: `translate(${Math.cos(angle) * distance}px, ${Math.sin(angle) * distance - (apart ? 9 : 0)}px) rotate(${Math.round(angle * 90)}deg) scale(0.5)`,
    };
    const whole = { opacity: apart ? 0.5 : 1, transform: "none" };
    last = bit.animate(apart ? [whole, away] : [away, whole], {
      duration: apart ? APART_MS : TOGETHER_MS,
      delay: delay + i * 6,
      easing: apart ? "ease-in" : "cubic-bezier(0.2, 0.7, 0.2, 1)",
      fill: "both",
    });
  }
  flying++;
  const done = () => {
    flying--;
    layer.remove();
  };
  last!.finished.then(done, done);
  document.body.append(layer);
  return () => last!.cancel();
}

/**
 * Animates what changed in a row of planks since it was last rendered. Its
 * planks have the ID of their pod in data-pod; single is false if one stands
 * for several pods.
 */
export function usePlankMotion(ref: RefObject<HTMLElement | null>, single: boolean) {
  const before = useRef<Map<string, Place> | null>(null);
  const stops = useRef<(() => void)[]>([]);
  useEffect(() => () => stops.current.forEach((stop) => stop()), []); // nothing flies on over another page
  useLayoutEffect(() => {
    const row = ref.current;
    const last = before.current;
    before.current = null;
    if (!row || !single) return;
    const planks = new Map([...row.querySelectorAll<HTMLElement>("[data-pod]")].map((el) => [el.dataset.pod!, el]));
    const now = new Map<string, Place>();
    for (const [pod, el] of planks) {
      const color = el.classList.contains("plank-failed") ? "var(--destructive)" : el.classList.contains("plank-waiting") ? "var(--warning)" : "var(--plank)";
      now.set(pod, { left: el.offsetLeft - row.offsetLeft, top: el.offsetTop - row.offsetTop, color, starting: el.classList.contains("plank-starting") });
    }
    before.current = now;
    if (!last) return; // just shown

    const gone = [...last].filter(([pod]) => !now.has(pod));
    const come = [...planks].filter(([pod]) => !last.has(pod));
    const ready = [...planks].filter(([pod, el]) => last.get(pod)?.starting && el.classList.contains("plank-ready"));
    if (gone.length + come.length + ready.length === 0) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !visible(row)) return;

    const at = row.getBoundingClientRect();
    stops.current = []; // those of the last time are over, or soon will be
    const fly = (p: Place, apart: boolean, delay: number) => stops.current.push(scatter(at.left + p.left, at.top + p.top, p.color, apart, delay));
    gone.forEach(([, p], i) => {
      if (flying < MAX_FLYING) fly(p, true, i * STAGGER_MS);
    });
    const start = gone.length > 0 ? APART_MS * 0.6 : 0;
    come.forEach(([pod, el], i) => {
      if (flying >= MAX_FLYING) return;
      const delay = start + i * STAGGER_MS;
      fly(now.get(pod)!, false, delay);
      const landed = delay + TOGETHER_MS;
      el.animate({ opacity: [0, 0] }, { duration: landed });
      el.animate({ scale: [1.5, 1], filter: ["brightness(1.5)", "none"] }, { duration: 260, delay: landed, easing: "ease-out" });
    });
    // the half plank of a starting pod fills up
    for (const [, el] of ready) el.animate({ boxShadow: ["inset 0 8px 0 var(--background)", "inset 0 0 0 var(--background)"] }, { duration: 300, easing: "ease-out" });
    // the others make room
    for (const [pod, p] of now) {
      const shift = (last.get(pod)?.left ?? p.left) - p.left;
      if (shift) planks.get(pod)!.animate({ translate: [`${shift}px`, "0px"] }, { duration: 240, easing: "ease-out" });
    }
  });
}
