---
title: "Implementation Summary: Phase 5: forgotten-promises"
description: "A ready-made bot reads exported threads and lists each open promise and buried request."
trigger_phrases:
  - "forgotten promises implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/016-rupert-upgrades-for-skilled/005-forgotten-promises"
    last_updated_at: "2026-12-30T08:30:00Z"
    last_updated_by: "spec-author"
    recent_action: "Closed the phase on GitHub run 52888568263"
    next_safe_action: "Review the parent spec for the next open phase"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-005-forgotten-promises"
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
|-------|-------|
| **Spec Folder** | 005-forgotten-promises |
| **Completed** | 2026-12-31 |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

The recipe `forgotten-promises` reads `.txt` and `.md` threads from one folder and writes one row per open promise or request, with the exact sentence, who said it and when. Its precheck starts no run while no thread is newer than the report.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-skilled-bots/assets/recipes/forgotten-promises/` | Created | The recipe |
| `.skilled/skills/system-skilled-bots/backend/tests/fixtures/forgotten-promises/` | Created | Three invented threads |
| `.skilled/skills/system-skilled-bots/backend/tests/recipe-gate.vitest.ts` | Modified | Tests of the recipe and its precheck |

The guide, the feature catalog and the playbook describe it too.
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

A worker on the server built it, a second run reviewed it and the lead repaired, cut and landed it as `20e827edfa3`. Version 1.20.0.0 names it. No release and no tag was made.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Recipe only, with no backend code | The existing precheck gate, recipe copy and gate cover the behavior, so a runtime change is not needed. |
| The report file owns the seen position by its modification time | The code never tells a recipe-only bot the state root path at `.skilled/skills/system-skilled-bots/backend/lib/dispatch.ts:1685`. A file copied in with an old date is missed. `touch` helps. |
| The three invented threads live under `backend/tests/fixtures/forgotten-promises/` | A recipe folder keeps exactly its two files `bot.txt` and `recipe.json`. The user guide names the fixtures as an example to copy. |
| `.eml` files stay out and the daily 08:00 schedule stays the default | The first version reads `.txt` and `.md` only. The cron default is `0 8 * * *`. |
| The report holds exact sentences of other people | The recipe commands and the user guide show the ignore line and tell the operator to keep `report_path` and the threads folder out of git. The bot never commits the report. |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Backend suites and typecheck on macOS and Linux | Passed in GitHub run 52888568263 |
| BOT-263 | Passed on the Linux server. It did not run on macOS |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **No real model run.** BOT-263 fills the recipe and runs its precheck. What a model finds in real threads is not measured.
2. **Old dates.** A file copied in with an old date is missed. `touch` helps.
3. **Words of other people.** The report holds exact sentences, so keep it and the threads out of git.
<!-- /ANCHOR:limitations -->

---
