---
title: "Health check"
description: "`scripts/doctor.sh` is the health check for this mode and it fails on a missing program, a changed file or Chromium without its sandbox."
trigger_phrases:
  - "health check"
  - "Health check doctor.sh"
  - "doctor.sh"
version: 1.0.0.0
---

# Health check (doctor.sh)

## 1. OVERVIEW

`scripts/doctor.sh` is the health check for this mode and it fails on a missing program, a changed file or Chromium without its sandbox.

---

## 2. HOW IT WORKS

### Checks

The health check looks for the installed program and compares installed files with their recorded digests. It also looks for Chromium starting without its sandbox, since the wrapper and its browser stand-in work to keep the sandbox on.

### Standing of this entry

Read `references/install-and-verify.md` for the check list. The recorded run of the check belongs to the health scenario in the manual testing playbook.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/doctor.sh` | Script | The health check of this mode |
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/references/install-and-verify.md` | Shared | The install and verify steps |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/manual-testing-playbook/install-and-health/health-check.md` | Manual playbook | Scenario AGB-011 proves this feature on a local page |

---

## 4. SOURCE METADATA

- Group: Install And Health
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `install-and-health/health-check.md`

Related references:
- [install.md](install.md) - Install
- [automatic-update-and-way-back.md](automatic-update-and-way-back.md) - Automatic update and way back
