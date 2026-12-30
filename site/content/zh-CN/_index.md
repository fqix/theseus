---
title: Theseus：跨堡垒机管理 Kubernetes，并为 AI agent 提供 MCP
description: Theseus 是一款 Kubernetes 桌面应用，可直连集群，也可经 SSH 主机访问；自带 AI 对话和 MCP server，Claude Code、Codex、Cursor 等 AI agent 只能拿到你允许的权限。
---
<div class="hero">
  <div class="wrap">
    <span class="eyebrow">Kubernetes 桌面应用 + MCP server</span>
    <h1>堡垒机后面的集群，在一个窗口里管理。AI agent 也能用，权限由你定。</h1>
    <p class="lead">Theseus 可以直连集群，也可以经你已经在用的 SSH 主机访问，不用到处拷贝凭据。自带的 AI 对话和 MCP server 让 Claude Code、Codex、Cursor 等 AI agent 查看同样的集群，默认只读。</p>
    <div class="cta">
      <a class="btn primary" href="{{< relref "/docs/installation" >}}">安装</a>
      <a class="btn" href="{{< relref "/docs" >}}">查看文档</a>
    </div>
    <div class="platforms">macOS（Apple 芯片和 Intel）· Windows · Linux</div>
    <p class="name">名字取自“忒修斯之船”：船板一块块换掉，船还是那艘船，正如 Pod 来来去去，应用不变。</p>
    {{< shot src="overview" alt="Theseus 集群概览：节点、CPU 和内存与容量的对比、GPU，以及按状态统计的工作负载" >}}集群概览：实时用量、GPU、各状态的工作负载，往下是来自集群里 Prometheus 的曲线。{{< /shot >}}
  </div>
</div>

<section id="remote">
  <div class="wrap">
    <div class="sec-head">
      <div class="kicker">远端集群</div>
      <h2>只有堡垒机能访问的集群，用起来和本地一样。</h2>
      <p>很多集群只能从跳板机访问。Theseus 替你经过这台主机：用 SSH 端口转发；不允许转发时，用主机上的 <code>kubectl</code>。不在主机上安装任何东西，也不新开监听端口。</p>
    </div>
    <div class="modes">
      <div class="mode"><b>ssh-tunnel</b><div class="flow"><span class="node">Theseus</span><span class="arrow">── 你的 ssh ──▶</span><span class="node">~/.ssh/config 里的主机</span><span class="arrow">── 端口转发 ──▶</span><span class="node">API server</span></div></div>
      <div class="mode"><b>ssh-kubectl</b><div class="flow"><span class="node">Theseus</span><span class="arrow">── 你的 ssh ──▶</span><span class="node">主机上的 kubectl get</span><span class="arrow">──▶</span><span class="node">API server</span><span class="pill">只读</span></div></div>
      <div class="mode"><b>direct</b><div class="flow"><span class="node">Theseus</span><span class="arrow">── HTTPS ──▶</span><span class="node">API server</span></div></div>
    </div>
    <div class="grid">
      <div class="card">
        <h3>沿用现有工具</h3>
        <ul>
          <li>用系统的 <code>ssh</code>，你的配置、密钥和跳板机都照常生效。</li>
          <li>密码、OTP、主机密钥确认都以对话框弹出。</li>
        </ul>
      </div>
      <div class="card">
        <h3>凭据不挪地方</h3>
        <ul>
          <li>走隧道时，token 和私钥留在你的电脑上，SSH 主机只能看到加密流量。</li>
          <li>保存的凭据都经过加密，密钥放在系统钥匙串里。</li>
        </ul>
      </div>
      <div class="card">
        <h3>走隧道，所有功能都能用</h3>
        <ul>
          <li>浏览、日志、Shell、文件传输、端口转发、Helm、监控指标。</li>
          <li>连你自己的 <code>kubectl</code>、<code>helm</code> 也行，在 Theseus 打开的终端里直接用。</li>
        </ul>
      </div>
    </div>
  </div>
</section>

<section id="mcp">
  <div class="wrap">
    <div class="sec-head">
      <div class="kicker">theseus-mcp</div>
      <h2>让 AI agent 帮你排查集群，能做多少由你决定。</h2>
      <p>Theseus 自带 MCP server，支持 Claude Code、Codex、Cursor、VS Code、GitHub Copilot CLI、Gemini CLI、opencode、Qwen Code 和其他 MCP 客户端。它们使用你在 Theseus 里保存的连接，包括经 SSH 主机访问的集群。</p>
    </div>
    <div class="two">
      <div class="stack">
        <div class="chat">
          <div class="u">shop namespace 里的 checkout 为什么起不来？</div>
          <div class="call">theseus_get pods -n shop</div>
          <div class="call">theseus_logs checkout-5d99f97ff6-5cb9q</div>
          <div class="call">theseus_describe deployment/checkout</div>
          <div class="a">容器启动时报 “PAYMENTS_URL is not set” 后退出，而 Deployment 没有设置这个变量。把它加到容器的 env 里，Pod 就能正常启动。</div>
        </div>
        <div class="card">
          <h3>能做什么由你决定</h3>
          <ul>
            <li>你不打开，就不共享任何连接。</li>
            <li>默认只读，写工具要逐个打开，每次修改都先问你。</li>
            <li>Secret 的值默认打码。</li>
            <li>生产连接永远只读。</li>
          </ul>
        </div>
      </div>
      <div class="stack">
        {{< shot src="mcp" alt="MCP 访问设置：只读模式，以及每个连接的开关" >}}选择 AI agent 能用哪些连接。{{< /shot >}}
      </div>
    </div>
    <p class="note">也可以直接在应用里问：AI 对话可以用你本机的 Claude Code、Codex、Antigravity CLI 或 opencode，也可以用 Anthropic API key 或自建的 OpenAI 兼容模型。它有单独的权限设置，默认只读，每次修改集群都要你先看预览、确认后才执行。</p>
  </div>
