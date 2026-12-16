---
title: "Tasks: Phase 2: flag-registry-and-docs"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "flag registry and docs tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 2: flag-registry-and-docs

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`

`R` is `.skilled/hooks/README.md`. `E` is `.skilled/hooks/hook-flags.env.example`. `V` is `.skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md`. `T` is `.skilled/hooks/shared/hook-flags.test.cjs`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Record the baseline resolver suite result (`$T`). Verify: `node --test $T` exits 0 and prints `ℹ tests 32`, `ℹ pass 32` and `ℹ fail 0`, matching the Measured Behavior block in `spec.md`.
- [x] T002 [P] Record the documentation anchors (`$R`, `$E`, `$V`). Verify: `rg -n 'not hook concerns' $R` prints line 213, `rg -n '^# SYSTEM_SPEC_GATE_DISABLED=1' $E` prints line 49 and `rg -n '^### Spec Gate' $V` prints line 248.
- [x] T003 [P] Confirm the resolver named-switch seams and mirrors (`.skilled/hooks/shared/hook-flags.cjs`, `.skilled/hooks/shared/hook-flags.sh`). Verify: `rg -n 'function isFlagOn|function isTruthy' .skilled/hooks/shared/hook-flags.cjs` prints lines 311 and 162, `rg -n '^hook_flag_on' .skilled/hooks/shared/hook-flags.sh` prints line 73 and `ls .skilled/hooks/shared/hook-flags.*` lists only `hook-flags.cjs`, `hook-flags.mjs`, `hook-flags.sh` and `hook-flags.test.cjs`.
- [x] T004 [P] Confirm the `/doctor:env` parse contract (`.skilled/commands/doctor/env.md`, `.skilled/commands/doctor/assets/doctor-env.yaml`). Verify: `rg -n 'Read .*ENV-REFERENCE' .skilled/commands/doctor/env.md` prints line 54 and `rg -n 'modern:' .skilled/commands/doctor/assets/doctor-env.yaml` prints line 37.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T005 Document the switch in the non-concern paragraph (`$R`). Verify: `rg -n 'SYSTEM_SPEC_GATE_COMMAND_ONLY' $R` prints the paragraph at line 213 naming default off, truthy values `1`, `true`, `yes` or `on`, environment-over-file resolution, the restart note, the enforcement boundary and the agent-writable flag file.
- [x] T006 Add the commented example line near the spec-gate line (`$E`). Verify: `rg -n '^# SYSTEM_SPEC_GATE_COMMAND_ONLY=' $E` prints one commented line adjacent to line 49 and `rg -n '^SYSTEM_SPEC_GATE_COMMAND_ONLY=' $E` prints nothing.
- [x] T007 Add the Spec Gate table row (`$V`). Verify: `rg -n '^\\| `SYSTEM_SPEC_GATE_COMMAND_ONLY` \\|' $V` prints one row with five cells, default `unset (off)` and source `hooks/lib/spec-gate/spec-gate-core.mjs`.
- [x] T008 Add the CJS resolver precedence test for the named switch (`$T`). Verify: `rg -n 'SYSTEM_SPEC_GATE_COMMAND_ONLY' $T` prints the new CJS test and `node --test $T` passes it.
- [x] T009 Add the shell mirror precedence test for the named switch (`$T`). Verify: the new `hook_flag_on` test spawns bash with a temp `HOOK_FLAGS_CONFIG` file, passes and leaves no temp file after `finally`.
- [x] T010 Record the local-file decision and the truthy-rule note in the phase docs (`spec.md`, `plan.md`). Verify: `rg -n 'gitignore:391|truthy' spec.md plan.md` shows the no-change decision for `.skilled/hooks/hook-flags.env` and the full truthy rule.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T011 Run the full resolver suite (`$T`). Verify: `node --test $T` exits 0 with the baseline 32 tests plus the new cases and `ℹ fail 0`.
- [x] T012 Run the handoff grep (repository root). Verify: `rg -l SYSTEM_SPEC_GATE_COMMAND_ONLY .skilled/hooks .skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md` prints exactly four files: `.skilled/hooks/README.md`, `.skilled/hooks/hook-flags.env.example`, `.skilled/hooks/shared/hook-flags.test.cjs` and `.skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md`.
- [x] T013 Prove the tracked source default stays off (`$E`). Verify: `rg -n '^SYSTEM_SPEC_GATE_COMMAND_ONLY=' $E` prints nothing and `rg -n '^# SYSTEM_SPEC_GATE_COMMAND_ONLY=' $E` prints one line.
- [x] T014 Prove resolver code and the local config file are untouched (`.skilled/hooks/shared/hook-flags.cjs`, `.skilled/hooks/shared/hook-flags.mjs`, `.skilled/hooks/shared/hook-flags.sh`, `.skilled/hooks/hook-flags.env`). Verify: `git diff --name-only -- .skilled/hooks/shared/hook-flags.cjs .skilled/hooks/shared/hook-flags.mjs .skilled/hooks/shared/hook-flags.sh` prints nothing and `git check-ignore -v .skilled/hooks/hook-flags.env` prints `.gitignore:391`.
- [x] T015 Validate the packet. Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-speckit/spec-authoring-and-continuity/009-command-only-spec-gate/002-flag-registry-and-docs --strict` prints `RESULT: PASSED` with `Errors: 0`.
- [x] T016 Write `implementation-summary.md` after execution. Verify: `rg -o 'YOUR_VALUE_HERE' implementation-summary.md | wc -l` prints 0.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed: the handoff `rg -l` prints four files, the example line stays commented and the resolver suite prints `ℹ fail 0`
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance criteria**: See `acceptance-criteria.md`
- **Research**: `../research/research.md` ranked steps 2 and 3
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

