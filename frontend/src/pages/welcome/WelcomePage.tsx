// The start page, shown when no tab is open: every cluster by environment, with
// what needs attention in those that are connected.
import { useEffect, useState } from "react";
import { FileDownIcon, PlusIcon } from "lucide-react";
import type { ConnectionView, MCPStatus } from "@/api";
import { ModeIcon, ProductionBadge, StatusDot } from "@/components/common";
import { MCPClientSetup } from "@/components/common/MCPClientSetup";
import { byTrouble, needsLook, PlankNote, Planks, plankStatus, usePlanks } from "@/components/common/Planks";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n";
import type { ConnStatus } from "@/types";
import { MODE_LABELS, type Mode } from "@/types";
import { cn, groupBy } from "@/utils";
import { connLabel, isReadOnly, maskedTarget } from "@/utils/connection";
import { envOf } from "@/utils/environment";

const REFRESH_MS = 30_000;
const SHOWN = 4; // workloads of a cluster that need attention

export function WelcomePage(props: {
  connections: ConnectionView[];
  statuses: Record<string, ConnStatus>;
  connected: Set<string>; // only these are asked for anything: connecting may need a login
  mcp?: MCPStatus;
  onOpen: (id: string) => void;
  onNewConnection: () => void;
  onImport: () => void;
  onMCP: () => void;
  onSettings: () => void;
}) {
  const t = useT();
  const conns = props.connections;
  const exposed = conns.filter((c) => c.exposed_to_mcp).length;
  return (
    <div className="mx-auto flex w-full max-w-[940px] flex-col gap-9 px-8 py-8">
      <section>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <h1 className="ship-name mr-auto font-display text-[23px]">{t("welcome.title")}</h1>
          <Button variant="outline" size="sm" onClick={props.onImport}>
            <FileDownIcon /> {t("shell.toolbar.importKubeconfig")}
          </Button>
          <Button size="sm" onClick={props.onNewConnection}>
            <PlusIcon /> {t("shell.toolbar.newConnection")}
          </Button>
        </div>
        {conns.length === 0 && <p className="border-t border-border py-6 text-[13px] text-muted-foreground">{t("welcome.noConnections")}</p>}
        {[...groupBy(conns, envOf)].map(([env, items]) => (
          <div key={env} className="grid grid-cols-[104px_minmax(0,1fr)] border-t border-foreground/35">
            <h2 className="truncate py-3 text-[13px] text-muted-foreground" title={env}>
              {env}
            </h2>
            <ul className="divide-y divide-border">
              {items.map((c) => (
                <Cluster key={c.id} conn={c} status={props.statuses[c.id]?.state} connected={props.connected.has(c.id)} onOpen={() => props.onOpen(c.id)} />
              ))}
            </ul>
          </div>
        ))}
        {conns.length > 0 && <p className="border-t border-foreground/35 pt-3 text-xs text-muted-foreground">{t("welcome.testHint")}</p>}
      </section>

      <section className="flex flex-col gap-2.5">
        <h2 className="text-[14px] font-semibold">{t("welcome.aiTitle")}</h2>
        <p className="max-w-[72ch] text-[13px] leading-relaxed text-muted-foreground">{t("welcome.aiHint")}</p>
        {props.mcp && !props.mcp.installed && (
          <p className="text-[13px]">
            {t("welcome.notInstalled")}{" "}
            <Button variant="link" size="xs" className="h-auto p-0 text-[13px]" onClick={props.onSettings}>
              {props.mcp.can_install ? t("welcome.installFromSettings") : t("welcome.seeSettings")}
            </Button>
          </p>
        )}
        {props.mcp && <MCPClientSetup clients={props.mcp.clients ?? []}>{null}</MCPClientSetup>}
        <p className="text-[13px]">
          {t("welcome.exposedOf", { count: exposed, total: conns.length })}{" "}
          <Button variant="link" size="xs" className="h-auto p-0 text-[13px]" onClick={props.onMCP}>
            {t("welcome.mcpPermissions")}
          </Button>
        </p>
      </section>

      <p className="text-xs text-muted-foreground">Theseus {props.mcp?.app_version ?? ""}</p>
    </div>
  );
}

function Cluster({ conn, status, connected, onOpen }: { conn: ConnectionView; status?: ConnStatus["state"]; connected: boolean; onOpen: () => void }) {
  const t = useT();
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!connected) return;
    const timer = window.setInterval(() => document.visibilityState === "visible" && setTick((n) => n + 1), REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [connected]);
  // not after a failure: a request would log in again, and whether to is not decided here
  const planks = usePlanks(conn, [], connected && status !== "error" ? "" : null, `${status}/${tick}`);
  const attention = byTrouble(planks ?? []).filter(needsLook);
  const steady = (planks ?? []).filter((w) => plankStatus(w) === "steady").length;
  return (
    <li className="group cursor-default py-2.5" onClick={onOpen}>
      <div className="flex items-center gap-2.5">
        <ModeIcon mode={conn.mode} className="size-4 shrink-0" />
        {/* the click reaches the row; the button makes it work from the keyboard */}
        <button type="button" className="ship-name min-w-0 truncate rounded-sm text-[15px] group-hover:text-primary">
          {connLabel(conn)}
        </button>
        {conn.production && <ProductionBadge />}
        {isReadOnly(conn) && <span className="text-xs whitespace-nowrap">{t("shell.sidebar.readOnly")}</span>}
        <span className="ml-1 min-w-0 truncate text-xs text-muted-foreground">
          {MODE_LABELS[conn.mode as Mode] ?? conn.mode} <span className="font-mono text-[11px]">{maskedTarget(conn)}</span>
        </span>
        <span className={cn("ml-auto flex shrink-0 items-center gap-1.5 text-xs", !connected && "text-muted-foreground")}>
          <StatusDot status={status} />
          {status === "error" ? t("welcome.failed") : !connected ? t("shell.sidebar.notConnected") : attention.length ? t("welcome.attention", { count: attention.length }) : steady ? t("welcome.steady", { count: steady }) : t("welcome.connected")}
        </span>
      </div>
      {attention.length > 0 && (
        <ul className="mt-2 grid grid-cols-[auto_auto_1fr] items-center gap-x-4 gap-y-1 pl-[26px] text-[13px]">
          {attention.slice(0, SHOWN).map((w) => (
            <li key={`${w.kind}/${w.namespace}/${w.name}`} className="contents">
              <span className="truncate" title={`${w.kind} ${w.namespace}/${w.name}`}>
                {w.name}
              </span>
              <Planks w={w} max={16} />
              <PlankNote w={w} />
            </li>
          ))}
          {attention.length > SHOWN && <li className="col-span-3 text-xs text-muted-foreground">{t("welcome.more", { count: attention.length - SHOWN })}</li>}
        </ul>
      )}
    </li>
  );
}
