---
title: "Implementation Summary: Phase 9: clickup-catch-up"
description: "A poll bot can opt in to work through more than 5,000 changed ClickUp tasks, one bounded pass at a time."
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
| **Spec Folder** | 009-clickup-catch-up |
| **Completed** | 2026-12-31 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A poll bot can name `poll_catch_up` with a limit of days and tasks. A pass that reaches the 50 page cap then keeps what it read, moves its cursor to just before the newest change and goes on from there next time. `bots intake preview clickup` shows the same decisions and writes nothing. A bot without the key keeps the refusal of today.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-skilled-bots/backend/lib/definition.ts` | Modified | Reads and refuses the key |
| `.skilled/skills/system-skilled-bots/backend/lib/event-poll-clickup.ts` | Modified | Capped pass, report and preview |
| `.skilled/skills/system-skilled-bots/backend/lib/event-intake.ts` | Modified | Limits and skip reasons |
| `.skilled/skills/system-skilled-bots/backend/lib/status.ts` | Modified | The catch-up note |
| `.skilled/bin/bots.cjs` | Modified | The preview command |

The guide, the feature catalog and the playbook describe it too.
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

A worker on the server built it, a second run reviewed it and the lead repaired, cut and landed it as `e2ed71c9b55`. Version 1.21.0.0 names it. No release and no tag was made.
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
| Backend suites and typecheck on macOS and Linux | Passed in GitHub run 52928444616 |
| BOT-366 | Passed on the Linux server. It did not run on macOS |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **No real ClickUp backlog.** The tests and BOT-366 use a stand-in for ClickUp.
2. **Limits count per pass.** A backlog of several passes can queue up to `max_tasks` in each.
<!-- /ANCHOR:limitations -->
