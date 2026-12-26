---
title: "Install"
description: "`scripts/install.sh` is the install path for `agent-browser` on this Mac and `INSTALL-GUIDE.md` records its steps."
trigger_phrases:
  - "install agent-browser"
  - "Install install.sh"
  - "install.sh"
version: 1.0.0.0
---

# Install (install.sh)

## 1. OVERVIEW

`scripts/install.sh` is the install path for `agent-browser` on this Mac and `INSTALL-GUIDE.md` records its steps.

---

## 2. HOW IT WORKS

### Package shape

The npm package ships one native program per platform. On the first run of the npm launcher the package links its native program into its bin folder and points the bin link at it, so any digest of the installed files is taken after that first run.

### Standing of this entry

Read `INSTALL-GUIDE.md` before running the install. The live install run and its recorded output belong to the install scenario in the manual testing playbook.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/install.sh` | Script | Installs agent-browser on this Mac |
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/INSTALL-GUIDE.md` | Shared | The install steps and their checks |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/manual-testing-playbook/install-and-health/install.md` | Manual playbook | Scenario AGB-010 proves this feature on a local page |

---

## 4. SOURCE METADATA

- Group: Install And Health
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `install-and-health/install.md`

Related references:
- [health-check.md](health-check.md) - Health check
- [automatic-update-and-way-back.md](automatic-update-and-way-back.md) - Automatic update and way back
