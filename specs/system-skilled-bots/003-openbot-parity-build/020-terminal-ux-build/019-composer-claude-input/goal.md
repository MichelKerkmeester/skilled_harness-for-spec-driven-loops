---
title: "Goal: Phase 19: composer-claude-input"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "composer claude input goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/019-composer-claude-input"
    last_updated_at: "2026-12-20T15:45:23Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Filled the goal and checked every criterion at fda0db47c39"
    next_safe_action: "Commit the packet and run the sk-git finish"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "4dbbc19f-a526-4e1a-a38c-a9f2c49567f8"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Goal: Phase 19: composer-claude-input

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Draw the bots screen's composer like Claude Code's input, with the bot's name in capitals at the right end of the top rule and an input row that holds only the prompt and the text.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The rule carries the bot's name alone, in capitals, with no queue count beside it |
| D2 | The name is the rule's last field: a rule too narrow for every field drops the stash first and the name last |
| D3 | The footer's `WRITE` mode chip stays. Only the chip in the input row goes |
| D4 | Approved Mockups 1 and 2 keep the old chip. The pairs page names the gap instead of redrawing them |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] The crate gate `014-loop-finish-the-review-redesign/scratch/verify/crate-gate.sh` prints `failed 0` with at least 1,255 passed tests.
- [x] `design/mockups.md` in the bots-tui crate reads `─ ARCHIVE ──` on Mockup 1's composer rule and `❯   Message archive` on the row under it.
- [x] `rg -n "composer_lead|composer_chip|CHIP_MODE" .skilled/skills/system-skilled-bots/runtime/bots-tui` prints nothing.
- [x] `capture.sh --set desktop --no-window` and `capture.sh --set phone --no-window` both exit 0, and `retake.sh` prints `0 older than the last crate commit`.
- [x] `validate.sh 019-composer-claude-input --strict` prints `RESULT: PASSED`.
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
| Crate change | Done | Commit `fda0db47c39`, crate gate `passed 1256 failed 0 test_rc=0` against the 1,255 baseline |
| Frames | Done | `design/mockups.md` lines 96 and 97 read the named rule over the bare row, and `rg` for the removed helpers prints nothing |
| Captures | Done | Desktop exit 0 (129 PNGs), phone exit 0 (16), `retake.sh`: `checked 147 files, 0 older than the last crate commit` |
| Pairs page | Done | Version 3 with a Composer gap row, captured at head `fda0db47c39` |
| Finish | Done | Merged to main and pushed as c59dc3fcb49, worktree 788 removed, decision Q001 recorded |

### Deviations and findings

| Item | Note |
|------|------|
| Phone shot 11 | Its wait `Three merges` matched a frame drawn before the card loaded, so it raced on both binaries. The wait now reads `cache bump.` and passed three of three |
| Parent binding | The parent goal's binding table ends at 013 and its durable slice sits at 3,986 of 4,000 characters, so 014 to 019 carry no row. This child follows that precedent |
<!-- /ANCHOR:log -->
