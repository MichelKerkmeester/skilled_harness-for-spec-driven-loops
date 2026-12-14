---
title: "Implementation Summary"
description: "A question-tool answer now binds the spec gate only when its question asks where the work goes, so an answer to a question such as which folder to validate no longer moves the session."
trigger_phrases:
  - "question destination intent implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "hooks-plugins-extensions/spec-gate/006-open-gaps-fixes/003-question-destination-intent"
    last_updated_at: "2026-12-13T16:30:00Z"
    last_updated_by: "claude-opus"
    recent_action: "Landed the destination-intent check, second review APPROVED, suite 167/0"
    next_safe_action: "Commit the child, then build child 004"
    blockers: []
    key_files:
      - ".skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs"
      - ".skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs"
      - ".skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/README.md"
    session_dedup:
      fingerprint: "sha256:51ba0b9391450ffa78acd251da0f8d5a53070d07be109dc472b415db9d62a8e3"
      session_id: "scaffold-003-question-destination-intent"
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
| **Spec Folder** | 003-question-destination-intent |
| **Completed** | 2026-12-13 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

When an agent asks you "Which spec folder should I validate?" and you pick `A) specs/x`, the gate no longer binds the session to `specs/x`. Only a question that asks where the work goes binds or skips.

### Phase 3: question-destination-intent

`bindQuestionToolAnswer` now calls `isDestinationQuestion` just before it writes a bind or a skip, after every earlier check, so earlier rejections keep their reasons. A question passes when it carries a Gate 3 marker, asks where the work, change, fix or docs go, live, land, belong or are documented, recorded, put, tracked or filed, or asks which spec folder or packet with no verb, a placement verb, or `existing` or `new`. The marker and where tests read the full question text, header included. A rejected answer returns `not_destination_question` and writes nothing.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs` | Modified | Added `isDestinationQuestion` and called it before the bind and skip writes |
| `.skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs` | Modified | Non-placement tests and a ten-wording real-question table |
| `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/README.md` | Modified | Describes the destination rule instead of the topic-mention rule |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

GPT-6 Luna at xhigh on the fast tier wrote the check and tests through cli-codex. The first `@review` pass returned REQUESTED_CHANGES with one P1: a question with no header lost its where clause when a colon or an early question mark came first. Luna fixed it by running the where test on the full text and added the review's wordings as tests. The orchestrating session corrected the README, reran the suites and the reproduction, and the second review returned APPROVED.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| A wording table from recorded decision records instead of live captures per runtime | All seven readers build the question text through one `pair()` function, so wording depends on the model, not the runtime |
| The check runs last, just before each write | Existing tests pin reasons such as `no_path` and `not_menu_answer`, and running it earlier would have changed them |
| A bare "Which spec folder?" still binds | Existing tests bind it, and models ask Gate 3 that way |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `node --test .../spec-gate-core.test.mjs` | PASS: 170 tests, 167 pass, 0 fail, 3 skipped |
| Other hook test files (`tests/hooks/*.test.mjs` except core) | PASS: 82/82 |
| Reproduction `scratchpad/repro-gap4.mjs` | PASS: before true, true, true; after false, false, true |
| Review: first `@review` pass | REQUESTED_CHANGES: one P1, fixed |
| Review: second `@review` pass | APPROVED, no P0 or P1, advisory score 88/100 |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Some plausible placement wordings are still rejected.** "Which spec folder for this work?", "Spec folder for this change?" and "Spec folder: Which option?" return false. The gate stays open and asks again, so no answer is bound wrongly. Review P2.
2. **A placement verb anywhere in the question passes.** "Which spec folder should I use to run validation?" binds because of `use`. Review P2.
3. **The topic regex lost its comment.** `SPEC_QUESTION_TEXT_REGEX` is now only a cheap topic filter, and no comment says so. Review P2.
4. **One detection test may be timing-sensitive.** The second reviewer saw a detected-packet test fail once and pass on an identical rerun. It is outside this diff, and the cause is unconfirmed.
<!-- /ANCHOR:limitations -->

---
