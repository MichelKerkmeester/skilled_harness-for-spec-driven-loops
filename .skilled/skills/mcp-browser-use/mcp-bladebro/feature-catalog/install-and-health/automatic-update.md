---
title: "Automatic update"
description: "`scripts/auto-update.sh` moves an existing npm install of Bladebro to the newest release after a digest check, a signature check and a test on a local page, and puts the old version back when the new one fails."
trigger_phrases:
  - "bladebro automatic update"
  - "bladebro auto-update.sh"
  - "bladebro update job"
  - "bladebro held version"
version: 1.0.0.0
---

# Automatic update (scripts/auto-update.sh)

## 1. OVERVIEW

`scripts/auto-update.sh` moves an existing npm install of Bladebro to the newest release after a digest check, a signature check and a test on a local page, and puts the old version back when the new one fails.

An operator says yes once, when the job is installed. After that the job looks for a release at login and every six hours. It never makes a first install and it never shows a browser window.

---

## 2. HOW IT WORKS

### Checks Before the Move

The new version goes into a work folder with lifecycle scripts off. Its native program has to match the digest file of the release, and `npm audit signatures` has to pass. Only then it runs for the first time: it opens a local page, presses the button, reads the changed title and takes a picture.

### Move and Way Back

Two renames put the new version in place, and the old one stays beside it as `.bladebro-previous`. The same test runs again through the installed command. When it fails, the old version returns and the new one is held until a newer one appears. `rollback` does the same by hand.

### Killed and Parallel Runs

A mark beside the install stands from before the first rename until the new version is tested and recorded. The next `update` reads it:

- A run killed between the renames gets its old version back.
- A version that was moved in but not tested to the end is tested again.
- A rollback that was killed is finished.

A lock keeps two runs apart. The second one ends with exit 2 and changes nothing.

### Waiting

A Bladebro daemon keeps a browser open for a session, so an update waits while one runs. The log line starts with `waiting:` and the next run tries again.

### Limits

The digest file, the signatures and the program come from the same publisher, so a harmful release can pass. `remove-job` stops the updates. The job exists for macOS only. On Linux the scheduler of the host runs `auto-update.sh update`.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/mcp-browser-use/mcp-bladebro/scripts/auto-update.sh` | Script | The update, the way back, the status and the job |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/scripts/doctor.sh` | Script | Compares an updated install with the record of the update |
| `.skilled/skills/mcp-browser-use/mcp-bladebro/references/install-and-verify.md` | Shared | The steps of a run and what the checks do not prove |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `specs/system-skilled-bots/014-bots-server-hosting/011-bladebro-auto-update/scratch/trial.sh` | Test harness | Twelve cases in throwaway copies of an install, six of them on Linux as well |

---

## 4. SOURCE METADATA

- Group: Install and Health
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `install-and-health/automatic-update.md`

Related references:
- [pinned-install-and-digest-check.md](pinned-install-and-digest-check.md) - The first install this moves forward
- [health-diagnostics.md](health-diagnostics.md) - The check that reads the update record
- [teardown-and-rollback.md](teardown-and-rollback.md) - Removing Bladebro altogether
