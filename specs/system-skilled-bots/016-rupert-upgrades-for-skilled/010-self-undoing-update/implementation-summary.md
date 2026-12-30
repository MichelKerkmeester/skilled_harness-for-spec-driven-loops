---
title: "Implementation Summary: Phase 10: self-undoing-update"
description: "Nothing is built yet. This summary records that the phase is specified and waits for its turn in the build order."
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
    completion_pct: 0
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
| **Completed** | Not started |
| **Level** | 2 |
| **Status** | Draft |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

Nothing is built yet. This phase has `spec.md`, `plan.md`, `tasks.md` and `acceptance-criteria.md`. The spec waits for its turn in the build order.

### Phase 10: self-undoing-update

The phase specifies a server update that asks one typed yes and starts a timer on the container host. The timer starts only from the new update command. The manual compose steps stay as they are and arm nothing. The default window is 600 seconds with a check every 30 seconds. The timer restores the old version unless the new version runs, reports healthy status and moves its heartbeat. A planned stop includes the pause file, a standby role, a locked vault and a `bots` container in state `exited`. The compose file uses `restart: unless-stopped` at `docker/compose.yaml` line 64, so a crashing container shows `restarting` and an exited one was stopped by a person. A container that is absent counts as a failed proof. When all pauses together pass 24 hours the timer stops, changes nothing and the report says that the update was never proved. State data is never put back by itself and the report names the way by hand. `server-update status --json` is the only place to read the update status and report in this phase. No code or doc outside this packet has changed. The planned change sits in `.skilled/skills/system-skilled-bots/backend/scripts/server-update.sh`, `.skilled/skills/system-skilled-bots/backend/lib/state-root.ts` and `.skilled/skills/system-skilled-bots/backend/lib/host-backup.ts`.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| None | Not started | No implementation file has changed yet. |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Not delivered yet. The build starts when the operator reviews this spec and gives the phase its turn.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| No build before review | The phase gets its build turn only after the operator reviews the spec. |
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
| Build and tests | Not run because nothing is built yet. |
| Spec validation | Run at the end of spec writing with `validate.sh --strict`. |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Not started.** The timer, the report and the docs are specified only at this point.
<!-- /ANCHOR:limitations -->
