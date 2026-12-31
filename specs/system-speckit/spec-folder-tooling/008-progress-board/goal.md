---
title: "Goal: Optional progress board for deep loops and nested goals"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "progress board goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-speckit/spec-folder-tooling/008-progress-board"
    last_updated_at: "2026-12-30T21:30:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Three of 14 loop items verified, generator nearly done in the clone"
    next_safe_action: "Go on with loop.cjs status in phase 008, no questions until 2026-12-31 06:00"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "board-goal-parent"
      parent_session_id: null
    completion_pct: 12
    open_questions: []
    answered_questions: []
---
# Goal: Optional progress board for deep loops and nested goals

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Any deep loop and any parent goal with child goals can have a progress board that is built from its records, after the operator said yes once.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | One generator and one rule file serve every command and skill. |
| D2 | No board exists without a stored yes, and the stored answer is never asked again. |
| D3 | An item is Done only when its record says so. An unreadable state is unknown. |
| D4 | One page with four tabs, and one local file per tab in the root of the specs folder. |
| D5 | A failing board never stops or fails a loop. |
| D6 | Notes and local pages stay out of git unless the operator says otherwise. |
| D7 | The page, its generator and its rule file live in a new mode `sk-design-loop-artifact` of `sk-design`. The spec kit, the deep loop, the goal skill and their commands connect to it. |
| D8 | The mode carries a mini design system with its own `DESIGN.md`. An AI makes and updates a board with short notes and commands, without reading or writing the page, so it costs few tokens. |
| D9 | Version Q is the page. The operator approved it on 2026-12-30 and it is frozen in `001-plan-and-page-design/scratch/design/q/template.html`. |
| D10 | The mode follows the skill, feature catalog and testing playbook standards of `sk-doc` in full, with its own catalog, playbook and router. The hub catalog, playbook and routing name it too. |
| D11 | Mistral 5 Flash at max or high through Vibe builds. Astra medium reviews the state reader and the link to the loop runner. |
| D12 | The build runs as the deep loop in phase 008 with at most 3 rounds. Commits are allowed, a push needs a yes. |
| D13 | Until 2026-12-31 06:00 the build goes on without questions, also after a session handover. The lead takes the recommended choice and notes it in the log. A push, a join to main and anything that cannot be undone or reaches outside the worktree waits for the operator. |
| D14 | The build stays small and quick: efficient architecture, no over-engineering, no slow test bloat. A review finding gets code only when normal use can hit it, and findings with one cause share one rule and one case. Pinned checks and the states of real packets stay whole. |
| D15 | Astra runs only when a pinned check needs it, once for all parts together. Mistral reviews between repairs. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:binding -->
## 2. BINDING

**Read the child goal before working a phase.** Each is authoritative for its
phase and binds as if written here.

| Phase | Goal document |
|-------|---------------|
| 001-plan-and-page-design | `001-plan-and-page-design/goal.md` |
| 002-mode-and-design-system | `002-mode-and-design-system/goal.md` |
| 003-generator | `003-generator/goal.md` |
| 004-loop-connection | `004-loop-connection/goal.md` |
| 005-commands-and-skills | `005-commands-and-skills/goal.md` |
| 006-catalog-playbook-routing | `006-catalog-playbook-routing/goal.md` |
| 007-proof | `007-proof/goal.md` |
| 008-loop-board-build | `008-loop-board-build/goal.md` |

**Precedence.** Decisions above outrank child detail. Child detail outranks any
summary of it. Name a conflict rather than resolving it silently.

**Stop.** Only the criteria below decide done. An evaluator sees the objective
string, not these files.
<!-- /ANCHOR:binding -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `node --test .skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/board.test.cjs` exits 0.
- [x] `loop.cjs status` on `008-loop-board-build` prints `"stop":"done"`.
- [ ] Every acceptance row of every phase is Met with evidence.
- [x] A real loop of three items ends with three items under Done on its board, with no build started by hand.
- [x] The `sk-doc` validators for skills, catalogs, playbooks and hub routing exit 0 on the mode and its hub.
- [x] The existing loop, goal and command suites match their counts from before the build.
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
| Plan | Done | The operator said yes on 2026-12-30 |
| Page design | Done | The operator said "Yes, freeze Q" on 2026-12-30 |
| Structure | Done | The operator asked for a "multi ohased parent with nested goals and deep:loop" on 2026-12-30 |
| Build | Done | 14 of 14 loop items verified, `loop.cjs status` prints `"stop":"done"`. The code stands in `6d280357935` |
| Proof | One row open | 2,150 tests, 20 pictures, eleven conversations and a real loop pass. AC-018 waits for the operator |

### Deviations and findings

| Item | Note |
|------|------|
| `phases.json` | No packet in this repository has one, so the phase folders are the main source |
| Completion script | It reports gaps on closed packets, so the board reads the closing records itself |
| Night of 2026-12-30 | The operator: "continue autonomously persisted post in session handover dont wait for me to answer questions, continue as recommended always and push things back to do need human decisions untill i wake up at 06:00" |
| Operator, 2026-12-30 evening | "Yes, repair and pin" for the outside checks of the generator. Done in `578188b3466`. The contract now says that `todo` leaves out open items ("Correct the contract") |
| Operator, 2026-12-30 evening | "Yes, when all 14 pass" for the push of the branch and the join to main. If one item fails, nothing is pushed |
| Operator, 2026-12-31 | "Yes to both". The loop gets one line that skips the first check of `review-generator`, because the lead wrote the review file before the item started. The kanban shows the date of a card on its own line, in the page and in the approved template, because Mistral judged the hanging dot as a fault |
| Waits for the operator | AC-018 says that a small model opens `SKILL.md` only. It also read `ROUTER.md` and the rule file with the question, because `SKILL.md` points there. Advice: change the words of the row to "opens no design file and no page part" |
| Waits for the operator | The three criteria in the goal of phase 008 are met, but that file is pinned, so ticking them needs a yes and a new pin. Advice: yes |
<!-- /ANCHOR:log -->

