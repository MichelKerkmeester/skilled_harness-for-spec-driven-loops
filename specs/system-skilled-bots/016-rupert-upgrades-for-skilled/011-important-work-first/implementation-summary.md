---
title: "Implementation Summary"
description: "A bot whose spend window is too short runs its important requests first."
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
| **Spec Folder** | 011-important-work-first |
| **Completed** | 2026-12-31 |
| **Level** | 1 |
| **Status** | Complete |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

`bots enqueue` takes `--priority high`, `normal` or `low`. When the spend window of a bot cannot pay for all that waits, the drain runs its high requests first, inside the places that bot already holds. The messages of one conversation keep their order. A low request older than six hours counts as normal.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/bin/bots.cjs` | Modified | The option and its check |
| `.skilled/skills/system-skilled-bots/backend/lib/request-record.ts` | Modified | The field and its check |
| `.skilled/skills/system-skilled-bots/backend/lib/request-queue.ts` | Modified | The order rule |
| `.skilled/skills/system-skilled-bots/backend/lib/spend-window.ts` | Modified | The sum and the cost guess from one walk |
| `.skilled/skills/system-skilled-bots/backend/lib/request-drain.ts` | Modified | Which bots are ordered |
| `.skilled/skills/system-skilled-bots/backend/tests/queue-priority.vitest.ts` | Created | Ten cases |

The guide, the feature catalog and the playbook describe it too.
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

A worker on the server built it, a second run reviewed it, a third repaired it and the lead cut and landed it as `23dd12ee9e7`. Version 1.22.0.0 names it. No release and no tag was made.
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
| Backend suites and typecheck on macOS and Linux | Passed in GitHub run 52941133336 |
| BOT-370 | Passed on the Linux server. It did not run on macOS |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The cost is a guess.** It is the highest cost of one finished run in the window. Without such a run the cost is unknown and the order applies.
2. **Only a person sets it.** A chat, an event, a commit and a chain keep the normal priority.
<!-- /ANCHOR:limitations -->

---
