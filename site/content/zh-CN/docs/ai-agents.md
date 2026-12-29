---
title: 接入 AI agent
description: 通过 theseus-mcp 让 Claude Code、Codex、Cursor 等使用你的集群。
weight: 50
---

Theseus 自带 MCP server，支持 Claude Code、Codex、Cursor、VS Code、GitHub Copilot CLI、Gemini CLI、opencode、Qwen Code 和其他 MCP 客户端。它们使用你在 Theseus 里保存的连接，包括经 SSH 主机访问的集群。

## 设置

1. 在 Theseus 里打开 **Settings → About → Install theseus-mcp**，它会把 `theseus-mcp` 复制到 `~/.theseus/bin`。
2. 注册到你用的 agent。Windows 上请在 Theseus 里复制命令，因为需要完整路径：

   | Agent | 注册 theseus-mcp |
   |---|---|
   | Claude Code | `claude mcp add --scope user theseus -- ~/.theseus/bin/theseus-mcp` |
   | Codex | `codex mcp add theseus -- ~/.theseus/bin/theseus-mcp` |
   | GitHub Copilot CLI | `copilot mcp add theseus -- ~/.theseus/bin/theseus-mcp` |
   | Gemini CLI | `gemini mcp add --scope user theseus ~/.theseus/bin/theseus-mcp` |
   | opencode | `opencode mcp add theseus -- ~/.theseus/bin/theseus-mcp` |
   | Qwen Code | `qwen mcp add --scope user theseus ~/.theseus/bin/theseus-mcp` |
   | VS Code、Cursor、其他 | 在 Theseus 里复制命令或 JSON 配置，里面是完整路径 |

3. 在 **Settings → MCP access** 里打开允许它使用的连接；默认一个都不开放。

然后就可以这样问：*“shop namespace 里的 checkout Pod 为什么一直重启？”*

## 能做什么由你决定

- 你不打开，就不共享任何连接。
- 默认只读，写工具要逐个打开，每次修改都先问你。
- Secret 的值默认打码。
- 生产连接永远只读。

## 工具

| 工具 | 权限 | 作用 |
|---|---|---|
| `theseus_health` | 读 | 不知道从哪查起时，看集群或 namespace 里哪里有问题 |
| `theseus_get`, `theseus_describe` | 读 | 列出对象，或查看单个对象及其事件 |
| `theseus_events`, `theseus_logs` | 读 | 最近的事件，以及可以搜索的容器日志 |
| `theseus_top`, `theseus_metrics` | 读 | 当前用量，以及来自 Prometheus 的历史数据 |
| `theseus_diagnose` | 读 | Pod 或工作负载为什么不健康、Service 或 Ingress 为什么通不到 Pod、PVC 为什么不绑定，并附上依据 |
| `theseus_query`, `theseus_metric_names`, `theseus_alerts` | 读 | 执行任意 PromQL，查看 Prometheus 自身规则的告警 |
| `theseus_node_stats`, `theseus_node_logs` | 读 | 节点的磁盘、inode 和资源压力，以及节点上服务的日志 |
| `theseus_gpus` | 读 | 各节点的 GPU、占用和等待它们的 Pod，以及实际用量 |
| `theseus_helm_releases`, `theseus_rollout_history` | 读 | Helm release 和工作负载的历史版本 |
| `theseus_api_resources`, `theseus_explain` | 读 | 查找资源类型和字段说明 |
| `theseus_apply`, `theseus_scale` | 写 | apply 清单并给出 diff，调整副本数 |
| `theseus_rollout_restart`, `theseus_rollout_undo`, `theseus_delete` | 写 | 重启或回滚工作负载，删除单个对象 |
| `theseus_exec`, `theseus_run` | 写 | 在容器里执行命令，或新建 Pod 来运行 |
| `theseus_helm_install`, `theseus_helm_uninstall` | 写 | 安装 Helm chart，或卸载 release |
| Tekton, KubeVirt, Kiali, Loki, Tempo | 可选 | 流水线、虚拟机、Istio 流量与配置、日志和链路追踪，用到哪个平台就打开哪个 |

## 在应用里提问

也可以直接在应用里问：AI 对话可以用你本机的 Claude Code、Codex、Antigravity CLI 或 opencode，也可以用 Anthropic API key 或自建的 OpenAI 兼容模型。它有单独的权限设置，默认只读，每次修改集群都要你先看预览、确认后才执行。