</section>

<section id="safety">
  <div class="wrap">
    <div class="sec-head">
      <div class="kicker">安全</div>
      <h2>集群或整个环境标为生产后，每条路径都拒绝修改。</h2>
    </div>
    <div class="layers">
      <div class="layer"><div class="n">01</div><h3>应用本身</h3><p>编辑、删除、驱逐、Shell、调试容器、文件传输和端口转发全部禁用。</p></div>
      <div class="layer"><div class="n">02</div><h3>你的终端</h3><p>Theseus 终端里的 <code>kubectl</code> 和 <code>helm</code> 同样只能读。</p></div>
      <div class="layer"><div class="n">03</div><h3>AI agent</h3><p>写工具在连接集群之前就拒绝。</p></div>
    </div>
    <p class="note">Kubernetes RBAC 仍是最后一道防线：对共享给 AI agent 的连接，请使用只读凭据的 kubeconfig。</p>
  </div>
</section>

<section id="features">
  <div class="wrap">
    <div class="sec-head">
      <div class="kicker">功能</div>
      <h2>其他原本要开终端做的事，这里都有。</h2>
    </div>
    <div class="gallery">
      {{< shot src="health" alt="一个 namespace 的健康检查：各项检查的问题数，下面是有问题的 Pod、Deployment、PVC 和证书" >}}集群里哪里有问题，一页列清，可以点开查看或直接诊断。{{< /shot >}}
      {{< shot src="pods-drawer" alt="Pod 列表和详情抽屉，显示状态、用量、节点和 conditions" >}}实时刷新的列表，每种资源都有详情抽屉。{{< /shot >}}
      {{< shot src="logs" alt="Deployment 的日志：三个 Pod 的日志在同一个视图里，每行标出来自哪个 Pod" >}}同时跟随一个工作负载全部 Pod 的日志。{{< /shot >}}
      {{< shot src="gpu" alt="GPU 页面：已申请和空闲的 GPU、等待中的 Pod 及调度器给出的原因、各节点的 GPU，以及占用它们的 Pod" >}}哪些 GPU 空闲、其余被谁占用、Pod 为什么还在等，一页看清。{{< /shot >}}
      {{< shot src="debug" alt="Pod 列表下方的调试容器终端，显示 Pod 原有容器的进程" >}}镜像里没有 shell，也能调试运行中的 Pod。{{< /shot >}}
      {{< shot src="argocd" alt="Argo CD 插件页面：未同步、不健康和同步失败的应用数，以及每个应用的同步状态、健康状态和目标位置" >}}装上官方插件，侧栏里就能看 Argo CD 应用。{{< /shot >}}
    </div>
    <div class="grid">
      <div class="card">
        <h3>浏览与查看</h3>
        <ul>
          <li>所有资源类型，包括自定义资源；没有 list 权限的类型会折叠起来。</li>
          <li>排序、label 过滤、同时看多个 namespace、批量删除。</li>
          <li>每种资源的专属详情、关联对象、YAML 和事件；Secret 的值默认打码。</li>
          <li>一键诊断出问题的 Pod、工作负载、Service、Ingress 或 PVC：给出可能原因、依据和下一步，还能直接交给 AI 对话继续分析。</li>
        </ul>
      </div>
      <div class="card">
        <h3>健康检查</h3>
        <ul>
          <li>一个集群或 namespace 里哪些对象不健康：节点、Pod、工作负载、Job、PVC 和 DRA 设备，都附上原因。</li>
          <li>快到期的证书、Prometheus 里正在触发的告警，以及最近一小时的 Warning 事件。</li>
          <li>一个环境里的所有集群可以并排查看。</li>
        </ul>
      </div>
      <div class="card">
        <h3>安全地修改</h3>
        <ul>
          <li>编辑 YAML 前先看 diff，也可以从模板开始 apply。</li>
          <li>扩缩容、重启、回滚到历史版本、删除；cordon 和 drain 节点，遵守 PodDisruptionBudget。</li>
          <li>立即运行 CronJob，暂停或恢复。</li>
        </ul>
      </div>
      <div class="card">
        <h3>日志</h3>
        <ul>
          <li>看单个容器、一个 Pod 的全部容器，或一个工作负载的全部 Pod；看工作负载时，每行标出来自哪个 Pod。</li>
          <li>查看过程中新建的 Pod、重启的容器会自动接上。</li>
          <li>可以搜索，也可以把完整日志保存成文件。</li>
        </ul>
      </div>
      <div class="card">
        <h3>Shell 与端口转发</h3>
        <ul>
          <li>进入容器的 Shell，或者节点上的 root Shell。镜像里没有 shell 时，可以往运行中的 Pod 加一个调试容器。</li>
          <li>把 Pod、Service 的端口转发到本机；常用的可以保存下来，随连接自动启动。</li>
          <li>本地终端里的 <code>kubectl</code> 和 <code>helm</code> 已经指向这个集群，磁盘上不落真实凭据。</li>
        </ul>
      </div>
      <div class="card">
        <h3>文件</h3>
        <ul>
          <li>在本机和容器之间上传、下载文件和文件夹，可以浏览容器里的目录来选择。</li>
          <li>有进度和校验和，单个文件可以断点续传。</li>
        </ul>
      </div>
      <div class="card">
        <h3>GPU</h3>
        <ul>
          <li>各节点已申请和空闲的 GPU、占用它们的 Pod，以及等待中的 Pod 和调度器给出的原因。</li>
          <li>支持 NVIDIA（含 MIG）、AMD、Intel 和昇腾，用 HAMi、Volcano、时间片或 MPS 共享的卡，以及通过 DRA 分配的 GPU。</li>
          <li>标出不健康或带污点的 GPU；有 NVIDIA DCGM exporter 时，还能看到真实的利用率和显存。</li>
        </ul>
      </div>
      <div class="card">
        <h3>Helm</h3>
        <ul>
          <li>直接从集群读取 release：values、资源、历史版本和版本间 diff。</li>
          <li>升级、回滚、卸载，以及从你的仓库安装 chart，调用本机的 <code>helm</code>。</li>
        </ul>
      </div>
      <div class="card">
        <h3>用量与指标</h3>
        <ul>
          <li>requests、limits 与容量的对比，工作负载状态，最近的告警事件。</li>
          <li>CPU、内存、网络曲线，来自集群里已有的 Prometheus，自动发现。</li>
        </ul>
      </div>
      <div class="card">
        <h3>管理多个集群</h3>
        <ul>
          <li>按环境给集群分组，每个环境可以设置颜色和在侧栏里的顺序。</li>
          <li>把环境标为生产，其中的集群全部只读。</li>
          <li>双击集群，侧栏就只显示它的资源。</li>
        </ul>
      </div>
      <div class="card">
        <h3>插件</h3>
        <ul>
          <li>Argo CD 插件显示各个应用的同步和健康状态，也可以触发同步和回滚，在设置里就能安装。</li>
          <li>也可以自己写，用什么语言都行，为你自己的资源添加页面、面板、动作和命令。<a href="{{< relref "/docs/plugins/guide" >}}">插件文档</a></li>
          <li>插件经 Theseus 访问集群时，只能用你批准的权限。它以你的身份在本机运行，所以只安装你信任的插件。</li>
        </ul>
      </div>
      <div class="card">
        <h3>按你的习惯来</h3>
        <ul>
          <li>命令面板（<code>⌘K</code> / <code>Ctrl+K</code>），kubeconfig 文件自动同步。</li>
          <li>十二套浅深成对的配色主题：默认是暖色的 Clay，另有 Dracula、One Dark Pro 和 GitHub 等。</li>
        </ul>
      </div>
    </div>
    {{< shot src="helm" alt="Helm release 详情：状态、chart、来源和它安装的资源" >}}Helm release 从集群读取；修改通过本机的 helm 执行。{{< /shot >}}
  </div>
</section>

<section id="install">
  <div class="wrap">
    <div class="sec-head">
      <div class="kicker">安装</div>
      <h2>开始使用</h2>
      <p>一条命令安装最新版本，下载后会按发布的校验和核对。</p>
    </div>
    <div class="commands">
      <b>macOS, Linux</b>
      <pre><code>curl -fsSL https://raw.githubusercontent.com/fqix/theseus/main/scripts/install.sh | sh</code></pre>
      <b>macOS，用 Homebrew</b>
      <pre><code>brew install --cask fqix/tap/theseus</code></pre>
      <b>Windows，在 PowerShell 里</b>
      <pre><code>irm https://raw.githubusercontent.com/fqix/theseus/main/scripts/install.ps1 | iex</code></pre>
    </div>
    <p class="note">要下载安装包，或首次打开被系统拦截，见<a href="{{< relref "/docs/installation" >}}">安装</a>。装好后<a href="{{< relref "/docs/quick-start" >}}">添加集群</a>，需要的话再<a href="{{< relref "/docs/ai-agents" >}}">接入 AI agent</a>。</p>
  </div>
</section>
