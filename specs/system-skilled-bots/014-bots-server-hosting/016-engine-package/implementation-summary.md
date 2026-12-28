---
title: "Implementation Summary: The engine as a package"
description: "The bots reach the loop engine through the folder backend/engine alone, and one command lists each engine file they need."
trigger_phrases:
  - "bots engine package implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/016-engine-package"
    last_updated_at: "2026-12-28T12:00:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Closed the phase on main"
    next_safe_action: "None, the phase is complete"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "summary-016-014"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 1 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|---|---|
| **Spec Folder** | 016-engine-package |
| **Completed** | 2026-12-28 |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

The bots reach the engine through `backend/engine/` alone, one small file for each entry. A test fails on any other direct path. `backend/scripts/engine-files.mjs` reads the code and prints each engine file the bots need.

### Files Changed

Paths are under `.skilled/skills/system-skilled-bots/` unless they start with a dot.

| File | Change |
|---|---|
| `backend/engine/` | New: the front door, one file for each entry |
| `backend/lib/`, `backend/factory/`, `backend/tests/` | Import through the front door |
| `backend/scripts/engine-files.mjs` | New: the list of engine files |
| `backend/tests/engine-door.vitest.ts`, `backend/tests/engine-files.vitest.ts` | New: the check on direct paths and the cases of the list |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

A worker built it in its own copy, a second model reviewed it and the lead repaired two gaps in the list. It landed on `main` as a01f68bfd3c. The suites ran on 6d611e810b8, the last commit of the copy. The commit on `main` differs from it in version lines of 12 documents only.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|---|---|
| Forwarding files and no `exports` field | A linked package ran the engine of another checkout without a message, `scratch/link-trial.txt` |
| The list comes from the code | A list kept by hand goes stale without a sign |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|---|---|
| Whole suite on macOS, 6d611e810b8 | Passed, 6759 passed, 19 skipped, 0 failed |
| Whole suite on Linux, 6d611e810b8 | Passed, 6741 passed, 37 skipped, 0 failed |
| Bot runs with only the listed engine files | Passed, `scratch/cut-copy.txt` |
| `upgrade-drill.cjs --from v4.2.2.2` | `RESULT: PASS` both ways on a01f68bfd3c, `scratch/drill.txt` |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The engine keeps its place.** It stays in `system-deep-loop/runtime` and is copied for the public tree.
<!-- /ANCHOR:limitations -->
