---
title: "Theseus: Kubernetes behind your bastions, with an MCP server for AI agents"
description: Theseus is a desktop app for Kubernetes clusters, direct or through SSH hosts, with an AI chat and an MCP server that give Claude Code, Codex, Cursor and other AI agents only the access you choose.
---
<div class="hero">
  <div class="wrap">
    <span class="eyebrow">Kubernetes desktop app + MCP server</span>
    <h1>Your clusters behind bastions, in one window. AI agents too, on your terms.</h1>
    <p class="lead">Theseus reaches clusters directly or through the SSH hosts you already use, without copying credentials around. Its AI chat and MCP server let Claude Code, Codex, Cursor and other AI agents look at the same clusters, read-only unless you say otherwise.</p>
    <div class="cta">
      <a class="btn primary" href="{{< relref "/docs/installation" >}}">Install</a>
      <a class="btn" href="{{< relref "/docs" >}}">Read the docs</a>
    </div>
    <div class="platforms">macOS (Apple silicon and Intel) · Windows · Linux</div>
    <p class="name">Named after the ship of Theseus: its planks are replaced one by one, and it stays the same ship, much like an app whose pods come and go.</p>
    {{< shot src="overview" alt="Theseus cluster overview: nodes, CPU and memory against capacity, GPUs, and workloads by status" >}}Cluster overview: live usage, GPUs and workloads by status, then charts from the cluster's own Prometheus.{{< /shot >}}
  </div>
</div>

<section id="remote">
  <div class="wrap">
    <div class="sec-head">
      <div class="kicker">Remote clusters</div>
      <h2>Clusters only a bastion can reach work like any other.</h2>
      <p>Many clusters are reachable only from a jump host. Theseus goes through that host for you, with SSH port forwarding, or with the host's own <code>kubectl</code> where forwarding is not allowed. Nothing is installed on it, and nothing new listens on the network.</p>
    </div>
    <div class="modes">
      <div class="mode"><b>ssh-tunnel</b><div class="flow"><span class="node">Theseus</span><span class="arrow">── your ssh ──▶</span><span class="node">host from ~/.ssh/config</span><span class="arrow">── port forwarding ──▶</span><span class="node">API server</span></div></div>
      <div class="mode"><b>ssh-kubectl</b><div class="flow"><span class="node">Theseus</span><span class="arrow">── your ssh ──▶</span><span class="node">kubectl get on the host</span><span class="arrow">──▶</span><span class="node">API server</span><span class="pill">read-only</span></div></div>
      <div class="mode"><b>direct</b><div class="flow"><span class="node">Theseus</span><span class="arrow">── HTTPS ──▶</span><span class="node">API server</span></div></div>
    </div>
    <div class="grid">
      <div class="card">
        <h3>Uses what you already have</h3>
        <ul>
          <li>The system <code>ssh</code> with your config, keys and jump hosts.</li>
          <li>Password, OTP and host-key prompts show up as dialogs.</li>
        </ul>
      </div>
      <div class="card">
        <h3>Credentials stay put</h3>
        <ul>
          <li>Through a tunnel, tokens and keys stay on your computer and the host sees only encrypted traffic.</li>
          <li>Saved credentials are encrypted with a key kept in your system keyring.</li>
        </ul>
      </div>
      <div class="card">
        <h3>Everything works through a tunnel</h3>
        <ul>
          <li>Browsing, logs, shells, file transfers, port forwards, Helm and metrics.</li>
          <li>Even your own <code>kubectl</code> and <code>helm</code>, in a terminal Theseus opens.</li>
        </ul>
      </div>
    </div>
  </div>
</section>

<section id="mcp">
  <div class="wrap">
    <div class="sec-head">
      <div class="kicker">theseus-mcp</div>
      <h2>Let your AI agent debug your clusters, only as far as you allow.</h2>
      <p>Theseus ships an MCP server for Claude Code, Codex, Cursor, VS Code, GitHub Copilot CLI, Gemini CLI, opencode, Qwen Code and other MCP clients. They use the connections you saved in Theseus, including the ones behind SSH hosts.</p>
    </div>
    <div class="two">
      <div class="stack">
        <div class="chat">
          <div class="u">Why is checkout failing in the shop namespace?</div>
          <div class="call">theseus_get pods -n shop</div>
          <div class="call">theseus_logs checkout-5d99f97ff6-5cb9q</div>
          <div class="call">theseus_describe deployment/checkout</div>
          <div class="a">The container exits at startup with “PAYMENTS_URL is not set”, and the Deployment doesn't set that variable. Add it to the container's env and the Pods will start.</div>
        </div>
        <div class="card">
          <h3>You decide what it can do</h3>
          <ul>
            <li>No connection is shared until you turn it on.</li>
            <li>Read-only by default; write tools are turned on one by one, and each change asks you first.</li>
            <li>Secret values are masked by default.</li>
            <li>Production connections are always read-only.</li>
          </ul>
        </div>
      </div>
      <div class="stack">
        {{< shot src="mcp" alt="MCP access settings: read-only mode, and a switch for each connection" >}}Choose which connections AI agents may use.{{< /shot >}}
      </div>
    </div>
    <p class="note">You can also ask in the app: its AI chat answers through Claude Code, Codex, Antigravity CLI or opencode on your computer, an Anthropic API key, or your own OpenAI-compatible model. It has limits of its own, starts read-only, and changes a cluster only after you confirm a preview.</p>
  </div>
