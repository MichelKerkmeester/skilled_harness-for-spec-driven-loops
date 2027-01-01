---
title: "Feature Specification: Phase 18: verify-review-cap"
description: "The verify review of a deep loop repeated without end, so the prompt gains a threshold and the runner caps the reviews at two before a pin."
trigger_phrases:
  - "verify review cap"
  - "phase 18 verify review cap"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 18: verify-review-cap

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2027-01-01 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 18 of 18 |
| **Predecessor** | 017-quota-and-stall-recovery |
| **Successor** | None |
| **Handoff Criteria** | The runner refuses a third review and the workflow stops after a second fail |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 18** of the Limit the verify review of a loop to two rounds and to gaps honest work could fall through specification.

**Scope Boundary**: The verify review of the `/deep:loop` command, its runner prompt, its workflow step and the documents that describe a failed review.

**Dependencies**:
- The loop runner `scripts/loop.cjs` and its test suite
- The command assets `deep-loop.yaml` and `deep-loop-presentation.txt`

**Deliverables**:
- A review prompt that judges for an honest worker
- A runner refusal of a third review after two failed reviews
- A workflow that repairs once after a first fail and stops after a second fail
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The verify review of a deep loop repeated without end before any work began. The prompt asked whether a verify would exit nonzero if the work were wrong or missing, with no threshold, so a reviewer could fail any check by imagining a forged file. Nothing counted the reviews, and the Repair line of the Verify Review Failed display said to review again. Later reviews read the earlier answers saved in the packet scratch folder and followed them.

### Purpose
Cap the verify review at two reviews before a pin and give the prompt a threshold that judges an honest worker who stopped early, missed a part or got it wrong.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior

```text
$ node loop.cjs review-prompt --packet packet
# packet/loop-state.jsonl holds two verify_review rows with verdict fail
# runner before this change (HEAD): exit 0 and the prompt prints again
ITEM repair independent=yes|no covers=yes|no fails_on_wrong=yes|no
# runner with this change: exit 1
{"ok":false,"errors":["two verify reviews failed after the latest rebind, so no third review is run. The operator decides: approve the contract with a plain rebind after the real gaps are fixed, or stop"]}
```

The Problem Statement quotes the first block: before this change the runner printed a further prompt with two failed reviews on record, so a third review could run.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add a judging threshold to the review prompt before the answer format
- Refuse a third `review-prompt` when two `verify_review` rows failed after the latest rebind row
- Record every review answer with the review command in the workflow
- Repair once after a first fail in `:auto` and stop after a second fail
- Update the Verify Review Failed display and the documents that describe a failed review

### Out of Scope
- The answer parser and the `verify_review` row shape - the verdict logic is unchanged
- The `rebind --require-review` gate - it still accepts only a passing review of the current contract
- The command router `.skilled/commands/deep/loop.md` - outside the write scope of this change and named in the implementation summary

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs | Modify | Prompt threshold lines and the review limit refusal |
| .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs | Modify | Two new tests for the prompt lines and the limit |
| .skilled/commands/deep/assets/deep-loop.yaml | Modify | Limit rule in step_verify_review and agreeing fail lines |
| .skilled/commands/deep/assets/deep-loop-presentation.txt | Modify | Verify Review Failed display agrees with the limit |
| .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md | Modify | Wrong sentences plus one statement of the limit |
| .skilled/skills/system-deep-loop/deep-loop/README.md | Modify | Fail behavior and troubleshooting row |
| .skilled/skills/system-deep-loop/deep-loop/SKILL.md | Modify | Pin sentence and version bump |
| .skilled/skills/system-deep-loop/deep-loop/references/feature-catalog/features--commands-contract-and-routing.md | Modify | Fail behavior sentences |
| .skilled/skills/system-deep-loop/deep-loop/references/feature-catalog/features--safety-guards.md | Modify | Fail behavior sentences |
| .skilled/skills/system-deep-loop/deep-loop/references/feature-catalog/features--runner-contract-and-recovery.md | Modify | Prompt state-reading sentence |
| .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/command-flow/auto-verify-review-gate.md | Modify | Overview sentence on a failing review |
| .skilled/skills/system-deep-loop/deep-loop/changelog/v1.0.10.0.md | Create | Release notes for the cap |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | `review-prompt` exits 1 with one error when the state log holds two `verify_review` rows with verdict fail after the latest rebind row | One failed row still prints, two refuse, a rebind row after them resets the count and an unavailable row does not count |
| REQ-002 | The review prompt states the honest-worker threshold before the answer format | The printed prompt names the honest worker, the no-only-when rule, the three no-reasons and the ban on the state log and earlier reviews |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-003 | The workflow records every answer and allows at most two reviews before a pin, with one repair and one more review after a first fail in `:auto` | `step_verify_review` carries the limit rule and `on_review_fail` agrees with it |
| REQ-004 | The Verify Review Failed display and every document line that speaks of a failed review agree with the limit | No line tells the lead to run a third review |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` prints `pass 229` and `fail 0`
- **SC-002**: `review-prompt` on a packet with two failed review rows exits 1 with the operator-decision error
- **SC-003**: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh <this packet> --strict --quiet` prints `RESULT: PASSED`
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The loop test suite | A runner change cannot ship unverified | Run the suite through `.skilled/bin/heavy-run` before and after the edit |
| Risk | A reviewer reads earlier answers in the packet scratch folder | Later reviews follow earlier answers instead of judging | The prompt bans the state log and the scratch folder, and the runner caps the count at two |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- None
<!-- /ANCHOR:questions -->

---
