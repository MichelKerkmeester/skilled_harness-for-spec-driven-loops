---
title: "Tasks: Phase 18: verify-review-cap"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "verify review cap tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 18: verify-review-cap

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Read the runner, its tests and the command assets (`.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs`). Verify: `rg -c "function buildReviewPrompt" .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` prints 1.
- [x] T002 Run the suite before the first edit (`.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs`). Verify: `.skilled/bin/heavy-run run -- node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` prints `pass 227` and `fail 0`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Add the honest-worker threshold lines before the answer format (`.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs`). Verify: `node --test --test-name-pattern="honest-worker" .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` prints `pass 1` and `fail 0`.
- [x] T004 Refuse a third review-prompt after two failed reviews since the latest rebind (`.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs`). Verify: `node --test --test-name-pattern="refuses a third review" .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` prints `pass 1` and `fail 0`.
- [x] T005 Add the two new tests (`.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs`). Verify: `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` prints `tests 229` and `fail 0`.
- [x] T006 Add the limit rule to step_verify_review and make on_review_fail agree (`.skilled/commands/deep/assets/deep-loop.yaml`). Verify: `node --test --test-name-pattern="workflow" .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` prints `fail 0`.
- [x] T007 Make the Verify Review Failed display agree with the limit (`.skilled/commands/deep/assets/deep-loop-presentation.txt`). Verify: `rg -c "at most two reviews before a pin" .skilled/commands/deep/assets/deep-loop-presentation.txt` prints 1.
- [x] T008 Fix the sentences the change makes wrong in the contract, README, SKILL, feature catalog and playbook (`.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md`). Verify: `rg -c "at most two reviews before a pin" .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` prints 1.
- [x] T009 Bump the version to 1.0.10.0 with the changelog and the hub bump (`.skilled/skills/system-deep-loop/deep-loop/changelog/v1.0.10.0.md`). Verify: `rg -c "^version: 1.0.10.0" .skilled/skills/system-deep-loop/deep-loop/SKILL.md` prints 1.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T010 Run the full suite through heavy-run (`.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs`). Verify: `.skilled/bin/heavy-run run -- node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` prints `pass 229` and `fail 0`.
- [x] T011 Run validate_document.py on each edited reference, the README and the changelog (`.skilled/skills/sk-doc/shared/scripts/validate_document.py`). Verify: the run prints no new warning for each file.
- [x] T012 Run the router and mirror checks for the changed command (`.skilled/commands/deep/loop.md`). Verify: `node .skilled/skills/system-spec-kit/runtime/cli/codex/generate-command-routers.cjs --check` prints `path-drift=0 shape-drift=0` and `node .skilled/skills/system-spec-kit/runtime/cli/vibe/sync-prompts-vibe.cjs --check` prints `PASS`.
- [x] T013 Run the spec validator on this packet (`specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/018-verify-review-cap`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/018-verify-review-cap --strict --quiet` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:phase-4 -->
## Phase 4: Follow-up repair

- [x] T014 Align the command router with the auto_fail_rule and remove the vague repair condition (`.skilled/commands/deep/loop.md`). Verify: `rg -n 'situation allows' .skilled/commands/deep .skilled/skills/system-deep-loop` prints nothing.
<!-- /ANCHOR:phase-4 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---
