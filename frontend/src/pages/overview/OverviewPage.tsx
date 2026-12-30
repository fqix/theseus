// Cluster (or namespace) overview: the workloads with their pods as planks,
// those with trouble first; node health, CPU and memory requests (and live
// usage, with metrics-server) against what nodes can allocate, recent warnings.
// It reloads every 30 seconds while open; objects open in the details drawer.
import { useCallback, useEffect, useRef, useState } from "react";
import { LoaderCircleIcon, RefreshCwIcon } from "lucide-react";
import { BrowseService, errorMessage, type ConnectionView, type Overview, type Usage, type WorkloadPlanks, type WorkloadStats } from "@/api";
import { Notice, ReadOnlyTag, StatusText } from "@/components/common";
import { byTrouble, needsLook, PlankLegend, PlankNote, Planks, plankStatus, type PlankStatus } from "@/components/common/Planks";
import { PageSection, TableSection } from "@/components/common/PageSection";
import { NamespacePicker } from "@/components/common/NamespacePicker";
import { Button } from "@/components/ui/button";
import { Tip } from "@/components/ui/tooltip";
import { t, useT } from "@/i18n";
import { GPUTotals } from "@/pages/gpu/GPUTotals";
import { ObjectDrawer } from "@/pages/object/ObjectDrawer";
import { MetricsCharts } from "@/pages/object/details/MetricsCharts";
import { cn } from "@/utils";
import { formatBytes, formatCores, type ObjectTarget, type Tone } from "@/utils/k8s";
import { resourceIconOf } from "@/utils/resourceIcons";
import { forgetMissingNamespaces, useNamespace } from "@/utils/namespaces";

const REFRESH_MS = 30_000;

// Colors of the overview's statuses (see workloadStatuses in the backend).
// The status words come from the backend and are shown as they are.
const STATUS_TONE: Record<string, Tone> = {
  Running: "success",
  Ready: "success",
  Active: "success",
  Succeeded: "info",
  Scheduled: "info",
  Pending: "warning",
  Updating: "warning",
  Suspended: "warning",
  Failed: "error",
  "Not ready": "error",
  Unknown: "error",
  "Scaled to zero": "muted",
};

