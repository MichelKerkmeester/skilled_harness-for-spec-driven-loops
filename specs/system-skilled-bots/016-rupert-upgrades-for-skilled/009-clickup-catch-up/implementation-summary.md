---
title: "Implementation Summary: Phase 9: clickup-catch-up"
description: "Nothing is built yet. This packet holds the drafted spec, plan and tasks for the ClickUp catch-up phase and waits for its build turn."
trigger_phrases:
  - "clickup catch up implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/016-rupert-upgrades-for-skilled/009-clickup-catch-up"
    last_updated_at: "2026-12-30T08:30:00Z"
    last_updated_by: "spec-author"
    recent_action: "Wrote the spec of this phase"
    next_safe_action: "Review the spec before the build"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "009-clickup-catch-up-spec"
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
| **Spec Folder** | 009-clickup-catch-up |
| **Completed** | Not started |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

Nothing is built yet. This packet holds the drafted spec, plan and tasks for phase 9 and waits for its turn in the build order.

### Phase 9: clickup-catch-up

The packet plans an opt-in catch-up path for the ClickUp status poll. The 50 page cap stays. A capped read holds the oldest changes and moves its cursor only to just before the newest change read (that change minus 1 ms), so the next pass goes on from there and no task is dropped because of the cap. Tasks with the same time are read again and the seen marker keeps them from being queued twice. A capped pass writes one summary row that says the read stopped at the page cap, up to which date it read and that the next pass goes on from there. The status note says the same and the guide says a very large backlog takes several passes. If all tasks of a capped read carry the same change time, or the change times fall from page to page, the pass refuses `intake-poll-backlog` and moves no cursor. `max_age_days` and `max_tasks` count for each pass, newest first sorts the entries of that pass and a backlog of several passes can queue up to `max_tasks` for each pass. Bots of today keep the current behavior until a bot names `poll_catch_up` with bounds of 1 to 365 days and 1 to 5000 tasks. The preview writes nothing and a skip by age or count is final. The build starts only after the spec is reviewed and this phase reaches its turn.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| None yet | Not started | No file changed because nothing is built yet |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Not delivered. No build command, test suite or server ran for this packet. The spec and its derived checks only validate the documents.

<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Keep catch-up off for bots of today | An existing poll keeps its refusal until a bot names the new key, so no bot changes behavior without a choice |
| Keep the 50 page cap and write one summary row when a pass stops there | The read stays bounded and the operator learns that the read stopped at the page cap, up to which date it read and that the next pass goes on from there. The status note says the same and the guide says a very large backlog takes several passes |
| Move a capped pass cursor to just before the newest change read (that change minus 1 ms) | The unread changes are newer than the capped read, so the next pass goes on from there and no task is dropped because of the cap. Same-time tasks are read again and the seen marker keeps them from being queued twice |
| Refuse `intake-poll-backlog` with no cursor move when all tasks of a capped read carry the same change time | The cursor cannot move on a capped set with one time and the next pass would read the same set again. The guide names this case |
| Check that change times of a capped read do not fall from page to page | The oldest-first order is inferred from the code and not confirmed by ClickUp documents. A list in another order refuses `intake-poll-backlog` and moves no cursor |
| Count `max_age_days` and `max_tasks` for each pass and sort newest first within the pass | A backlog of several passes can queue up to `max_tasks` for each pass and each pass makes its own age and count choice |
| Keep the opt-in as a key of the bot, `poll_catch_up` | Bots of today need no edit and the choice stays with the bot |
| Accept bounds of 1 to 365 days and 1 to 5000 tasks | The limits stay finite and cover a year of status moves and a 5,000 task read |
| Put state in files under the state root | The skill forbids a database service and the poll already stores its cursor and refusal as files |
| Add tests for two passes over more than 5,000 tasks, the same-time case and the wrong-order case | The no-drop cursor rule and both refusals need proof before the phase may close |

<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Build verification | Not run, because no code is built yet |
| Spec validation | Draft documents only, checked with validate.sh at the end of authoring |

<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The build has not started.** The requirement rows stay Unmet and the task boxes stay open until this phase gets its build turn. The list order stays inferred from the code until the builder adds the page-by-page check and the focused tests.

<!-- /ANCHOR:limitations -->
