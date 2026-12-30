import { useEffect, useLayoutEffect, useRef, useState } from "react";

const NONE: string[] = [];

/**
 * Finds which of the optional columns a table has no room for, so that it does
 * not have to scroll sideways because of them. Put box on the element that
 * scrolls and data-optional={key} on the headers of these columns. A change of
 * layout, which names everything else that makes the table wider or narrower,
 * measures them all again.
 */
export function useColumnRoom(layout: string, optional: string[]) {
  const box = useRef<HTMLDivElement>(null);
  // widths without any space to spare, known once the table did not fit
  const measured = useRef({ layout, others: 0, widths: new Map<string, number>() });
  const [state, setState] = useState({ layout, noRoom: NONE });
  const noRoom = state.layout === layout ? state.noRoom : NONE;

  const fit = () => {
    const el = box.current;
    if (!el?.clientWidth) return; // not visible
    if (measured.current.layout !== layout) measured.current = { layout, others: 0, widths: new Map() };
    const m = measured.current;
    if (el.scrollWidth > el.clientWidth) {
      m.others = el.scrollWidth;
      el.querySelectorAll<HTMLElement>("th[data-optional]").forEach((th) => {
        const width = th.getBoundingClientRect().width;
        m.widths.set(th.dataset.optional!, width);
        m.others -= width;
      });
    }
    let room = el.clientWidth - m.others;
    const next = optional.filter((key) => {
      const width = m.widths.get(key) ?? 0; // one not measured yet is tried
      if (width > room) return true;
      room -= width;
      return false;
    });
    if (next.join() !== noRoom.join()) setState({ layout, noRoom: next });
  };
  const latest = useRef(fit);
  latest.current = fit;

  useLayoutEffect(() => latest.current()); // before the columns without room are painted
  useEffect(() => {
    const observer = new ResizeObserver(() => latest.current());
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);

  return { box, noRoom };
}