A blocked task is marked `[B]` with the blocking command output pasted under it.
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] `spec.md` lists REQ-001 to REQ-008 and the four changed files.
- [x] CHK-002 [P0] `plan.md` names the four changed files, the resolver invariants and the `/doctor:env` parser shape.
- [x] CHK-003 [P1] Baseline `node --test $T` prints `ℹ tests 32`, `ℹ pass 32` and `ℹ fail 0`.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `node --check $T` exits 0.
- [x] CHK-011 [P0] `rg -n '^SYSTEM_SPEC_GATE_COMMAND_ONLY=' $E` prints nothing.
- [x] CHK-012 [P1] `git diff --name-only -- .skilled/hooks/shared/hook-flags.cjs .skilled/hooks/shared/hook-flags.mjs .skilled/hooks/shared/hook-flags.sh` prints nothing.
- [x] CHK-013 [P1] New prose in `$R` and `$V` states the `1`, `true`, `yes` or `on` truthy set and never says command-only turns enforcement off.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] Every `acceptance-criteria.md` row is `Met` with its observed evidence.
- [x] CHK-021 [P0] `rg -l SYSTEM_SPEC_GATE_COMMAND_ONLY .skilled/hooks .skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md` prints four files.
- [x] CHK-022 [P1] Edge cases pass: file only on, environment `0` over file `1` off, empty environment over file `1` off and truthy spellings on in both CJS and shell tests.
- [x] CHK-023 [P1] The new `ENV-REFERENCE.md` row has five cells, a unique variable name and the exact modern header from `doctor-env.yaml:37`.
- [x] CHK-024 [P1] Existing resolver tests still pass with the new cases in the suite: 32 baseline passes plus the new cases and `ℹ fail 0`.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] `SYSTEM_SPEC_GATE_ENFORCE` is not made file-settable and the README and ENV-REFERENCE text says command-only never implies enforcement is off.
- [x] CHK-031 [P0] The agent-writable `hook-flags.env` caveat is documented in both `$R` and the `$V` row.
- [x] CHK-032 [P1] No secret or credential is read: the tests use only temp files and the one named switch.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] `spec.md`, `plan.md` and `tasks.md` name the same four files and the corrected four-file handoff count.
- [x] CHK-041 [P1] `$R` and `$V` state the same truthy set as `isTruthy()` at `hook-flags.cjs:162-166`.
- [x] CHK-042 [P2] The local gitignored `.skilled/hooks/hook-flags.env` is untouched and the no-change decision is recorded in `spec.md` and `plan.md`.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] No temp files are written into the repo: new tests use `fs.mkdtempSync(path.join(os.tmpdir(), ...))` and remove the directory in `finally`.
- [x] CHK-051 [P1] `git status --short` shows only `$R`, `$E`, `$V`, `$T` and this phase's docs changed.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 8 | 8/8 |
| P1 Items | 11 | 11/11 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-16
<!-- /ANCHOR:summary -->

---
