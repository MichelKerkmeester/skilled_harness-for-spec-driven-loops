---
title: "mcp-agent-browser: SESSIONS AND TABS"
description: "Feature catalog for the SESSIONS AND TABS category of the mcp-agent-browser skill."
version: 1.0.1.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "sessions and kept login"
  - "Sessions and kept login --session"
  - "agent-browser named session"
  - "tabs frames and dialogs"
  - "Tabs frames and dialogs tab"
  - "agent-browser tab"
---

# mcp-agent-browser: SESSIONS AND TABS

## Sessions and kept login

**Sessions and kept login (--session)**

A named session keeps one browser alive across commands. A profile folder keeps cookies and web storage across a close and a new start.

### How It Works

#### Sessions

Commands with the same `--session` name share one browser through a daemon, so state such as the current page and its refs survives between calls. `session list` shows the active sessions in the socket folder. The start script sets the namespace to skilled unless the caller sets its own, so these sessions do not share names with hand started ones.

#### Kept login

A `--profile` folder path persists cookies and web storage between a close and a new start. The profile also makes the socket path longer and a socket path over 103 bytes in total is refused, so session names and socket folders stay short in this mode.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/references/cli-reference.md` | Shared | Session, profile and restore options |
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh` | Script | Sets the namespace and blocks variables that change the browser |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/manual-testing-playbook/sessions-and-tabs/sessions-and-kept-login.md` | Manual playbook | Scenario AGB-005 proves this feature on a local page |

### Related

- [Tabs frames and dialogs](#tabs-frames-and-dialogs)

## Tabs frames and dialogs

**Tabs frames and dialogs (tab)**

`tab` lists and switches tabs. `frame` scopes work to one iframe. `dialog` reports and answers page dialogs.

`tab` lists and switches tabs. `frame` scopes work to one iframe. `dialog` reports and answers page dialogs.

### How It Works

#### Tabs

Tab ids look like t1 and t2 and stay stable inside a session. A label passed to `tab new --label` works anywhere a tab ref works. Switching tabs clears the old refs, so the agent takes a fresh snapshot after a switch.

#### Frames and dialogs

`frame <ref-or-selector>` switches the context into one iframe and `frame main` returns. Refs inside frames also work from the main snapshot. Alert and beforeunload dialogs are accepted by default so they never block the agent and `dialog status` reports whether one is open. `dialog accept` and `dialog dismiss` answer confirm and prompt dialogs by hand.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/references/cli-reference.md` | Shared | Tab, frame and dialog commands |
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh` | Script | The start script every tab command runs through |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/manual-testing-playbook/sessions-and-tabs/tabs-frames-and-dialogs.md` | Manual playbook | Scenario AGB-006 proves this feature on a local page |

### Related

- [Sessions and kept login](#sessions-and-kept-login)
