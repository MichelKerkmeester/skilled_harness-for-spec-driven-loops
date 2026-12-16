---
title: "Implementation Plan: Phase 5: runtime-tests"
description: "Extend the five existing runtime spec-gate suites with flag-on, flag-off and flag-on-plus-child cases and scrub the switch in each harness. Run live smoke probes for the five hosts including both OpenCode run modes, a timed Codex probe and one `/speckit:plan` folder-question smoke, fix the Vibe playbook test-count drift and record the OpenCode plugin mirror finding."
trigger_phrases:
  - "runtime tests plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 5: runtime-tests

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | JavaScript via Node.js for four suites and TypeScript for the Pi Vitest suite |
| **Framework** | `node:test` for Claude Code, Codex, OpenCode and Vibe, Vitest v4.1.12 for Pi |
| **Storage** | Per-session gate state JSON under `.skilled/skills/.state/spec-gate/`, observed only by the new cases and the live smoke |
| **Testing** | Existing per-runtime suites plus host CLI live smoke probes |

### Overview
Five test files gain three cases each: flag on, flag off with explicit `0` and flag on plus `AI_SESSION_CHILD=1`. Each harness scrubs `SYSTEM_SPEC_GATE_COMMAND_ONLY` so a host shell cannot change what a case proves. Each suite proves behavior through its real transport. Live smoke probes on the five hosts count new state files for the prompt "Add a line to notes.txt saying hello." plain and with the switch exported, with a separate route for default `opencode run`, a timed probe for Codex and one `/speckit:plan` interactive smoke. The Vibe playbook count drift is fixed after the suite lands and the OpenCode plugin mirror facts are recorded in `implementation-summary.md`.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] `rg -n 'COMMAND_ONLY_ENV|commandOnlyMode' .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs` lists `COMMAND_ONLY_ENV` at line 92 and `commandOnlyMode` at line 135, so the phase 001 switch is present.
- [ ] The five commands in `spec.md` Measured Behavior have been rerun and match the recorded baseline counts of 15, 16, 14, 6 and 11 passing tests with zero failures.
- [ ] `rg -c 'tests 3|pass 3' .skilled/skills/system-cli-orchestration/cli-mistral-vibe/manual-testing-playbook/guards/spec-gate-suite.md` prints 3 and `rg -c '^test\(' .vibe/plugins/repo-guards/tests/spec-gate.test.mjs` prints 6, confirming the Vibe drift.
- [ ] `git ls-files -s` shows mode `100644` for `.opencode/plugins/system-spec-gate.js` and `120000` for the two hook-tree paths, with `diff -q` printing `identical` through `&& echo identical`.

### Definition of Done
- [ ] Every row in `acceptance-criteria.md` is `Met`.
- [ ] The five runtime suites exit 0 with final counts 18, 19, 17, 9 and 14 and zero failures.
- [ ] The live smoke records all five runtimes, including both OpenCode run modes and the Codex timeout or `BLOCKED` outcome, plus the `/speckit:plan` smoke.
- [ ] The Vibe playbook lines 28-32, 41 and 53 match the final nine-test suite and the mirror finding is recorded in `implementation-summary.md`.
- [ ] `spec.md`, `plan.md` and `tasks.md` agree on the five suites, the three cases per suite and the smoke routes.
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Per-runtime adapter test matrix with a live host probe.

