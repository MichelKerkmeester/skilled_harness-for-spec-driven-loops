---
title: "Goal: Software factory loop bots"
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
    packet_pointer: "system-skilled-bots/007-software-factory"
    last_updated_at: "2026-12-22T21:20:00Z"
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
# Goal: Software factory loop bots

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Build ready-made loop bots that take a ticket or a failing check to a reviewed pull request with the Skilled skills, fit a repository through a few settings and are proven in code and tests before any runs live.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Code, tests and research only. No bot, loop or paid run starts until the operator says so, the runs approved in Q033 included. |
| D2 | Live tasks stay open and marked as waiting. They never hold up later code, which is proven with tests, stubs and made-up data. |
| D3 | The GitHub App, first repository and Figma file wait for live work. |
| D4 | Tested work goes to main through `sk-git`. A release, a tag or a paid run needs a new yes. |
| D5 | The plan and the pull request are the default stop points. No bot merges, pushes to the base branch or pushes with force. |
| D6 | Keys and tokens live in the login keychain, never in a file. Bot starts are locked by default and a factory bot never gets web search or extra tools. |
| D9 | Design and code come before test cycles. A worker runs only its own test file once, a reviewer reads, and the full suites run once before the merge or the last commit. |
| D10 | Eight bots replace 17 recipes. `project-manager` proposes only. Builders follow their repository's `sk-code`. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:binding -->
## 2. BINDING

**Read the child goal before working a phase.** Each is authoritative for its
phase and binds as if written here.

| Phase | Goal document |
|-------|---------------|
| 001 | `001-research-software-factory-loop-bots/goal.md` |
| 002 | `002-factory-live-probe/goal.md` |
| 003 | `003-repo-profile-and-publisher/goal.md` |
| 004 | `004-feeder-and-ticket-trackers/goal.md` |
| 005 | `005-ticket-review-upkeep-bots/goal.md` |
| 006 | `006-fixer-and-review-rotation/goal.md` |
| 007 | `007-recipes-and-repository-fit/goal.md` |
| 008 | `008-design-parity-bot/goal.md` |
| 009 | `009-sk-code-alignment-bot/goal.md` |
| 010 | `010-builder-rules-and-gate/goal.md` |
| 011 | `011-design-check-components/goal.md` |
| 012 | `012-design-check-review/goal.md` |
| 013 | `013-code-review-bot/goal.md` |
| 014 | `014-fix-bot/goal.md` |
| 015 | `015-upkeep-bot/goal.md` |
| 016 | `016-deep-loop-and-follow-ups/goal.md` |
| 017 | `017-project-manager-bot/goal.md` |
| 018 | `018-docs-and-upgrade-path/goal.md` |

**Precedence.** Decisions above outrank child detail. Child detail outranks any
summary of it. Name a conflict rather than resolving it silently.

**Stop.** Only the criteria below decide done. An evaluator sees the objective
string, not these files.
<!-- /ANCHOR:binding -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] In phases 003 to 009 every code, test and document task is checked and every open task is a live task marked as waiting.
- [x] `npm run typecheck` and `npm test` in `system-skilled-bots/runtime` and `system-deep-loop/runtime` exit 0 with 0 failed tests.
- [x] `npx vitest run tests/factory-` in `system-skilled-bots/runtime` exits 0 with no skipped case.
- [x] `recipe-instantiate.cjs --check` prints `PASS` for each of the six factory recipes.
- [ ] After phase 018 that check prints eight `PASS` lines.
- [x] `validate.sh --strict` prints `RESULT: PASSED` for this packet and each of its 9 phases. A phase with a waiting live task is not marked Complete.
- [x] `scratch/skill-fit/` holds the study reports and `decision-record.md` names what the plan took from them.
- [ ] `git status --porcelain` in worktree 792 is empty and no commit was pushed without a yes from the operator.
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
| Phases 001 and 002 | Done | `spec.md` phase map reads Complete |
| Phases 003 to 009, code and tests | Not complete | `spec.md` phase map reads Pending for each |
| Criteria 2 to 6 | Met on 2026-12-25 | On merge `c4ace491080`: bots runtime 6,119 passed and deep-loop runtime 4,310 passed, 0 failed, typecheck exit 0 in both. Factory tests: 1,812 passed, none skipped. The recipe check prints `PASS` for all six. All ten folders print `RESULT: PASSED` |
| Criteria 1 and 7 | Open | A few open rows are not live tasks, such as T033 of phases 003 and 004, and the worktree check waits for the landing |
| Live tasks of phases 003 to 009 | Waiting | Q035 of `decision-record.md` and the reading of the lead below it |
| Plan of phases 010 to 018 | Written | commit 5148110bc3b, all 19 folders print RESULT: PASSED |
| Level 3 of phases 010 to 018 | Done, not built | Q049 and Q050. Each folder prints `RESULT: PASSED`. Building waits for a yes of the operator |

### Deviations and findings

| Item | Note |
|------|------|
| Amendment of 2026-12-31 | Phases 010 to 018, D10 and the criterion on eight bots were added on the word of the operator: "Create or update phases with this plan we made". The operator chose this packet for them. |
| D4 | Changed on 2026-12-31. The operator answered "Yes, update D4 (Recommended)". Before, it kept all commits in worktree 792 and asked before each push. |
| D7 and D8 left the table | Both held only for the night of 2026-12-22 and ended by their own words on 2026-12-23. The target time of D9 ended too. Git keeps the text. |
| D9 | Added on 2026-12-22 at 23:15. Operator: "Maybe we should be less reliant on test runs and focus on design implementation, code implementation above test cycles. I need all to be done ideally by 05:00 or 07:00". |
| Child goals | Each of the nine phase folders now holds a `goal.md`. They were written after this goal. |
| Handoff criteria in `spec.md` | Several rows of the phase map ask for a live proof. Q035 came later, so those proofs wait and the next phase may still build its code. |
| End of this goal | The criteria close the code half. The packet stays open while live tasks wait. |
<!-- /ANCHOR:log -->
