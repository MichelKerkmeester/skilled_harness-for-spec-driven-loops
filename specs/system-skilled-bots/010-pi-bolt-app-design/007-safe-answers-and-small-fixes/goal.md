---
title: "Goal: Phase 7: safe-answers-and-small-fixes"
description: "The durable directive of phase 7 and the criteria that decide when it is done."
trigger_phrases:
  - "safe answers and small fixes goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/007-safe-answers-and-small-fixes"
    last_updated_at: "2026-12-24T07:03:16Z"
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
# Goal: Phase 7: safe-answers-and-small-fixes

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Make sure the operator gives a yes only on purpose and knows which stored secrets the app cannot hide.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The wait is 350 ms from the frame that showed the send line, and every Enter inside it starts it again. |
| D2 | A short secret is stored with a warning. It is not refused and not matched. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] A test presses Enter every 30 ms for 2 seconds on a drawn send line and no answer is sent.
- [x] A test shows one Enter after 350 ms sends the answer exactly once.
- [x] `bots secret set` with an invented value of 7 characters exits 0, warns on stderr and prints the value nowhere.
- [x] A test scrolls the steps view row by row and finds no empty top row.
- [x] `cargo test` and `cargo clippy --all-targets -- -D warnings` in `.skilled/skills/system-skilled-bots/runtime/bots-tui` and `npx vitest run` in `.skilled/skills/system-skilled-bots/runtime` exit 0 with no failed test.
- [x] `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/010-pi-bolt-app-design/007-safe-answers-and-small-fixes --strict` prints `RESULT: PASSED`, and `rg -c '\| Unmet \|' specs/system-skilled-bots/010-pi-bolt-app-design/007-safe-answers-and-small-fixes/acceptance-criteria.md` prints nothing.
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
| Build | Done | Commits `3f29ab156fd`, `c04d05a58cd` and `68ee255ff2d`. Runtime: 6,108 passed against 6,105, 0 failed, 11 skipped in both. App: 1,670 passed against 1,662, 0 failed, 2 ignored |

### Deviations and findings

| Item | Note |
|------|------|
| The first build trusted the time of the loop | A review found that a slow redraw let the second Enter of a double press send. Keys now get their time when they are read |
<!-- /ANCHOR:log -->
