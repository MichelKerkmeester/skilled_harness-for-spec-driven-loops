---
title: "Tasks: Detached loop runs: a deep loop led by a process of its own that goes on after a session handover"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "detached loop runs tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Detached loop runs: a deep loop led by a process of its own that goes on after a session handover

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. When `spec.md` declares a Watch Set, a `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at, plus `:<digest12>` copied from the `expected_digest` detail EVIDENCE_STATE_FINGERPRINT prints with `--digests`.

Every task stays unticked until its Verify has run and printed what the line names. Nothing below is proven yet.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Read the contract and confirm the fixed names, flags, files and exit codes. Verify: `grep -n 'Exit codes' .skilled/skills/system-deep-loop/deep-loop/references/detached-runs.md` prints the line `0 done, 1 refused, 2 wrong use`.
- [x] T002 Confirm the start time rule (`runtime/lib/deep-loop/loop-lock.ts`). Verify: `grep -n 'processStartToken' .skilled/skills/system-deep-loop/runtime/lib/deep-loop/loop-lock.ts` prints the function.
- [x] T003 Confirm the versions before the bump. Verify: `grep -n 'version' .skilled/skills/system-deep-loop/deep-loop/SKILL.md` prints `1.0.1.0`, and the same grep on `.skilled/skills/system-deep-loop/SKILL.md` prints `2.3.18.0`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

**Part 1: scripts and tests**

- [x] T010 [P] Create the CLI with `start`, `status`, `stop` and `note-line` (`.skilled/skills/system-deep-loop/deep-loop/scripts/detached.cjs`). Verify: `node .skilled/skills/system-deep-loop/deep-loop/scripts/detached.cjs status --packet <dir>` exits 0 and prints JSON on standard output.
- [x] T011 [P] Create the driver that leads the loop in wakes (`.skilled/skills/system-deep-loop/deep-loop/scripts/detached-driver.cjs`). Verify: `node --check .skilled/skills/system-deep-loop/deep-loop/scripts/detached-driver.cjs` exits 0.
- [x] T012 Add the `detached` block to `status`, with the shared reads in one place (`.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs`). Verify: `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` prints 0 failed.
- [x] T013 Write the tests with a fake `claude` first in `PATH` and shorten the waits with `DEEP_LOOP_DETACHED_TEST_` variables (`.skilled/skills/system-deep-loop/deep-loop/scripts/tests/`). Verify: `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` exits 0, and no test calls a model.

**Part 2: skill texts**

- [x] T020 [P] Document the detached form and the two lead forms (`.skilled/skills/system-deep-loop/deep-loop/SKILL.md`, its README and references). Verify: `rg -n 'detached' .skilled/skills/system-deep-loop/deep-loop/SKILL.md` prints the new lines.
- [x] T021 [P] Write the plain warning that a worker the lead started in a session of its own is not in the driver's child group and has to watch `DEEP_LOOP_STOP_FILE` (the same docs). Verify: `rg -n 'DEEP_LOOP_STOP_FILE' .skilled/skills/system-deep-loop/deep-loop/` prints the line.
- [x] T022 [P] Add one line to each of the research and review docs, saying they do not support detached runs in this version (`.skilled/skills/system-deep-loop/deep-research/SKILL.md` and `deep-review/SKILL.md`). Verify: `rg -n 'detached'` on both files prints one line each.
- [x] T023 Move `deep-loop` to 1.0.2.0 and the hub to 2.3.19.0 and write the changelogs (the two `SKILL.md` files and their `changelog/` folders). Verify: the version greps of T003 print `1.0.2.0` and `2.3.19.0`.

**Part 3: command**

- [x] T030 [P] Add the flags `--detached`, `--lead=one|fresh` and `--lead-model=<id>` (`.skilled/commands/deep/loop.md` and `.skilled/commands/deep/assets/deep-loop.yaml`). Verify: the command contract tests print 0 failed.
- [x] T031 [P] Add the `:confirm` question and its follow-up for the form of the lead and its model. Add the approval display that asks for the yes to run without permission prompts (`.skilled/commands/deep/assets/`). Verify: `rg -n 'Where should this loop run' .skilled/commands/deep/assets/` prints the question.
- [x] T032 Add the `:auto` rule and the one-lead-per-packet rule (`.skilled/commands/deep/loop.md`). Verify: `rg -ni 'one lead per packet' .skilled/commands/deep/loop.md` prints the line.

**Part 4: handover and orchestration**

- [x] T040 [P] Name the detached form beside the existing worker form (`.skilled/hooks/session-handover/handoff-protocol.md` and its README). Verify: `rg -n 'detached' .skilled/hooks/session-handover/handoff-protocol.md` prints the new lines.
- [x] T041 Keep the parser of `prepare` unchanged (`.skilled/hooks/session-handover/bin/session-handover.cjs`). Verify: `rg -n 'pid <digits>' .skilled/hooks/session-handover/bin/session-handover.cjs` prints the unchanged rule, and the handover tests exit 0.

**Part 5: packet**

- [x] T050 Fill the packet texts from the contract (`specs/system-deep-loop/loop-architecture/012-detached-loop-runs/`). Verify: `rg -n 'YOUR_VALUE_HERE' specs/system-deep-loop/loop-architecture/012-detached-loop-runs/ -g '!tasks.md'` prints no line.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T060 Run a fresh review of the whole change. Verify: the review names no open P0 or P1 finding.
- [x] T061 Run the validators on this folder. Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-deep-loop/loop-architecture/012-detached-loop-runs --strict` prints `RESULT: PASSED`.
- [x] T062 Run the generated files and mirrors. Verify: the lead regenerates `description.json`, `graph-metadata.json` and the trigger index. The compiled command contracts match their sources.
- [x] T063 Land the work. Verify: the lead commits the five parts on the branch.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification: the prompt texts and docs were read by the lead, and three fresh reviews left no P0, P1 or P2 open. A run with a real lead is not part of it, it waits for the yes of the operator
- [x] `validate.sh --strict` on this folder prints `RESULT: PASSED`
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---

