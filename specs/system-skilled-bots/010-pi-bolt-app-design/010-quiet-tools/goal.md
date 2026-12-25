---
title: "Goal: Phase 10: quiet-tools"
description: "The durable directive of phase 10 and the criteria that decide when it is done."
trigger_phrases:
  - "quiet tools goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/010-quiet-tools"
    last_updated_at: "2026-12-24T07:03:20Z"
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
# Goal: Phase 10: quiet-tools

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Let the page read like a conversation, where a failure and a change still stand out.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | A running command stays folded. This replaces the live lines of phase 5 in the conversation, and the steps view keeps them. |
| D2 | Edits never fold. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] A test folds four calls with one failure and finds a red dot and `1 failed`.
- [x] The approved frames at 120 by 40 and at 80 by 24 show the changed lines of an edit.
- [x] A test finds a ground colour only on rows of a diff.
- [x] A test opens and folds the output of a command by Ctrl+O and by a click.
- [x] `cargo test` and `cargo clippy --all-targets -- -D warnings` in `.skilled/skills/system-skilled-bots/runtime/bots-tui` and `npx vitest run` in `.skilled/skills/system-skilled-bots/runtime` exit 0 with no failed test.
- [x] `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/010-pi-bolt-app-design/010-quiet-tools --strict` prints `RESULT: PASSED`, and `rg -c '\| Unmet \|' specs/system-skilled-bots/010-pi-bolt-app-design/010-quiet-tools/acceptance-criteria.md` prints nothing.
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
| A closed edit was cut at 12 or 7 rows, and a run at work hid an edit under a count of steps at 80 by 24 | A test and the picture of that screen found them. An edit now keeps every changed line, and a run with an edit that does not fit stands whole while the page scrolls |
<!-- /ANCHOR:log -->
