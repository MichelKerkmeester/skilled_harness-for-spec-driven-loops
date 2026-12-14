---
title: "Goal: Bots logic, reliability, security and Skilled integration build"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "bots logic build goal"
  - "packet goal"
  - "durable directive"
  - "goal binding"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/020-bots-logic-build"
    last_updated_at: "2026-12-12T20:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the durable directive and the Loop decision"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-020-parent"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Bots logic, reliability, security and Skilled integration build

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Land all 28 ranked bots fixes of the skilled integration research, each phase built, reviewed clean and merged in wave order.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Loop: graph. Cap: at most 3 rounds. No-progress exit: stop, report every open item and finding as a follow-up in the parent spec.md, and leave unmerged branches in place. |
| D2 | Builds and reviews write only their own worktree, `*-r020-NNN`, never this checkout. Only merge items change this checkout, one at a time. |
| D3 | Operator answers bind: one always-on Linux VM; Claude duet is Claude Code cloud sessions plus scheduled tasks; GPT models only on the GPT provider; no bypass or skip-permission mode; no photographed screens; dark only; old CLI verbs keep their output plus a one-line notice. |
| D4 | Operator-only actions (a VM, a token, a terms acceptance, a secret, any spend) are never loop items; a phase that needs one stubs or skips it and says so. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:binding -->
## 2. BINDING

**Read the child goal before working a phase.** Each is authoritative for its
phase and binds as if written here.

| Phase | Goal document |
|-------|---------------|
| 001-drain-grants-and-review-items | `001-drain-grants-and-review-items/goal.md` |
| 002-listener-credentials | `002-listener-credentials/goal.md` |
| 003-definition-checks | `003-definition-checks/goal.md` |
| 004-runner-signal-handler | `004-runner-signal-handler/goal.md` |
| 005-listener-health-and-retention | `005-listener-health-and-retention/goal.md` |
| 006-skill-proposal-hygiene | `006-skill-proposal-hygiene/goal.md` |
| 007-advisor-routing-and-recipes | `007-advisor-routing-and-recipes/goal.md` |
| 008-skill-pin-references | `008-skill-pin-references/goal.md` |
| 009-author-loop | `009-author-loop/goal.md` |
| 010-cli-contracts-and-status-reads | `010-cli-contracts-and-status-reads/goal.md` |
| 011-schedule-and-queue-guards | `011-schedule-and-queue-guards/goal.md` |
| 012-grants-and-secrets | `012-grants-and-secrets/goal.md` |
| 013-spec-kit-and-git-integration | `013-spec-kit-and-git-integration/goal.md` |
| 014-screen-grants-and-runs | `014-screen-grants-and-runs/goal.md` |

**Precedence.** Decisions above outrank child detail. Child detail outranks any
summary of it. Name a conflict rather than resolving it silently.

**Stop.** Only the criteria below decide done. An evaluator sees the objective
string, not these files.
<!-- /ANCHOR:binding -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs status --packet specs/system-skilled-bots/005-bots-refinement-research/020-bots-logic-build` prints `"stop":"done"`.
- [ ] `npx vitest run --no-coverage` in `.skilled/skills/system-skilled-bots/runtime` prints 0 failed.
- [ ] `cargo test --locked` in `.skilled/skills/system-skilled-bots/runtime/bots-tui` prints no FAILED line, and `cargo clippy --locked --all-targets -- -D warnings` there exits 0.
- [ ] `validate.sh specs/system-skilled-bots/005-bots-refinement-research/020-bots-logic-build --strict` prints `RESULT: PASSED` on every line.
- [ ] `rg -l '\| Unmet \|' specs/system-skilled-bots/005-bots-refinement-research/020-bots-logic-build` prints nothing.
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
| Packet planned | Done | Fourteen phases and the loop graph written 2026-12-12 on `5bd376a5991`; nothing built yet |

### Deviations and findings

| Item | Note |
|------|------|
| Fourteen phases, not two per wave | Each wave mixes unrelated areas and wave 4 needs a design note per item; decision-record.md P001 |
| `gate-019-screen` loop item | 014 builds on the one-screen redesign's layout; decision-record.md P003 |
<!-- /ANCHOR:log -->
