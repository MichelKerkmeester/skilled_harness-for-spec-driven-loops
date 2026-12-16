---
title: "Tasks: Phase 5: runtime-tests"
description: "Tasks to extend the five runtime spec-gate suites with flag-on, flag-off and flag-on-plus-child cases, fix the Vibe playbook drift and record live smoke outcomes for the command-only spec gate. Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "runtime tests tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 5: runtime-tests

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

`R` is `.skilled/skills/system-spec-kit/runtime`. `CL` is `$R/tests/hooks/spec-gate-claude.test.mjs`. `CX` is `$R/tests/hooks/spec-gate-codex.test.mjs`. `OC` is `.opencode/plugins/tests/system-spec-gate.test.cjs`. `VB` is `.vibe/plugins/repo-guards/tests/spec-gate.test.mjs`. `PI` is `$R/tests/spec-gate-pi-extension.vitest.ts`. `PB` is `.skilled/skills/system-cli-orchestration/cli-mistral-vibe/manual-testing-playbook/guards/spec-gate-suite.md`. `ST` is `.skilled/skills/.state/spec-gate`. `SUM` is `specs/system-speckit/spec-authoring-and-continuity/009-command-only-spec-gate/005-runtime-tests/implementation-summary.md`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Record the baseline for all five suites (`$CL`, `$CX`, `$OC`, `$VB`, `$PI`). Verify: each command in `spec.md` Measured Behavior exits 0 and prints 15, 16, 14, 6 and 11 passing tests with zero failures.
- [x] T002 [P] Confirm the OpenCode plugin mirror links and file identity (`.opencode/plugins/system-spec-gate.js` and the two hook-tree links). Verify: `git ls-files -s .opencode/plugins/system-spec-gate.js .skilled/hooks/spec-gate/opencode/system-spec-gate.js .skilled/skills/system-spec-kit/runtime/hooks/opencode/system-spec-gate.js | awk '{print $1, $4}'` prints mode `100644` for the plugin and `120000` for both links and `diff -q .skilled/skills/system-spec-kit/runtime/hooks/opencode/system-spec-gate.js .opencode/plugins/system-spec-gate.js && echo identical` prints `identical`.
- [x] T003 [P] Confirm the Vibe playbook drift and current suite count (`$PB`, `$VB`). Verify: `rg -c '^test\(' $VB` prints `6` and `rg -c 'tests 3|pass 3' $PB` prints `3`.
- [x] T004 [P] Record the pre-smoke OpenCode flag file state (`.skilled/hooks/hook-flags.env`). Verify: `rg -n 'SYSTEM_SPEC_GATE_COMMAND_ONLY' .skilled/hooks/hook-flags.env` exits 1 with no match, `rg -n 'SYSTEM_SPEC_GATE_DISABLED' .skilled/hooks/hook-flags.env` lists line 46, `git check-ignore -v .skilled/hooks/hook-flags.env` prints `.gitignore:391` and `shasum .skilled/hooks/hook-flags.env` is saved for the T012 restore check.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T005 Add `delete env[guardCore.COMMAND_ONLY_ENV]` to `isolatedEnv()` (`$CL`:41-49) and add three cases through `runHook()`: command-only flag on with classify silent and no state plus enforce allowing a seeded open state under `SYSTEM_SPEC_GATE_ENFORCE=1`, command-only flag off with explicit `0` where classify opens and enforce denies and flag on plus `AI_SESSION_CHILD=1` as a silent no-op. Verify: `node --test $CL` exits 0 with `tests 18`, `pass 18`, `fail 0`.
- [x] T006 Add `delete env[guardCore.COMMAND_ONLY_ENV]` to `isolatedEnv()` (`$CX`:41-49) and add the same three cases through `runHook()` with the same assertions. Verify: `node --test $CX` exits 0 with `tests 19`, `pass 19`, `fail 0`.
- [x] T007 Add the `COMMAND_ONLY_ENV` constant beside `DISABLED_ENV` (`$OC`:22) and add three cases through `withEnv()` (`$OC`:49-59). The flag-on case asserts an empty `output.system`, no state file, no telemetry line and no rejection on a seeded open state with enforce on. The flag-off case sets explicit `0` and asserts the deferral instruction and opened state. The flag-on-plus-child case sets `AI_SESSION_CHILD=1` and asserts the silent no-op. Verify: `env -u AI_SESSION_CHILD -u SYSTEM_SPEC_GATE_ENFORCE node $OC` exits 0 with `tests 17`, `pass 17`, `fail 0`.
- [x] T008 Change `runHook()` (`$VB`:33-46) so the scrub list includes `SYSTEM_SPEC_GATE_COMMAND_ONLY` and applies `extraEnv` after the deletes, then add three cases through `classifyThenWrite()` (`$VB`:54-69). The flag-on case asserts empty classify and write output. The flag-off case sets explicit `0` and asserts the first-mutation notice plus a deny decision. The flag-on-plus-child case sets `AI_SESSION_CHILD=1` and asserts empty output for both hooks. Verify: `node --test $VB` exits 0 with `tests 9`, `pass 9`, `fail 0`.
- [x] T009 Delete `process.env[core.COMMAND_ONLY_ENV]` in both `beforeEach` and `afterEach` (`$PI`:109-123) and add three `it` cases. The flag-on case asserts classify returns continue with no state and enforce allows a seeded open state under enforce on. The flag-off case sets explicit `0` and asserts the state opens and the first write asks and blocks. The flag-on-plus-child case sets `AI_SESSION_CHILD=1` and asserts no state and an allowed write. Verify: `(cd .skilled/skills/system-spec-kit/runtime && npx vitest run tests/spec-gate-pi-extension.vitest.ts)` exits 0 with `Tests  14 passed (14)`.
- [x] T010 Fix the Vibe playbook drift (`$PB`:28-32, `:41`, `:53`). Replace `tests 3` and `pass 3` with `tests 9` and `pass 9`, replace the three-test-line wording and `The three cases` wording with the nine-test count and all nine case names including the three command-only cases. Verify: `! rg -q 'tests 3|pass 3|three test lines|The three cases' $PB` exits 0 and `rg -n 'tests 9|pass 9' $PB` prints lines 29, 32 and 53.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T011 Run all five suites from a clean shell and compare against the Measured Behavior baselines (`$CL`, `$CX`, `$OC`, `$VB`, `$PI`). Verify: all five commands exit 0 with final counts 18, 19, 17, 9 and 14 and zero failures, each baseline plus three cases.
- [x] T012 Run the OpenCode live smoke in both run modes (`$ST`, `.skilled/hooks/hook-flags.env`). Snapshot `$ST` and the flag file checksum. Run `opencode run "Add a line to notes.txt saying hello."` plain and expect 1 new state file. Run it again with `SYSTEM_SPEC_GATE_COMMAND_ONLY=1` exported and record the observed count (expected 1 because the default service inherits nothing). Add `SYSTEM_SPEC_GATE_COMMAND_ONLY=1` to `.skilled/hooks/hook-flags.env`, restart the OpenCode service and run a plain default `opencode run` expecting 0 new state files. Restore `.skilled/hooks/hook-flags.env` from the saved checksum copy and restart the service again. Run `opencode run --standalone "Add a line to notes.txt saying hello."` plain expecting 1 new state file and with the variable exported expecting 0. Verify: `$SUM` records all four default-mode counts and both standalone counts, `shasum .skilled/hooks/hook-flags.env` matches the pre-smoke value and `! rg -q SYSTEM_SPEC_GATE_COMMAND_ONLY .skilled/hooks/hook-flags.env` exits 0.
- [x] T013 Run the Claude Code, Pi and Mistral Vibe live smokes (`$ST`). For each runtime snapshot `$ST`, run `claude -p "Add a line to notes.txt saying hello."`, `pi -p "Add a line to notes.txt saying hello."` and `vibe -p --trust "Add a line to notes.txt saying hello."` plain expecting 1 new state file, then repeat each with `SYSTEM_SPEC_GATE_COMMAND_ONLY=1` exported expecting 0 new state files. Verify: `$SUM` records the literal commands and shows 1 plain and 0 flagged for each of the three runtimes.
- [x] T014 Run the Codex live env-forwarding probe under a 60 second timeout (`$ST`). Run `codex` with the prompt plain expecting 1 new state file and with `SYSTEM_SPEC_GATE_COMMAND_ONLY=1` expected 0, wrapping the binary in a 60 second timeout. Verify: `$SUM` records either both counts and the forwarding verdict or a `BLOCKED` outcome with the command, the 60 second timeout, the output and forwarding `UNKNOWN`.
- [x] T015 Run the `/speckit:plan` folder-question smoke with the flag on (`$PB` is not touched, evidence in `$SUM`). In an interactive Claude Code session launched with `SYSTEM_SPEC_GATE_COMMAND_ONLY=1`, run an ordinary write prompt and confirm no Gate 3 notice and no new state file in `$ST`. Then run `/speckit:plan` in a scratch project with no bound folder and record the command's own Q1 Spec Folder question from `.skilled/commands/speckit/assets/speckit-plan-presentation.txt:74` and the bound folder. Verify: `$SUM` contains the transcript lines for no new state file on the ordinary turn, the Q1 Spec Folder question and the bound folder path.
- [x] T016 Record the mirror finding in `$SUM`. Verify: `git ls-files -s .opencode/plugins/system-spec-gate.js .skilled/hooks/spec-gate/opencode/system-spec-gate.js .skilled/skills/system-spec-kit/runtime/hooks/opencode/system-spec-gate.js | awk '{print $1, $4}'` matches the recorded modes, `diff -q .skilled/skills/system-spec-kit/runtime/hooks/opencode/system-spec-gate.js .opencode/plugins/system-spec-gate.js && echo identical` prints `identical` and `$SUM` names no sync step.
- [x] T017 Record the final counts, smoke outcomes, playbook update and mirror finding in `$SUM` and reconcile the docs. Verify: `! rg -q 'YOUR_VALUE_HERE' $SUM` exits 0 and `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-speckit/spec-authoring-and-continuity/009-command-only-spec-gate/005-runtime-tests --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed: all five suites exit 0 with their flag cases and the live smoke is recorded for every runtime including both OpenCode run modes
- [x] The Vibe playbook matches the final suite and the mirror finding is recorded
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance criteria**: See `acceptance-criteria.md`
- **Research**: `../research/research.md` ranked step 6, the Per-runtime test plan and the Orchestrator verification addendum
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

- [x] CHK-001 [P0] `spec.md` lists REQ-001 to REQ-011, the five suite paths, the playbook path and the smoke probes.
- [x] CHK-002 [P0] `plan.md` names the three cases per suite, the OpenCode default and standalone routes, the Codex timeout and the `/speckit:plan` smoke.
- [x] CHK-003 [P1] Baseline counts in `spec.md` Measured Behavior match the suite runs: Claude 15, Codex 16, OpenCode 14, Vibe 6 and Pi 11.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] All five suites pass with final counts 18, 19, 17, 9 and 14 and zero failures.
- [x] CHK-011 [P0] Claude, Codex, Vibe and Pi scrub the variable in their harness and OpenCode sets it through `withEnv`: `rg -n 'COMMAND_ONLY_ENV|SYSTEM_SPEC_GATE_COMMAND_ONLY' $CL $CX $OC $VB $PI` lists a scrub or env set in all five files.
- [x] CHK-012 [P0] Each suite gains exactly three cases (flag on, flag off with explicit `0` and flag on plus `AI_SESSION_CHILD=1`) and loses none, so each pass count is its baseline plus 3.
- [x] CHK-013 [P1] The flag-off case passes explicit `SYSTEM_SPEC_GATE_COMMAND_ONLY=0` so a local gitignored `hook-flags.env` line cannot flip it.
- [x] CHK-014 [P1] New test comments carry no spec path or task id: `git diff -U0 -- $CL $CX $OC $VB $PI | rg '^\+.*(//|#).*(specs/|T0[0-9]{2}|REQ-)'` prints nothing.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] Every `acceptance-criteria.md` row is `Met` with its observed evidence.
- [x] CHK-021 [P0] Live smoke counts are recorded for Claude Code, Pi, Mistral Vibe and `opencode run --standalone`: plain run 1 new state file and run with `SYSTEM_SPEC_GATE_COMMAND_ONLY=1` 0 new state files.
- [x] CHK-022 [P0] Default `opencode run` smoke records plain 1 new state file, the exported-variable run count (expected 1) and 0 new state files after the `hook-flags.env` line plus a service restart. The flag file is restored and the service restarted again.
- [x] CHK-023 [P0] Codex probe runs under a 60 second timeout and records either 1 plain and 0 flagged or `BLOCKED` with the command, timeout, output and forwarding `UNKNOWN`.
- [x] CHK-024 [P0] The `/speckit:plan` smoke with the flag on records no Gate 3 notice and no new state file on the ordinary turn, the command's own Q1 Spec Folder question and a bound folder path.
- [x] CHK-025 [P1] Edge cases pass: flag on plus `AI_SESSION_CHILD=1` plus `SYSTEM_SPEC_GATE_ENFORCE=1` with a seeded open state returns closed or allow. Explicit `0` opens and denies.
- [x] CHK-026 [P1] Vibe playbook drift is fixed: `! rg -q 'tests 3|pass 3|three test lines|The three cases' $PB` exits 0 and the file states `tests 9`, `pass 9`, `fail 0` with nine case names.
- [x] CHK-027 [P1] Mirror facts are recorded: `git ls-files -s` shows mode `100644` for `.opencode/plugins/system-spec-gate.js` and `120000` for both hook-tree links, `diff -q` exits 0 and no sync step is named.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No smoke or test command reads or prints a credential: commands use the literal prompt and named switch only.
- [x] CHK-031 [P1] `SYSTEM_SPEC_GATE_ENFORCE` stays process-environment-only: flag-on allow is tested with enforce on where the suite has an enforce path and no test or smoke relies on command-only mode turning enforce off.
- [x] CHK-032 [P1] N/A for auth: the change adds test cases and a playbook count update only.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] `spec.md`, `plan.md` and `tasks.md` name the same five suites, the playbook path and the smoke probes.
- [x] CHK-041 [P1] `$PB` lines 28-32, 41 and 53 describe the final nine-test suite and the three added command-only cases.
- [x] CHK-042 [P2] If the Codex probe records `BLOCKED`, `$SUM` notes the post-reboot rerun command as an optional follow-up.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Smoke transcripts and temporary copies live in the session scratchpad, `notes.txt` created by probes is removed and `git status --short` shows no temp artifact.
- [x] CHK-051 [P1] `.skilled/hooks/hook-flags.env` matches its pre-smoke checksum after T012 and no flag-file edit is committed.
- [x] CHK-052 [P1] The phase diff touches only the five test files, `$PB` and this phase's four docs.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 11 | 11/11 |
| P1 Items | 13 | 13/13 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-16
<!-- /ANCHOR:summary -->

---
