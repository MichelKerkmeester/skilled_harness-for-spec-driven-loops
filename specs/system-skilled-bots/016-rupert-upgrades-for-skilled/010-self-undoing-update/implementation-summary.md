---
title: "Implementation Summary: Phase 10: self-undoing-update"
description: "A server update goes back to the old version by itself unless the new one proves healthy."
trigger_phrases:
  - "self undoing update implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/016-rupert-upgrades-for-skilled/010-self-undoing-update"
    last_updated_at: "2026-12-30T08:00:00Z"
    last_updated_by: "spec-author"
    recent_action: "Wrote the spec of this phase"
    next_safe_action: "Review the spec before the build"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "spec-010-self-undoing-update"
      parent_session_id: null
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
| **Spec Folder** | 010-self-undoing-update |
| **Completed** | 2026-12-31 |
| **Level** | 2 |
| **Status** | Complete |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

`server-update.sh apply` prints its commands and waits for a typed yes. A systemd timer then checks every 30 seconds that the new version runs, is healthy and moves its heartbeat. Without all three proofs after 600 seconds under watch it restores the old image and checkout and writes a report. State data is never put back by itself.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-skilled-bots/backend/scripts/server-update.sh` | Created | The command, the timer, the checks and the way back |
| `.skilled/skills/system-skilled-bots/backend/tests/server-update.vitest.ts` | Created | Tests with stand-in commands |
| `.skilled/skills/system-skilled-bots/docker/README.md` | Modified | The update command |

The guide, the feature catalog and the playbook describe it too.
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

A worker on the server built it, a second run reviewed it and the lead repaired, cut and landed it as `cd749d30165`. Version 1.21.0.0 names it. No release and no tag was made.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| The update files stand outside the state root | A bot can write in the state root, so a file there could steer the check. |
| Timer starts only from the new update command | The lead settled that the manual compose steps stay as they are and arm nothing. |
| 600 second window with a 30 second check | The lead accepted this default beside the 180 second health start period. |
| Planned stop includes an `exited` `bots` container | The compose file uses `restart: unless-stopped` at line 64, so a crash shows `restarting` and an exit was a person's stop. An absent container is a failed proof. |
| Pauses end after 24 hours in total | The timer stops, changes nothing and the report says that the update was never proved. |
| State data is never put back by itself | The report names the way by hand to restore a pre-update copy. |
| `server-update status --json` is the only read surface | The lead settled this as the only place to read the update status and report in this phase. |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Backend suites and typecheck on macOS and Linux | Passed in GitHub run 52928444616 |
| BOT-367 | Passed on the Linux server. It did not run on macOS |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Not run on the real server.** The tests and BOT-367 use stand-ins for Docker and systemd.
2. **State data stays new.** Older code may refuse a newer state file by name. The report names the way back by hand.
<!-- /ANCHOR:limitations -->
