---
title: Architecture
description: How the app and theseus-mcp fit together.
weight: 80
---

The desktop app and `theseus-mcp` are separate processes that never talk to each other. Both reach clusters in the same three ways, with no Theseus server or account involved.

<div class="arch">
  <div class="zone">
    <span>Your computer</span>
    <div class="lane">
      <div class="box"><b>Desktop app</b><small>React UI and Go services: lists, terminals, Helm, AI chat, plugins</small></div>
      <div class="box"><b>theseus-mcp</b><small>Started by your AI agent over stdio; reads its permissions again on every call</small></div>
    </div>
    <div class="lane">
      <div class="box shared"><b>Shared Go packages</b><small>Cluster access, resource logic, Helm and Prometheus</small></div>
      <div class="box shared"><b>Data directory</b><small>Connections and permissions, with credentials encrypted by a key in the system keyring; only the app writes it</small></div>
    </div>
  </div>
  <div class="down">↓ direct · ssh-tunnel · ssh-kubectl ↓</div>
  <div class="box api"><b>Kubernetes API server</b></div>
</div>

## One client, three transports

- `direct` and `ssh-tunnel` speak TLS all the way to the API server.
- `ssh-kubectl` turns each read into a `kubectl get` on the host.

## A local proxy for your tools

- `kubectl` and `helm` in Theseus terminals talk to a proxy on `127.0.0.1`.
- They get a random token, never the real credentials.

## Plugins run on their own

- Each plugin is a local process, written in any language.
- Through Theseus it reaches only what you approved.

The [design document](https://github.com/fqix/theseus/blob/main/docs/design.md) (Chinese) explains how Theseus works and why.
