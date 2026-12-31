---
title: "mcp-chrome-devtools: RECOVERY AND TROUBLESHOOTING"
description: "Feature catalog for the RECOVERY AND TROUBLESHOOTING category of the mcp-chrome-devtools skill."
version: 1.0.3.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "could not find chrome"
  - "chrome path not found"
  - "CHROME_PATH"
  - "no active session error"
  - "session recovery bdg"
  - "browser crashed restart"
  - "port 9222 in use"
  - "EADDRINUSE 9222"
  - "cdp port conflict"
  - "failed to move to new namespace"
  - "chrome sandbox linux"
  - "no-sandbox flag"
  - "leaked chrome process"
  - "orphaned browser process"
  - "session leak detection"
---

# mcp-chrome-devtools: RECOVERY AND TROUBLESHOOTING

5 features covering the documented failure modes and their recoveries. One more failure mode lives in the Eval JavaScript entry. In bdg 0.6.10, `bdg dom eval` on a session port other than 9222 exits 83 with `Session target not found` (see [Eval JavaScript](feature-catalog-dom-and-screenshot.md#eval-javascript)).

## Missing browser

CHROME_PATH env var — clear failure and fix when Chrome/Chromium cannot be found.

When no Chrome/Chromium/Edge is resolvable, `bdg <url>` fails with a clear `Error: No Chrome installations detected`, or names the bad path when `CHROME_PATH` points at a file that does not exist. Fix by setting `CHROME_PATH` (macOS: `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`; Linux: `/usr/bin/google-chrome`) and persisting it in the shell profile.

### How It Works

Escalation rule: if Chrome/Chromium cannot be found after the env fix, stop and report (SKILL.md ESCALATE IF 1). The playbook verifies the negative branch by pointing `CHROME_PATH` at a non-existent binary and asserting a non-zero exit with a named-binary error.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `references/troubleshooting.md` | Reference | Error/cause/fix for Chrome not found |
| `INSTALL-GUIDE.md` §2, §9 | Guide | Platform paths and PATH persistence |
| `SKILL.md` §6 | CLI | `CHROME_PATH` runtime note |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/recovery-and-failure/missing-browser.md` | Manual playbook | BDG-019 scenario contract |

### Related

- [Install + version](feature-catalog-cli-bdg-lifecycle.md#install--version)
- [Linux sandbox errors](#linux-sandbox-errors)

## Dead session recovery

bdg stop then restart — recover after a crashed or killed browser process.

When the browser process dies, subsequent commands fail with a clear session error (`Error: No active session`). Recovery: `bdg stop 2>&1` to clear state, then a fresh `bdg <url>` — the session_management reference wraps this in a retry loop with a health check.

### How It Works

Zombie debugging processes can block restart; find them with `ps aux | grep -i chrome | grep -i debug` and clear with `pkill -f "chrome.*remote-debugging"`. Escalate when sessions still fail after 3 retries (SKILL.md ESCALATE IF 2).

### Implementation

| File | Layer | Role |
|------|-------|------|
| `references/session-management.md` §8 | Reference | Session error recovery function |
| `references/troubleshooting.md` | Reference | Session won't start diagnostics |
| `INSTALL-GUIDE.md` §9 | Guide | Error/cause/fix row for no-active-session |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/recovery-and-failure/dead-session.md` | Manual playbook | BDG-021 scenario contract (destructive, throwaway sessions only) |

### Related

- [Session status](feature-catalog-cli-bdg-lifecycle.md#session-status)
- [Cleanup leak detection](#cleanup-leak-detection)

## Port conflict

lsof -i :9222 and kill — free the CDP debugging port when EADDRINUSE blocks startup.

The Chrome DevTools Protocol runs on localhost port 9222. `Port 9222 is already in use.` means another process holds it: find it with `lsof -i :9222`, free it with `kill -9 $(lsof -t -i :9222)`, and confirm `lsof -i :9222` returns nothing.

### How It Works

Port 9222 grants full browser control, so it must stay localhost-bound (`--remote-debugging-address=127.0.0.1`; verify with `lsof -i :9222` showing `127.0.0.1:9222`, not `*:9222`) and firewalled from external access. The same conflict also blocks the MCP server startup.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `INSTALL-GUIDE.md` §4, §9 | Guide | Security considerations and port-conflict fixes |
| `references/troubleshooting.md` | Reference | Diagnostic sequence for startup failures |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/recovery-and-failure/dead-session.md` | Manual playbook | Restart path exercised in BDG-021 |

### Related

- [Dead session recovery](#dead-session-recovery)
- [Code Mode invocation](feature-catalog-mcp-parallel-instances.md#code-mode-invocation)

## Linux sandbox errors

User namespaces before a hand-started Chrome — ordered fixes for namespace errors.

`Failed to move to new namespace` on Linux means the Chrome sandbox is restricted. Fix in order of preference: enable user namespaces (`sudo sysctl -w kernel.unprivileged_userns_clone=1`), then Chrome started by hand with `--disable-setuid-sandbox`, and only as last resort with `--no-sandbox`. `bdg` 0.6.10 reads no `CHROME_FLAGS` variable and has no option for extra Chrome arguments, so a flagged Chrome is started outside `bdg` and attached with `bdg --chrome-ws-url <url>`.

### How It Works

The sandbox provides process isolation, so avoid disabling it unless necessary: default sandbox is best, setuid-only-disabled is medium, no-sandbox is poor. Containerized runs prefer `docker run --cap-add=SYS_ADMIN`.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `INSTALL-GUIDE.md` §4, §9 | Guide | Sandbox security table and ordered fixes |
| `references/troubleshooting.md` | Reference | Platform-aware diagnostics |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/manual-testing-playbook.md` §2 | Manual playbook | Platform preconditions for all scenarios |

### Related

- [Missing browser](#missing-browser)
- [CI integration](feature-catalog-automation-and-performance.md#ci-integration)

## Cleanup leak detection

pgrep -f chrome before/after bdg stop — detect and clear leaked browser processes.

Omitting `bdg stop` leaks a Chrome process. Detection: baseline `pgrep -f chrome` count, start a session (count rises), run `bdg stop` (count returns to baseline or below). The playbook treats a persistent post-stop increase as a FAIL.

### How It Works

Prevention is trap-based cleanup (`trap cleanup EXIT INT TERM` around `bdg stop`), which guarantees release even on errors and interrupts. Destructive playbook runs must verify no leaked processes after each wave.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `references/session-management.md` §9 | Reference | Trap-based cleanup before/after pattern |
| `SKILL.md` §4 | CLI | NEVER leave sessions running |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/recovery-and-failure/cleanup-leak.md` | Manual playbook | BDG-022 scenario contract (destructive) |

### Related

- [Session stop](feature-catalog-cli-bdg-lifecycle.md#session-stop)
- [Session cleanup](feature-catalog-mcp-parallel-instances.md#session-cleanup) — Session Cleanup (MCP)
