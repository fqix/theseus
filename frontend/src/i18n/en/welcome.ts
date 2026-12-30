// English UI strings: the start page.
export const welcome = {
  title: "Clusters",
  noConnections: "No connections yet. Create one, or import a kubeconfig.",
  failed: "Connection failed",
  connected: "Connected",
  attention: { one: "{count} workload to look at", other: "{count} workloads to look at" },
  steady: { one: "{count} workload, steady", other: "All {count} workloads steady" },
  more: "and {count} more",
  mcpPermissions: "Change MCP permissions",
  exposedOf: "{count} of {total} connections are open to AI agents.",
  testHint: "Click a connection on the left to open its page; double-click to enter the cluster, with only its resources in the sidebar.",
  aiTitle: "AI Agent Integration",
  aiHint: "Let Claude Code, Codex, Cursor and other AI agents query the clusters you expose under MCP, within the limits you set (read-only unless you allow writes). Register theseus-mcp once in each agent you use:",
  notInstalled: "theseus-mcp is not installed yet.",
  installFromSettings: "Install it from Settings",
  seeSettings: "See Settings",
};
