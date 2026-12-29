---
title: Security model
description: What protects your credentials and your production clusters.
weight: 60
---

- **Credentials** are encrypted with a key kept in the system keyring. `kubectl` and `helm` in Theseus's terminals only get a random token for a proxy on `127.0.0.1`.
- **Production connections** refuse every change, shell, port forward and file transfer, whichever way it comes in.
- **Connect and disconnect commands** run as you, and only the app can set them; MCP clients see neither. They are stored as plain text, so keep passwords out of them.
- **MCP** starts with nothing exposed and read-only. Secret values stay masked.
- **AI chat** has limits of its own, also starting with nothing exposed, and changes a cluster only in execute mode, on connections you allow, after you confirm the preview of each change. Saved chats are encrypted. What it reads goes to the model service you choose; agent CLIs run with their own tools switched off.
- **Updates** are signed (ed25519) and verified before anything is replaced.

Kubernetes RBAC remains the final guard: these limits only cover what goes through Theseus. For connections you share with an AI agent, use a kubeconfig with read-only credentials.
