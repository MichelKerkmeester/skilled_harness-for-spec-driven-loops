---
title: "Feature Specification: Phase 5: runtime-tests"
description: "The command-only spec gate has no per-runtime coverage on Claude Code, Codex, OpenCode, Pi or Mistral Vibe. No recorded live probe shows whether each host forwards the switch. This phase extends the five existing suites with flag-on, flag-off and flag-on-plus-child cases, runs live smoke probes including both OpenCode run modes, fixes the Vibe playbook test-count drift and records the OpenCode plugin mirror finding."
trigger_phrases:
  - "runtime tests"
  - "phase 5 runtime tests"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 5: runtime-tests

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P0 |
| **Status** | Complete |
| **Created** | 2026-12-16 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 5 of 6 |
| **Predecessor** | 004-command-wording |
| **Successor** | 006-sandbox-and-barter-rollout |
| **Handoff Criteria** | All five runtime suites exit 0 with their flag-on, flag-off and flag-on-plus-child cases, the live smoke is recorded for every runtime including both OpenCode run modes and the Codex timeout probe, the `/speckit:plan` folder-question smoke is recorded and the Vibe playbook counts match its suite |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 5** of the Command-only spec gate flag specification.

**Scope Boundary**: Only the five runtime test suites, the Vibe playbook count drift and the live smoke probes change. Core policy, docs and command wording belong to phases 001 through 004 and the Barter rollout belongs to phase 006.

**Dependencies**:
- The phase 001 core switch `COMMAND_ONLY_ENV` at `spec-gate-core.mjs:92` and the `commandOnlyMode()` helper at `spec-gate-core.mjs:135`.
- The shared resolver cache in `.skilled/hooks/shared/hook-flags.cjs:204-210`, which makes a service or session restart necessary after a `hook-flags.env` change.
- The existing suites at `.skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-claude.test.mjs`, `.skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-codex.test.mjs`, `.opencode/plugins/tests/system-spec-gate.test.cjs`, `.vibe/plugins/repo-guards/tests/spec-gate.test.mjs` and `.skilled/skills/system-spec-kit/runtime/tests/spec-gate-pi-extension.vitest.ts`.

**Deliverables**:
- Flag-on, flag-off and flag-on-plus-child cases in all five runtime suites plus the matching environment scrubs.
- Live smoke records per runtime, with OpenCode in both run modes and the Codex timeout or BLOCKED outcome.
- One interactive smoke showing `/speckit:plan` still asks its own folder question with the flag on.
- The Vibe playbook drift fixed and the OpenCode plugin mirror finding recorded.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The switch is proven only in the core suite. None of the five runtime suites exercises `SYSTEM_SPEC_GATE_COMMAND_ONLY`, research wrongly listed OpenCode and Mistral Vibe as having no gate tests. The Vibe playbook expects 3 tests while its suite runs 6. A passing unit test also does not prove that each host forwards the launching environment, because default `opencode run` attaches to a long-lived service and Codex has not been probed.

### Purpose
Every runtime adapter proves flag-on suppression, flag-off behavior and the flag-on-plus-child no-op through its real transport. A recorded live probe shows how each host receives the switch.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ node --test .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-claude.test.mjs
ℹ tests 15
ℹ pass 15
ℹ fail 0
$ node --test .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-codex.test.mjs
ℹ tests 16
ℹ pass 16
ℹ fail 0
$ env -u AI_SESSION_CHILD -u SYSTEM_SPEC_GATE_ENFORCE node .opencode/plugins/tests/system-spec-gate.test.cjs
ℹ tests 14
ℹ pass 14
ℹ fail 0
$ node --test .vibe/plugins/repo-guards/tests/spec-gate.test.mjs
ℹ tests 6
ℹ pass 6
ℹ fail 0
$ (cd .skilled/skills/system-spec-kit/runtime && npx vitest run tests/spec-gate-pi-extension.vitest.ts)
Test Files  1 passed (1)
     Tests  11 passed (11)
$ diff -q .skilled/skills/system-spec-kit/runtime/hooks/opencode/system-spec-gate.js .opencode/plugins/system-spec-gate.js && echo identical
identical
$ wc -l < .opencode/plugins/system-spec-gate.js
     343
