---
title: 连接方式
description: 直连、经 SSH 隧道，或者使用 SSH 主机上的 kubectl。
weight: 40
---

<div class="modes">
  <div class="mode"><b>ssh-tunnel</b><div class="flow"><span class="node">Theseus</span><span class="arrow">── 你的 ssh ──▶</span><span class="node">~/.ssh/config 里的主机</span><span class="arrow">── 端口转发 ──▶</span><span class="node">API server</span></div></div>
  <div class="mode"><b>ssh-kubectl</b><div class="flow"><span class="node">Theseus</span><span class="arrow">── 你的 ssh ──▶</span><span class="node">主机上的 kubectl get</span><span class="arrow">──▶</span><span class="node">API server</span><span class="pill">只读</span></div></div>
  <div class="mode"><b>direct</b><div class="flow"><span class="node">Theseus</span><span class="arrow">── HTTPS ──▶</span><span class="node">API server</span></div></div>
</div>

| 模式 | 路径 | 凭据 |
|---|---|---|
| `direct` | Theseus 直接访问 API server，也可以经 SOCKS5 或 HTTP 代理 | 从 kubeconfig 导入 |
| `ssh-tunnel` | 经 SSH 主机的端口转发，把它当跳板机 | 从 kubeconfig 导入 |
| `ssh-kubectl` | 在 SSH 主机上执行 `kubectl get`；只读，适合不支持端口转发的堡垒机 | 留在主机的 kubeconfig 里，或者使用你粘贴的 kubeconfig |

`ssh-tunnel` 用系统的 `ssh`，你的配置、密钥和跳板机照常生效，也可以给单个连接设置 `ProxyCommand`。主机上不运行任何程序，它只能看到发往 API server 的加密流量。

`ssh-kubectl` 只要求主机上有 `kubectl`。你粘贴的 kubeconfig 每次经 `ssh` 交给它，不会在主机上写文件，但主机的管理员有能力读到；不支持 exec 插件。每个请求都是一次单独的 `ssh` 会话，所以更慢，大列表也会整个读取；已有 `ControlMaster` 时不用每次登录。

每个连接还可以设置**连接命令**：Theseus 或 `theseus-mcp` 连接前在本机执行，登录过期时会再次执行，例如 `tsh status || tsh login`；以及**断开命令**：在应用里断开连接时执行。连接命令失败后一分钟内不会再次执行，以免锁定你的账号。
