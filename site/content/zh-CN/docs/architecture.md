---
title: 架构
description: 桌面应用和 theseus-mcp 的关系。
weight: 80
---

桌面应用和 `theseus-mcp` 是两个独立的进程，互不通信。它们访问集群的三种方式相同，不经过 Theseus 的任何服务器，也不需要账号。

<div class="arch">
  <div class="zone">
    <span>你的电脑</span>
    <div class="lane">
      <div class="box"><b>桌面应用</b><small>React 界面和 Go 服务：列表、终端、Helm、AI 对话、插件</small></div>
      <div class="box"><b>theseus-mcp</b><small>由你的 AI agent 通过 stdio 启动，每次调用都重新读取权限</small></div>
    </div>
    <div class="lane">
      <div class="box shared"><b>共用的 Go 代码</b><small>集群访问、资源处理、Helm 和 Prometheus</small></div>
      <div class="box shared"><b>数据目录</b><small>连接和权限设置；凭据经过加密，密钥放在系统钥匙串里。只有桌面应用会写入</small></div>
    </div>
  </div>
  <div class="down">↓ direct · ssh-tunnel · ssh-kubectl ↓</div>
  <div class="box api"><b>Kubernetes API server</b></div>
</div>

## 一套客户端，三种通路

- `direct` 和 `ssh-tunnel` 的 TLS 一直加密到 API server。
- `ssh-kubectl` 把每次读取换成在主机上执行 `kubectl get`。

## 给命令行工具用的本地代理

- Theseus 终端里的 `kubectl` 和 `helm` 访问的是 `127.0.0.1` 上的代理。
- 它们只拿到一个随机 token，拿不到真实凭据。

## 插件独立运行

- 每个插件都是一个本地进程，用什么语言写都行。
- 经 Theseus 访问集群时，只能用你批准的权限。

工作原理和设计取舍见[设计文档](https://github.com/fqix/theseus/blob/main/docs/design.md)。
