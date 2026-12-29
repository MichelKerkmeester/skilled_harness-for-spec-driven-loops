---
title: "Goal: Phase 1: conversation-and-start"
description: "The durable directive for phase 1 and the criteria that decide when it is done."
trigger_phrases:
  - "conversation and start goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/001-conversation-and-start"
    last_updated_at: "2026-12-30T01:00:00Z"
    last_updated_by: "deepseek"
    recent_action: "Authored the phase 1 specification"
    next_safe_action: "Execute the ordered tasks in tasks.md"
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
# Goal: Phase 1: conversation-and-start

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** The conversation and start screens of the bots terminal app wear the shared Pi-Bolt look without showing a fact the app does not hold.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The shared look lands first in phase 001 because phases 002 and 003 build on it. Builders never share a file at the same time. |
| D2 | The closing line uses only outcome, length, step count and clock the app holds. A missing fact is dropped with its separator and never filled. |
| D3 | No screen shows a fact the app does not have. The effort is shown only when the model id carries it as a suffix. Before a run no model is shown. |
| D4 | The safety rules of `scratch/RULES.md` win over a proposal. A question and a permission keep nothing chosen and two steps to answer and are not touched here. |
| D5 | A stop by the operator draws quiet and never red. Red stands on a failed closing line and on failed output lines by the narrow cross and failed count rule. |
| D6 | Every new glyph has an ASCII stand-in and mono keeps the same symbols as colour. Ctrl+T keeps opening the steps view. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `cargo test --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml` exits 0 with no failed test.
- [ ] `cargo clippy --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --all-targets -- -D warnings` exits 0.
- [ ] `rg -c '\| Unmet \|' specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/001-conversation-and-start/acceptance-criteria.md` prints nothing.
- [ ] `rg -n 'Turn took' .skilled/skills/system-skilled-bots/app/tests/golden/chat.txt` prints at least one line.
- [ ] `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/001-conversation-and-start --strict --quiet` prints `RESULT: PASSED`.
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
| Spec packet authored | Done | The five documents of this folder were written on 2026-12-30 |
| Implementation | Pending | The ordered tasks in `tasks.md` wait for a builder |
| App suite | Pending | `cargo test --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml` has not run for this phase |
| Validation | Pending | `validate.sh --strict --quiet` runs after the last edit |
| Shared conversation look | Built in a copy, not reviewed | cargo test --lib 1042 of 1042, 58 tests under tests/ still hold the old look |

### Deviations and findings

| Item | Note |
|------|------|
| Effort on the footer | The proposals show `deepseek-v4.1-flash · high`. The app has no effort field, but the model id a run asked for may carry it as a suffix, as `deepseek-v4.1-flash#high` does (`rateFor` in `backend/lib/run-cost.ts` reads past the same suffix). The footer shows the effort from that suffix and nothing when there is none. |
| Model before a run | The start proposal shows `deepseek-v4.1-flash · high` in the footer while `shop-helper` has no conversation. The footer reads the model only from `state.steps.run.model` at `src/components/footer_keys.rs:1154` and `StatusRow` at `src/model.rs:83` holds no model. On the start screen the right side of the second footer row stays empty and no model is invented. |
| Token export scope | `tests/design_md.rs:508` checks `app/design-system/tokens/tokens.json` against `src/style/sheet.rs`. The parent spec gives `app/design-system/` to phase 004 at `specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/spec.md:88`. Phase 001 updates the token export alone and leaves pages and pictures to phase 004. |
<!-- /ANCHOR:log -->
