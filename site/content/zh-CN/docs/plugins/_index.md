---
title: 插件
description: 为你自己的资源添加页面、面板、动作和命令。
weight: 70
---

插件可以为你自己的资源添加页面、详情面板、动作和命令。[Argo CD 插件](https://github.com/fqix/theseus/blob/main/plugins/argocd)显示各个应用的同步和健康状态，也可以触发同步和回滚，在**设置 → 插件**里安装。插件是一个使用 JSON-RPC 通信的本地程序，只能使用你批准的权限，用什么语言写都可以。可以从[示例插件](https://github.com/fqix/theseus/blob/main/examples/plugins/deployment-info)和[插件文档]({{< relref "guide" >}})入手。

> [!WARNING]
> 插件不在沙箱里运行，而是以你的身份在本机运行。只安装你信任的插件。