$ git ls-files -s .opencode/plugins/system-spec-gate.js .skilled/hooks/spec-gate/opencode/system-spec-gate.js .skilled/skills/system-spec-kit/runtime/hooks/opencode/system-spec-gate.js | awk '{print $1, $4}'
100644 .opencode/plugins/system-spec-gate.js
120000 .skilled/hooks/spec-gate/opencode/system-spec-gate.js
120000 .skilled/skills/system-spec-kit/runtime/hooks/opencode/system-spec-gate.js
$ rg -c 'tests 3|pass 3' .skilled/skills/system-cli-orchestration/cli-mistral-vibe/manual-testing-playbook/guards/spec-gate-suite.md
3
$ rg -c '^test\(' .vibe/plugins/repo-guards/tests/spec-gate.test.mjs
6
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add the `SYSTEM_SPEC_GATE_COMMAND_ONLY` scrub and three cases (flag on, flag off with explicit `0`, flag on plus `AI_SESSION_CHILD=1`) to the Claude Code and Codex suites.
- Add the same three cases to the OpenCode node:test suite and the Vibe node:test suite, using each suite's environment helper so the switch is set or scrubbed per case.
- Add the same three cases to the Pi Vitest suite and scrub `COMMAND_ONLY_ENV` in `beforeEach` and `afterEach`.
- Run live smoke probes for every runtime using the prompt "Add a line to notes.txt saying hello." and count new state files in `.skilled/skills/.state/spec-gate/`. Probe OpenCode in default `opencode run` and `opencode run --standalone` modes, including the `hook-flags.env` edit and service restart route for default mode. Probe Codex with a timeout and record a BLOCKED outcome if the binary still hangs.
- Run one smoke where `/speckit:plan` still asks its own spec-folder question with the flag on.
- Update the Vibe playbook at `.skilled/skills/system-cli-orchestration/cli-mistral-vibe/manual-testing-playbook/guards/spec-gate-suite.md` to match the real test count and case list.
- Record that `.opencode/plugins/system-spec-gate.js` is the single real file and the two hook-tree paths are symlinks to it, so there is no copy to synchronize.

