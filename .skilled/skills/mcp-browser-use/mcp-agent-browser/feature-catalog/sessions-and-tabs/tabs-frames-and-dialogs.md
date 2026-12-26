---
title: "Tabs frames and dialogs"
description: "`tab` lists and switches tabs. `frame` scopes work to one iframe. `dialog` reports and answers page dialogs."
trigger_phrases:
  - "tabs frames and dialogs"
  - "Tabs frames and dialogs tab"
  - "agent-browser tab"
version: 1.0.0.0
---

# Tabs frames and dialogs (tab)

## 1. OVERVIEW

`tab` lists and switches tabs. `frame` scopes work to one iframe. `dialog` reports and answers page dialogs.

---

## 2. HOW IT WORKS

### Tabs

Tab ids look like t1 and t2 and stay stable inside a session. A label passed to `tab new --label` works anywhere a tab ref works. Switching tabs clears the old refs, so the agent takes a fresh snapshot after a switch.

### Frames and dialogs

`frame <ref-or-selector>` switches the context into one iframe and `frame main` returns. Refs inside frames also work from the main snapshot. Alert and beforeunload dialogs are accepted by default so they never block the agent and `dialog status` reports whether one is open. `dialog accept` and `dialog dismiss` answer confirm and prompt dialogs by hand.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/references/cli-reference.md` | Shared | Tab, frame and dialog commands |
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh` | Script | The start script every tab command runs through |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/manual-testing-playbook/sessions-and-tabs/tabs-frames-and-dialogs.md` | Manual playbook | Scenario AGB-006 proves this feature on a local page |

---

## 4. SOURCE METADATA

- Group: Sessions And Tabs
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `sessions-and-tabs/tabs-frames-and-dialogs.md`

Related references:
- [sessions-and-kept-login.md](sessions-and-kept-login.md) - Sessions and kept login
