---
title: "Goal: Step search and depth"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "packet goal"
  - "durable directive"
  - "completion criteria"
  - "goal binding"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/008-live-run-view/007-step-search-and-depth"
    last_updated_at: "2026-12-22T22:07:39Z"
    last_updated_by: "claude-code"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "goal-authoring-2026-12-22"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
# Goal: Step search and depth

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Let the operator find any step, take its text away and see what Codex changed.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Diffs exist only for Codex runs with their own worktree and each starts with `# all changes so far`. |
| D2 | The diff reads nothing outside the run tree and runs no program that the repository config names. |
| D3 | No new contract field, verb, crate or npm package is added. |
| D4 | Search covers only the steps the app still holds. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `npm test -- tests/run-steps-diff.vitest.ts` in `system-skilled-bots/runtime` passes four tests.
- [ ] Tests show that no stored secret reaches `events.jsonl` through a diff and that a link, outside, ignored, binary or over 1 MB file gives its path only.
- [ ] The `live_find_` tests pass for `Ctrl+F`, `Enter`, `n`, `N`, `Esc` and `no match`.
- [ ] The `live_copy_` and `live_label_` tests pass for copying a whole step with `c` and for the label on folded and open steps.
- [ ] `cargo test --locked` for `bots-tui` and `npm test` in `system-skilled-bots/runtime` exit 0 with 0 failed tests.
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
| Phase work | Done | No row of `acceptance-criteria.md` is open and the last gate of 2026-12-23 is green |

### Deviations and findings

| Item | Note |
|------|------|
| None so far | No deviation is recorded at the time the goal was written |
<!-- /ANCHOR:log -->
