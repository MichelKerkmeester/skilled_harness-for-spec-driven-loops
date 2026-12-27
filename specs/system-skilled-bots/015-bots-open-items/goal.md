---
title: "Goal: Bots open items"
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
    packet_pointer: "system-skilled-bots/015-bots-open-items"
    last_updated_at: "2026-12-27T06:30:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Closed the packet after both suites passed"
    next_safe_action: "None"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "goal-015-015"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Goal: Bots open items

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Nothing that can be done without a live run stays open in the bots packets, and the operator can decide on the rest.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | No live factory run, no paid model run and no release of the app. Each waits for its own yes. |
| D2 | The two plans are written in 005 and 006 and built in 008 and 009. |
| D3 | An open box is ticked only with a proof that somebody opened. |
| D4 | Workers are `opencode-go/muse-ember-1.1#max` through OpenCode, one per work order and all at once. Each builds in its own copy, a second run reviews it and the lead lands it on `main` in this folder. Nothing is pushed without a yes. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:binding -->
## 2. BINDING

**Read the child goal before working a phase.** Each is authoritative for its
phase and binds as if written here.

| Phase | Goal document |
|-------|---------------|
| 001-secret-over-lines | `001-secret-over-lines/goal.md` |
| 002-design-bot-guard | `002-design-bot-guard/goal.md` |
| 003-small-app-findings | `003-small-app-findings/goal.md` |
| 004-old-open-boxes | `004-old-open-boxes/goal.md` |
| 005-plan-many-questions | `005-plan-many-questions/goal.md` |
| 006-plan-message-to-running-bot | `006-plan-message-to-running-bot/goal.md` |
| 007-loop-build-and-landing | `007-loop-build-and-landing/goal.md` |
| 008-build-many-questions | `008-build-many-questions/goal.md` |
| 009-build-message-to-running-bot | `009-build-message-to-running-bot/goal.md` |

**Precedence.** Decisions above outrank child detail. Child detail outranks any
summary of it. Name a conflict rather than resolving it silently.

**Stop.** Only the criteria below decide done. An evaluator sees the objective
string, not these files.
<!-- /ANCHOR:binding -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `loop.cjs status --packet specs/system-skilled-bots/015-bots-open-items/007-loop-build-and-landing` prints `"stop":"done"`. Evidence: `007-loop-build-and-landing/scratch/loop-status.txt`, 18 of 18 steps on 2026-12-27.
- [x] `npx vitest run tests/dispatch.vitest.ts tests/factory-parity-rule.vitest.ts` in the bots runtime exits 0 with the cases for a broken secret and an unchanged file. Evidence: both files passed inside the whole Mac suite on commit 815baa40888, `014-bots-server-hosting/009-loop-build-and-landing/scratch/final-batch.txt`.
- [x] `cargo test --test small_findings` in the terminal app passes six tests. Evidence: the six tests pass on commit 815baa40888, with a seventh for the cap on a cut thought.
- [x] `boxes.md` in 004-old-open-boxes has a verdict for 252 boxes. Evidence: the loop step `land-boxes` is verified, it checks the table against the boxes.
- [x] `plan-questions.md` and `plan-steering.md` exist, and a second worker counted no P0 and no P1 in them. Evidence: both files exist, and `review-questions` and `review-steering` are verified in the loop with 0 P0 and 0 P1.
- [x] The steps `suite-mac` and `suite-linux` in the loop of packet 014 are verified after the last landing of this packet. Evidence: both are verified on commit 122a3a5cd23, `014-bots-server-hosting/009-loop-build-and-landing/scratch/loop-status.txt`.
- [x] `validate.sh specs/system-skilled-bots/015-bots-open-items --recursive --strict` prints `RESULT: PASSED` on each line. Evidence: `RESULT: PASSED` for the packet and its nine phases on 2026-12-27.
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
| Approval of the build | Done | The operator approved the build of all open bots work on 2026-12-26 |
| Build | Done | All six work orders landed, the last is app on 2026-12-27 |
| Goals and checker | Done | 18 goals pass check-goal.cjs, node --test on check-item.test.cjs passes 14 of 14 |
| Loop | Done | 18 of 18 steps verified, `007-loop-build-and-landing/scratch/loop-status.txt` |
| Final batch on 815baa40888 | Passed | Mac 6563, Linux 6547 and the terminal app 2001 passed, 0 failed. The loop steps `suite-mac` and `suite-linux` of packet 014 wait for the operator, because their pinned checks do not fit this Mac |
| Phase 009 | Closed with a waiver | CHK-002 is not met and stays open. The operator chose "Yes, close with a waiver (Recommended)" on 2026-12-27 |
| Both suites on 122a3a5cd23 | Passed | The last open criterion is met, the packet is closed. CHK-002 of phase 009 stays open under its waiver |

### Deviations and findings

| Item | Note |
|------|------|
| None yet | Nothing differs from the directive |
<!-- /ANCHOR:log -->
