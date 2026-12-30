---
title: 功能
description: 按用途列出 Theseus 能做的事。
weight: 30
---

| 用途 | 能做什么 |
|---|---|
| **浏览** | 集群提供的所有资源类型，包括自定义资源；表格实时刷新，支持排序、label 过滤、同时看多个 namespace；可以选择显示哪些列，包括 `kubectl get -o wide` 的列和任意 label；没有 list 权限的类型会隐藏 |
| **组织** | 集群按环境分组，每个环境可以设置颜色和在侧栏里的顺序；可以把整个环境标为生产；双击集群后，侧栏只显示它的资源；kubeconfig 文件自动同步 |
| **查看** | 每种资源都有专属的详情抽屉，以及关联对象、一键诊断（Pod、工作负载、Service、Ingress、PVC 和 CronJob，指出可能原因并附依据）、YAML、事件和日志（一个 Pod 的全部容器或一个工作负载的全部 Pod，可搜索、保存） |
| **观测** | 对一个集群或整个环境做健康检查，列出不健康的对象、快到期的证书和正在触发的告警；节点健康、requests 和 limits 与容量的对比、工作负载状态；各节点的 GPU（设备插件和 DRA 驱动提供的），其中不健康或带污点的，以及占用和等待它们的 Pod，有 NVIDIA DCGM exporter 时还有利用率和显存；实时用量来自 metrics-server，曲线来自集群里已有的 Prometheus，自动发现 |
| **修改** | 编辑 YAML 前先看 diff，apply YAML 或模板，扩缩容、重启、回滚到历史版本、批量删除，cordon 和 drain 节点，立即运行或暂停 CronJob |
| **文件** | 在本机和容器之间上传、下载文件和文件夹，有进度和校验和，单个文件可以断点续传 |
| **集群网络** | 把本机接入集群网络，任何程序都能直接用服务名（例如 `order.dev.svc:8080`）、Pod IP 和 Service IP 访问集群，支持 TCP 和 UDP，不用配置代理；点一下就能切换到另一个集群；Windows 和 Linux 上是[实验性支持]({{< relref "/docs/status" >}}) |
| **转到本机** | 让发给一个 Service 的请求到你电脑上的程序：只转带你的请求头的，或者全部；也可以把本机程序作为新的 Service 暴露给集群。你的电脑断开后，请求自动回到原来的 Pod，Service 自动恢复原状 |
| **终端** | 容器 Shell（镜像里没有 shell 时，可以往运行中的 Pod 加一个调试容器）、节点上的 root Shell、端口转发（可以保存为常用，随连接自动启动），以及一个本地终端：其中的 `kubectl` 和 `helm` 已经能访问集群，磁盘上不落凭据 |
| **Helm** | 从集群读取 values、清单、历史版本和 diff；调用本机的 `helm` 升级、回滚、卸载和安装 |
| **MCP** | AI agent 可以做健康检查和诊断，查看对象、日志、事件、告警、节点状态和 Helm release，执行 PromQL；经你允许还可以 apply、扩缩容、回滚、删除、执行命令和安装 chart，每次都由你确认。还可以打开 Tekton、KubeVirt、Kiali（Istio）、Loki 和 Tempo 的工具 |
| **其他** | 托盘图标、命令面板（<kbd>Cmd</kbd>/<kbd>Ctrl</kbd>+<kbd>K</kbd>）、重启后恢复打开的标签页、十二套浅深成对的配色主题、中英文界面、带签名的应用内更新 |
