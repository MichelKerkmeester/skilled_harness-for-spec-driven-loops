---
title: "Implementation Summary: Automatic Bladebro update"
description: "A script moves an existing Bladebro install to each new release that passes its checks and goes back by itself when one fails."
trigger_phrases:
  - "bladebro auto update implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/011-bladebro-auto-update"
    last_updated_at: "2026-12-26T15:49:21Z"
    last_updated_by: "generate-context"
    recent_action: "Installed the job and read its first run"
    next_safe_action: "None, the phase is complete"
    packet_purpose: "Purpose: Bladebro stays on the newest release that passed its checks, on this Mac and later in the cloud, without a window on the screen and without a broken install."
    blockers: []
    key_files:
      - "tasks.md"
      - "scratch/job.txt"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-011-bladebro-auto-update"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "d0ca107a-1e3b-47ad-9fca-03b38cb53e4d"
      workspace: "/Users/michelkerkmeester/MEGA/Development/Skilled"
      savedAt: "2026-12-26T15:49:21Z"
      locatorKind: "transcript_path"
      version: 1
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 011-bladebro-auto-update |
| **Completed** | 2026-12-26 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

`auto-update.sh` moves an existing Bladebro install to the newest release and brings the old version back when the new one fails. The job that runs it at login and every six hours is installed on this Mac. Its first run moved Bladebro from 4.8.2 to 4.11.0.

A new version is fetched into a work folder first. It runs only after its program matches the digest file of the release and the npm signatures hold. It then opens a local page, presses a button and takes a picture, always without a window. The same test runs again after the move.

### Files Changed

Paths are under `.skilled/skills/mcp-browser-use/mcp-bladebro/`.

| File | Action | Purpose |
|------|--------|---------|
| `scripts/auto-update.sh` | Created | The update, the way back, the status and the job |
| `scripts/doctor.sh` | Modified | Compares an updated install with the record of its update |
| `SKILL.md`, `README.md`, `INSTALL-GUIDE.md`, `references/install-and-verify.md`, `scripts/README.md` | Modified | The rule on updates, the steps and the exit codes |
| `feature-catalog/` | Created, Modified | One new entry and three that named updates by hand only |
| `changelog/v1.3.0.0.md` | Created | The release note |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

A second model reviewed the script in three rounds. After the last change every case ran again in a throwaway copy of the 4.8.2 install, on macOS and in a Linux container, with a watch on the windows of the screen. The health check then ran on an updated copy, once intact and once with a changed file.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Two renames instead of `npm install -g` | A kill in between leaves a state that the next run can read and mend |
| The job runs its own copy of the script | Another branch in the checkout never changes what runs |
| No record for an install the script never checked | A record says that the checks passed |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `scratch/review.md` | `COUNTS p0=0 p1=0`, with eight P2 faults |
| `scratch/trial-*.txt` | Twelve cases on macOS arm64 and six on Linux arm64 as expected |
| `scratch/windows.txt` | No Chrome window |
| `scratch/doctor-ok.txt`, `scratch/doctor-changed.txt` | Exit 0 and exit 1 |
| `bash -n`, `shellcheck` | Clean |
| Job on this Mac, `scratch/job.txt` | First run exit 0, 4.8.2 to 4.11.0, health check exit 0, no Chrome window |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The checks prove no harmless release.** Digest, signatures and program come from the same publisher. `remove-job` stops the updates.
2. **Eight small faults of review 3 stay.** None loses the install or runs unchecked code. The one with a wrong result needs a kill in the instant a rollback writes its mark: the next run can then take the version back in. A second `rollback` helps.
3. **On Linux the script has no job of its own.** The scheduler of the host runs `auto-update.sh update`. A Linux without the full `ps` never updates and logs `waiting`.
<!-- /ANCHOR:limitations -->