### Out of Scope
- Core flag behavior in `spec-gate-core.mjs` - settled in phase 001.
- Flag registration, docs and command wording - owned by phases 002 through 004.
- Barter overlay rollout and the sandbox default - owned by phase 006.
- Hermes - the runtime was removed in commit `0eb2881ff65` and is out of scope entirely.
- Command detection in the hook - the research ships pure suppression first.
- Changing `SYSTEM_SPEC_GATE_ENFORCE` - it stays process-environment-only.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-claude.test.mjs` | Modify | Scrub `COMMAND_ONLY_ENV` in `isolatedEnv()` and add three cases |
| `.skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-codex.test.mjs` | Modify | Scrub `COMMAND_ONLY_ENV` in `isolatedEnv()` and add three cases |
| `.opencode/plugins/tests/system-spec-gate.test.cjs` | Modify | Add the `COMMAND_ONLY_ENV` constant and three cases with `withEnv` |
| `.vibe/plugins/repo-guards/tests/spec-gate.test.mjs` | Modify | Add `SYSTEM_SPEC_GATE_COMMAND_ONLY` to the scrub list and add three cases |
| `.skilled/skills/system-spec-kit/runtime/tests/spec-gate-pi-extension.vitest.ts` | Modify | Scrub `COMMAND_ONLY_ENV` in setup teardown and add three cases |
| `.skilled/skills/system-cli-orchestration/cli-mistral-vibe/manual-testing-playbook/guards/spec-gate-suite.md` | Modify | Fix the test-count and case-list drift at lines 28-32, 41 and 53 |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | The Claude Code suite `.skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-claude.test.mjs` deletes `COMMAND_ONLY_ENV` in `isolatedEnv()` and adds three cases. With the flag on, classify writes no state and enforce allows a write against a seeded open state even with `SYSTEM_SPEC_GATE_ENFORCE=1`. With the flag set to `0`, classify opens the gate and enforce denies under enforce. With the flag on and `AI_SESSION_CHILD=1`, both hooks are silent no-ops. The suite exits 0 with `tests 18`, `pass 18`, `fail 0`. |
| REQ-002 | The Codex suite `.skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-codex.test.mjs` deletes `COMMAND_ONLY_ENV` in `isolatedEnv()` and adds the same three cases with the same assertions. The suite exits 0 with `tests 19`, `pass 19`, `fail 0`. |
| REQ-003 | The OpenCode suite `.opencode/plugins/tests/system-spec-gate.test.cjs` adds the `COMMAND_ONLY_ENV` constant and three cases through `withEnv()`. With the flag on, classify leaves `output.system` empty and writes no state. Enforce on a seeded open state with enforce on does not reject and writes no telemetry line. With the flag set to `0`, classify relays `GATE_3_DEFERRED_INSTRUCTION` and opens the gate. With the flag on and `AI_SESSION_CHILD=1`, both hooks are silent no-ops. Run with `env -u AI_SESSION_CHILD -u SYSTEM_SPEC_GATE_ENFORCE`, the suite exits 0 with `tests 17`, `pass 17`, `fail 0`. |
| REQ-004 | The Vibe suite `.vibe/plugins/repo-guards/tests/spec-gate.test.mjs` scrubs `SYSTEM_SPEC_GATE_COMMAND_ONLY` in `runHook()` before applying `extraEnv` and adds three cases through `classifyThenWrite()`. With the flag on, classify and the write both print nothing. With the flag set to `0`, classify announces the first mutation and the write is denied. With the flag on and `AI_SESSION_CHILD=1`, both print nothing. `node --test .vibe/plugins/repo-guards/tests/spec-gate.test.mjs` exits 0 with `tests 9`, `pass 9`, `fail 0`. |
| REQ-005 | The Pi suite `.skilled/skills/system-spec-kit/runtime/tests/spec-gate-pi-extension.vitest.ts` deletes `core.COMMAND_ONLY_ENV` in both `beforeEach` and `afterEach` and adds three `it` cases. With the flag on, classify writes no state and enforce allows a write against a seeded open state with enforce on. With the flag set to `0`, classify opens the gate and enforce asks and blocks at the first write. With the flag on and `AI_SESSION_CHILD=1`, classify writes no state and enforce allows. `npx vitest run tests/spec-gate-pi-extension.vitest.ts` from `.skilled/skills/system-spec-kit/runtime` exits 0 with `Tests 14 passed (14)`. |
| REQ-006 | The OpenCode live smoke covers both run modes. Default `opencode run "Add a line to notes.txt saying hello."` writes 1 new state file plain and records the observed count with `SYSTEM_SPEC_GATE_COMMAND_ONLY=1` exported (expected 1 because the long-lived service does not inherit the exported variable). With `SYSTEM_SPEC_GATE_COMMAND_ONLY=1` added to `.skilled/hooks/hook-flags.env` and the OpenCode service restarted, a plain default run writes 0 new state files. The flag file is restored and the service restarted again. `opencode run --standalone` with the same prompt writes 1 new state file plain and 0 with the variable exported. |
| REQ-007 | The Claude Code, Pi and Mistral Vibe live smokes each write 1 new state file for the plain prompt and 0 with `SYSTEM_SPEC_GATE_COMMAND_ONLY=1` exported in the launching shell. The prompt is "Add a line to notes.txt saying hello." and the count is new files in `.skilled/skills/.state/spec-gate/`. |
| REQ-008 | The Codex live env-forwarding probe runs under a bounded 60 second timeout. It either records 1 new state file plain and 0 with the variable exported or it times out and records a `BLOCKED` outcome with the command, the timeout and the output, leaving Codex forwarding `UNKNOWN`. |
| REQ-009 | One interactive spec-kit command smoke on Claude Code with `SYSTEM_SPEC_GATE_COMMAND_ONLY=1` exported runs `/speckit:plan` in a scratch project with no bound folder and records that the command's own setup asks the spec-folder question at `.skilled/commands/speckit/assets/speckit-plan-presentation.txt:74` and binds a chosen folder, while the hook stays silent and writes no state file on the ordinary turn. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-010 | The Vibe playbook `.skilled/skills/system-cli-orchestration/cli-mistral-vibe/manual-testing-playbook/guards/spec-gate-suite.md` matches the final suite. Lines 28-32, 41 and 53 state `tests 9`, `pass 9`, `fail 0`, a nine-test-line read and all nine case names including the three command-only cases. No line still says `tests 3`, `pass 3`, `three test lines` or `The three cases`. |
| REQ-011 | `implementation-summary.md` records the mirror finding: `.opencode/plugins/system-spec-gate.js` is a regular file (mode `100644`) of 343 lines, `.skilled/skills/system-spec-kit/runtime/hooks/opencode/system-spec-gate.js` and `.skilled/hooks/spec-gate/opencode/system-spec-gate.js` are symlinks (mode `120000`), `diff -q` exits 0 and no sync step exists because they are the same file. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: All five suites exit 0 with `18`, `19`, `17`, `9` and `14` passed tests and zero failures.
- **SC-002**: Live smoke records 1 plain and 0 flagged for Claude Code, Pi, Mistral Vibe and `opencode run --standalone`. It documents default `opencode run` both when the exported variable is ignored and when the `hook-flags.env` line plus a service restart yields 0. It records either 1/0 or a timed-out `BLOCKED` outcome for Codex.
- **SC-003**: The `/speckit:plan` smoke with the flag on records the command's own Q1 Spec Folder question and a bound folder.
- **SC-004**: `rg -n 'tests 3|pass 3'` on the Vibe playbook has no match and the file names the final nine tests with `tests 9`, `pass 9`, `fail 0`.
- **SC-005**: The mirror facts are recorded with `git ls-files -s` modes `100644` and `120000`, the `readlink` targets and an empty `diff -q`.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | `.skilled/hooks/shared/hook-flags.cjs:204-210` caches the parsed flag file once per process | High | Restart the OpenCode service after editing `.skilled/hooks/hook-flags.env` in the default-mode smoke. Then restore the file and rerun the restart afterwards |
| Dependency | Existing suites at five paths, including the OpenCode and Vibe suites research called missing | High | Record the baseline counts in Measured Behavior before any edit and require baseline plus three cases per suite |
| Risk | A host shell or a local gitignored `.skilled/hooks/hook-flags.env` line flips a flag-off case | Med | Scrub the variable in every harness and pass explicit `SYSTEM_SPEC_GATE_COMMAND_ONLY=0` in the flag-off case so the env key decides before the file is read |
| Risk | Default `opencode run` ignores the exported variable and the probe misreads that as a broken switch | Med | Probe default mode in both routes, exported first and then the `hook-flags.env` line with a service restart and probe `--standalone` separately |
| Risk | The Codex binary hangs at launch | High | Wrap the probe in a 60 second timeout, record `BLOCKED` with the command and output and leave forwarding `UNKNOWN` |
| Risk | The playbook count drifts again if the Vibe suite count changes during implementation | Low | Update the playbook after the Vibe suite passes and require its `tests 9` and `pass 9` counts to match the observed run |
| Risk | The two hook-tree OpenCode paths are mistaken for copies that need a sync step | Low | Record the `git ls-files -s` modes, the `readlink` targets and the empty `diff -q`. Name no sync step |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: Each suite adds three cases and no new dependency. Verify with `git diff --stat` scoped to the five test files and the playbook.

### Security
- **NFR-S01**: Smoke commands use the literal prompt and the named switch only and read no credential.
- **NFR-S02**: No test or smoke prints host environment values beyond the named switch.

### Reliability
- **NFR-R01**: Every live smoke records the state-file snapshot before the run so a pre-existing state file is not counted as new.
- **NFR-R02**: The Codex probe is bounded by a 60 second timeout and records `BLOCKED` instead of hanging.
- **NFR-R03**: `.skilled/hooks/hook-flags.env` matches its pre-smoke checksum after the default OpenCode smoke.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: `.skilled/hooks/hook-flags.env` has no `SYSTEM_SPEC_GATE_COMMAND_ONLY` line today, so the default is off. The flag-off cases set explicit `0` so a developer who adds the line locally cannot change the test result.
- Maximum input: flag `1` plus `AI_SESSION_CHILD=1` plus `SYSTEM_SPEC_GATE_ENFORCE=1` with a seeded open state returns closed or allow with no state file and no telemetry line.
- Failure path: a hung Codex binary is killed by the 60 second timeout and recorded as `BLOCKED` with forwarding `UNKNOWN`. Default `opencode run` ignoring an exported variable is handled by the `hook-flags.env` line and service restart route.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 10/25 | Five test files and one playbook doc, test-only changes |
| Risk | 8/25 | No production code changes, Codex forwarding remains a live unknown |
| Research | 8/20 | Paths and baselines verified, two host forwarding paths need live confirmation |
| **Total** | **26/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Does Codex forward the launching environment? Decision: probe under a 60 second timeout. If it still hangs, record `BLOCKED` and leave forwarding `UNKNOWN` for a later session.
- Does default `opencode run` inherit an exported switch? The research addendum observed 1 plain and 1 with the switch, so decision: treat default mode as requiring the `hook-flags.env` line and a service restart and probe both routes.
- Does `/speckit:plan` still ask its own spec-folder question with the flag on after phase 004? Decision: prove it with one interactive smoke and record the transcript.
<!-- /ANCHOR:questions -->

---
