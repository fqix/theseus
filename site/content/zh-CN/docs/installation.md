---
title: 安装
description: macOS、Windows 和 Linux。
weight: 10
menus:
  main:
    weight: 20
---

一条命令安装最新版本：

```bash
curl -fsSL https://raw.githubusercontent.com/fqix/theseus/main/scripts/install.sh | sh
```

Windows 上在 PowerShell 里运行：

```powershell
irm https://raw.githubusercontent.com/fqix/theseus/main/scripts/install.ps1 | iex
```

脚本先按发布的 `SHA256SUMS` 核对下载的文件，再安装：macOS 把 `Theseus.app` 装进 `/Applications`；Linux 用 apt、dnf、yum 或 zypper 安装 `.deb` 或 `.rpm`（会要求 sudo），都没有时把 `.tar.gz` 解压到 `~/.local/share/theseus` 并链接为 `~/.local/bin/theseus-desktop`；Windows 运行安装包，按当前用户安装。要装指定版本，设置 `THESEUS_INSTALL_VERSION`，例如 `curl -fsSL … | THESEUS_INSTALL_VERSION=v1.0.0 sh`；其他选项见 [`scripts/install.sh`](https://github.com/fqix/theseus/blob/main/scripts/install.sh) 和 [`scripts/install.ps1`](https://github.com/fqix/theseus/blob/main/scripts/install.ps1) 开头的说明。

macOS 上也可以用 [Homebrew](https://brew.sh/zh-cn/) 安装：

```bash
brew install --cask fqix/tap/theseus
```

`/Applications` 里已经有 Theseus 时，先退出它，再加上 `--force` 让 Homebrew 替换；连接和设置会保留。

也可以到[发布页](https://github.com/fqix/theseus/releases)下载安装包：

| 平台 | 文件 | 方法 |
|---|---|---|
| macOS（Apple 芯片、Intel） | `theseus-<version>-macos-<arch>.dmg` | Apple 芯片（M1 及以后）选 `arm64`，Intel 选 `amd64`；打开后把 Theseus 拖进「应用程序」 |
| Windows（amd64、arm64） | `theseus-<version>-windows-<arch>-setup.exe` | 直接运行；按当前用户安装，不需要管理员权限。也可以解压 `.zip` |
| Debian、Ubuntu（amd64、arm64） | `theseus-<version>-linux-<arch>.deb` | `sudo apt install ./theseus-….deb` |
| Fedora 等（amd64、arm64） | `theseus-<version>-linux-<arch>.rpm` | `sudo dnf install ./theseus-….rpm` |
| 其他 Linux（amd64、arm64） | `theseus-<version>-linux-<arch>.tar.gz` | 解压后运行 `theseus`；需要 GTK 4 和 WebKitGTK 6.0。Ubuntu 24.04 及以后请用 `.deb`，它带有 Theseus 在那里需要的 AppArmor 规则 |

- **macOS** 会拦截下载的、没有 Developer ID 签名的构建首次打开：到「系统设置 → 隐私与安全性 → 仍要打开」放行。用安装脚本或 Homebrew 安装不需要这一步。
- **Windows** 的安装包还没有代码签名，运行下载的安装包时可能弹出「Windows 已保护你的电脑」（SmartScreen）：点「更多信息 → 仍要运行」。Windows 11 开启了「智能应用控制」时，可能会直接阻止运行。
- **更新**：Theseus 每天检查一次，经你确认后更新自身；deb 和 rpm 包则用包管理器更新。
