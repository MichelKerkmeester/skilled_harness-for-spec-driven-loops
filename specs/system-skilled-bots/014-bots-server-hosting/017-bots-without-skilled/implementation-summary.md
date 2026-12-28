---
title: "Implementation Summary: Bots without the rest of Skilled"
description: "Bots work without the rest of Skilled, and a missing part is refused by name before a run starts."
trigger_phrases:
  - "bots without skilled implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/017-bots-without-skilled"
    last_updated_at: "2026-12-28T12:00:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Closed the phase on main"
    next_safe_action: "None, the phase is complete"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "summary-017-014"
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
| **Spec Folder** | 017-bots-without-skilled |
| **Completed** | 2026-12-28 |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A copy with only the bots now works. A part that is not there is refused by name before the run, or left out with a line that says so. The setup offers the folder for private worktrees, which had to be set by hand.

### Files Changed

Paths are under `.skilled/skills/system-skilled-bots/` unless they start with a dot.

| File | Change |
|---|---|
| `backend/lib/runner.ts`, `backend/lib/dispatch.ts` | Refuse `spec-kit-missing` and `goal-hook-missing` before the run |
| `backend/lib/first-run-setup.ts` | The step for the worktree folder |
| `backend/lib/skills.ts` | The refusal names the folder for own skills |
| `backend/lib/isolation.ts` | The bots skill also names the shared folder |
| `scripts/recipe-instantiate.cjs` | A recipe leaves out a skill that is not there |
| `.skilled/bin/bots.cjs` | Help and setup leave the factory out when it is not there |
| `backend/package.json` | TypeScript of its own for the type check |
| `backend/tests/` | Cases that need Skilled skip in the public copy only |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Workers built the parts in their own copies, a second model reviewed them and the lead repaired what the test in an empty container found. It landed on `main` as a01f68bfd3c. The suites ran on 6d611e810b8, the last commit of the copy. The commit on `main` differs from it in version lines of 12 documents only.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|---|---|
| The folder `.skilled/` keeps its name | Each import and each user repository depends on it |
| Tests ask one question: is this the public copy | A renamed skill inside Skilled then fails its case and does not skip it |
| `SKILL.md` decides whether a skill is there | The public copy holds a helper file of a skill it does not ship |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|---|---|
| Whole suite on macOS, 6d611e810b8 | Passed, 6759 passed, 19 skipped, 0 failed |
| Whole suite on Linux, 6d611e810b8 | Passed, 6741 passed, 37 skipped, 0 failed |
| Container without Skilled | Setup, worktree run and each refusal passed, `scratch/without-skilled.txt` |
| Suite of the exported tree | Passed, `../018-public-export/scratch/fresh-start.txt` |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Some features need Skilled.** Spec checks, the deep research and review recipes and the factory are not in the public copy.
<!-- /ANCHOR:limitations -->
