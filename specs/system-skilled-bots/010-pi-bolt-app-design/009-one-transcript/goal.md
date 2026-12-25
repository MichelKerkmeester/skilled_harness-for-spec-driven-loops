---
title: "Goal: Phase 9: one-transcript"
description: "The durable directive of phase 9 and the criteria that decide when it is done."
trigger_phrases:
  - "one transcript goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/009-one-transcript"
    last_updated_at: "2026-12-24T07:03:19Z"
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
# Goal: Phase 9: one-transcript

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Keep the work of a bot readable after the run, in the order it happened.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Old thoughts stay open. |
| D2 | The app reads steps through the `bots` command and never opens the file itself, like everything else it reads. |
| D3 | No new stored field is added. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] A test ends a recorded run and finds its thought, commands, edit and answer in order and once each.
- [x] A test reads a finished run back and finds the hidden mark in place of an invented secret.
- [x] A test opens a run without a steps file and finds its answer with the line that the work was not kept.
- [x] A test scrolls up, adds ten steps and finds the same top row.
- [x] `cargo test` and `cargo clippy --all-targets -- -D warnings` in `.skilled/skills/system-skilled-bots/runtime/bots-tui` and `npx vitest run` in `.skilled/skills/system-skilled-bots/runtime` exit 0 with no failed test.
- [x] `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/010-pi-bolt-app-design/009-one-transcript --strict` prints `RESULT: PASSED`, and `rg -c '\| Unmet \|' specs/system-skilled-bots/010-pi-bolt-app-design/009-one-transcript/acceptance-criteria.md` prints nothing.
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
| Message layout and proofs of finished runs | Built, frames open | lib 981 passed, answer_flow 75 passed, chat ended and 200-run proofs passed |

### Deviations and findings

| Item | Note |
|------|------|
| The place of the page was measured with the view that covered it | A test on the open and closed view found it. The page is now measured without the layers over it |
<!-- /ANCHOR:log -->
