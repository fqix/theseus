// The ship of Theseus: a workload is a row of planks, one for each pod, and a
// rollout replaces them while the workload stays. Whole planks run the version
// being rolled out, pale ones an older version; a sprung plank does not work.
import { memo, useEffect, useRef, useState } from "react";
import { BrowseService, type ConnectionView, type PlankGroup, type WorkloadPlanks } from "@/api";
import { t, useT, type MessageKey } from "@/i18n";
import { cn } from "@/utils";
import { usePlankMotion } from "./plankMotion";

const MIN_PAUSE_MS = 5000;

export const PLANK_KINDS = ["Deployment", "StatefulSet", "DaemonSet"];

const sum = (w: WorkloadPlanks, of: (g: PlankGroup) => boolean) => (w.groups ?? []).reduce((n, g) => n + (of(g) ? g.count : 0), 0);

const failedPods = (w: WorkloadPlanks) => sum(w, (g) => g.state === "failed");
const oldPods = (w: WorkloadPlanks) => sum(w, (g) => g.old);

export type PlankStatus = "trouble" | "rolling" | "starting" | "steady" | "zero";

/** How a workload does: something does not work or its rollout is stuck, a new version is on its way, pods are still starting, all is well, or it is meant to have none. */
export function plankStatus(w: WorkloadPlanks): PlankStatus {
  if (w.desired > 0 && w.stuck) return "trouble";
  if (sum(w, (g) => g.state === "failed" || g.state === "waiting") > 0) return "trouble";
  if (oldPods(w) > 0) return "rolling";
  // nothing is on its way to be the pods it lacks
  if (missingPods(w) > 0 && sum(w, (g) => g.state === "starting") === 0) return "trouble";
  if (w.ready < w.desired) return "starting";
  return w.desired === 0 ? "zero" : "steady";
}

/** Whether a workload is worth a look. */
export const needsLook = (w: WorkloadPlanks) => !["steady", "zero"].includes(plankStatus(w));

/** The workloads with the ones to look at first. */
export function byTrouble(list: WorkloadPlanks[]): WorkloadPlanks[] {
  const order: PlankStatus[] = ["trouble", "rolling", "starting", "steady", "zero"];
  return [...list].sort((a, b) => order.indexOf(plankStatus(a)) - order.indexOf(plankStatus(b)) || Number(failedPods(b) > 0) - Number(failedPods(a) > 0) || a.namespace.localeCompare(b.namespace) || a.name.localeCompare(b.name));
}

const STATE_LABEL: Record<string, MessageKey> = {
  ready: "planks.ready",
  starting: "planks.starting",
  waiting: "planks.waiting",
  failed: "planks.failed",
};

/** Pods the workload should have and does not, not even failing ones: a quota may stand in the way. */
const missingPods = (w: WorkloadPlanks) => Math.max(0, w.desired - sum(w, () => true));

const groupLabel = (g: PlankGroup) => t(g.old ? "planks.groupOld" : "planks.group", { count: g.count, state: g.reason || t(STATE_LABEL[g.state]) });

/**
 * One plank for each pod. Above max pods a plank stands for several that are
 * alike, wider and with the number beside the row; as groups are rounded up,
 * a single failed pod among hundreds keeps its plank.
 */
export const Planks = memo(function Planks(props: { w: WorkloadPlanks; max: number }) {
  useT();
  const row = useRef<HTMLSpanElement>(null);
  const groups = props.w.groups ?? [];
  const missing = missingPods(props.w);
  const each = Math.ceil(Math.max(1, sum(props.w, () => true) + missing) / props.max);
  usePlankMotion(row, each === 1);
  const label = [...groups.map(groupLabel), ...(missing ? [t("planks.missing", { count: missing })] : [])].join(t("planks.separator"));
  if (groups.length === 0 && missing === 0) return <span ref={row} className="block h-px w-12 bg-muted-foreground/60" role="img" aria-label={t("planks.none")} />;
  return (
    <span className="inline-flex items-center gap-2 align-middle">
      <span ref={row} role="img" aria-label={label} title={label} className="inline-flex gap-[3px]">
        {groups.flatMap((g, i) =>
          Array.from({ length: Math.ceil(g.count / each) }, (_, j) => (
            <span
              key={(each === 1 && g.ids?.[j]) || `${i}/${j}`}
              data-pod={each === 1 ? g.ids?.[j] : undefined}
              title={each === 1 && g.pods?.[j] ? t("planks.pod", { name: g.pods[j], state: g.reason || t(STATE_LABEL[g.state]) }) : label}
              className={cn("plank", each > 1 && "plank-wide", `plank-${g.state}`, g.old && "plank-old")}
            />
          )),
        )}
        {Array.from({ length: Math.ceil(missing / each) }, (_, j) => (
          <span key={`missing/${j}`} className={cn("plank plank-missing", each > 1 && "plank-wide")} />
        ))}
      </span>
      {each > 1 && <span className="text-[11px] whitespace-nowrap text-muted-foreground">{t("planks.each", { count: each })}</span>}
    </span>
  );
});

