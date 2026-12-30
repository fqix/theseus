// The parts of a page that shows more than one thing: a title over what it is
// about, without a frame around it.
import type { ReactNode } from "react";

export function PageSection(props: { title: string; children: ReactNode; className?: string }) {
  return (
    <section className={props.className}>
      <h2 className="mb-2 text-[13px] font-semibold">{props.title}</h2>
      {props.children}
    </section>
  );
}

/** A section that is a table; note is below it. */
export function TableSection(props: { title: string; note?: string; head: string[]; rows: ReactNode[][] }) {
  return (
    <PageSection title={props.title}>
      <div className="overflow-x-auto">
        <table className="w-full text-[13px]">
          <thead className="text-left text-xs text-muted-foreground">
            <tr>
              {props.head.map((h) => (
                <th key={h} className="px-3 py-1.5 font-medium whitespace-nowrap first:pl-1">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {props.rows.map((r, i) => (
              <tr key={i} className="border-t border-border/70 align-top transition-colors hover:bg-muted">
                {r.map((c, j) => (
                  <td key={j} className="px-3 py-2 tabular-nums first:pl-1">
                    {c}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {props.note && <p className="pt-2 pl-1 text-xs text-muted-foreground">{props.note}</p>}
    </PageSection>
  );
}
