---
title: 与 Lens、Freelens 对比
description: 依据各项目的公开文档，列出它们的区别。
weight: 90
linkTitle: 对比
---

三者都能浏览集群、看监控、管理 Helm、打开 Shell。区别在于怎么访问集群、怎么保护生产环境，以及 AI 工具怎么接入。

| | Theseus | Lens | Freelens |
|---|---|---|---|
| SSH 堡垒机后面的集群 | 内置，沿用你的 ssh 配置 | 文档未提及（直连或 HTTP 代理） | 未内置（可设 HTTP / SOCKS 代理） |
| 生产连接只读 | 支持，应用、终端、MCP 三处都拦 | 文档未提及；可用只读 RBAC 代替 | 未找到 |
| 面向 AI agent 的 MCP server | 自带；默认只读，只开放你打开的连接 | 付费版提供 | 社区扩展 |
| 需要注册账号 | 不需要 | 需要 Lens ID | 不需要 |
| 扩展 | 插件，权限需你批准 | 付费版提供 | 支持 |
| Prometheus 曲线 | 自动发现集群里的 Prometheus | 自动发现，或安装 Lens Metrics | 自动发现 |
| Helm release 查看与修改 | 支持 | 支持 | 支持 |
| Shell、端口转发、本地终端 | 支持 | 支持 | 支持 |
| macOS、Windows、Linux | 支持 | 支持 | 支持 |

依据各项目截至 2026 年 12 月的公开文档：[Lens 价格](https://lenshq.io/pricing)、[Lens 技术 FAQ](https://docs.lenshq.io/faq/technical-faq/)、[Lens 付费功能](https://docs.lenshq.io/k8slens/premium-features/)、[Freelens](https://github.com/freelensapp/freelens)。“文档未提及”表示我们没有找到相关说明，不代表做不到。Lens 是 Mirantis 的商标；Freelens 归其作者所有。
