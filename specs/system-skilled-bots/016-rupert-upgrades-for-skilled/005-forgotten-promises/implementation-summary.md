---
title: "Implementation Summary: Phase 5: forgotten-promises"
description: "Nothing is built yet. The forgotten promises spec waits for its turn in the phase order."
trigger_phrases:
  - "forgotten promises implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/016-rupert-upgrades-for-skilled/005-forgotten-promises"
    last_updated_at: "2026-12-30T08:30:00Z"
    last_updated_by: "spec-author"
    recent_action: "Wrote the spec of this phase"
    next_safe_action: "Review the spec before the build"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-005-forgotten-promises"
      parent_session_id: null
    completion_pct: 0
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
| **Completed** | Not started |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

Nothing is built yet. This spec waits for its turn in the phase order.

### Phase 5: forgotten-promises

The packet holds the design for one recipe that reads exported threads from one folder and lists each open promise or buried request. The recipe folder holds exactly its two files `bot.txt` and `recipe.json`. The three invented threads ship under `backend/tests/fixtures/forgotten-promises/` and the user guide names them as an example to copy. No recipe file, test or doc has changed yet.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| None yet | Not started | The build follows `tasks.md` after the spec is reviewed |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Not started. No command has been run for the build.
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
| `validate.sh --strict` and recipe gate | Not started |
| macOS and Linux suites | Not started |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Nothing is implemented yet.** The recipe folder, fixture threads, tests and docs wait for the build stage.
2. **A file copied in with an old date is missed.** The time of the report file is the mark of what was seen. The operator runs `touch` on the file or deletes the report to read it again.
3. **The report holds exact sentences of other people.** The operator commands and the user guide show the ignore line and tell the operator to keep `report_path` and the threads folder out of git. The bot never commits the report.
<!-- /ANCHOR:limitations -->

---
