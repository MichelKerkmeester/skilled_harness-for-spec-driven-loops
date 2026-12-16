---
title: "Implementation Plan: Phase 1: hook-core-flag"
description: "Teach the spec-gate core to read SYSTEM_SPEC_GATE_COMMAND_ONLY through one helper and return closed or allow at the five Gate 3 sites the kill switch already guards. Prove it with new cases in the node:test core suite, one of them in a child process that reads the switch from a hook-flags file."
trigger_phrases:
  - "hook core flag plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 1: hook-core-flag

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Node.js ESM (`spec-gate-core.mjs`) calling the CommonJS resolver `hook-flags.cjs` |
| **Framework** | None |
| **Storage** | Per-session gate state files under `.skilled/skills/.state/spec-gate/`, read and never written by the new path |
| **Testing** | `node:test` in `runtime/tests/hooks/spec-gate-core.test.mjs` |

### Overview
One file changes: `spec-gate-core.mjs` gains an exported `COMMAND_ONLY_ENV` constant, one `commandOnlyMode(environment)` helper and five early returns. The helper reads the adapter-passed env key first and otherwise calls `isFlagOn(name)` with no env, the call that reads `hook-flags.env`. The core suite proves flag on, flag off, file-only activation, env-over-file precedence, an already-open state and the binders still accepting.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] `rg -n 'DISABLED_ENV' .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs` still lists lines 86, 2293 and 2502, so the seams have not moved.
- [ ] `node --test .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs` exits 0 before any edit, and its pass count is recorded as the baseline.
- [ ] The Measured Behavior probe in `spec.md` prints `status=open` for both lines.

### Definition of Done
- [ ] Every row in `acceptance-criteria.md` is `Met`.
- [ ] `node --test .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs` exits 0, with the baseline count plus the new cases and zero failures.
- [ ] The probe prints `status=closed` for the `=1` line and `status=open` for the unset line.
- [ ] `spec.md`, `plan.md` and `tasks.md` agree on the five sites.
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Guard-clause early return.

### Key Components
- **`commandOnlyMode(environment)`**: answers whether command-only mode is on. Without it each site would repeat the env-then-file logic, and a site that passed `env` to `isFlagOn()` would silently skip the file.
- **Five early returns**: `classifyIntent()` returns `{ status: 'closed', question: null }`, `evaluateMutation()` returns the existing allow shape, and the three delivery helpers return their no-op value. Without the `evaluateMutation()` return, a state opened before the switch was set would still advise or deny.

### Data Flow
An adapter calls the core with `env: process.env` (or a session env). The helper reads `env.SYSTEM_SPEC_GATE_COMMAND_ONLY`. When that key is set, its truthiness decides. When it is absent, the helper calls `isFlagOn('SYSTEM_SPEC_GATE_COMMAND_ONLY')`, which reads `process.env` then the cached `hook-flags.env`. A true answer returns before any state read or write. `bindGate3Answer()` and `bindQuestionToolAnswer()` do not consult the helper, so a folder answer from a command's setup still binds.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This change touches env precedence, so the surfaces are listed.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `classifyIntent()` (`spec-gate-core.mjs:2293`) | Opens the gate on a write prompt | update | Core test: switch on returns closed and the state dir stays empty |
| `evaluateMutation()` (`:2502`) | Advises or denies a write while the gate is open | update | Core test: seeded open state plus switch on returns allow |
| `shouldDeliverGate3Deferral`, `recordGate3NoticeDelivered`, `rearmGate3NoticeDelivery` (`:431`, `:456`, `:479`) | Relay and mark the one-shot deferral notice | update | Core test: each returns its no-op value with the switch on |
| `bindGate3Answer()`, `bindQuestionToolAnswer()` (`:504`, `:598`) | Bind an operator's folder answer | unchanged | Core test: both accept a valid answer with the switch on |
| `shouldSuppressGate3Delivery()`, `observeGate3QuestionDelivery()` (`:723`, `:802`) | Shadow telemetry for repeat suppression | unchanged | No question is emitted with the switch on, so there is nothing to observe |
| `isFlagOn()` (`.skilled/hooks/shared/hook-flags.cjs:311`) | Resolves a named switch, env over file | not a consumer, called as is | Child-process test with `HOOK_FLAGS_CONFIG` pointing at a temp file |
| Five runtime adapters | Pass `process.env` into the core | unchanged here, tested in phase 005 | Phase 005 suites |

Required inventories:
- Same-class producers: `rg -n 'DISABLED_ENV|gate3EmissionBlocked|isChildSession' spec-gate-core.mjs` lists every site a kill switch guards. The five updated sites are the ones that emit or enforce Gate 3.
- Consumers of the new symbol: `rg -n 'COMMAND_ONLY_ENV|SYSTEM_SPEC_GATE_COMMAND_ONLY' .skilled --glob '*.{mjs,cjs,js,ts}'` lists the core and its test only.
- Matrix axes: env key (unset, `1`, `0`), file value (absent, `1`), gate state (none, open), child marker (unset, `1`). Required rows: unset/absent/open, `1`/absent/none, `1`/absent/open, unset/`1`/none in a child process, `0`/`1`/none in a child process, `1`/absent/none with child `1`.
- Algorithm invariant: an env key that is present, even empty, decides and the file is not read. Only an absent key falls through to the file.
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. Setup records the baseline suite count and the probe output. Implementation adds the constant, the helper and the five returns to `spec-gate-core.mjs`, then the test cases. Verification reruns the suite and the probe.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | `classifyIntent`, `evaluateMutation`, the three delivery helpers and both binders with the switch on and off | `node --test .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs` |
| Integration | File-only activation and env-over-file precedence, each in a child process so the resolver cache starts empty | `execFileSync(process.execPath, …)` with `HOOK_FLAGS_CONFIG` set, inside the same suite |
| Manual | The Measured Behavior probe from `spec.md` against a scratch git repo | `node probe.mjs <scratch repo>` |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| `isFlagOn()` in `.skilled/hooks/shared/hook-flags.cjs` | Internal | Green | Without it only an exported variable works and REQ-004 fails |
| `HOOK_FLAGS_CONFIG` override in `configPath()` | Internal | Green | Without it the file-only test would have to write the real `hook-flags.env` |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: any existing core case fails with the switch unset, or a runtime reports Gate 3 silent without the switch.
- **Procedure**: revert the phase commit with `git revert <sha>`. The switch is opt-in, so unsetting `SYSTEM_SPEC_GATE_COMMAND_ONLY` is the immediate mitigation before the revert lands.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | Nothing | Implementation, because the baseline count is needed for the delta |
| Implementation | Setup | Verification |
| Verification | Implementation | Phase 002 start and this phase's close |
<!-- /ANCHOR:phase-deps -->
