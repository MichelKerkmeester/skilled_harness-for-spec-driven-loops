---
title: "agent-browser-cli"
description: "Install pointer for the agent-browser program that this mode drives, installed at the newest checked release. Nothing is vendored here."
trigger_phrases:
  - "agent-browser cli install"
  - "install agent-browser"
  - "agent-browser npm package"
version: 1.0.0.0
---

# agent-browser-cli

> Install and check the `agent-browser` program that this mode drives. This folder points to the install and holds no source.

---

## 1. OVERVIEW

### At a Glance

| Aspect | What you get |
|---|---|
| **Use it for** | Installing, checking and removing the `agent-browser` command line program |
| **Invoke with** | `bash ../../scripts/install.sh` after an operator yes, then `bash ../../scripts/doctor.sh` |
| **Works on** | macOS and Linux with Node.js, npm and a Chrome or Chromium |
| **Produces** | An `agent-browser` program on the global npm path and a record of its version and digest |

### What It Does

The npm package holds a small launcher and native programs. The install script proves the npm signatures and the attestation before anything of a new version runs. It installs without lifecycle scripts and tests the program on a local page. A plain `npm install -g agent-browser` skips those checks and leaves no record, so the health check refuses such an install.

---

## 2. QUICK START

```bash
bash ../../scripts/install.sh                       # first install, checked and tested
bash ../../scripts/doctor.sh                        # digest and sandbox check
bash ../../scripts/agent-browser.sh --version       # through the start script of this mode
bash ../../scripts/auto-update.sh install-job       # macOS, optional: at login and every six hours
```

Way back: `bash ../../scripts/auto-update.sh remove-job`, then `npm uninstall -g agent-browser`.

Start the program through `../../scripts/agent-browser.sh` and not by its bare name. The start script keeps every window closed.

---

## 3. TROUBLESHOOTING

| Symptom | Fix |
|---|---|
| `agent-browser is not installed` with exit 127 | Run the install script, or add `$(npm prefix -g)/bin` to PATH |
| The doctor names no update record | The program was installed without the checks. Run the install script, which replaces it |
| The doctor names a digest mismatch | Stop and report it. A file of the package changed after the install |

---

## 4. RELATED DOCUMENTS

- [`../../INSTALL-GUIDE.md`](../../INSTALL-GUIDE.md): the operator walk-through
- [`../../references/install-and-verify.md`](../../references/install-and-verify.md): the pin, the checks and the way back
- [`../../scripts/README.md`](../../scripts/README.md): every script with its exit codes
- [`../agent-browser-mcp/README.md`](../agent-browser-mcp/README.md): the MCP server inside this program
