---
title: Features
description: What Theseus can do, by area.
weight: 30
---

| Area | What you can do |
|---|---|
| **Browse** | Every resource type the cluster serves, custom resources included, in live tables with sorting, label filters and several namespaces at once; choose the columns, including those of `kubectl get -o wide` and one for any label; types you may not list are hidden |
| **Organize** | Clusters grouped into environments, each with its place and color in the sidebar; mark a whole environment as production; double-click a cluster to have only its resources in the sidebar; kubeconfig files kept in sync |
| **Inspect** | A details drawer for each kind, with related objects, a one-click diagnosis of pods, workloads, Services, Ingresses, PersistentVolumeClaims and CronJobs that names the likely cause with its evidence, YAML, events and logs (all containers of a pod or all pods of a workload, search, save) |
| **Observe** | A health check of a cluster, or of all clusters of an environment: what is not healthy, certificates about to expire and firing alerts; node health, requests and limits against capacity, workloads by status; GPUs by node, from device plugins and DRA drivers, with those that are unhealthy or tainted and the pods that hold or wait for them, and their utilization and memory from NVIDIA's DCGM exporter; live usage from metrics-server and charts from the cluster's own Prometheus, found automatically |
| **Change** | Edit YAML with a diff preview, apply YAML or templates, scale, restart, roll back to an earlier revision, delete in bulk, cordon and drain nodes, run or suspend CronJobs |
| **Files** | Upload and download files and folders between this computer and a container, with progress, checksums, and resuming of single files |
| **Cluster network** | Connect your computer to a cluster's network and use its Services by name, such as `order.dev.svc:8080`, and its pods and Services by IP from any program, over TCP and UDP and with no proxy settings; switch to another cluster with a click; [experimental]({{< relref "/docs/status" >}}) on Windows and Linux |
| **Local development** | Have requests to a Service arrive at a program on your computer: only those with your header, or all of them; or expose a program as a new Service. When your computer goes away, the pods answer again and the Service is put back by itself |
| **Terminals** | A shell in a container, or in a debug container added to a running pod whose image has none, a root shell on a node, port forwards you can save and start with the connection, and a local terminal whose `kubectl` and `helm` already reach the cluster, with no credentials on disk |
| **Helm** | Values, manifests, history and diffs read from the cluster; upgrade, roll back, uninstall and install with the `helm` on your computer |
| **MCP** | Health check, diagnosis, get, logs, events, PromQL, alerts, node statistics, Helm releases and more for AI agents; apply, scale, roll back, delete, run commands and install charts if you allow them, each confirmed by you. Optional tools for Tekton, KubeVirt, Kiali (Istio), Loki and Tempo |
| **And** | Tray icon, command palette (<kbd>Cmd</kbd>/<kbd>Ctrl</kbd>+<kbd>K</kbd>), your tabs back after a restart, twelve color themes in light and dark pairs, English and Simplified Chinese, signed in-app updates |
