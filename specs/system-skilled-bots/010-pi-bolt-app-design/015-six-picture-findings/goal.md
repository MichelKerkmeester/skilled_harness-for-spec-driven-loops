---
title: "Goal: Phase 15: six-picture-findings"
description: "The durable directive of phase 15 and the criteria that decide when it is done."
trigger_phrases:
  - "six picture findings goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/015-six-picture-findings"
    last_updated_at: "2026-12-25T09:00:00Z"
    last_updated_by: "claude-code"
    recent_action: "Closed phase 015, the six findings are repaired"
    next_safe_action: "Push the branch after a yes, then read the Linux job"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "9181bdfa-f96c-4f6d-b8df-f453db3676c3"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 15: six-picture-findings

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Repair the six small findings the last picture review left open, each with a test.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The mock of phase 6 decides the look where a finding leaves it open. |
| D2 | The key stands behind the title of a call as `(Ctrl+O to toggle)`, the words a group already uses. |
| D3 | Below 40 columns the lists give no column to a margin. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `cargo test` passes with a test for each of the six findings.
- [x] `specs/system-skilled-bots/010-pi-bolt-app-design/015-six-picture-findings/pictures` holds 14 PNG files of the running app, seven states at 120 by 40 and at 80 by 24.
- [x] `cargo test` and `cargo clippy --all-targets -- -D warnings` in `.skilled/skills/system-skilled-bots/runtime/bots-tui` and `npx vitest run` in `.skilled/skills/system-skilled-bots/runtime` exit 0 with no failed test.
- [x] `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/010-pi-bolt-app-design/015-six-picture-findings --strict` prints `RESULT: PASSED`, and `rg -c '\| Unmet \|' specs/system-skilled-bots/010-pi-bolt-app-design/015-six-picture-findings/acceptance-criteria.md` prints nothing.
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
| Asked for | Done | Operator, 2026-12-25: "Fix all but do not start factory runs yet" |
| Build | Done | Commit `b7172256a71`. App: 1,961 passed against 1,958, 0 failed, 2 ignored. Runtime: 6,119 passed in both, 0 failed, 11 skipped |

### Deviations and findings

| Item | Note |
|------|------|
| The marks of changed words existed already | They were left out where one line became more than one. The scene of the review has exactly that case |
| A new test found a wrong pair | The first added line that looked alike was taken. The best one is taken now |
| The margin cut a name at 24 columns | An existing test failed on it, so narrow lists keep the first column |
<!-- /ANCHOR:log -->
