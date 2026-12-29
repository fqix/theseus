---
title: Compare with Lens and Freelens
description: Where they differ, from each project's public documentation.
weight: 90
linkTitle: Compare
---

All three browse clusters, show metrics, manage Helm and open shells. They differ in how they reach clusters, how they protect production, and how AI tools get access.

| | Theseus | Lens | Freelens |
|---|---|---|---|
| Clusters behind an SSH bastion | Built in, through your ssh config | Not documented (direct or HTTP proxy) | Not built in (HTTP / SOCKS proxy setting) |
| Read-only production connections | Yes, enforced in the app, terminal and MCP | Not documented; use read-only RBAC | Not found |
| MCP server for AI agents | Included; read-only by default, only connections you turn on | Paid plans | Community extensions |
| Account required | No | Yes, a Lens ID | No |
| Extensions | Plugins, with permissions you approve | Paid plans | Yes |
| Prometheus charts | Finds the cluster's Prometheus | Auto-detected, or install Lens Metrics | Auto-detected |
| Helm releases and changes | Yes | Yes | Yes |
| Shells, port forwards, local terminal | Yes | Yes | Yes |
| macOS, Windows, Linux | Yes | Yes | Yes |

Based on each project's public documentation as of December 2026: [Lens pricing](https://lenshq.io/pricing), [Lens technical FAQ](https://docs.lenshq.io/faq/technical-faq/), [Lens premium features](https://docs.lenshq.io/k8slens/premium-features/), [Freelens](https://github.com/freelensapp/freelens). “Not documented” means we found no mention of it, not that it can't be done. Lens is a trademark of Mirantis; Freelens belongs to its authors.
