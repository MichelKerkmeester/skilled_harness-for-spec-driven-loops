---
title: "Goal: Phase 14: loop-finish-the-review-redesign"
description: "The durable directive for the graph loop that finishes the bots terminal screen review redesign, and the criteria that decide when it is done."
trigger_phrases:
  - "finish the review redesign loop goal"
importance_tier: "important"
contextType: "planning"
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 14: loop-finish-the-review-redesign

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Finish the bots terminal screen review redesign built in `013-review-redesign-build` as one graph loop: close the pty harness flake, bring the four mockup frames close to the approved mockups, then run the gate, the review, the difference list, the screenshot retake and the closeout.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Loop: graph. Round cap: at most 5 rounds. No-progress exit: stop, list every open item and finding as a follow-up in the 013 `implementation-summary.md`, and report the stop with its reason. |
| D2 | The fidelity target is `013-review-redesign-build/scratch/mockup-frames.md`, read through the recorded frames in `tests/golden/mockups.txt`. A frame is fixed in the drawing code, never by bending fixture data to hide a code behavior. |
| D3 | Workers are CLI executors only: DeepSeek V4.1 Flash max through cli-opencode and Mistral 5 Flash max through cli-vibe, split so disjoint work runs in parallel in detached checkouts. The review runs as one Opus 5.5 medium dispatch through cli-claude-code. No Agent-tool workers. |
| D4 | The verify review for this contract runs through cli-opencode with `opencode-go/deepseek-v4.1-flash#max`. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs status --packet specs/system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/014-loop-finish-the-review-redesign` prints `"stop":"done"`.
- [ ] `bash specs/system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/014-loop-finish-the-review-redesign/scratch/verify/crate-gate.sh` exits 0.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:log -->
## 4. LOG

Everything below is VOLATILE. It is not part of the directive and is expected to grow.

### Progress

| Item | State | Evidence |
|------|-------|----------|
| Loop drafted | Done | `loop.md` with seven fidelity items, the harness fix and the five finishing items |

### Deviations and findings

| Item | Note |
|------|------|
| Overnight autonomy, 2026-12-19 22:40 | The operator granted full autonomy until they say they are back: take the recommended option at every decision and record it here, never stop on a question, keep a close monitor on every worker. |
<!-- /ANCHOR:log -->
