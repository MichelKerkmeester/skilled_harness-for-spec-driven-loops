---
title: "Goal: Build the four verified hapimatic-core recommendations for Skilled bots"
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
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/026-hapimatic-recs-build"
    last_updated_at: "2026-12-17T08:30:00Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-026-parent"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
# Goal: Build the four verified hapimatic-core recommendations for Skilled bots

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Close the four hapimatic-core gaps that still hold on the bots integration branch, a lost chain step, a fixed retry timer, a missed wrapped search phrase and an unnamed pricing model, each as one small change merged there with every suite green.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | No hapimatic-core code or text is copied. It is AGPL-3.0, so each phase builds the idea alone from the research. |
| D2 | R3 stays out: the cross-run spend window already refuses an unreadable records folder on the integration branch. |
| D3 | Each phase builds in its own worktree off the integration branch and merges into it. 001 merges before 002, since both change `request-drain.ts`. |
| D4 | Each phase adds a test that fails on the integration branch before its change and passes after it, and no existing assertion is weakened. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:binding -->
## 2. BINDING

**Read the child goal before working a phase.** Each is authoritative for its
phase and binds as if written here.

| Phase | Goal document |
|-------|---------------|
| 001-chain-step-loss-notice | `001-chain-step-loss-notice/goal.md` |
| 002-provider-reset-delay | `002-provider-reset-delay/goal.md` |
| 003-chat-search-wrapped-rows | `003-chat-search-wrapped-rows/goal.md` |
| 004-cost-pricing-model | `004-cost-pricing-model/goal.md` |

**Precedence.** Decisions above outrank child detail. Child detail outranks any
summary of it. Name a conflict rather than resolving it silently.

**Stop.** Only the criteria below decide done. An evaluator sees the objective
string, not these files.
<!-- /ANCHOR:binding -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] The HEAD of each worktree `*-r026-001` to `*-r026-004` is an ancestor of HEAD in the `679-bots-claude-code-dark-match` worktree.
- [ ] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run --no-coverage)` reports 0 failed and `npm run typecheck` exits 0 in the `679-bots-claude-code-dark-match` worktree.
- [ ] `cargo test --locked` and `cargo clippy --locked --all-targets -- -D warnings` in `.skilled/skills/system-skilled-bots/runtime/bots-tui` both exit 0 in that worktree.
- [ ] `(cd .skilled/skills/system-deep-loop/runtime && npx vitest run --no-coverage)` reports 0 failed in that worktree.
- [ ] `validate.sh specs/system-skilled-bots/005-bots-refinement-research/026-hapimatic-recs-build --strict --recursive` prints `RESULT: PASSED` on every line.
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
| Packet planned | Done | Four children authored 2026-12-17, `validate.sh --strict --recursive` printed RESULT: PASSED on all five |
| Build | Done | All four phases merged into the integration branch 2026-12-18 (`d6bbd981635`). Gate on that commit: bots vitest 3521 passed 0 failed, bots typecheck exit 0, deep-loop vitest 4581 passed 0 failed, cargo test 1198 passed 0 failed, clippy and fmt exit 0 |

### Deviations and findings

| Item | Note |
|------|------|
| Open ends | 001 deleted 13 lines in `request-drain.ts` against a planned budget of 10 (T012 open). 002 T016 stays open because deep-loop `typecheck:tests` fails on four errors in `fanout-pool.vitest.ts` that predate the build on `main` (ADR-002). The 003 review's one P2 was kept as is (ADR-003). The 002 review's one P2: when output holds two prose reset times and the earlier is already past, the parser returns none and the request keeps the ten-minute floor instead of the later time. Kept, since the fallback is the safe floor |
| 002 evidence | The research's `dispatch.ts:1183` drifted; the child cites `dispatch.ts:1074-1101` and `1409-1410` on the integration branch |
<!-- /ANCHOR:log -->
