// Simplified Chinese UI strings: the start page.
import type { Messages } from "..";

export const welcome: Messages["welcome"] = {
  title: "集群",
  noConnections: "还没有连接。新建一个，或者导入 kubeconfig。",
  failed: "连接失败",
  connected: "已连接",
  attention: "{count} 个工作负载需要留意",
  steady: "{count} 个工作负载全部正常",
  more: "还有 {count} 个",
  mcpPermissions: "修改 MCP 权限",
  exposedOf: "{total} 个连接里有 {count} 个开放给 AI agent。",
  testHint: "单击左侧的连接打开连接页；双击进入这个集群，侧栏只显示它的资源。",
  aiTitle: "AI agent 集成",
  aiHint: "让 Claude Code、Codex、Cursor 等 AI agent 在你设定的限制内查询开放给 MCP 的集群（除非你允许写操作，否则只读）。每个 agent 只需注册一次 theseus-mcp：",
  notInstalled: "theseus-mcp 还没有安装。",
  installFromSettings: "到设置里安装",
  seeSettings: "查看设置",
};
