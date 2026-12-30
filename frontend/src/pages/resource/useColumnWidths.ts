import { useLayoutEffect, useRef, type CSSProperties, type PointerEvent as ReactPointerEvent, type RefObject } from "react";

const MIN_WIDTH = 48;

/** What useColumnRoom has to know of dragging. */
export interface ColumnDrag {
  active: boolean;
  relax: () => void; // lets the columns share the space again, see below
}

const cssName = (key: string) => key.replace(/[^a-z0-9]/gi, (c) => `_${c.charCodeAt(0)}_`);
const userWidth = (key: string) => `--w-${cssName(key)}`;
const frozenWidth = (key: string) => `--f-${cssName(key)}`;

/**
 * Lets the user drag the columns of a table wider or narrower. keys names the
 * columns shown, widths has those the user set; onChange gets the new width of
 * one, or null for automatic. Put table and tableStyle on the table,
 * data-col={key} and headerStyle on each column's header and cellStyle on its
 * cells.
 *
 * The widths are CSS variables of the table, so that dragging does not render
 * all rows again. Once a column was dragged, the others also keep the widths
 * they had (frozenWidth) and only the last one gives or takes space; otherwise
 * all of them would move under the pointer.
 */
export function useColumnWidths(keys: string[], widths: Record<string, number>, drag: RefObject<ColumnDrag>, onChange: (key: string, width: number | null) => void) {
  const table = useRef<HTMLTableElement>(null);
  useLayoutEffect(() => () => drag.current.relax(), [keys.join()]); // eslint-disable-line react-hooks/exhaustive-deps

  const freeze = (el: HTMLTableElement) => {
    const now = [...el.querySelectorAll<HTMLElement>("th[data-col]")].map((th) => ({ name: frozenWidth(th.dataset.col!), width: th.getBoundingClientRect().width }));
    drag.current.relax();
    now.forEach(({ name, width }, i) => el.style.setProperty(name, i === now.length - 1 ? "auto" : `${width}px`));
    // a table with more or less room is laid out anew
    const box = el.parentElement!;
    const room = box.clientWidth;
    const observer = new ResizeObserver(() => !drag.current.active && box.clientWidth !== room && drag.current.relax());
    observer.observe(box);
    drag.current.relax = () => {
      observer.disconnect();
      now.forEach(({ name }) => el.style.removeProperty(name));
      drag.current.relax = () => {};
    };
  };

  const startResize = (key: string, e: ReactPointerEvent) => {
    const el = table.current;
    const th = el && [...el.querySelectorAll<HTMLElement>("th[data-col]")].find((h) => h.dataset.col === key);
    if (!th || e.button !== 0) return;
    e.preventDefault();
    const start = th.getBoundingClientRect().width - e.clientX;
    let width: number | undefined; // none until it moves
    const move = (ev: PointerEvent) => {
      if (width === undefined) {
        freeze(el);
        drag.current.active = true;
      }
      width = Math.round(Math.max(start + ev.clientX, MIN_WIDTH));
      el.style.setProperty(frozenWidth(key), `${width}px`);
      el.style.setProperty(userWidth(key), `${width}px`);
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      drag.current.active = false;
      if (width !== undefined) onChange(key, width);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  const reset = (key: string) => {
    drag.current.relax();
    onChange(key, null);
  };

  const tableStyle = Object.fromEntries(Object.entries(widths).map(([key, width]) => [userWidth(key), `${width}px`])) as CSSProperties;
  // squeezed: the width while the user has set none
  const headerStyle = (key: string, squeezed?: number): CSSProperties => {
    const width = `var(${frozenWidth(key)}, var(${userWidth(key)}${squeezed ? `, ${squeezed}px` : ""}))`;
    return { width, minWidth: width, maxWidth: width }; // width alone gives way to the other columns
  };
  const cellStyle = (key: string, squeezed = 420): CSSProperties => ({ maxWidth: `var(${userWidth(key)}, ${squeezed}px)` });
  return { table, tableStyle, headerStyle, cellStyle, startResize, reset };
}
