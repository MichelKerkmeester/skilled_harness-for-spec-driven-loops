---
title: "Goal: Phase 12: questions-and-approvals"
description: "The durable directive of phase 12 and the criteria that decide when it is done."
trigger_phrases:
  - "questions and approvals goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/012-questions-and-approvals"
    last_updated_at: "2026-12-24T07:03:22Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "57c6f503-1298-4312-ac01-34279dc99b96"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 12: questions-and-approvals

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Let the operator answer where they type, see what a yes would do and never send an answer they did not choose.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Every answer keeps two steps, where Pi sends one question with one key. |
| D2 | The checks of a permission stay in the state of the card. This phase changes what is drawn and which keys lead there. |
| D3 | Nothing is chosen when a permission opens. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] The card tests that refuse a yes for a cut, masked, expired or changed command pass with their assertions unchanged.
- [x] A test opens a permission, presses Enter twice with a second between and finds nothing allowed.
- [x] A test presses `2` on the send line of option 1 and the next send carries option 2.
- [x] The approved frame of the deny editor at 80 by 24 shows the bot, the question, the command and the expiry.
- [x] A test sends one question by Enter and by click from the short send line, once each.
- [x] `cargo test` and `cargo clippy --all-targets -- -D warnings` in `.skilled/skills/system-skilled-bots/runtime/bots-tui` and `npx vitest run` in `.skilled/skills/system-skilled-bots/runtime` exit 0 with no failed test.
- [x] `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/010-pi-bolt-app-design/012-questions-and-approvals --strict` prints `RESULT: PASSED`, and `rg -c '\| Unmet \|' specs/system-skilled-bots/010-pi-bolt-app-design/012-questions-and-approvals/acceptance-criteria.md` prints nothing.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:log -->
## 4. LOG

Everything below is VOLATILE. It is not part of the directive, it is not copied
into the objective, and it is expected to grow. Progress, evidence, deviations
and findings belong here.

### Progress

| Item | State | Evidence |
|------|-------|----------|
| Goal authored | Done | Operator, 2026-12-24: "Yes, these seven (Recommended)" |
| Build | Done | Commit `cd2add82e77`. Runtime: 6,115 passed against 6,114, 0 failed, 11 skipped in both. App: 1,920 passed against 1,786, 0 failed, 2 ignored |

### Deviations and findings

| Item | Note |
|------|------|
| After a change of the width, an Enter could skip the first page of a command | `tests/answer_sizes.rs` found it. The page is now marked as moved, so every row is shown before a yes |
<!-- /ANCHOR:log -->
