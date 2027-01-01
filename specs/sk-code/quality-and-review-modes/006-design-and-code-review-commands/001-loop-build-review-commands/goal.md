---
title: "Goal: Loop, build the review commands"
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
    packet_pointer: "sk-code/quality-and-review-modes/006-design-and-code-review-commands/001-loop-build-review-commands"
    last_updated_at: "2027-01-01T18:28:26Z"
    last_updated_by: "mistral-vibe"
    recent_action: "Authored the durable directive"
    next_safe_action: "Review and pin the loop contract"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "goal-001-review-commands-loop"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
# Goal: Loop, build the review commands

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** One loop builds the /review command family with /review:design and /review:code and proves both with a real trial, with or without a spec folder.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Loop: graph. Round cap: at most 12 rounds. No-progress exit: one item that failed 3 times stops the loop, and the lead reports the open items with their last output. |
| D2 | The loop is written now and not started. The operator starts it with /deep:loop, and no work row exists before that. |
| D3 | Each verify is one command that fails today and passes only when its item is done. It uses a checker that exists in the repository or a plain test, rg, python3, node or git command. No new checker script is written. |
| D4 | The executor of each building item is cli-mistral-vibe mistral-5-flash#high. The lead runs the trial item, because the commands run in a real runtime, and the lead lands. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs status --packet specs/sk-code/quality-and-review-modes/006-design-and-code-review-commands/001-loop-build-review-commands` prints `"stop":"done"`.
- [ ] `test -f .skilled/commands/review/design.md && test -f .skilled/commands/review/code.md && test -f .skilled/agents/review-design.md` exits 0.
- [ ] `test -s specs/sk-code/quality-and-review-modes/006-design-and-code-review-commands/001-loop-build-review-commands/scratch/trial-record.md && rg -q '^PASS design with-folder' specs/sk-code/quality-and-review-modes/006-design-and-code-review-commands/001-loop-build-review-commands/scratch/trial-record.md && rg -q '^PASS design no-folder' specs/sk-code/quality-and-review-modes/006-design-and-code-review-commands/001-loop-build-review-commands/scratch/trial-record.md && rg -q '^PASS code with-folder' specs/sk-code/quality-and-review-modes/006-design-and-code-review-commands/001-loop-build-review-commands/scratch/trial-record.md && rg -q '^PASS code no-folder' specs/sk-code/quality-and-review-modes/006-design-and-code-review-commands/001-loop-build-review-commands/scratch/trial-record.md` exits 0.
- [ ] `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/sk-code/quality-and-review-modes/006-design-and-code-review-commands --recursive --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:log -->
## 4. LOG

Everything below is VOLATILE. It is not part of the directive, it is not copied
into the objective, and it is expected to grow. Progress, evidence, deviations
and findings belong here.

### Words of the operator, 2027-01-01

- "we want to make a review-design agent in skilled and a command that can trigger it. Should work with and without spec folder ideally. Same for normal review agent. Maybe new command family. It uses sk code frontend and check other related skills based on repo or asks for it. Like checking figma with subagent etc"
- "commands and agents need perfect sk doc sk create command and sk create agent alignment"
- "And root readme and other related surfaces need updating"
- "End with local alignment at very end"
- Decisions the same day: a new command family /review with /review:design and /review:code. A new loop in this packet, at most 12 rounds. It is written now and not started.

### Progress

| Item | State | Evidence |
|------|-------|----------|
| Loop contract | Drafted | goal.md and loop.md stand in this packet. No work row exists. |
| Verify repair | In progress | The verifies and their evidence bars stand in loop.md, their sources in scratch/verify-src. |

### Deviations and findings

| Item | Note |
|------|------|
| Open question | Whether /review collides with a built-in command of a runtime is open, not a fact. |
| Open question | Whether the normal review agent needs changes beyond naming the shared contract for use without a spec folder is open, not a fact. |
| Verify baseline | All eight verifies in loop.md ran on 2027-01-01 and exit nonzero today. |
<!-- /ANCHOR:log -->
