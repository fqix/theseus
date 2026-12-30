// A resource type as a live table: namespace (one, several or all) and label
// filters, refreshed by a watch; columns sort on click, can be chosen and
// dragged wider or narrower, and those of kubectl get -o wide are shown while
// there is room; rows open in the details drawer, have a context menu and can
// be picked for a batch delete.
// Pods and nodes get live CPU and memory columns when metrics-server runs.
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  BugIcon,
  StethoscopeIcon,
  CopyIcon,
  FileCode2Icon,
  FilePlus2Icon,
  FolderSyncIcon,
  GripVerticalIcon,
  InfoIcon,
  LaptopIcon,
  ListIcon,
  LoaderCircleIcon,
  RadioIcon,
  RefreshCwIcon,
  RotateCwIcon,
  ScalingIcon,
  ScrollTextIcon,
  SearchIcon,
  SquareTerminalIcon,
  SquareIcon,
  Trash2Icon,
} from "lucide-react";
import { BrowseService, errorMessage, isUnreachable, newOpId, onChanged, type ConnectionView, type GPUNode, type ObjectRef, type TableView, type UsageList } from "@/api";
import { Notice, ReadOnlyTag, StatusText } from "@/components/common";
import { PLANK_KINDS, Planks, usePlanks } from "@/components/common/Planks";
import { NamespacePicker } from "@/components/common/NamespacePicker";
import { useCopy } from "@/components/common/Copy";
import { ApplyDialog } from "@/components/dialogs/ApplyDialog";
import { BatchDeleteDialog } from "@/components/dialogs/BatchDeleteDialog";
import { ObjectActionDialog, type ObjectAction } from "@/components/dialogs/ObjectActionDialogs";
import { DebugDialog } from "@/components/dialogs/DebugDialog";
import { TransferDialog } from "@/components/dialogs/TransferDialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuSeparator, ContextMenuTrigger } from "@/components/ui/context-menu";
import { Input } from "@/components/ui/input";
import { Tip } from "@/components/ui/tooltip";
import { InterceptTag, useIntercepts, useTakenServices } from "@/components/layout/Intercepts";
import { useTerminals } from "@/components/layout/TerminalPanel";
import { useT } from "@/i18n";
import { ObjectDrawer, canDiagnose, hasLogs, RESTARTABLE, SCALABLE } from "@/pages/object/ObjectDrawer";
import { DiagnoseDialog } from "@/pages/object/DiagnoseDialog";
import { cn } from "@/utils";
import { ColumnPicker } from "./ColumnPicker";
import { useColumnRoom } from "./useColumnRoom";
import { useColumnWidths, type ColumnDrag } from "./useColumnWidths";
import { availableColumns, isOptional, loadColumns, orderColumns, saveColumns, setWidth, type ColumnSettings, type TableColumns } from "@/utils/columns";
import { cellTone, formatBytes, formatCores, targetKey, TONE_TEXT, type DrawerTab, type ObjectTarget } from "@/utils/k8s";
import { isReadOnly, readOnlyReason } from "@/utils/connection";
import { interceptOf } from "@/utils/intercept";
import { forgetMissingNamespaces, useNamespaces } from "@/utils/namespaces";

/** A row of the merged table. */
interface Row {
  namespace: string;
  name: string;
  cells: string[];
}

/** Sorting: the key of a column and direction. */
interface Sort {
  col: string;
  desc: boolean;
}

const NS_COLUMN = "namespace:"; // not one of the server's
const LAST_SEEN = "last seen"; // of events

const rowKey = (r: { namespace: string; name: string }) => `${r.namespace}/${r.name}`;

// Lists that get live CPU and memory columns from metrics-server.
const USAGE_KINDS: Record<string, "pods" | "nodes"> = { pods: "pods", nodes: "nodes" };
const REFRESH_MS = 30_000;