### Key Components
- **Environment scrub per harness**: Claude Code and Codex use `isolatedEnv()` at `spec-gate-claude.test.mjs:41-49` and `spec-gate-codex.test.mjs:41-49`. OpenCode uses `withEnv()` at `system-spec-gate.test.cjs:49-59`. Vibe uses `runHook()` at `spec-gate.test.mjs:33-46` with the scrub list at lines 35-38. Pi clears `process.env` in `beforeEach` and `afterEach` at `spec-gate-pi-extension.vitest.ts:109-123`. Without the scrub, a host shell that exports the switch could change what a flag-off case proves. Passing explicit `0` in the flag-off case also makes the env key decide before the resolver reads `hook-flags.env`.
- **Three cases per suite**: flag on, flag off with explicit `0` and flag on plus `AI_SESSION_CHILD=1`. Each suite uses its existing transport helper so the cases exercise the real adapter rather than the core directly.
- **Live probe**: prompt "Add a line to notes.txt saying hello.", snapshot the file list in `.skilled/skills/.state/spec-gate/` before the run and count new files afterwards. A new state file shows that classification opened the gate. Zero new state files shows command-only suppression.
- **OpenCode plugin mirror**: `.opencode/plugins/system-spec-gate.js` is the single regular file, 343 lines with mode `100644`. `.skilled/skills/system-spec-kit/runtime/hooks/opencode/system-spec-gate.js` resolves to `../../../../../../.opencode/plugins/system-spec-gate.js` and `.skilled/hooks/spec-gate/opencode/system-spec-gate.js` resolves to `../../../../.opencode/plugins/system-spec-gate.js`, both mode `120000`. `diff -q` exits 0 and no copy or sync script exists. The OpenCode suite imports the plugin from `.opencode/plugins/system-spec-gate.js` at `system-spec-gate.test.cjs:23`, so testing that path covers both links.
- **Vibe playbook drift**: the playbook at `.skilled/skills/system-cli-orchestration/cli-mistral-vibe/manual-testing-playbook/guards/spec-gate-suite.md` expects `tests 3` and `pass 3` on lines 29, 32 and 53 plus `three test lines` on lines 28, 30, 41 and 53, while the suite has 6 tests today and will have 9 after the new cases.

### Data Flow
The test runner spawns a hook process or imports a plugin factory and calls its hook facets. Each adapter passes `process.env` into the core. `commandOnlyMode()` reads a present env key first and otherwise calls `isFlagOn()`, which checks the process environment and then the cached `hook-flags.env`. With the switch on, classify returns closed, enforce returns allow and no state file or telemetry line is written, including for a state opened before the switch was set. With the switch off, the existing classify open path and enforce advise or deny path run. In the live probe, a host that forwards the launching environment sees the exported switch and writes no state file. Default `opencode run` attaches to the long-lived service, whose environment cannot change after start, so that route edits `.skilled/hooks/hook-flags.env` and restarts the service because `hook-flags.cjs:204-210` caches the parsed file once per process.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. Setup records the five baseline counts, the mirror facts, the Vibe drift lines and the pre-smoke OpenCode flag file state. Implementation adds the three cases and the scrub to each of the five suites, then updates the Vibe playbook once the Vibe suite is final. Verification reruns all five suites, runs the live probes per runtime, restores the OpenCode flag file and service state and records outcomes in `implementation-summary.md`.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Per-runtime adapter behavior for flag on, flag off with explicit `0` and flag on plus `AI_SESSION_CHILD=1` | `node --test` for the Claude Code, Codex, OpenCode and Vibe suites and Vitest for the Pi suite |
| Integration | Real hook processes and plugin factories with env scrubs, seeded open state and telemetry checks | `spawnSync`, dynamic `import`, `withEnv`, fake Pi `ExtensionAPI` |
| Manual | Live host forwarding probes, OpenCode default and standalone routes, Codex timeout probe and `/speckit:plan` folder-question smoke | Host CLIs `claude -p`, `pi -p`, `vibe -p --trust`, `opencode run`, `opencode run --standalone` and `codex` with a 60 second timeout |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Core switch at `spec-gate-core.mjs:92` and `spec-gate-core.mjs:135` | Internal | Green | Every flag-on case and smoke would fail |
| Phase 004 command wording before the `/speckit:plan` smoke | Internal | Expected before this phase starts | The smoke would test stale command setup wording |
| Shared resolver cache at `.skilled/hooks/shared/hook-flags.cjs:204-210` | Internal | Green | Default `opencode run` needs a service restart after the flag file edit |
| Built advisor policy-plan module imported by the Pi suite at `spec-gate-pi-extension.vitest.ts:18-26` | Internal | Green | The Pi suite cannot load the core and the 11-test baseline fails |
| Host CLIs for live probes | External | Yellow | A missing CLI or a hanging Codex binary is recorded as `BLOCKED` with its command and timeout |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: a pre-existing test case fails after the edits, a live smoke shows ordinary turns suppressed with the switch off or an existing deny path stops working.
- **Procedure**: revert the phase commit with `git revert <sha>`. No production code is touched. For the OpenCode default smoke, restore `.skilled/hooks/hook-flags.env` from the saved checksum copy and restart the service.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | Nothing | Implementation, because baselines, mirror facts and drift lines are recorded first |
| Implementation | Setup | Verification, because the playbook counts follow the final Vibe suite |
| Verification | Implementation | Phase 006 start and this phase's close |
<!-- /ANCHOR:phase-deps -->

---
