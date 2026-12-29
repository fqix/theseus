---
title: How it connects
description: Direct, through an SSH tunnel, or with the kubectl on an SSH host.
weight: 40
---

<div class="modes">
  <div class="mode"><b>ssh-tunnel</b><div class="flow"><span class="node">Theseus</span><span class="arrow">── your ssh ──▶</span><span class="node">host from ~/.ssh/config</span><span class="arrow">── port forwarding ──▶</span><span class="node">API server</span></div></div>
  <div class="mode"><b>ssh-kubectl</b><div class="flow"><span class="node">Theseus</span><span class="arrow">── your ssh ──▶</span><span class="node">kubectl get on the host</span><span class="arrow">──▶</span><span class="node">API server</span><span class="pill">read-only</span></div></div>
  <div class="mode"><b>direct</b><div class="flow"><span class="node">Theseus</span><span class="arrow">── HTTPS ──▶</span><span class="node">API server</span></div></div>
</div>

| Mode | Path | Credentials |
|---|---|---|
| `direct` | Theseus talks to the API server, through a SOCKS5 or HTTP proxy if you set one | Imported from a kubeconfig |
| `ssh-tunnel` | Through the port forwarding of an SSH host, like a jump host | Imported from a kubeconfig |
| `ssh-kubectl` | Runs `kubectl get` on an SSH host. Read-only, for bastions that do not forward ports | In the host's kubeconfig, where they stay, or in one you paste |

`ssh-tunnel` uses the system `ssh` with your config, keys and jump hosts; a `ProxyCommand` can be set per connection. Nothing runs on the host, and it only sees the encrypted traffic to the API server.

`ssh-kubectl` needs only `kubectl` on the host. A kubeconfig you paste is passed to it over `ssh` each time, never written to a file there, but the host's administrators could read it; exec plugins are not supported. Every request is an `ssh` session of its own, so it is slower, and large lists are read whole; a running `ControlMaster` saves logging in each time.

A connection can also have a **connect command**, run on your computer before Theseus or `theseus-mcp` connects and again when the login has expired, e.g. `tsh status || tsh login`, and a **disconnect command**, run when you disconnect in the app. A connect command that failed is not run again for a minute, so that it does not lock your account.