export function OverviewPage(props: { conn: ConnectionView; onOpenList: (resource: string, title: string) => void; onOpenGPUs: () => void }) {
  const t = useT();
  const { conn } = props;
  const [namespaces, setNamespaces] = useState<string[]>([]);
  const [namespace, setNamespace] = useNamespace(conn); // the same on every page of the connection; "" is all
  const [ov, setOv] = useState<Overview | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [drawer, setDrawer] = useState<ObjectTarget[]>([]);
  const [version, setVersion] = useState(0);
  const request = useRef(0);

  useEffect(() => {
    BrowseService.Namespaces(conn.id)
      .then((l) => {
        setNamespaces(l ?? []);
        forgetMissingNamespaces(conn.id, l ?? []);
      })
      .catch(() => setNamespaces([conn.default_namespace || "default"])); // may not list them: the one it is meant for
  }, [conn.id, conn.default_namespace]);

  const load = useCallback(async () => {
    const id = ++request.current;
    setLoading(true);
    try {
      const o = await BrowseService.Overview(conn.id, namespace);
      if (id !== request.current) return;
      setOv(o);
      setError("");
      setVersion((v) => v + 1);
    } catch (e) {
      if (id === request.current) setError(errorMessage(e));
    } finally {
      if (id === request.current) setLoading(false);
    }
  }, [conn.id, namespace]);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => document.visibilityState === "visible" && void load(), REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [load]);

  const shownNS = ov && ov.namespace === namespace ? ov : null; // hide a result for another namespace while loading

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 flex-wrap items-center gap-2.5 border-b border-border/75 px-5 py-2">
        <span className="text-[13.5px] font-semibold">{t("overview.title")}</span>
        <ReadOnlyTag conn={conn} />
        <NamespacePicker single all={namespaces} selected={namespace ? [namespace] : []} onChange={(ns) => setNamespace(ns[0] ?? "")} />
        <div className="flex-1" />
        <span className="text-xs text-muted-foreground">{t("overview.refreshes")}</span>
        <Tip label={t("common.reload")}>
          <Button variant="ghost" size="icon-sm" aria-label={t("common.reload")} onClick={() => void load()}>
            {loading ? <LoaderCircleIcon className="animate-spin text-primary" /> : <RefreshCwIcon />}
          </Button>
        </Tip>
      </div>
      <div className="relative flex min-h-0 flex-1">
        <div className="h-full min-w-0 flex-1 overflow-y-auto px-5 py-4">
          {error && <Notice kind="error" className="mb-3">{error}</Notice>}
          {!shownNS && !error && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <LoaderCircleIcon className="size-4 animate-spin" /> {t("common.loading")}
            </div>
          )}
          {shownNS && (
            <div className="@container flex flex-col gap-5">
              {(shownNS.errors ?? []).map((e) => (
                <Notice key={e} kind="warning">
                  {t("overview.couldNotLoad", { what: e })}
                </Notice>
              ))}
              {shownNS.truncated && <Notice kind="info">{t("overview.truncated")}</Notice>}
              <h1 className="ship-name font-display text-[21px] leading-7 text-balance">{headline(shownNS.planks, shownNS.nodes ? shownNS.nodes.total - shownNS.nodes.ready : 0)}</h1>
              {/* by the width of the page, not the window: the sidebar and the chat take their share */}
              <div className="grid grid-cols-1 gap-x-9 gap-y-7 @min-[64rem]:grid-cols-[minmax(0,1fr)_272px]">
                <Workloads list={shownNS.planks} showNS={!shownNS.namespace} onOpen={(t) => setDrawer([t])} />
                <div className="grid content-start gap-x-10 gap-y-5 @3xl:grid-cols-2 @min-[64rem]:grid-cols-1">
                  <div className="flex flex-col gap-4">
                    <Nodes ov={shownNS} onOpen={() => props.onOpenList("nodes", "nodes")} />
                    <Gauge title="CPU" usage={shownNS.cpu} live={shownNS.metrics} format={(v) => (v >= 1 ? t("overview.cores", { value: formatCores(v) }) : formatCores(v))} />
                    <Gauge title={t("overview.memory")} usage={shownNS.memory} live={shownNS.metrics} format={formatBytes} />
                    {(shownNS.gpus ?? []).length > 0 && (
                      <div>
                        <button className="mb-2 rounded-sm text-[13px] font-semibold hover:text-primary" onClick={props.onOpenGPUs}>
                          {t("gpu.title")}
                        </button>
                        <GPUTotals totals={shownNS.gpus ?? []} />
                      </div>
                    )}
                  </div>
                  <Kinds list={shownNS.workloads ?? []} onOpen={(w) => props.onOpenList(w.resource, w.resource.split(".")[0])} />
                </div>
              </div>
              <PageSection title={shownNS.namespace ? t("overview.namespaceMetrics", { namespace: shownNS.namespace }) : t("overview.clusterMetrics")}>
                <MetricsCharts
                  row
                  request={{ conn_id: conn.id, kind: shownNS.namespace ? "namespace" : "cluster", namespace: shownNS.namespace, name: "", pods: [] }}
                />
              </PageSection>
              <Warnings ov={shownNS} onOpen={(t) => setDrawer([t])} />
            </div>
          )}
        </div>
        <ObjectDrawer conn={conn} stack={drawer} version={version} onNavigate={setDrawer} />
      </div>
    </div>
  );
}

/** How the cluster does, in one sentence. */
function headline(list: WorkloadPlanks[] | null, notReady: number): string {
  if (!list) return notReady > 0 ? t("overview.headline.nodes", { count: notReady }) : t("overview.title");
  if (list.length === 0) return t("overview.headline.none");
  const count = (s: PlankStatus) => list.filter((w) => plankStatus(w) === s).length;
  const [trouble, rolling, starting, steady] = [count("trouble"), count("rolling"), count("starting"), count("steady")];
  if (trouble + rolling + starting + notReady === 0) return steady > 0 ? t("overview.headline.allSteady", { count: steady }) : t("overview.headline.allZero");
  return [
    ...(notReady > 0 ? [t("overview.headline.nodes", { count: notReady })] : []),
    ...(trouble > 0 ? [t("overview.headline.trouble", { count: trouble })] : []),
    ...(rolling > 0 ? [t("overview.headline.rolling", { count: rolling })] : []),
    ...(starting > 0 ? [t("overview.headline.starting", { count: starting })] : []),
    ...(steady > 0 ? [t("overview.headline.steady", { count: steady })] : []),
  ].join(t("planks.separator"));
}

// until the user asks for all: the workloads that are well, and those to look at (when a node fails, say)
const STEADY_SHOWN = 6;
const ATTENTION_SHOWN = 40;

