---
title: "Implementation Summary"
description: "Nothing is built yet. The phase 11 spec defines priority ordering for a bot with a short spend window when a request carries a priority other than normal and waits for its turn in the build order."
trigger_phrases:
  - "important work first implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/016-rupert-upgrades-for-skilled/011-important-work-first"
    last_updated_at: "2026-12-30T08:30:00Z"
    last_updated_by: "spec-author"
    recent_action: "Wrote the spec of this phase"
    next_safe_action: "Review the spec before the build"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-011-important-work-first"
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
| **Spec Folder** | 011-important-work-first |
| **Completed** | Not started |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

Nothing is built yet. This spec is written and waits for its turn in the phase build order.

### Phase 11: important-work-first

The phase will add an optional `high`, `normal` or `low` priority to a queued request and an order rule for the drain when a bot with `maxWindowCostUsd` has a waiting request with a priority other than `normal` and its spend window is too short for all its waiting requests.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| None yet | None | Nothing has been built |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Not started. The build follows `tasks.md` after the earlier phases in the build order.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Priority is opt-in through `bots enqueue --priority` | A request exists only with a priority when a person gives one, so a bot with no non-normal request keeps today's order |
| Guess the cost of a waiting request from the highest finished run in the window | No queued request carries a cost. The lead accepted this guess on 2026-12-30 |
| Use a 6 hour bound for a low request | The lead accepted reuse of `WAIT_AGE_BOUND_MS` so low work does not wait for ever |
| Let only `bots enqueue` set a priority | The lead accepted that chat, event, commit and chain producers keep normal in this phase |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Spec validation (`bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/016-rupert-upgrades-for-skilled/011-important-work-first --strict`) | RESULT: PASSED, nothing is built yet |
| Tests | Not started |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Nothing is built.** The order rule and the cost guess are described in `spec.md` and wait for the build. The cost guess uses a past run cost rather than a declared estimate.
<!-- /ANCHOR:limitations -->

---
