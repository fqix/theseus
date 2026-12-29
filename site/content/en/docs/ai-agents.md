---
title: Connect an AI agent
description: Give Claude Code, Codex, Cursor and others access to your clusters through theseus-mcp.
weight: 50
---

Theseus ships an MCP server for Claude Code, Codex, Cursor, VS Code, GitHub Copilot CLI, Gemini CLI, opencode, Qwen Code and other MCP clients. They use the connections you saved in Theseus, including the ones behind SSH hosts.

## Set it up

1. In Theseus, open **Settings → About → Install theseus-mcp**. It copies `theseus-mcp` to `~/.theseus/bin`.
2. Register it with your agent. On Windows, copy the command from Theseus instead, as it needs the full path:

   | Agent | Register theseus-mcp |
   |---|---|
   | Claude Code | `claude mcp add --scope user theseus -- ~/.theseus/bin/theseus-mcp` |
   | Codex | `codex mcp add theseus -- ~/.theseus/bin/theseus-mcp` |
   | GitHub Copilot CLI | `copilot mcp add theseus -- ~/.theseus/bin/theseus-mcp` |
   | Gemini CLI | `gemini mcp add --scope user theseus ~/.theseus/bin/theseus-mcp` |
   | opencode | `opencode mcp add theseus -- ~/.theseus/bin/theseus-mcp` |
   | Qwen Code | `qwen mcp add --scope user theseus ~/.theseus/bin/theseus-mcp` |
   | VS Code, Cursor, others | Copy the command or JSON config from Theseus; it holds the full path |

3. Under **Settings → MCP access**, turn on the connections it may use. None are exposed by default.

Then ask, for example: *“Why does the checkout pod in the shop namespace keep restarting?”*

## You decide what it can do

- No connection is shared until you turn it on.
- Read-only by default; write tools are turned on one by one, and each change asks you first.
- Secret values are masked by default.
- Production connections are always read-only.

## Tools

| Tool | Access | What it does |
|---|---|---|
| `theseus_health` | read | What is wrong in a cluster or namespace, when you don't know where to look |
| `theseus_get`, `theseus_describe` | read | List objects, or read one with its events |
| `theseus_events`, `theseus_logs` | read | Recent events, and container logs with a search |
| `theseus_top`, `theseus_metrics` | read | Current usage, and history from Prometheus |
| `theseus_diagnose` | read | Why a pod or workload is unhealthy, a Service or Ingress reaches no pod, or a claim is not bound, with the evidence |
| `theseus_query`, `theseus_metric_names`, `theseus_alerts` | read | Any PromQL query, and the alerts of Prometheus' own rules |
| `theseus_node_stats`, `theseus_node_logs` | read | Disk, inodes and pressure of a node, and the logs of its services |
| `theseus_gpus` | read | GPUs by node, the pods that hold or wait for them, and their utilization |
| `theseus_helm_releases`, `theseus_rollout_history` | read | Helm releases and workload revisions, with their history |
| `theseus_api_resources`, `theseus_explain` | read | Find resource types and field docs |
| `theseus_apply`, `theseus_scale` | write | Apply manifests with a diff, change replicas |
| `theseus_rollout_restart`, `theseus_rollout_undo`, `theseus_delete` | write | Restart or roll back a workload, delete one object |
| `theseus_exec`, `theseus_run` | write | Run a command in a container, or a new pod |
| `theseus_helm_install`, `theseus_helm_uninstall` | write | Install a Helm chart, or uninstall a release |
| Tekton, KubeVirt, Kiali, Loki, Tempo | optional | Pipelines, virtual machines, Istio traffic and config, logs and traces; turn on the platforms you use |

## Ask in the app

You can also ask in the app: its AI chat answers through Claude Code, Codex, Antigravity CLI or opencode on your computer, an Anthropic API key, or your own OpenAI-compatible model. It has limits of its own, starts read-only, and changes a cluster only after you confirm a preview.
