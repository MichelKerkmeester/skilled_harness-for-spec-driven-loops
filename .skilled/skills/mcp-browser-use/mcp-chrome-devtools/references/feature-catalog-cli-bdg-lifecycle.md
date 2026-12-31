---
title: "mcp-chrome-devtools: CLI BDG LIFECYCLE"
description: "Feature catalog for the CLI BDG LIFECYCLE category of the mcp-chrome-devtools skill."
version: 1.0.2.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "install bdg"
  - "bdg --version"
  - "browser-debugger-cli install"
  - "check bdg installed"
  - "bdg start session"
  - "open url in browser cli"
  - "start browser debugging session"
  - "bdg status"
  - "check browser session state"
  - "session health check"
  - "bdg stop"
  - "stop browser session"
  - "session cleanup trap"
---

# mcp-chrome-devtools: CLI BDG LIFECYCLE

4 features covering install verification and the single-session lifecycle (start, status, stop).

## Install + version

command -v bdg then bdg --version — verify the CLI before first use.

Verify the `bdg` binary before any browser work: `command -v bdg` confirms presence, `bdg --version 2>&1` returns the version string. Install with `npm install -g browser-debugger-cli@0.6.10` (bdg 0.6.10 needs Node.js 20 or later. Windows works through WSL only).

### How It Works

The ../SKILL.md ALWAYS rule "Check CLI availability first" makes this the entry gate for the whole skill: CLI present means the CLI path is preferred, absent means either install it or fall back to the MCP path. If `bdg` is installed but not found, fix PATH via `npm config get prefix`.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `../SKILL.md` §3 | CLI | Installation and verification contract |
| `../INSTALL-GUIDE.md` §3 | Guide | Step-by-step install with validation checkpoints |
| `scripts/install.sh` | Script | Embedded installer |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `../manual-testing-playbook/cli-bdg-lifecycle/install-version.md` | Manual playbook | BDG-001 scenario contract |

### Related

- [Session start](#session-start)
- [Missing browser](feature-catalog-recovery-and-troubleshooting.md#missing-browser)

## Session start

bdg <url> — open a URL and start the CDP browser session.

`bdg <url> 2>&1` launches Chrome/Chromium and opens a CDP session against the given URL. Exactly one session is active at a time: `bdg` has no session-id, name, or selector option, so a second `bdg <url>` fails with `Error: Session already running` until you run `bdg stop`.

### How It Works

The canonical lifecycle is Start, Verify, Execute, Stop. Always capture stderr with `2>&1`, verify with `bdg status` before CDP commands, and never execute CDP commands without an active session (../SKILL.md NEVER rule 1). Production scripts add retry logic and timeouts around the start.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `../SKILL.md` §7 | CLI | Essential command list (`bdg <url>`) |
| `session-management.md` §4 | Reference | Start patterns, retry logic, timeout |
| `../INSTALL-GUIDE.md` §6 | Guide | Session command reference |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `../manual-testing-playbook/cli-bdg-lifecycle/session-start.md` | Manual playbook | BDG-002 scenario contract |

### Related

- [Session status](#session-status)
- [Session stop](#session-stop)

## Session status

bdg status --json: session JSON with an active flag, plus session detail when a session runs.

`bdg status --json 2>&1` returns valid JSON describing the current session. Plain `bdg status` prints text. The JSON has no `state` key. It always carries `version` and `active`. With no session it is `{"version":"0.6.10","active":false}`. An active session adds detail such as `port`, `targetId` and a nested page `url`.

### How It Works

Verify session status before every CDP command (../SKILL.md ALWAYS rule 3). The standard gate is `bdg status --json 2>/dev/null | jq -e '.active'`; `bdg status --json` reports `active` as true or false, and `stale` when the recorded bdg process is gone. Plain `bdg status` prints text, not JSON. The session_management reference builds a health-check function on top of it with distinct exit codes.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `../SKILL.md` §7 | CLI | Essential command list (`bdg status`) |
| `session-management.md` §5 | Reference | Status check patterns and health-check function |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `../manual-testing-playbook/cli-bdg-lifecycle/status-json.md` | Manual playbook | BDG-003 scenario contract |

### Related

- [Session start](#session-start)
- [Dead session recovery](feature-catalog-recovery-and-troubleshooting.md#dead-session-recovery)

## Session stop

bdg stop — cleanly terminate the session and release the browser.

`bdg stop 2>&1` cleanly terminates the active session and releases the browser process. Leaving sessions running is a NEVER rule; a leaked session leaves an orphaned Chrome process and can make the next script fail.

### How It Works

In shell scripts, register cleanup with `trap "bdg stop 2>&1" EXIT INT TERM` so the session stops even on errors or interrupts. Verify shutdown with `bdg status` reporting no active session and `pgrep -f chrome` showing no leaked processes.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `../SKILL.md` §4, §7 | CLI | Stop rule and trap pattern |
| `session-management.md` §9 | Reference | Trap-based cleanup and stop verification |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `../manual-testing-playbook/cli-bdg-lifecycle/session-stop.md` | Manual playbook | BDG-004 scenario contract |

### Related

- [Cleanup leak detection](feature-catalog-recovery-and-troubleshooting.md#cleanup-leak-detection)
- [Session start](#session-start)
