---
title: "Automatic update and way back"
description: "`scripts/auto-update.sh` calls the shared updater, which moves `agent-browser` to the newest npm release only after its checks pass and keeps the old version for the way back."
trigger_phrases:
  - "automatic update and way back"
  - "Automatic update and way back auto-update.sh"
  - "auto-update.sh"
version: 1.0.0.0
---

# Automatic update and way back (auto-update.sh)

## 1. OVERVIEW

`scripts/auto-update.sh` calls the shared updater, which moves `agent-browser` to the newest npm release only after its checks pass and keeps the old version for the way back.

---

## 2. HOW IT WORKS

### Update path

One updater serves this mode and Bladebro, with one small part per browser for the package, its proof of origin and its test on a local page. The job checks for a new release at login and every six hours on this Mac. One command brings the previous version back and one command stops the job.

### Limits

The signatures and the attestation prove that a download came unchanged from its publisher and they never prove that a release is harmless. Stopping the job with its remove command is the brake when a release misbehaves.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/auto-update.sh` | Script | Calls the shared updater for this browser |
| `.skilled/skills/mcp-browser-use/shared/scripts/browser-auto-update.sh` | Script | Stages, checks, swaps, records and schedules updates |
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/references/install-and-verify.md` | Shared | The update steps and what the checks do not prove |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/manual-testing-playbook/install-and-health/automatic-update-and-way-back.md` | Manual playbook | Scenario AGB-012 proves this feature on a local page |

---

## 4. SOURCE METADATA

- Group: Install And Health
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `install-and-health/automatic-update-and-way-back.md`

Related references:
- [install.md](install.md) - Install
- [health-check.md](health-check.md) - Health check
