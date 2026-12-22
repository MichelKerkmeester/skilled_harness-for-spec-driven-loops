---
title: "Goal: Omega recommendations build for system-skilled-bots"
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
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/024-omega-recs-build"
    last_updated_at: "2026-12-21T23:10:00Z"
    last_updated_by: "open-ends-closeout"
    recent_action: "Closed the parent on the final suites and recursive validation"
    next_safe_action: "Run nothing: every phase is Complete"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-024-parent"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Goal: Omega recommendations build for system-skilled-bots

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Build every surviving Omega recommendation for system-skilled-bots through this loop until each child is merged, reviewed clean and the whole suite passes.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Loop: graph. Cap: at most 3 rounds. No-progress exit: stop, report every open item and finding as a follow-up in the parent spec.md, and leave unmerged branches in place. |
| D2 | Build and review items write only their own worktree `*-r024-NNN`, never this checkout. Only the coordinator's merge items change this checkout. |
| D3 | A child that builds beside a Draft child of 020, 022 or the deep-loop track starts only after that child's merge, through a gate item. |
| D4 | Builders are opus-medium and the screen child is opus-high. Reviewers are opus-high. Every builder uses fakes only: no paid API, no real credential, no real message and no real host. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:binding -->
## 2. BINDING

**Read the child goal before working a phase.** Each is authoritative for its
phase and binds as if written here.

| Phase | Goal document |
|-------|---------------|
| 001-pr-pushed-status-line | `001-pr-pushed-status-line/goal.md` |
| 002-retry-after-ceiling | `002-retry-after-ceiling/goal.md` |
| 003-memory-proposal-sightings | `003-memory-proposal-sightings/goal.md` |
| 004-recipe-smoke-and-acceptance | `004-recipe-smoke-and-acceptance/goal.md` |
| 005-seatbelt-nesting-spike | `005-seatbelt-nesting-spike/goal.md` |
| 006-tool-result-scan | `006-tool-result-scan/goal.md` |
| 007-withdrawn-and-success-line | `007-withdrawn-and-success-line/goal.md` |
| 008-run-end-time-and-output-ceiling | `008-run-end-time-and-output-ceiling/goal.md` |
| 009-bot-readiness-report | `009-bot-readiness-report/goal.md` |
| 010-cross-run-spend-window | `010-cross-run-spend-window/goal.md` |
| 011-eval-labels-and-doc-markers | `011-eval-labels-and-doc-markers/goal.md` |
| 012-regression-fixture-candidates | `012-regression-fixture-candidates/goal.md` |

**Precedence.** Decisions above outrank child detail. Child detail outranks any
summary of it. Name a conflict rather than resolving it silently.

**Stop.** Only the criteria below decide done. An evaluator sees the objective
string, not these files.
<!-- /ANCHOR:binding -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] The last row of each of the 43 items of `loop.md` in `loop-state.jsonl` reads `verified`.
- [x] The verified `merge-001` to `merge-012` rows of `loop-state.jsonl` each record the ancestor check of their build worktree with exit 0.
- [x] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run --no-coverage)` reports 0 failed.
- [x] `cargo test --locked` and `cargo clippy --locked --all-targets -- -D warnings` in `.skilled/skills/system-skilled-bots/runtime/bots-tui` both exit 0.
- [x] `validate.sh specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build --strict --recursive` prints `RESULT: PASSED` on every line.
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
| Packet planned | Done | Twelve children and `loop.md` written 2026-12-13 |
| Loop | Done | All 43 items of `loop.md` read `verified` in their last `loop-state.jsonl` row |
| Parent closed | Done | Twelve children read Complete. 2026-12-21 on `82630f56658` plus the closeout edits: bots suite 3,558 passed, 10 skipped, 0 failed, typecheck exit 0, crate 1,258 passed, 0 failed, 1 ignored, clippy with `--all-targets -D warnings` exit 0. The recursive strict run prints 13 `RESULT: PASSED` lines and no `FAILED` |

### Deviations and findings

| Item | Note |
|------|------|
| Criteria 2 and 3 no longer name live worktrees | The build worktrees and worktree 679 were removed after the merge. The ancestor checks were recorded while they existed, and the suite runs on the current tree. |
| Criterion 1 reads the state file directly | It asked for `"stop":"done"` from the runner. `loop.cjs status` accepts this state file only in worktree 679, which was removed after the merge. It prints `loop-state.jsonl is bound to a different packet or worktree` everywhere else, and `rebind` needs the operator's approval, so it was not run. |
| Ranks 1 and 2 | Amended into 022/010 by the coordinator instead of a child here (decision record D003) |
<!-- /ANCHOR:log -->
