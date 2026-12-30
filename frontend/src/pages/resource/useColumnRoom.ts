import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import type { ColumnDrag } from "./useColumnWidths";

const NONE: string[] = [];
const MIN_FLEXIBLE = 140;

/**
 * Finds which of the optional columns a table has no room for beside the fixed
 * ones, so that it does not have to scroll sideways because of them. Put box on
 * the element that scrolls and data-col={key} on the headers. widths has the
 * columns with a set width; none come or go while the user drags one. Other
 * contents or fixed columns measure them all again. When not even the fixed
 * ones fit, flexible gets less than its content needs (squeezed), unless the
 * user set its width.
 */
export function useColumnRoom(contents: string, fixed: string[], optional: string[], widths: Record<string, number>, drag: RefObject<ColumnDrag>, flexible?: string) {
  const layout = [contents, ...fixed].join();
  const box = useRef<HTMLDivElement>(null);
  // widths without any space to spare, known once the table did not fit; rest is what is no column
  const measured = useRef({ layout, rest: 0, widths: new Map<string, number>() });
  const [state, setState] = useState<{ layout: string; noRoom: string[]; squeezed?: number }>({ layout, noRoom: NONE });
  const { noRoom, squeezed } = state.layout === layout ? state : { noRoom: NONE, squeezed: undefined };

  const fit = () => {
    const el = box.current;
    if (!el?.clientWidth || drag.current.active) return; // no width: not visible
    if (measured.current.layout !== layout) measured.current = { layout, rest: 0, widths: new Map() };
    const m = measured.current;
    if (el.scrollWidth > el.clientWidth) drag.current.relax(); // the others may become narrower
    if (el.scrollWidth > el.clientWidth) {
      m.rest = el.scrollWidth;
      el.querySelectorAll<HTMLElement>("th[data-col]").forEach((th) => {
        const width = th.getBoundingClientRect().width;
        // a squeezed column does not show what it needs
        if (!widths[th.dataset.col!] && !(squeezed && th.dataset.col === flexible)) m.widths.set(th.dataset.col!, width);
        m.rest -= width;
      });
    }
    const widthOf = (key: string) => widths[key] ?? m.widths.get(key) ?? 0; // one not measured yet is tried
    let room = fixed.reduce((left, key) => left - widthOf(key), el.clientWidth - m.rest);
    const nextSqueezed = room < 0 && flexible && !widths[flexible] ? Math.max(MIN_FLEXIBLE, Math.floor(widthOf(flexible) + room)) : undefined;
    const next = optional.filter((key) => {
      const width = widthOf(key);
      if (width > room) return true;
      room -= width;
      return false;
    });
    if (next.join() !== noRoom.join() || nextSqueezed !== squeezed) setState({ layout, noRoom: next, squeezed: nextSqueezed });
  };
  const latest = useRef(fit);
  latest.current = fit;

  useLayoutEffect(() => latest.current()); // before the columns without room are painted
  useEffect(() => {
    const observer = new ResizeObserver(() => latest.current());
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);

  return { box, noRoom, squeezed };
}
