---
title: "Goal: Phase 11: working-line-input-and-slash"
description: "The durable directive of phase 11 and the criteria that decide when it is done."
trigger_phrases:
  - "working line input and slash goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/011-working-line-input-and-slash"
    last_updated_at: "2026-12-24T07:03:21Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "57c6f503-1298-4312-ac01-34279dc99b96"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 11: working-line-input-and-slash

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Show what the bot does right where the operator types, without moving the page more than needed.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | A line sent during a run is called queued. The app never says that a running bot received it. |
| D2 | A name is shown only when the runtime reports it. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] The approved frames show the running command in the row above the input at 120 by 40 and at 80 by 24.
- [ ] A test types 20 lines and finds an input of 12 rows at 40 rows and of 7 rows at 24 rows.
- [ ] The approved frame after `/` shows at most five commands under the input.
- [ ] A test reads a steps file with an ended tool and growing text and gets the text as the current step.
- [ ] `cargo test` and `cargo clippy --all-targets -- -D warnings` in `.skilled/skills/system-skilled-bots/runtime/bots-tui` and `npx vitest run` in `.skilled/skills/system-skilled-bots/runtime` exit 0 with no failed test.
- [ ] `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/010-pi-bolt-app-design/011-working-line-input-and-slash --strict` prints `RESULT: PASSED`, and `rg -c '\| Unmet \|' specs/system-skilled-bots/010-pi-bolt-app-design/011-working-line-input-and-slash/acceptance-criteria.md` prints nothing.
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
| Build | Pending | Starts after the operator says so |

### Deviations and findings

| Item | Note |
|------|------|
| None | The phase is not started |
<!-- /ANCHOR:log -->
