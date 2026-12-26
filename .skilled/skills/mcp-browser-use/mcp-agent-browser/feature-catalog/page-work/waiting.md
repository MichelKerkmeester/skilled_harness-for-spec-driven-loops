---
title: "Waiting"
description: "`wait` holds until an element, a text, a URL pattern or a load state arrives, or until a time passes."
trigger_phrases:
  - "agent-browser waiting"
  - "Waiting wait"
  - "agent-browser wait"
version: 1.0.0.0
---

# Waiting (wait)

## 1. OVERVIEW

`wait` holds until an element, a text, a URL pattern or a load state arrives, or until a time passes.

---

## 2. HOW IT WORKS

### Forms

`wait <selector>` waits for an element, `wait <ms>` waits a number of milliseconds and `wait --text` waits for page text. `--url` waits for a URL pattern and `--load` waits for domcontentloaded, load or networkidle. A `--state` value narrows a selector wait to visible, hidden, attached or detached.

### Choosing a wait

Wait for the condition that proves the step worked, such as the new element or its text. networkidle suits pages that go quiet and can hang on pages with live connections, so prefer an element or a text wait there.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/references/cli-reference.md` | Shared | The wait forms and their timeouts |
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/agent-browser.sh` | Script | The start script every wait runs through |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/manual-testing-playbook/page-work/waiting.md` | Manual playbook | Scenario AGB-004 proves this feature on a local page |

---

## 4. SOURCE METADATA

- Group: Page Work
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `page-work/waiting.md`

Related references:
- [page-reading.md](page-reading.md) - Page reading
- [page-actions.md](page-actions.md) - Page actions
