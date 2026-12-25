---
title: "Goal: Phase 13: whole-screen-check"
description: "The durable directive of phase 13 and the criteria that decide when it is done."
trigger_phrases:
  - "whole screen check goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/013-whole-screen-check"
    last_updated_at: "2026-12-24T07:03:23Z"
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
# Goal: Phase 13: whole-screen-check

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Show whole screens of the real app beside Pi, without a serious fault left, before the work lands.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The reviewer is a fresh Opus run that built nothing of it, as the operator ordered for the mock. |
| D2 | Loops end after 3 rounds at the latest, or at the first round that brings no fewer P0 and P1 findings. |
| D3 | Pictures come from the stand-in with invented bots. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `specs/system-skilled-bots/010-pi-bolt-app-design/013-whole-screen-check/pictures` holds one PNG per state at 120 by 40 and at 80 by 24.
- [x] A fresh Opus review of the final pictures reports 0 open P0 and 0 open P1, in at most 3 rounds. A round whose P0 and P1 count does not fall stops with its findings kept as follow-ups.
- [x] `cargo test` passes with a test each for a held Enter, a double press, a click that slips, a resize on the send line and a switch of bots with an open question.
- [x] The closing summary names the full questionnaire and messages into a running bot as not built.
- [x] `cargo test` and `cargo clippy --all-targets -- -D warnings` in `.skilled/skills/system-skilled-bots/runtime/bots-tui` and `npx vitest run` in `.skilled/skills/system-skilled-bots/runtime` exit 0 with no failed test.
- [x] `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/010-pi-bolt-app-design/013-whole-screen-check --strict` prints `RESULT: PASSED`, and `rg -c '\| Unmet \|' specs/system-skilled-bots/010-pi-bolt-app-design/013-whole-screen-check/acceptance-criteria.md` prints nothing.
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
| Build | Done | Commit `42f8254de55`. Runtime: 6,119 passed against 6,115, 0 failed, 11 skipped in both. App: 1,956 passed against 1,920, 0 failed, 2 ignored |
| First pictures | Done | App gate green, 1,880 passed, 0 failed. Five points seen in the pictures stand in NIGHT-LOOP.md of the state folder |
| Repairs before the commit | Done | App suite 1,910 passed, 1 failed on an old word in tests/pty_smoke.rs, corrected after the run |
| Reviews | Done | P1 count 6, 1 and 0 over three rounds, no P0 |

### Deviations and findings

| Item | Note |
|------|------|
| The hard cases needed no new test | All five stood in the suite already |
<!-- /ANCHOR:log -->
