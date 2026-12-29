// The open tabs, remembered on this computer so that a restart brings them back.
import type { Tab } from "@/types";

const WORKSPACE_KEY = "theseus.workspace";

export interface Workspace {
  tabs: Tab[];
  active: string | null;
}

const KINDS = new Set(["connection", "list", "overview", "gpu", "health", "environment", "plugin", "helm"]);

/** The tabs saved last time; anything malformed is dropped. */
export function loadWorkspace(): Workspace {
  try {
    const w = JSON.parse(localStorage.getItem(WORKSPACE_KEY) ?? "null") as { v?: number; tabs?: unknown; active?: unknown } | null;
    if (!w || w.v !== 1 || !Array.isArray(w.tabs)) return { tabs: [], active: null };
    const tabs = w.tabs.filter((t): t is Tab => {
      const x = t as Partial<Record<string, unknown>> | null;
      if (!x || typeof x.id !== "string" || typeof x.connId !== "string" || !KINDS.has(x.kind as string)) return false;
      if (x.kind === "list") return typeof x.resource === "string" && typeof x.title === "string" && typeof x.namespaced === "boolean";
      if (x.kind === "environment") return typeof x.env === "string";
      if (x.kind === "plugin") return typeof x.plugin === "string" && typeof x.page === "string" && typeof x.title === "string";
      if (x.kind === "helm") return x.view === "releases" || x.view === "charts";
      return true;
    });
    const active = typeof w.active === "string" && tabs.some((t) => t.id === w.active) ? w.active : (tabs[tabs.length - 1]?.id ?? null);
    // versions without a preview tab saved every page opened as a tab of its own: only the active one stays
    const preview = tabs.find((t) => t.id === active && !t.pinned) ?? tabs.find((t) => !t.pinned);
    return { tabs: tabs.filter((t) => t.pinned || t === preview), active };
  } catch {
    return { tabs: [], active: null };
  }
}

/** The tabs with one more open: unless it is there already, it takes the place of the preview tab. */
export function placeTab(tabs: Tab[], tab: Tab): Tab[] {
  return tabs.some((t) => t.id === tab.id) ? tabs : [...tabs.filter((t) => t.pinned), tab];
}

export function saveWorkspace(w: Workspace) {
  localStorage.setItem(WORKSPACE_KEY, JSON.stringify({ v: 1, ...w }));
}
