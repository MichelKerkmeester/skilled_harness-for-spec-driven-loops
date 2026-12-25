---
title: "Goal: Phase 14: bots-list-over-lower-part"
description: "The durable directive of phase 14 and the criteria that decide when it is done."
trigger_phrases:
  - "bots list over lower part goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/014-bots-list-over-lower-part"
    last_updated_at: "2026-12-25T09:00:00Z"
    last_updated_by: "claude-code"
    recent_action: "Closed phase 014, the list stands over the lower part of the page"
    next_safe_action: "Build the six findings of phase 015"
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
# Goal: Phase 14: bots-list-over-lower-part

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Open the bots list over the lower part of the page, so the conversation stays in view while another bot is picked.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The list is as tall as its content and stands directly above the footer, as in the mock. |
| D2 | The page keeps at least three rows or none. |
| D3 | While the list is open it holds the keys, the pointer and the wheel. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `cargo test --test full_page` passes with a test for the place, the clicks and the way back at 120 by 40 and 80 by 24.
- [x] `cargo test --test full_page` passes with a test for the first size at which the list takes the whole terminal.
- [x] `specs/system-skilled-bots/010-pi-bolt-app-design/014-bots-list-over-lower-part/pictures` holds 12 PNG files of the running app at 120 by 40, 80 by 24 and 80 by 16.
- [x] `cargo test` and `cargo clippy --all-targets -- -D warnings` in `.skilled/skills/system-skilled-bots/runtime/bots-tui` and `npx vitest run` in `.skilled/skills/system-skilled-bots/runtime` exit 0 with no failed test.
- [x] `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/010-pi-bolt-app-design/014-bots-list-over-lower-part --strict` prints `RESULT: PASSED`, and `rg -c '\| Unmet \|' specs/system-skilled-bots/010-pi-bolt-app-design/014-bots-list-over-lower-part/acceptance-criteria.md` prints nothing.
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
| Asked for | Done | Operator, 2026-12-25: "Yes" to the question which small findings to build, the bots list first |
| Build | Done | Commits `154fe3bf799` and `dd313d74561`. Runtime: 6,119 passed, the same as before, 0 failed, 11 skipped. App: 1,958 passed against 1,956, 0 failed, 2 ignored |

### Deviations and findings

| Item | Note |
|------|------|
| Linux failed on 24 frames | CI run 51734913376 stopped at the chat frames, which name `Option+N`. The repair is part of this phase |
| Three commits beside this phase | The model Vibe picks by itself, two section numbers and the stored skill graph were repaired on the same branch. They belong to other skills |
<!-- /ANCHOR:log -->
