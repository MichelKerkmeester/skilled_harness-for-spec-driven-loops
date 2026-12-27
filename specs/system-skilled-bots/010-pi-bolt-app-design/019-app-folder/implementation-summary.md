---
title: "Implementation Summary"
description: "What phase 19 built and how it was checked."
trigger_phrases:
  - "app folder implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/019-app-folder"
    last_updated_at: "2026-12-27T20:00:26Z"
    last_updated_by: "generate-context"
    recent_action: "Closed the split into app, backend and scripts"
    next_safe_action: "None"
    packet_purpose: "Purpose: A person who opens the skill sees at once where the app, the engine and the scripts of the skill are, as in the Skilled Transcriber."
    blockers: []
    key_files:
      - "scratch/host-update.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "49c669f9-9746-49e6-8bb3-4ed7a704b666"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "b230b835-b7d0-4f13-93dc-06843833c2bc"
      workspace: "/Users/michelkerkmeester/MEGA/Development/Skilled"
      savedAt: "2026-12-27T19:11:46Z"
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
| **Spec Folder** | 019-app-folder |
| **Completed** | 2026-12-27 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

The bots skill has three clear parts. `app/` holds the terminal app with its design system, `backend/` holds the engine that starts bots, and `scripts/` holds the four small programs that people, the modes and installed jobs start. The folder `runtime/` is gone.

No bot, command or screen acts differently. An existing host runs `bots setup` once after the update, and a run before that stops with a message that names it.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `app/`, `backend/` | Moved | 1,114 renames, so the history of each file stays |
| `scripts/` | Modified | Keeps the four programs and their fixtures |
| `backend/scripts/upgrade-drill.cjs` | Modified | Knows the old and the new layout |
| `docker/` | Modified | Builds the image from the new places |
| `INSTALL-GUIDE.md` | Modified | The step for a host set up before version 1.7.0.0 |
| `changelog/v1.7.0.0.md` | Created | Release entry |

The paths start at `.skilled/skills/system-skilled-bots`.
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Four Muse Ember workers repaired the callers in their own copies after one move of all files. A second run read the whole change and found three P1, all repaired. The tests ran from the final state 3dd84f3da0c. The result is commit aa7d17a3119 on local `main`. It is not pushed.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| The decisions stand in `goal.md` | They bind the build and are not repeated here |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| App suite on macOS and Linux | 2,004 passed on each, 0 failed, clippy and fmt exit 0 |
| Engine suite on macOS | 6,697 passed, 19 skipped, 0 failed |
| Engine suite on Linux | 6,681 passed, 35 skipped, 0 failed |
| Upgrade drill from v4.2.2.2 and back | `RESULT: PASS` |
| `docker/check-image.sh` | exit 0 |
| Update of a stub host | All nine steps passed, `scratch/host-update.md` |
| Hub check | `OK: parent-skill-check`, exit 0 |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **CI has not run it yet.** The changed workflows run after the next push, which needs a yes.
2. **The repairs after the review had no second review.** The whole suites ran after them.
3. **Old folders stay on a host.** `runtime/node_modules` and `runtime/bots-tui/target` may be deleted by hand, and the guide says so.
<!-- /ANCHOR:limitations -->

---