export function ResourceListPage(props: {
  conn: ConnectionView;
  resource: string;
  title: string;
  namespaced: boolean;
  reconnects: number; // how often the lost connection has come back
  onLost: (error: string) => void; // the cluster cannot be reached
}) {
  const t = useT();
  const { conn, resource } = props;
  const readOnly = isReadOnly(conn);
  const terminals = useTerminals();
  const [namespaces, setNamespaces] = useState<string[]>([]);
  const [nsError, setNsError] = useState("");
  // the namespaces shown, the same on every page of the connection; empty means all
  const [selectedNS, setSelectedNS] = useNamespaces(conn);
  const [nsInput, setNsInput] = useState(selectedNS.join(", "));
  useEffect(() => setNsInput(selectedNS.join(", ")), [selectedNS]); // chosen on another page
  const typeNS = () => {
    const typed = splitNS(nsInput);
    if (typed.join() !== selectedNS.join()) setSelectedNS(typed); // leaving the field alone chooses nothing
  };
  const [labelInput, setLabelInput] = useState("");
  const [labels, setLabels] = useState("");
  const [filter, setFilter] = useState("");
  const [table, setTable] = useState<(TableColumns & { kind: string; rows: Row[]; more: boolean; query: string }) | null>(null); // query: the filters it was loaded with
  const [columnSettings, setColumnSettings] = useState(() => loadColumns(resource));
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [live, setLive] = useState(false);
  const [watchGen, setWatchGen] = useState(0); // bumped to start new watches after the server ended one
  const [applying, setApplying] = useState(false);
  const [drawer, setDrawer] = useState<ObjectTarget[]>([]);
  const [listVersion, setListVersion] = useState(0); // bumped on each change, to refresh the drawer
  const [sort, setSort] = useState<Sort | null>(resource.split(".")[0] === "events" ? { col: LAST_SEEN, desc: false } : null); // the latest events first
  const [copied, copy] = useCopy();
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [action, setAction] = useState<{ action: ObjectAction; ref: ObjectRef } | null>(null);
  const [batchDelete, setBatchDelete] = useState(false);
  const [transfer, setTransfer] = useState<{ namespace: string; pod: string } | null>(null);
  const [debug, setDebug] = useState<{ namespace: string; pod: string } | null>(null);
  const [diagnose, setDiagnose] = useState<{ namespace: string; name: string } | null>(null);
  const [usage, setUsage] = useState<UsageList | null>(null);
  const [gpus, setGPUs] = useState<Map<string, GPUNode>>(new Map()); // of the nodes that have any
  const request = useRef(0); // ignores responses of superseded requests
  const usageAt = useRef(0); // when usage was last loaded
  const usageKind = USAGE_KINDS[resource];
  const scope = props.namespaced ? selectedNS : []; // namespaces to request; [] is all
  const scopeKey = scope.join(",");
  // Services whose requests go to a computer
  const isService = resource === "services";
  const intercepts = useIntercepts();
  const taken = useTakenServices(conn, isService, scope);
  const unused = [...taken.values()].filter((s) => !s.broken && !s.users?.length && !s.error && !interceptOf(intercepts.list, conn.id, s.namespace, s.service));
  const broken = [...taken.values()].filter((s) => s.broken);

  useEffect(() => {
    if (!props.namespaced) return;
    BrowseService.Namespaces(conn.id)
      .then((list) => {
        setNamespaces(list ?? []);
        setNsError("");
        forgetMissingNamespaces(conn.id, list ?? []);
      })
      .catch((e) => {
        setNamespaces([]);
        setNsError(errorMessage(e));
      });
  }, [conn.id, props.namespaced]);

  // the columns to request; a ref, as other columns are no reason for a new watch
  const extra = { wide: true, labels: columnSettings.labels };
  const extraRef = useRef(extra);
  extraRef.current = extra;
  const requested = useRef(extra); // by the last load
  const onLost = useRef(props.onLost);
  onLost.current = props.onLost;

  const load = useCallback(async () => {
    const extra = (requested.current = extraRef.current);
    const id = ++request.current;
    setLoading(true);
    try {
      const parts: TableView[] = await Promise.all((scope.length ? scope : [""]).map((ns) => BrowseService.List(conn.id, resource, ns, labels, extra)));
      if (id !== request.current) return;
      // an empty table of an ssh-kubectl connection has no columns
      const widest = parts.reduce((a, b) => ((b.columns?.length ?? 0) > (a.columns?.length ?? 0) ? b : a));
      setTable({
        columns: widest.columns ?? [],
        wide: widest.wide ?? [],
        labels: extra.labels,
        query: `${scopeKey} ${labels}`,
        kind: widest.kind,
        more: parts.some((p) => p.more),
        rows: parts.flatMap((p) => (p.rows ?? []).map((r) => ({ namespace: r.namespace, name: r.name, cells: r.cells ?? [] }))),
      });
      setError("");
    } catch (e) {
      if (id !== request.current) return;
      setError(errorMessage(e));
      if (isUnreachable(e)) onLost.current(errorMessage(e));
    } finally {
      if (id === request.current) setLoading(false);
    }
  }, [conn.id, resource, scopeKey, labels]); // eslint-disable-line react-hooks/exhaustive-deps

  // load, then keep the table fresh with one watch per namespace (or one for all)
  useEffect(() => {
    void load();
    const watches = (scope.length ? scope : [""]).map((ns) => ({ ns, id: newOpId("watch") }));
    const offs = watches.map((w) =>
      onChanged(w.id, (ended) => {
        void load();
        setListVersion((v) => v + 1);
        if (ended) setWatchGen((g) => g + 1);
      }),
    );
    Promise.all(watches.map((w) => BrowseService.Watch(w.id, conn.id, resource, w.ns, labels)))
      .then(() => setLive(true))
      .catch(() => setLive(false));
    return () => {
      offs.forEach((off) => off());
      setLive(false);
      watches.forEach((w) => void BrowseService.StopStream(w.id));
    };
  }, [conn.id, resource, scopeKey, labels, load, watchGen]); // eslint-disable-line react-hooks/exhaustive-deps

  // the cluster prints ages ("5m", "3 (2m ago)") when the list is loaded, and a
  // watch says nothing while they grow. Not after an error or over ssh-kubectl, whose
  // requests are ssh sessions of their own: loading may ask for a login each time
  useEffect(() => {
    if (loading || error || conn.mode === "ssh-kubectl") return;
    const timer = window.setInterval(() => document.visibilityState === "visible" && void load(), REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [load, loading, error, conn.mode]);

  // the connection is back: new watches, which load the list again
  const reconnects = useRef(props.reconnects);
  useEffect(() => {
    if (reconnects.current === props.reconnects) return;
    reconnects.current = props.reconnects;
    setWatchGen((g) => g + 1);
    setListVersion((v) => v + 1);
  }, [props.reconnects]);

  // load again for columns the table lacks
  useEffect(() => {
    if (extra.labels.some((l) => !requested.current.labels.includes(l))) void load();
  }, [extra.labels, load]);

  // live usage for pods and nodes, refreshed with the list and every 30s
  const loadUsage = useCallback(async () => {
    if (!usageKind) return;
    usageAt.current = Date.now();
    try {
      const lists = await Promise.all((scope.length && usageKind === "pods" ? scope : [""]).map((ns) => BrowseService.Usage(conn.id, usageKind, ns)));
      const items = Object.assign({}, ...lists.map((l) => l.items ?? {}));
      setUsage({ ...lists[0], available: lists.every((l) => l.available), items });
    } catch {
      setUsage(null);
    }
  }, [conn.id, usageKind, scopeKey]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    setUsage(null);
    void loadUsage();
    const timer = window.setInterval(() => document.visibilityState === "visible" && void loadUsage(), REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [loadUsage]);
  // GPUs of nodes; they do not need metrics-server
  useEffect(() => {
    setGPUs(new Map());
    if (usageKind !== "nodes") return;
    let alive = true;
    const loadGPUs = () =>
      BrowseService.NodeGPUs(conn.id)
        .then((l) => alive && setGPUs(new Map((l ?? []).map((n) => [n.name, n]))))
        .catch(() => {}); // what was loaded before stays
    void loadGPUs();
    const timer = window.setInterval(() => document.visibilityState === "visible" && void loadGPUs(), REFRESH_MS);
    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, [conn.id, usageKind]);
  // a changed list (a new pod, say) refreshes usage too, at most every 10s
  useEffect(() => {
    if (listVersion > 0 && Date.now() - usageAt.current > 10_000) void loadUsage();
  }, [listVersion]); // eslint-disable-line react-hooks/exhaustive-deps

  // picks are for the current list only
  useEffect(() => setPicked(new Set()), [conn.id, resource, scopeKey, labels]);
  useEffect(() => {
    if (!table) return;
    setPicked((p) => {
      const keys = new Set(table.rows.map(rowKey));
      const next = new Set([...p].filter((k) => keys.has(k)));
      return next.size === p.size ? p : next;
    });
  }, [table]);

  const showUsage = !!usage?.available;
  const showGPUs = gpus.size > 0;
  const allColumns = useMemo(() => availableColumns(table, [...(showUsage ? ["CPU", "Memory"] : []), ...(showGPUs ? ["GPU"] : [])], columnSettings.labels), [table, showUsage, showGPUs, columnSettings.labels]);
  const wantNS = props.namespaced && scope.length !== 1;
  // the columns the user wants, and the wide ones that say something about any row
  const candidates = useMemo(
    () =>
      orderColumns(allColumns, columnSettings).filter(
        (c, i) => i === 0 || (isOptional(c, columnSettings) ? table?.rows.some((r) => !["", "<none>"].includes(r.cells[c.cell] ?? "")) : !columnSettings.hidden.includes(c.key)),
      ),
    [allColumns, columnSettings, table],
  );
  // not the one the list is sorted by, or the rows would change places when it goes
  const optional = candidates.filter((c, i) => i > 0 && c.key !== sort?.col && isOptional(c, columnSettings)).map((c) => c.key);
  const fixed = candidates.filter((c) => !optional.includes(c.key)).map((c) => c.key);
  // beside the drawer, which has all of its object, only the name and the status stay for sure: whole, not cut off by it
  const beside = drawer.length > 0;
  const status = candidates.find((c) => ["Status", "Phase"].includes(c.name)) ?? candidates.find((c) => c.name === "Ready");
  const stays = (key: string) => !beside || [candidates[0]?.key, status?.key, sort?.col].includes(key);
  const always = [...(wantNS ? [NS_COLUMN] : []), ...fixed];
  const drag = useRef<ColumnDrag>({ active: false, relax: () => {} });
  const { box, noRoom, squeezed } = useColumnRoom(
    table?.query ?? "",
    always.filter(stays),
    [...fixed.filter((key) => !stays(key)), ...(wantNS && !stays(NS_COLUMN) ? [NS_COLUMN] : []), ...optional],
    columnSettings.widths,
    drag,
    beside ? candidates[0]?.key : undefined,
  );
  const showNS = wantNS && !noRoom.includes(NS_COLUMN);
  const columns = useMemo(() => candidates.filter((c) => !noRoom.includes(c.key)), [candidates, noRoom]);
  const changeColumns = (s: ColumnSettings) => {
    setColumnSettings(s);
    saveColumns(resource, s);
  };
  // usage of a row: pods are keyed namespace/name, nodes by name
  const usageOf = useCallback((r: Row) => usage?.items?.[usageKind === "nodes" ? r.name : rowKey(r)], [usage, usageKind]);
  const rows = useMemo(() => {
    const q = filter.trim().toLowerCase();
    const all = table?.rows ?? [];
    const shown = q ? all.filter((r) => r.name.toLowerCase().includes(q) || r.namespace.toLowerCase().includes(q)) : all;
    const column = columns.find((c) => c.key === sort?.col);
    if (!sort || (!column && sort.col !== NS_COLUMN)) return shown; // or sorted by a column that is hidden now
    const usageCol = column?.key === "live:cpu" ? "cpu" : column?.key === "live:memory" ? "memory" : null;
    const value = (r: Row) => (column ? (r.cells[column.cell] ?? "") : r.namespace);
    const sorted = [...shown].sort((a, b) => {
      const c = column?.key === "live:gpu"
        ? requestedGPUs(gpus.get(a.name)) - requestedGPUs(gpus.get(b.name))
        : usageCol
          ? (usageOf(a)?.[usageCol] ?? -1) - (usageOf(b)?.[usageCol] ?? -1)
          : column?.key === "age" || column?.key === LAST_SEEN
            ? ageSeconds(value(a)) - ageSeconds(value(b))
            : value(a).localeCompare(value(b), undefined, { numeric: true, sensitivity: "base" });
      return c || a.name.localeCompare(b.name);
    });
    return sort.desc ? sorted.reverse() : sorted;
  }, [table, filter, sort, columns, usageOf, gpus]);

  // the pods of workloads, beside how many are ready
  const hasPlanks = PLANK_KINDS.includes(table?.kind ?? "") && resource.endsWith(".apps");
  const planks = usePlanks(conn, scope, hasPlanks ? table!.kind : null, table);
  const planksOf = useMemo(() => new Map((planks ?? []).map((w) => [rowKey(w), w])), [planks]);
  const plankColumn = hasPlanks ? columns.find((c) => c.name === "Ready")?.key : undefined;

  const selected = drawer.length > 0 ? targetKey(drawer[0]) : "";
  const kind = table?.kind ?? "";
  const target = (r: Row, tab?: DrawerTab): ObjectTarget => ({ resource, kind, namespace: r.namespace, name: r.name, tab });
  const objRef = (r: Row): ObjectRef => ({ conn_id: conn.id, resource, namespace: r.namespace, name: r.name });
  const allPicked = rows.length > 0 && rows.every((r) => picked.has(rowKey(r)));
  const pickedRows = (table?.rows ?? []).filter((r) => picked.has(rowKey(r)));

  const toggleSort = (col: string) => setSort((s) => (s?.col !== col ? { col, desc: false } : s.desc ? null : { col, desc: true }));
  const togglePick = (r: Row) =>
    setPicked((p) => {
      const n = new Set(p);
      if (n.has(rowKey(r))) n.delete(rowKey(r));
      else n.add(rowKey(r));
      return n;
    });

  const keys = [...(showNS ? [NS_COLUMN] : []), ...columns.map((c) => c.key)];
  const widths = useColumnWidths(keys, columnSettings.widths, drag, (key, width) => changeColumns(setWidth(key, width, columnSettings)));
  const header = (label: string, col: string, title?: string) => (
    <th key={col} title={title} data-col={col} style={widths.headerStyle(col, col === columns[0]?.key ? squeezed : undefined)} className="relative px-3 py-2 font-medium whitespace-nowrap">
      {col !== keys[0] && (
        // resizes the column before it
        <div
          data-keeps-drawer
          className="absolute inset-y-0 -left-0.5 flex w-3 cursor-col-resize items-center justify-center text-muted-foreground/70 transition-colors hover:bg-primary/35 hover:text-foreground"
          onPointerDown={(e) => widths.startResize(keys[keys.indexOf(col) - 1], e)}
          onDoubleClick={() => widths.reset(keys[keys.indexOf(col) - 1])}
        >
          <GripVerticalIcon className="size-3 shrink-0" />
        </div>
      )}
      <button className="flex max-w-full items-center gap-1 transition-colors hover:text-foreground" onClick={() => toggleSort(col)}>
        <span className="truncate">{label}</span>
        {sort?.col === col && (sort.desc ? <ArrowDownIcon className="size-3 shrink-0 text-primary" /> : <ArrowUpIcon className="size-3 shrink-0 text-primary" />)}
      </button>
    </th>
  );

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-border/75 px-3.5 py-2">
        <span className="text-[13.5px] font-semibold">{props.title}</span>
        <ReadOnlyTag conn={conn} />
        {props.namespaced && nsError && (
          <Tip label={t("resource.list.nsUnlistable", { error: nsError })}>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                typeNS();
              }}
            >
              <Input className="h-8 w-44" placeholder={t("resource.list.nsPlaceholder")} value={nsInput} onChange={(e) => setNsInput(e.target.value)} onBlur={typeNS} />
            </form>
          </Tip>
        )}
        {props.namespaced && !nsError && <NamespacePicker all={namespaces} selected={selectedNS} onChange={setSelectedNS} />}
        <form
          className="flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            setLabels(labelInput.trim());
          }}
        >
          <Input className="h-8 w-48 font-mono text-xs placeholder:font-sans" placeholder={t("resource.list.labelPlaceholder")} value={labelInput} onChange={(e) => setLabelInput(e.target.value)} />
        </form>
        <div className="flex h-8 items-center gap-1.5 rounded-lg border border-input/90 bg-background/60 px-2.5 transition-colors focus-within:border-primary/60 focus-within:ring-[3px] focus-within:ring-primary/18">
          <SearchIcon className="size-3.5 shrink-0 text-muted-foreground" />
          <input spellCheck={false} autoCorrect="off" autoCapitalize="off" className="w-32 bg-transparent text-[13px] outline-none placeholder:text-muted-foreground/80" placeholder={t("resource.list.filterPlaceholder")} value={filter} onChange={(e) => setFilter(e.target.value)} />
        </div>
        {/* one item, so that these wrap together */}
        <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
          {picked.size > 0 && (
            <>
              <span className="rounded-md bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">{t("resource.list.selected", { count: picked.size })}</span>
              <Tip label={readOnly ? readOnlyReason(conn) : t("resource.list.deleteSelected")}>
                <span>
                  <Button variant="ghost" size="xs" className="text-destructive hover:bg-destructive/10 hover:text-destructive" disabled={readOnly} onClick={() => setBatchDelete(true)}>
                    <Trash2Icon /> {t("common.delete")}
                  </Button>
                </span>
              </Tip>
              <Button variant="ghost" size="xs" onClick={() => setPicked(new Set())}>
                {t("resource.list.clear")}
              </Button>
            </>
          )}
          <ColumnPicker
            columns={allColumns}
            shown={columns}
            settings={columnSettings}
            onChange={(s) => {
              drag.current.relax(); // the widths may have been reset
              changeColumns(s);
            }}
          />
          <Tip label={readOnly ? readOnlyReason(conn) : t("resource.list.applyTip")}>
            <span>
              <Button variant="outline" size="xs" disabled={readOnly} onClick={() => setApplying(true)}>
                <FilePlus2Icon /> {t("resource.list.applyYaml")}
              </Button>
            </span>
          </Tip>
          {applying && <ApplyDialog conn={conn} namespace={scope.length === 1 ? scope[0] : ""} onClose={() => setApplying(false)} />}
          {live && (
            <Tip label={t("resource.list.liveTip")}>
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                <RadioIcon className="size-3" /> {t("resource.list.live")}
              </span>
            </Tip>
          )}
          <Tip label={t("common.reload")}>
            <Button variant="ghost" size="icon-sm" aria-label={t("common.reload")} onClick={() => void load()}>
              {loading ? <LoaderCircleIcon className="animate-spin text-primary" /> : <RefreshCwIcon />}
            </Button>
          </Tip>
        </div>
      </div>
      {error && <Notice kind="error" className="m-3">{error}</Notice>}
      {unused.length + broken.length > 0 && (
        <Notice kind="warning" className="m-3 mb-0">
          {broken.length > 0 ? t("intercept.clean.barBroken", { count: broken.length }) : t("intercept.clean.bar", { count: unused.length })}
          <Button variant="outline" size="xs" className="ml-3" onClick={() => intercepts.clean(conn)}>
            {t("intercept.clean.show")}
          </Button>
        </Notice>
      )}
      {/* the drawer is beside the list and its footer, down to the bottom */}
      <div className="relative flex min-h-0 flex-1">
        <div className="flex min-w-0 flex-1 flex-col">
          <div ref={box} className="min-h-0 flex-1 overflow-auto">
            {table && (
              <table ref={widths.table} style={widths.tableStyle} className="w-full text-[13px]">
                <thead className="sticky top-0 z-10 bg-muted text-left text-xs font-medium text-muted-foreground shadow-[0_1px_0_var(--border)]">
                  <tr>
                    <th className="w-8 pl-3">
                      <Checkbox checked={allPicked} onCheckedChange={(v) => setPicked(v === true ? new Set(rows.map(rowKey)) : new Set())} aria-label={t("resource.list.selectAll")} />
                    </th>
                    {showNS && header("Namespace", NS_COLUMN)}
                    {/* a label by the end of its key, like kubectl get -L */}
                    {columns.map((c) => (c.kind === "label" ? header(c.name.slice(c.name.indexOf("/") + 1), c.key, c.name) : header(c.name, c.key)))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <ContextMenu key={rowKey(r)}>
                      <ContextMenuTrigger asChild>
                        <tr
                          data-keeps-drawer
                          className={cn(
                            "cursor-default border-b border-border/50 transition-colors hover:bg-muted",
                            selected === targetKey(target(r)) && "bg-accent hover:bg-accent",
                            picked.has(rowKey(r)) && "bg-primary/[0.06]",
                          )}
                          onClick={() => setDrawer([target(r)])}
                        >
                          <td className="w-8 pl-3" onClick={(e) => e.stopPropagation()}>
                            <Checkbox checked={picked.has(rowKey(r))} onCheckedChange={() => togglePick(r)} aria-label={t("resource.list.selectRow", { name: r.name })} />
                          </td>
                          {showNS && <td style={widths.cellStyle(NS_COLUMN)} title={r.namespace} className="truncate px-3 py-2 text-muted-foreground">{r.namespace}</td>}
                          {columns.map((column, i) => {
                            const style = widths.cellStyle(column.key, i === 0 ? squeezed : undefined);
                            if (column.key === "live:gpu") return <GPUCell key={column.key} style={style} node={gpus.get(r.name)} />;
                            if (column.kind === "live") {
                              const metric = column.key === "live:cpu" ? "cpu" : "memory";
                              return <UsageCell key={column.key} style={style} metric={metric} value={usageOf(r)?.[metric]} allocatable={usageKind === "nodes" ? usage?.allocatable?.[r.name]?.[metric] : undefined} />;
                            }
                            const c = r.cells[column.cell] ?? "";
                            const colName = column.kind === "label" ? "" : column.name;
                            const tone = cellTone(colName, c);
                            const isStatus = colName === "Status" || colName === "Phase";
                            return (
                              <td key={column.key} style={style} className={cn("truncate px-3 py-2", i === 0 && "font-medium text-foreground", !isStatus && (tone === "warning" || tone === "error") && TONE_TEXT[tone])} title={c}>
                                {isStatus ? (
                                  <StatusText tone={tone ?? "muted"}>{c}</StatusText>
                                ) : column.key === plankColumn && planksOf.has(rowKey(r)) ? (
                                  <span className="flex items-center gap-2.5">
                                    <span className="min-w-10 tabular-nums">{c}</span>
                                    <Planks w={planksOf.get(rowKey(r))!} max={14} />
                                  </span>
                                ) : i === 0 && isService ? (
                                  <span className="flex items-center gap-2">
                                    <span className="truncate">{c}</span>
                                    <InterceptTag connID={conn.id} namespace={r.namespace} service={r.name} taken={taken.get(rowKey(r))} />
                                  </span>
                                ) : (
                                  c
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      </ContextMenuTrigger>
                      <ContextMenuContent>
                        <ContextMenuItem onSelect={() => setDrawer([target(r)])}>
                          <InfoIcon /> {t("resource.list.details")}
                        </ContextMenuItem>
                        {canDiagnose(kind, resource) && (
                          <ContextMenuItem onSelect={() => setDiagnose({ namespace: r.namespace, name: r.name })}>
                            <StethoscopeIcon /> {t("resource.list.diagnose")}
                          </ContextMenuItem>
                        )}
                        {hasLogs(kind, resource) && (
                          <ContextMenuItem onSelect={() => setDrawer([target(r, "logs")])}>
                            <ScrollTextIcon /> {t("resource.list.logs")}
                          </ContextMenuItem>
                        )}
                        {kind === "Pod" && (
                          <ContextMenuItem disabled={readOnly} onSelect={() => terminals.openPodShell(conn, r.namespace, r.name)}>
                            <SquareTerminalIcon /> Shell
                          </ContextMenuItem>
                        )}
                        {kind === "Pod" && (
                          <ContextMenuItem disabled={readOnly} onSelect={() => setDebug({ namespace: r.namespace, pod: r.name })}>
                            <BugIcon /> {t("resource.list.debug")}
                          </ContextMenuItem>
                        )}
                        {kind === "Pod" && (
                          <ContextMenuItem disabled={readOnly} onSelect={() => setTransfer({ namespace: r.namespace, pod: r.name })}>
                            <FolderSyncIcon /> {t("resource.list.files")}
                          </ContextMenuItem>
                        )}
                        {isService &&
                          (interceptOf(intercepts.list, conn.id, r.namespace, r.name) ? (
                            <ContextMenuItem onSelect={() => intercepts.stop(interceptOf(intercepts.list, conn.id, r.namespace, r.name)?.id ?? "")}>
                              <SquareIcon /> {t("intercept.stopAction")}
                            </ContextMenuItem>
                          ) : (
                            <ContextMenuItem disabled={readOnly} onSelect={() => intercepts.start(conn, r.namespace, r.name)}>
                              <LaptopIcon /> {t("intercept.action")}
                            </ContextMenuItem>
                          ))}
                        <ContextMenuItem onSelect={() => setDrawer([target(r, "yaml")])}>
                          <FileCode2Icon /> YAML
                        </ContextMenuItem>
                        <ContextMenuItem onSelect={() => setDrawer([target(r, "events")])}>
                          <ListIcon /> {t("resource.list.events")}
                        </ContextMenuItem>
                        <ContextMenuItem onSelect={() => copy(r.name)}>
                          <CopyIcon /> {t("resource.list.copyName")}
                        </ContextMenuItem>
                        {r.namespace && (
                          <ContextMenuItem onSelect={() => copy(`${r.namespace}/${r.name}`)}>
                            <CopyIcon /> {t("resource.list.copyFullName")}
                          </ContextMenuItem>
                        )}
                        <ContextMenuSeparator />
                        {SCALABLE.includes(kind) && (
                          <ContextMenuItem disabled={readOnly} onSelect={() => setAction({ action: "scale", ref: objRef(r) })}>
                            <ScalingIcon /> {t("resource.list.scale")}
                          </ContextMenuItem>
                        )}
                        {RESTARTABLE.includes(kind) && (
                          <ContextMenuItem disabled={readOnly} onSelect={() => setAction({ action: "restart", ref: objRef(r) })}>
                            <RotateCwIcon /> {t("resource.list.restart")}
                          </ContextMenuItem>
                        )}
                        <ContextMenuItem variant="destructive" disabled={readOnly} onSelect={() => setAction({ action: "delete", ref: objRef(r) })}>
                          <Trash2Icon /> {t("common.delete")}
                        </ContextMenuItem>
                      </ContextMenuContent>
                    </ContextMenu>
                  ))}
                </tbody>
              </table>
            )}
            {table && rows.length === 0 && <p className="p-6 text-center text-muted-foreground">{t("resource.list.empty", { title: props.title.toLowerCase() })}</p>}
          </div>
          <div className="flex h-7 shrink-0 items-center border-t border-border/75 bg-muted/15 px-3.5 text-xs text-muted-foreground">
            {table
              ? rows.length !== table.rows.length
                ? t("resource.list.itemsOf", { count: rows.length, total: table.rows.length })
                : t("resource.list.items", { count: rows.length })
              : ""}
            {table?.more && <span className="ml-2 text-warning">{t("resource.list.more")}</span>}
            <span role="status" className="ml-auto min-w-0 truncate pl-2 text-success">
              {copied && t("resource.list.copied", { value: copied })}
            </span>
          </div>
        </div>
        <ObjectDrawer conn={conn} stack={drawer} version={listVersion} onNavigate={setDrawer} />
      </div>
      {action && (
        <ObjectActionDialog
          action={action.action}
          objRef={action.ref}
          kind={kind}
          onClose={() => setAction(null)}
          onDone={(a) => {
            if (a === "delete" && drawer.length > 0 && drawer[0].namespace === action.ref.namespace && drawer[0].name === action.ref.name) setDrawer([]);
            void load();
          }}
        />
      )}
      {debug && <DebugDialog conn={conn} {...debug} onClose={() => setDebug(null)} />}
      {diagnose && <DiagnoseDialog conn={conn} objRef={{ conn_id: conn.id, resource, ...diagnose }} kind={kind} onClose={() => setDiagnose(null)} />}
      {transfer && <TransferDialog conn={conn} namespace={transfer.namespace} pod={transfer.pod} onClose={() => setTransfer(null)} />}
      {batchDelete && (
        <BatchDeleteDialog
          kind={kind}
          refs={pickedRows.map(objRef)}
          onClose={() => setBatchDelete(false)}
          onDone={() => {
            setDrawer((d) => (d.length > 0 && picked.has(rowKey(d[0])) ? [] : d));
            setPicked(new Set());
            void load();
          }}
        />
      )}
    </div>
  );
}

function splitNS(text: string): string[] {
  return [...new Set(text.split(",").map((s) => s.trim()).filter(Boolean))].sort();
}

/** Seconds in a kubectl age like 5m30s, 3d4h or 2y45d; unparsable ages sort last. */
function ageSeconds(age: string): number {
  const units: Record<string, number> = { y: 31536000, d: 86400, h: 3600, m: 60, s: 1 };
  const parts = [...age.matchAll(/(\d+)([ydhms])/g)];
  if (parts.length === 0) return Number.MAX_SAFE_INTEGER;
  return parts.reduce((sum, [, n, u]) => sum + Number(n) * units[u], 0);
}

/** For sorting: the GPUs requested on a node, less than none for a node without any. */
const requestedGPUs = (n: GPUNode | undefined) => (n?.resources ?? []).reduce((sum, r) => sum + r.requested, n ? 0 : -1);

/** GPUs requested of those a node offers, a line for each resource. */
function GPUCell({ node, style }: { node?: GPUNode; style: CSSProperties }) {
  const t = useT();
  const resources = node?.resources ?? [];
  return (
    <td style={style} className="truncate px-3 py-1.5 tabular-nums">
      {resources.length === 0 && <span className="text-muted-foreground">-</span>}
      {resources.map((r) => (
        <div key={r.name} title={r.name} className="truncate">
          {r.requested} / {r.allocatable}
          {r.unavailable > 0 && <span className="text-xs text-destructive"> {t("gpu.unavailable", { count: r.unavailable })}</span>}
          {(resources.length > 1 || r.name !== "nvidia.com/gpu") && <span className="text-xs text-muted-foreground"> {r.name.slice(r.name.indexOf("/") + 1)}</span>}
        </div>
      ))}
    </td>
  );
}

/** A live CPU or memory cell; for nodes also the share of what they can allocate. */
function UsageCell({ metric, value, allocatable, style }: { metric: "cpu" | "memory"; value?: number; allocatable?: number; style: CSSProperties }) {
  if (value === undefined) return <td style={style} className="px-3 py-1.5 text-muted-foreground">-</td>;
  return (
    <td style={style} className="truncate px-3 py-1.5 tabular-nums">
      {metric === "cpu" ? formatCores(value) : formatBytes(value)}
      {!!allocatable && <span className="text-muted-foreground"> ({Math.round((value / allocatable) * 100)}%)</span>}
    </td>
  );
}
