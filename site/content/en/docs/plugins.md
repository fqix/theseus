---
title: Plugins
description: Add pages, panels, actions and commands for your own resources.
weight: 70
---

Plugins add pages, details panels, actions and commands for your own resources. The [Argo CD plugin](https://github.com/fqix/theseus/blob/main/plugins/argocd) shows the sync and health of your applications, and can sync them and roll them back; install it in **Settings → Plugins**. A plugin is a local program that talks JSON-RPC, may only use the permissions you approve, and can be written in any language. Start with the [example plugin](https://github.com/fqix/theseus/blob/main/examples/plugins/deployment-info) and the [plugin guide]({{< relref path="/docs/plugins/guide" lang="zh-cn" >}}) (Chinese).

> [!WARNING]
> Plugins are not sandboxed: they run on your computer as you. Install only plugins you trust.
