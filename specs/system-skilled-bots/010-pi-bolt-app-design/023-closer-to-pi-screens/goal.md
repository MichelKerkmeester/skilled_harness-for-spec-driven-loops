---
title: "Goal: Closer to Pi screens"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "closer to pi screens goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens"
    last_updated_at: "2026-12-29T23:06:27Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "4e07eca7-2fef-4ba0-87bb-d1c2af08826c"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Closer to Pi screens

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** All seventeen approved screens stand in the real bots terminal app, close to Pi-Bolt, with every safety step of an answer kept.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | `scratch/proposals/` is the design. Where a proposal and a safety rule of `scratch/RULES.md` disagree, the safety rule wins. |
| D2 | A question and a permission open with nothing chosen, and every answer takes two steps: choose, then send. The checks of a permission are not touched. |
| D3 | No screen shows a fact the app does not have. |
| D4 | DeepSeek Flash high writes the specs. Sonnet 5.6 at medium effort builds, with the proposal pictures, texts and notes of its screens. A second Sonnet reviews each package and the lead reads each diff. |
| D5 | Phase 001 lands first, because 002 and 003 stand on its shared look. Builders never share a file at the same time. |
| D6 | A setting changed on screen acts at once and is kept in one small file under the config folder of the user. A start flag, `NO_COLOR` and `BOTS_NO_MOTION` always win over it. |
| D7 | Tabs say Question 1 to Question 8. No new runtime field. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:binding -->
## 2. BINDING

**Read the child goal before working a phase.** Each is authoritative for its
phase and binds as if written here.

| Phase | Goal document |
|-------|---------------|
| 001 | `001-conversation-and-start/goal.md` |
| 002 | `002-questions-and-permissions/goal.md` |
| 003 | `003-lists-and-settings/goal.md` |
| 004 | `004-picture-check-and-docs/goal.md` |

**Precedence.** Decisions above outrank child detail. Child detail outranks any
summary of it. Name a conflict rather than resolving it silently.

**Stop.** Only the criteria below decide done. An evaluator sees the objective
string, not these files.
<!-- /ANCHOR:binding -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `004-picture-check-and-docs/pictures` holds 34 PNG files of the running app, one for each proposal at 120 and at 80 columns, and `review.md` beside it holds no open P0 or P1.
- [ ] `cargo test` and `cargo clippy --all-targets -- -D warnings` in `.skilled/skills/system-skilled-bots/app` exit 0 with no failed test, on macOS and on Linux.
- [ ] `npx vitest run` in `.skilled/skills/system-skilled-bots/backend` exits 0 with no failed test, on macOS and on Linux.
- [ ] `rg -c '\| Unmet \|' specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens -g acceptance-criteria.md` prints nothing.
- [ ] `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens --strict --recursive` prints `RESULT: PASSED`.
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
| Split into four phases | Done | `recommend-level.sh --loc 4000 --files 40 --architectural` printed Level 3 and phase score 40/50 |
| Specs of the four phases | Done | DeepSeek Flash high wrote them, the lead read and amended each |

### Deviations and findings

| Item | Note |
|------|------|
| 002 and 003 share one file | `app/src/keys/mod.rs`. The key actions of 002 land there first, then the first package of 003 starts |
| Effort in the footer | Drawn only from the suffix of the model id, as in `deepseek-v4.1-flash#high` |
| Theme row | Reads `dark` or `mono`. `system` is an old name for dark in the app |
| D6 is the lead's choice | The operator approved a settings screen that changes values. Where they are kept was not said |
<!-- /ANCHOR:log -->
