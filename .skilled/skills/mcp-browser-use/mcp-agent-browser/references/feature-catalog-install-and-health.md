---
title: "mcp-agent-browser: INSTALL AND HEALTH"
description: "Feature catalog for the INSTALL AND HEALTH category of the mcp-agent-browser skill."
version: 1.0.1.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "install agent-browser"
  - "Install install.sh"
  - "install.sh"
  - "health check"
  - "Health check doctor.sh"
  - "doctor.sh"
  - "automatic update and way back"
  - "Automatic update and way back auto-update.sh"
  - "auto-update.sh"
---

# mcp-agent-browser: INSTALL AND HEALTH

## Install

**Install (install.sh)**

`scripts/install.sh` is the install path for `agent-browser` on this Mac and `INSTALL-GUIDE.md` records its steps.

`scripts/install.sh` is the install path for `agent-browser` on this Mac and `INSTALL-GUIDE.md` records its steps.

### How It Works

#### Package shape

The npm package ships one native program per platform. On the first run of the npm launcher the package links its native program into its bin folder and points the bin link at it, so any digest of the installed files is taken after that first run.

#### Standing of this entry

Read `INSTALL-GUIDE.md` before running the install. The live install run and its recorded output belong to the install scenario in the manual testing playbook.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/install.sh` | Script | Installs agent-browser on this Mac |
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/INSTALL-GUIDE.md` | Shared | The install steps and their checks |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/manual-testing-playbook/install-and-health/install.md` | Manual playbook | Scenario AGB-010 proves this feature on a local page |

### Related

- [Health check](#health-check)
- [Automatic update and way back](#automatic-update-and-way-back)

## Health check

**Health check (doctor.sh)**

`scripts/doctor.sh` is the health check for this mode and it fails on a missing program, a changed file or Chromium without its sandbox.

`scripts/doctor.sh` is the health check for this mode and it fails on a missing program, a changed file or Chromium without its sandbox.

### How It Works

#### Checks

The health check looks for the installed program and compares installed files with their recorded digests. It also looks for Chromium starting without its sandbox, since the wrapper and its browser stand-in work to keep the sandbox on.

#### Standing of this entry

Read `references/install-and-verify.md` for the check list. The recorded run of the check belongs to the health scenario in the manual testing playbook.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/scripts/doctor.sh` | Script | The health check of this mode |
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/references/install-and-verify.md` | Shared | The install and verify steps |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-agent-browser/manual-testing-playbook/install-and-health/health-check.md` | Manual playbook | Scenario AGB-011 proves this feature on a local page |

### Related

- [Install](#install)
- [Automatic update and way back](#automatic-update-and-way-back)

## Automatic update and way back

**Automatic update and way back (auto-update.sh)**

`scripts/auto-update.sh` calls the shared updater, which moves `agent-browser` to the newest npm release only after its checks pass and keeps the old version for the way back.

`scripts/auto-update.sh` calls the shared updater, which moves `agent-browser` to the newest npm release only after its checks pass and keeps the old version for the way back.

### How It Works

#### Update path

One updater serves this mode and Bladebro, with one small part per browser for the package, its proof of origin and its test on a local page. The job checks for a new release at login and every six hours on this Mac. One command brings the previous version back and one command stops the job.

#### Limits

The signatures and the attestation prove that a download came unchanged from its publisher and they never prove that a release is harmless. Stopping the job with its remove command is the brake when a release misbehaves.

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

### Related

- [Install](#install)
- [Health check](#health-check)
