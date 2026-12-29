---
title: Install
description: On macOS, Windows and Linux.
weight: 10
menus:
  main:
    weight: 20
---

Install the latest release with one command:

```bash
curl -fsSL https://raw.githubusercontent.com/fqix/theseus/main/scripts/install.sh | sh
```

On Windows, in PowerShell:

```powershell
irm https://raw.githubusercontent.com/fqix/theseus/main/scripts/install.ps1 | iex
```

The script checks the download against the release's `SHA256SUMS`, then installs it: on macOS `Theseus.app` into `/Applications`; on Linux the `.deb` or `.rpm` with apt, dnf, yum or zypper (asking for sudo), or else the `.tar.gz` into `~/.local/share/theseus`, linked as `~/.local/bin/theseus-desktop`; on Windows the installer, for your user. To install a given release, set `THESEUS_INSTALL_VERSION`, for example `curl -fsSL … | THESEUS_INSTALL_VERSION=v1.0.0 sh`; the other options are at the top of [`scripts/install.sh`](https://github.com/fqix/theseus/blob/main/scripts/install.sh) and [`scripts/install.ps1`](https://github.com/fqix/theseus/blob/main/scripts/install.ps1).

On macOS, [Homebrew](https://brew.sh) works too:

```bash
brew install --cask fqix/tap/theseus
```

If Theseus is already in `/Applications`, quit it and add `--force` to have Homebrew replace it; your connections and settings stay.

Or download a package from the [releases page](https://github.com/fqix/theseus/releases):

| Platform | File | How |
|---|---|---|
| macOS (Apple silicon, Intel) | `theseus-<version>-macos-<arch>.dmg` | Pick `arm64` for Apple silicon (M1 and later), `amd64` for Intel. Open it and drag Theseus to Applications |
| Windows (amd64, arm64) | `theseus-<version>-windows-<arch>-setup.exe` | Run it; installs for your user, without administrator rights. Or unpack the `.zip` |
| Debian, Ubuntu (amd64, arm64) | `theseus-<version>-linux-<arch>.deb` | `sudo apt install ./theseus-….deb` |
| Fedora and others (amd64, arm64) | `theseus-<version>-linux-<arch>.rpm` | `sudo dnf install ./theseus-….rpm` |
| Other Linux (amd64, arm64) | `theseus-<version>-linux-<arch>.tar.gz` | Unpack and run `theseus`; needs GTK 4 and WebKitGTK 6.0. On Ubuntu 24.04 and later use the `.deb`: it brings the AppArmor profile Theseus needs there |

- **macOS** blocks the first launch of a downloaded build without a Developer ID signature: allow it under System Settings → Privacy & Security → Open Anyway. The install script and Homebrew need no such step.
- **Windows** may show “Windows protected your PC” (SmartScreen) for the downloaded installer, because it is not code-signed yet: choose More info → Run anyway. Windows 11 with Smart App Control turned on can block it outright.
- **Updates**: Theseus checks daily and updates itself after you confirm. The deb and rpm packages are updated with your package manager instead.
