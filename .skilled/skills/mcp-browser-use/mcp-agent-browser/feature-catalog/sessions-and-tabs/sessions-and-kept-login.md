---
title: "Sessions and kept login"
description: "A named session keeps one browser alive across commands. A profile folder keeps cookies and web storage across a close and a new start."
trigger_phrases:
  - "sessions and kept login"
  - "Sessions and kept login --session"
  - "agent-browser named session"
version: 1.0.0.0
---

# Sessions and kept login (--session)

## 1. OVERVIEW

A named session keeps one browser alive across commands. A profile folder keeps cookies and web storage across a close and a new start.

---

## 2. HOW IT WORKS

### Sessions

Commands with the same `--session` name share one browser through a daemon, so state such as the current page and its refs survives between calls. `session list` shows the active sessions in the socket folder. The start script sets the namespace to skilled unless the caller sets its own, so these sessions do not share names with hand started ones.

### Kept login

A `--profile` folder path persists cookies and web storage between a close and a new start. The profile also makes the socket path longer and a socket path over 103 bytes in total is refused, so session names and socket folders stay short in this mode.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/references/cli-reference.md` | Shared | Session, profile and restore options |
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh` | Script | Sets the namespace and blocks variables that change the browser |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/manual-testing-playbook/sessions-and-tabs/sessions-and-kept-login.md` | Manual playbook | Scenario AGB-005 proves this feature on a local page |

---

## 4. SOURCE METADATA

- Group: Sessions And Tabs
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `sessions-and-tabs/sessions-and-kept-login.md`

Related references:
- [tabs-frames-and-dialogs.md](tabs-frames-and-dialogs.md) - Tabs frames and dialogs