</section>

<section id="safety">
  <div class="wrap">
    <div class="sec-head">
      <div class="kicker">Safety</div>
      <h2>Mark a cluster or a whole environment as production, and every path refuses changes.</h2>
    </div>
    <div class="layers">
      <div class="layer"><div class="n">01</div><h3>The app</h3><p>Edits, deletes, drains, shells, debug containers, file transfers and port forwards are off.</p></div>
      <div class="layer"><div class="n">02</div><h3>Your terminal</h3><p><code>kubectl</code> and <code>helm</code> in Theseus terminals can only read, too.</p></div>
      <div class="layer"><div class="n">03</div><h3>AI agents</h3><p>Write tools refuse before contacting the cluster.</p></div>
    </div>
    <p class="note">Kubernetes RBAC is still the final guard: for connections you share with AI agents, use a kubeconfig with read-only credentials.</p>
  </div>
</section>

<section id="features">
  <div class="wrap">
    <div class="sec-head">
      <div class="kicker">Features</div>
      <h2>Everything else you'd open a terminal for.</h2>
    </div>
    <div class="gallery">
      {{< shot src="health" alt="Health check of a namespace: checks with their number of problems, then the pods, Deployment, claim and certificate that have one" >}}What is wrong in a cluster, on one page: open it, or have it diagnosed.{{< /shot >}}
      {{< shot src="pods-drawer" alt="Pod list with a details drawer showing status, usage, node and conditions" >}}Live lists, and a details drawer for every kind.{{< /shot >}}
      {{< shot src="logs" alt="Logs of a Deployment: the lines of its three pods in one view, each marked with its pod" >}}Follow the logs of all pods of a workload at once.{{< /shot >}}
      {{< shot src="gpu" alt="GPU page: requested and free GPUs, a pod waiting with the scheduler's reason, GPUs on each node, and the pods that hold them" >}}See which GPUs are free, who holds the rest, and why a pod is still waiting.{{< /shot >}}
      {{< shot src="debug" alt="A debug container's terminal under the pod list, showing the processes of the pod's own container" >}}Debug a running pod whose image has no shell.{{< /shot >}}
      {{< shot src="argocd" alt="Argo CD plugin page: counts of applications out of sync, unhealthy or failed, and a table with the sync, health and destination of each" >}}Argo CD applications in the sidebar, with the official plugin.{{< /shot >}}
    </div>
    <div class="grid">
      <div class="card">
        <h3>Browse and inspect</h3>
        <ul>
          <li>Every resource type, custom resources included; types you can't list are folded away.</li>
          <li>Sorting, label filters, several namespaces at once, batch delete.</li>
          <li>Details for each kind, related objects, YAML and events; Secrets stay masked until you ask.</li>
          <li>Diagnose a failing Pod, workload, Service, Ingress or claim in one click: the likely cause, its evidence and what to check next, ready to hand to the AI chat.</li>
        </ul>
      </div>
      <div class="card">
        <h3>Health check</h3>
        <ul>
          <li>What is not healthy in a cluster or namespace: Nodes, Pods, workloads, Jobs, claims and DRA devices, with the reason.</li>
          <li>Certificates about to expire, alerts firing in Prometheus, and the warnings of the last hour.</li>
          <li>All clusters of an environment side by side.</li>
        </ul>
      </div>
      <div class="card">
        <h3>Change things safely</h3>
        <ul>
          <li>Edit YAML with a diff preview, or apply from templates.</li>
          <li>Scale, restart, roll back to an earlier revision, delete; cordon and drain Nodes, respecting disruption budgets.</li>
          <li>Run a CronJob now, suspend or resume it.</li>
        </ul>
      </div>
      <div class="card">
        <h3>Logs</h3>
        <ul>
          <li>One container, all containers of a pod, or all pods of a workload; a workload's lines are marked with their pod.</li>
          <li>New pods and restarted containers are picked up while you watch.</li>
          <li>Search them, or save the whole logs to a file.</li>
        </ul>
      </div>
      <div class="card">
        <h3>Shells and port forwards</h3>
        <ul>
          <li>A shell in a container, or a root shell on a Node. No shell in the image? Add a debug container to the running Pod.</li>
          <li>Forward ports from Pods and Services to your computer; save the ones you use, and have them start with the connection.</li>
          <li>A local terminal where <code>kubectl</code> and <code>helm</code> already point at the cluster, with no real credentials on disk.</li>
        </ul>
      </div>
      <div class="card">
        <h3>Files</h3>
        <ul>
          <li>Upload and download files and folders between your computer and a container, and browse its folders to pick them.</li>
          <li>Progress, checksums, and resuming of single files.</li>
        </ul>
      </div>
      <div class="card">
        <h3>GPUs</h3>
        <ul>
          <li>Requested and free GPUs on each Node, the Pods that hold them, and those that wait, with the scheduler's reason.</li>
          <li>NVIDIA (MIG included), AMD, Intel and Ascend, cards shared with HAMi, Volcano, time-slicing or MPS, and GPUs allocated through DRA.</li>
          <li>GPUs that are unhealthy or tainted, and the real utilization and memory from NVIDIA's DCGM exporter.</li>
        </ul>
      </div>
      <div class="card">
        <h3>Helm</h3>
        <ul>
          <li>Releases with values, resources, history and diffs between revisions, read straight from the cluster.</li>
          <li>Upgrade, roll back, uninstall, and install from your repositories with the <code>helm</code> on your computer.</li>
        </ul>
      </div>
      <div class="card">
        <h3>Usage and metrics</h3>
        <ul>
          <li>Requests and limits against capacity, workloads by status, recent warnings.</li>
          <li>CPU, memory and network charts from the Prometheus already in your cluster, found automatically.</li>
        </ul>
      </div>
      <div class="card">
        <h3>Many clusters</h3>
        <ul>
          <li>Group clusters into environments, each with its place in the sidebar and its color.</li>
          <li>Mark an environment as production, and every cluster in it is read-only.</li>
          <li>Double-click a cluster to have only its resources in the sidebar.</li>
        </ul>
      </div>
      <div class="card">
        <h3>Plugins</h3>
        <ul>
          <li>The Argo CD plugin shows the sync and health of your applications, and syncs them or rolls them back. Install it from the settings.</li>
          <li>Write your own, in any language, to add pages, panels, actions and commands for your resources. <a href="{{< relref path="/docs/plugins/guide" lang="zh-cn" >}}">Plugin guide (Chinese)</a></li>
          <li>Through Theseus, a plugin reaches the cluster only within the permissions you approve. It runs on your computer as you, so install only plugins you trust.</li>
        </ul>
      </div>
      <div class="card">
        <h3>Make it yours</h3>
        <ul>
          <li>Command palette (<code>⌘K</code> / <code>Ctrl+K</code>), and kubeconfig files kept in sync.</li>
          <li>Twelve color themes in light and dark pairs: warm Clay by default, and Dracula, One Dark Pro, GitHub and more.</li>
        </ul>
      </div>
    </div>
    {{< shot src="helm" alt="Helm release details: status, chart, sources and the resources it installed" >}}Helm releases are read from the cluster; changes go through your local helm.{{< /shot >}}
  </div>
</section>

<section id="install">
  <div class="wrap">
    <div class="sec-head">
      <div class="kicker">Install</div>
      <h2>Get started.</h2>
      <p>Install the latest release with one command. It checks the download against the release's checksums.</p>
    </div>
    <div class="commands">
      <b>macOS, Linux</b>
      <pre><code>curl -fsSL https://raw.githubusercontent.com/fqix/theseus/main/scripts/install.sh | sh</code></pre>
      <b>macOS, with Homebrew</b>
      <pre><code>brew install --cask fqix/tap/theseus</code></pre>
      <b>Windows, in PowerShell</b>
      <pre><code>irm https://raw.githubusercontent.com/fqix/theseus/main/scripts/install.ps1 | iex</code></pre>
    </div>
    <p class="note">Packages to download, and what to do when the system blocks the first launch: see <a href="{{< relref "/docs/installation" >}}">Install</a>. Then <a href="{{< relref "/docs/quick-start" >}}">add your clusters</a> and, if you like, <a href="{{< relref "/docs/ai-agents" >}}">connect an AI agent</a>.</p>
  </div>
</section>