## Verification Checklist

<!-- ANCHOR:protocol -->
## Verification Protocol

| Priority | Handling | Completion Impact |
|----------|----------|-------------------|
| **[P0]** | HARD BLOCKER | Cannot claim done until complete |
| **[P1]** | Required | Must complete OR get user approval |
| **[P2]** | Optional | Can defer with documented reason |
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] Requirements documented in spec.md
- [x] CHK-002 [P0] Technical approach defined in plan.md
- [x] CHK-003 [P1] The start time rule is read in `runtime/lib/deep-loop/loop-lock.ts`
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `node --check` exits 0 for `detached.cjs` and `detached-driver.cjs`
- [x] CHK-011 [P0] The new scripts keep the header and comment style of `loop.cjs`
- [x] CHK-012 [P1] Every refusal names its reason, in the `errors` list of its JSON
- [x] CHK-013 [P1] No code comment names a packet, task or requirement id
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met, see `acceptance-criteria.md`
- [x] CHK-021 [P0] The tests run with a fake `claude` first in `PATH`, and no test calls a model
- [x] CHK-022 [P1] The end states `stuck`, `needs-sign-in` and `wrong-model` each have a case
- [x] CHK-023 [P1] A mismatched start time makes `stop` send no TERM
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: this packet builds a feature and fixes no reported finding.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] The driver starts with an allow list of variables, not the inherited session variables
- [x] CHK-031 [P0] `--allow-unattended` is required, and its words go into `driver.json`
- [x] CHK-032 [P1] No hardcoded secret is added or read
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same subcommands, flags and exit codes
- [x] CHK-041 [P1] The docs say plainly that a worker in a session of its own watches `DEEP_LOOP_STOP_FILE`
- [x] CHK-042 [P2] The changelogs follow `.skilled/skills/sk-doc/sk-create-changelog`
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only
- [x] CHK-051 [P1] scratch/ cleaned before completion
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 8 | 8/8 |
| P1 Items | 10 | 10/10 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-25
<!-- /ANCHOR:summary -->

---