/** Every workload with its pods, those to look at first. */
function Workloads(props: { list: WorkloadPlanks[] | null; showNS: boolean; onOpen: (t: ObjectTarget) => void }) {
  const t = useT();
  const [all, setAll] = useState(false);
  if (!props.list) return <p className="text-[13px] text-muted-foreground">{t("overview.noPlanks")}</p>;
  const sorted = byTrouble(props.list);
  const calm = sorted.findIndex((w) => !needsLook(w));
  const attention = calm < 0 ? sorted.length : calm;
  const shown = all ? sorted : sorted.slice(0, attention > ATTENTION_SHOWN ? ATTENTION_SHOWN : attention + STEADY_SHOWN);
  return (
    <div className="min-w-0">
      {sorted.length > 0 && <PlankLegend className="mb-3" />}
      <table className="w-full text-[13px]">
        <thead className="sr-only">
          <tr>
            <th>{t("overview.workload")}</th>
            {props.showNS && <th>{t("common.namespace")}</th>}
            <th>Pods</th>
            <th>Ready</th>
            <th>{t("common.message")}</th>
          </tr>
        </thead>
        <tbody>
          {shown.map((w, i) => {
            const Icon = resourceIconOf(w.resource);
            return (
              <tr
                key={`${w.kind}/${w.namespace}/${w.name}`}
                data-keeps-drawer
                className={cn("cursor-default border-t border-border/70 transition-colors hover:bg-muted", i === attention && attention > 0 && "border-foreground/45")}
                onClick={() => props.onOpen({ resource: w.resource, kind: w.kind, namespace: w.namespace, name: w.name })}
              >
                <td className="py-1.5 pr-4 pl-1 whitespace-nowrap">
                  <span className="flex items-center gap-2">
                    <span title={w.kind} className="shrink-0">
                      <Icon className="size-3.5 text-muted-foreground" aria-label={w.kind} />
                    </span>
                    {/* the click reaches the row; the button makes it work from the keyboard */}
                    <button type="button" title={w.name} className={cn("max-w-[190px] truncate rounded-sm", needsLook(w) ? "font-semibold" : "font-medium")}>
                      {w.name}
                    </button>
                  </span>
                </td>
                {props.showNS && (
                  <td className="py-1.5 pr-5 text-muted-foreground">
                    <span className="block max-w-[116px] truncate" title={w.namespace}>
                      {w.namespace}
                    </span>
                  </td>
                )}
                <td className="py-1.5 pr-4 whitespace-nowrap">
                  <Planks w={w} max={16} />
                </td>
                <td className="py-1.5 pr-5 text-right whitespace-nowrap tabular-nums">
                  {w.ready}/{w.desired}
                </td>
                <td className="w-full py-1.5 pr-1">
                  <PlankNote w={w} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {sorted.length > shown.length && (
        <Button variant="link" size="xs" className="mt-1 px-1" onClick={() => setAll(true)}>
          {t("overview.showAll", { count: sorted.length })}
        </Button>
      )}
    </div>
  );
}

function Nodes({ ov, onOpen }: { ov: Overview; onOpen: () => void }) {
  const t = useT();
  const n = ov.nodes;
  if (!n) return <p className="text-xs text-muted-foreground">{ov.namespace ? t("overview.nodes.totalsForAll") : t("overview.nodes.cannotList")}</p>;
  const notReady = n.total - n.ready;
  return (
    <div className="flex flex-wrap items-baseline gap-x-2 text-[13px]">
      <button className="rounded-sm font-semibold hover:text-primary" onClick={onOpen}>
        Nodes
      </button>
      <span className="ml-auto tabular-nums">{t("overview.nodes.readyOf", { ready: n.ready, total: n.total })}</span>
      {notReady > 0 && <StatusText tone="error">{t("overview.nodes.notReady", { count: notReady })}</StatusText>}
      {n.unschedulable > 0 && <StatusText tone="warning">{t("overview.nodes.cordoned", { count: n.unschedulable })}</StatusText>}
    </div>
  );
}

/** Usage as a bar, with the requests and limits as load lines across it. */
function Gauge({ title, usage, live, format }: { title: string; usage: Usage; live: boolean; format: (v: number) => string }) {
  const t = useT();
  const base = usage.allocatable;
  const pct = (v: number) => (base > 0 ? Math.round((v / base) * 100) : 0);
  const over = pct(usage.limits) > 100;
  const line = (v: number, className: string) => <span className={cn("absolute -top-[3px] h-[14px] w-[2px] -translate-x-1/2", className)} style={{ left: `${Math.min(pct(v), 100)}%` }} />;
  const share = (v: number) => base > 0 && <span className="text-muted-foreground"> {pct(v)}%</span>;
  return (
    <div className="text-[13px]">
      <div className="flex items-baseline gap-2">
        <span className="font-semibold">{title}</span>
        <span className="ml-auto tabular-nums" title={live ? undefined : t("overview.usage.notLive")}>
          {!live ? (base > 0 ? t("overview.usage.allocatable", { total: format(base) }) : t("overview.usage.notLiveShort")) : base > 0 ? t("overview.usage.usedOf", { used: format(usage.usage), total: format(base) }) : t("overview.usage.usedOnly", { used: format(usage.usage) })}
        </span>
      </div>
      {base > 0 && (
        <div className="relative my-2 h-2 rounded-[2px] bg-secondary">
          {live && <span className="absolute inset-y-0 left-0 rounded-[2px] bg-muted-foreground" style={{ width: `${Math.min(pct(usage.usage), 100)}%` }} />}
          {line(usage.requests, "bg-foreground")}
          {line(usage.limits, over ? "bg-warning" : "bg-foreground/45")}
        </div>
      )}
      <dl className="flex flex-wrap gap-x-4 text-xs tabular-nums">
        <div className="flex items-center gap-1.5">
          <span className="h-3 w-[2px] bg-foreground" />
          <dt className="text-muted-foreground">{t("overview.usage.requests")}</dt>
          <dd>{format(usage.requests)}{share(usage.requests)}</dd>
        </div>
        <div className="flex items-center gap-1.5">
          <span className={cn("h-3 w-[2px]", over ? "bg-warning" : "bg-foreground/45")} />
          <dt className="text-muted-foreground">{t("overview.usage.limits")}</dt>
          <dd className={cn(over && "font-semibold text-warning")}>{format(usage.limits)}{share(usage.limits)}</dd>
        </div>
        {base > 0 && usage.capacity !== base && (
          <div className="flex gap-1.5">
            <dt className="text-muted-foreground">{t("overview.usage.capacity")}</dt>
            <dd>{format(usage.capacity)}</dd>
          </div>
        )}
      </dl>
    </div>
  );
}

/** How many objects there are of each kind, and in which statuses. */
function Kinds({ list, onOpen }: { list: WorkloadStats[]; onOpen: (w: WorkloadStats) => void }) {
  return (
    <dl className="grid grid-cols-[auto_auto_1fr] gap-x-3 text-[13px] leading-6">
      {list.map((w) => (
        <div key={w.kind} className="contents">
          <dt>
            <button className="rounded-sm font-medium hover:text-primary" onClick={() => onOpen(w)}>
              {plural(w.kind)}
            </button>
          </dt>
          <dd className="text-right tabular-nums">{w.error ? "-" : w.total}</dd>
          <dd className="flex flex-wrap gap-x-3 text-muted-foreground" title={w.error}>
            {w.error
              ? w.error.slice(0, 80)
              : (w.statuses ?? [])
                  .filter((s) => s.count > 0)
                  .map((s) => (
                    <span key={s.status} className={cn("whitespace-nowrap tabular-nums", STATUS_TONE[s.status] === "error" && "font-semibold text-destructive")}>
                      {s.count} {s.status}
                    </span>
                  ))}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function plural(kind: string): string {
  return kind.endsWith("s") ? kind + "es" : kind + "s";
}

function Warnings({ ov, onOpen }: { ov: Overview; onOpen: (t: ObjectTarget) => void }) {
  const t = useT();
  const ws = ov.warnings ?? [];
  if (ws.length === 0) {
    return (
      <PageSection title={t("overview.warnings.title")}>
        <p className="text-[13px] text-muted-foreground">{t("overview.warnings.none")}</p>
      </PageSection>
    );
  }
  return (
    <TableSection
      title={t("overview.warnings.titleCount", { count: ws.length })}
      head={[t("overview.warnings.lastSeen"), t("overview.warnings.object"), ...(ov.namespace ? [] : [t("common.namespace")]), t("common.reason"), t("overview.warnings.count"), t("common.message")]}
      rows={ws.map((w) => [
        <span className="whitespace-nowrap text-muted-foreground">{w.age}</span>,
        <div className="flex max-w-[210px] gap-1" title={`${w.kind} ${w.name}`}>
          <span className="shrink-0 text-muted-foreground">{w.kind}</span>
          {w.resource ? (
            <button data-keeps-drawer className="min-w-0 truncate font-medium text-primary hover:underline" onClick={() => onOpen({ resource: w.resource, kind: w.kind, namespace: w.namespace, name: w.name })}>
              {w.name}
            </button>
          ) : (
            <span className="min-w-0 truncate">{w.name}</span>
          )}
        </div>,
        ...(ov.namespace
          ? []
          : [
              <div className="max-w-[160px] truncate text-muted-foreground" title={w.namespace}>
                {w.namespace}
              </div>,
            ]),
        <span className="font-medium whitespace-nowrap">{w.reason}</span>,
        w.count,
        <div className="selectable min-w-[210px] text-xs wrap-anywhere text-muted-foreground">{w.message}</div>,
      ])}
    />
  );
}