/** What there is to say about a workload: nothing while all is well. */
export function PlankNote({ w }: { w: WorkloadPlanks }) {
  const t = useT();
  const bad = (w.groups ?? []).filter((g) => g.state === "failed" || g.state === "waiting");
  const updated = sum(w, (g) => !g.old && g.state === "ready");
  const starting = sum(w, (g) => g.state === "starting");
  const reasons = new Map<string, { count: number; failed: boolean }>();
  for (const g of bad) {
    const key = g.reason || t(STATE_LABEL[g.state]);
    reasons.set(key, { count: (reasons.get(key)?.count ?? 0) + g.count, failed: g.state === "failed" });
  }
  if (w.stuck && w.desired > 0 && !bad.some((g) => !g.old)) reasons.set(w.stuck, { count: 1, failed: true }); // the new pods tell more, if any
  return (
    <span className="flex flex-wrap items-baseline gap-x-3">
      {[...reasons].map(([reason, r]) => (
        <span key={reason} className={cn("font-semibold whitespace-nowrap", r.failed ? "text-destructive" : "text-warning")}>
          {r.count > 1 ? t("planks.reasonCount", { reason, count: r.count }) : reason}
        </span>
      ))}
      {oldPods(w) > 0 ? (
        <span className="whitespace-nowrap tabular-nums">{t("planks.updated", { count: updated, total: w.desired })}</span>
      ) : (
        starting > 0 && <span>{t("planks.startingCount", { count: starting })}</span>
      )}
      {missingPods(w) > 0 && <span className="whitespace-nowrap">{t("planks.missing", { count: missingPods(w) })}</span>}
      {w.desired === 0 && w.kind !== "DaemonSet" && <span className="text-muted-foreground">Scaled to zero</span>}
    </span>
  );
}

/** What the planks mean, with the states that need explaining. */
export function PlankLegend(props: { className?: string }) {
  const t = useT();
  const items: [string, MessageKey][] = [
    ["plank-ready", "planks.legend.current"],
    ["plank-ready plank-old", "planks.legend.old"],
    ["plank-starting", "planks.legend.starting"],
    ["plank-waiting", "planks.legend.waiting"],
    ["plank-failed", "planks.legend.failed"],
  ];
  return (
    <ul className={cn("flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground", props.className)}>
      {items.map(([c, key]) => (
        <li key={key} className="flex items-center gap-1.5">
          <span className={cn("plank origin-center scale-75", c)} /> {t(key)}
        </li>
      ))}
    </ul>
  );
}

/**
 * The workloads of a kind ("" for all) with their pods; null until loaded, if
 * they are too many, or once loading failed twice in a row. refresh
 * loads them again, with pauses that grow with the time it takes, as the pods
 * of a large cluster are many, and with failures, as each may log in again. Not over ssh-kubectl, where each list is an ssh
 * session of its own.
 */
export function usePlanks(conn: ConnectionView, namespaces: string[], kind: string | null, refresh: unknown): WorkloadPlanks[] | null {
  const [list, setList] = useState<WorkloadPlanks[] | null>(null);
  const scope = namespaces.join(",");
  const next = useRef(0); // when they may be loaded again
  const request = useRef(0);
  const failures = useRef(0); // in a row
  const loadedFor = useRef<unknown>(undefined); // the refresh of the last load
  const [loading, setLoading] = useState(false); // one at a time: a change meanwhile loads them once more afterwards
  const enabled = kind !== null && conn.mode !== "ssh-kubectl";
  useEffect(() => {
    request.current++;
    next.current = 0;
    failures.current = 0;
    setList(null);
    setLoading(false);
  }, [conn.id, scope, kind]);
  useEffect(() => {
    if (!enabled || loading) return;
    const load = async () => {
      const started = Date.now();
      const id = ++request.current;
      setLoading(true);
      let found: WorkloadPlanks[] | null | undefined; // undefined: failed
      try {
        const parts = await Promise.all((scope ? scope.split(",") : [""]).map((ns) => BrowseService.Planks(conn.id, ns, kind)));
        found = parts.some((p) => p.truncated) ? null : parts.flatMap((p) => p.workloads ?? []);
      } catch {
        // the page says by itself what it may not read
      }
      if (id !== request.current) return;
      next.current = Math.max(started + MIN_PAUSE_MS, Date.now() + 10 * (Date.now() - started));
      loadedFor.current = refresh;
      failures.current = found === undefined ? failures.current + 1 : 0;
      if (failures.current > 1) next.current = Date.now() + Math.min(2 ** failures.current, 30) * 60_000;
      if (failures.current !== 1) setList(found ?? null); // one failure may pass: what was loaded before stays
      setLoading(false);
    };
    if (loadedFor.current === refresh && next.current > 0) return; // nothing changed since
    const timer = window.setTimeout(() => void load(), Math.max(0, next.current - Date.now()));
    return () => window.clearTimeout(timer);
  }, [enabled, loading, conn.id, scope, kind, refresh]);
  return list;
}
