---
title: "Implementation Plan: Phase 2: flag-registry-and-docs"
description: "Document and register SYSTEM_SPEC_GATE_COMMAND_ONLY in the hooks README, the env example and the ENV-REFERENCE Spec Gate table, then prove environment-over-file precedence for this named switch through the CJS and shell resolver tests. Resolver code stays untouched and the local gitignored hook-flags.env is not edited."
trigger_phrases:
  - "flag registry and docs plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 2: flag-registry-and-docs

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Markdown docs plus Node.js CommonJS and bash resolver tests |
| **Framework** | None |
| **Storage** | Markdown tables and the optional gitignored `.skilled/hooks/hook-flags.env` file |
| **Testing** | `node --test .skilled/hooks/shared/hook-flags.test.cjs` with `node:test` and `spawnSync` bash probes |

### Overview
Four tracked files change: `.skilled/hooks/README.md`, `.skilled/hooks/hook-flags.env.example`, `.skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md` and `.skilled/hooks/shared/hook-flags.test.cjs`. The resolver code stays untouched because `isFlagOn()` and `hook_flag_on()` already resolve any named switch with environment-over-file precedence. The handoff proves the work with the `rg -l` command that lists four files, a commented example line that keeps the source default off and a green resolver suite with new cases beyond the 32-test baseline.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] `rg -l SYSTEM_SPEC_GATE_COMMAND_ONLY .skilled/hooks .skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md` exits 1 with no output and `node --test .skilled/hooks/shared/hook-flags.test.cjs` prints `ℹ tests 32`, `ℹ pass 32`, `ℹ fail 0`, matching the Measured Behavior block in `spec.md`.
- [ ] `rg -n 'Some switches in the file are not hook concerns' .skilled/hooks/README.md` prints line 213 and `rg -n '^# SYSTEM_SPEC_GATE_DISABLED=1' .skilled/hooks/hook-flags.env.example` prints line 49.
- [ ] `rg -n '^### Spec Gate' .skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md` prints line 248 and the modern table header prints line 252 with rows ending at line 258.
- [ ] `rg -n 'function isFlagOn|function isTruthy' .skilled/hooks/shared/hook-flags.cjs` prints lines 311 and 162 and `rg -n '^hook_flag_on' .skilled/hooks/shared/hook-flags.sh` prints line 73.

### Definition of Done
- [ ] Every row in `acceptance-criteria.md` is `Met`.
- [ ] `node --test .skilled/hooks/shared/hook-flags.test.cjs` exits 0 with the baseline 32 tests plus the new cases and `ℹ fail 0`.
- [ ] `rg -l SYSTEM_SPEC_GATE_COMMAND_ONLY .skilled/hooks .skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md` prints exactly four paths: hooks README, env example, resolver test and ENV-REFERENCE.
- [ ] `rg -n '^SYSTEM_SPEC_GATE_COMMAND_ONLY=' .skilled/hooks/hook-flags.env.example` prints nothing and the commented line prints one match.
- [ ] `spec.md`, `plan.md` and `tasks.md` agree on the four changed files, the truthy rule and the corrected four-file handoff count.
- [ ] The local gitignored `.skilled/hooks/hook-flags.env` and the resolver code files show no diff.
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Documentation-only registration with contract tests.

### Key Components
- **`.skilled/hooks/README.md`**: the hub switch index, with non-concern switches documented in the paragraph at line 213. Without the prose an operator finds the flag only by reading core source.
- **`.skilled/hooks/hook-flags.env.example`**: the tracked operator template where every switch is commented out. Without the example line the switch is missing from the copy-and-uncomment workflow at `README.md:207`.
- **`.skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md`**: the live inventory `/doctor:env` parses at invocation (`.skilled/commands/doctor/env.md:54`) from the modern `| Variable | Default | Type | Description | Source |` header (`.skilled/commands/doctor/assets/doctor-env.yaml:37`). Without the row the doctor surface cannot list the switch.
- **`.skilled/hooks/shared/hook-flags.test.cjs`**: resolver contract tests for the named switch. Without them nothing pins environment-over-file precedence for `SYSTEM_SPEC_GATE_COMMAND_ONLY` in the CJS resolver or the shell mirror.

### Data Flow
Operators read the README prose and the env example, then export `SYSTEM_SPEC_GATE_COMMAND_ONLY` or save it in `.skilled/hooks/hook-flags.env`. The Phase 1 core helper `commandOnlyMode()` at `spec-gate-core.mjs:135-147` reads the passed environment key first and otherwise calls `isFlagOn('SYSTEM_SPEC_GATE_COMMAND_ONLY')` with no env, which reads `process.env` and then the cached config file resolved by `configPath()` at `hook-flags.cjs:156-158`. The new resolver tests call `isFlagOn(name, env, config)` directly and spawn bash with `HOOK_FLAGS_CONFIG` pointing at a temp file for `hook_flag_on`, mirroring `hook-flags.sh:73-78`. `/doctor:env` reads `ENV-REFERENCE.md` and walks each table whose header matches the modern shape, mapping the five cells directly and rejecting a malformed row or conflicting duplicate name and default or type (`doctor-env.yaml:44`).
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This change touches env precedence and the shared resolver contract, so the surfaces are listed.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `.skilled/hooks/README.md` | Hub index with non-concern switch prose at line 213 | update | Prose names the switch, default off, truthy values, env-over-file rule, restart note, enforcement boundary and agent-writable caveat |
| `.skilled/hooks/hook-flags.env.example` | Tracked operator template with spec-gate line at 49 | update | One commented line near 49, no active assignment |
| `.skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md` | Live inventory for `/doctor:env`, Spec Gate table at lines 252 to 258 | update | One five-cell row with unique name, default `unset (off)`, truthy opt-in type, description and core source |
| `.skilled/hooks/shared/hook-flags.test.cjs` | Resolver tests, named-switch CJS and shell cases at lines 385 to 422 | update | New CJS and shell tests for this named switch, suite exits 0 |
| `.skilled/hooks/shared/hook-flags.cjs` | Canonical resolver, `isTruthy()` at 162 to 166, `isFlagOn()` at 311 to 323, file cache at 204 to 213 | unchanged | `git diff --name-only -- .skilled/hooks/shared/hook-flags.cjs` prints nothing and new tests use the existing resolver |
| `.skilled/hooks/shared/hook-flags.mjs` | ESM facade loading the CJS resolver at lines 11 to 12 and exposing `isFlagOn` on the default export per `shared/README.md:105` | unchanged | `git diff --name-only` prints nothing and the existing facade test still passes |
| `.skilled/hooks/shared/hook-flags.sh` | POSIX shell mirror with `hook_flag_on()` at 73 to 78 and truthy parser at 33 to 41 | unchanged | `git diff --name-only` prints nothing and the new shell test passes |
| `.skilled/hooks/shared/README.md` | Documents the three resolver files and `isFlagOn` at lines 104 to 106 and 202 | unchanged | It already describes the generic named switch and no new symbol is added |
| `.skilled/hooks/hook-flags.env` | Local per-developer config excluded at `.gitignore:391` | not a consumer, no change | Decision: leave untouched, `git check-ignore -v .skilled/hooks/hook-flags.env` prints `.gitignore:391` |
| `/doctor:env` | Reads ENV-REFERENCE at invocation and parses both table shapes (`env.md:54`, `doctor-env.yaml:36-46`) | consumer, unchanged | New row uses the exact modern five-cell shape and unique variable name. The row description names `.skilled/hooks/hook-flags.env` so the preference eligibility rule at `doctor-env.yaml:119` accepts that destination |
| `barter/ai-speckit/overlays/framework/hooks/hook-flags.env` and `hook-flags.env.example` | Overlay-owned copies tracked by `overlay-manifest.json:935-938` and `:2155-2158` | not a consumer in this phase, phase 006 re-bases | No overlay edit here. Phase 006 updates the overlay source and applies it |

Required inventories:
- Same-class producers: `rg -n 'SYSTEM_SPEC_GATE_TRIVIAL_MAX_LINES|SYSTEM_SPEC_GATE_ENFORCE' .skilled/hooks/README.md .skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md` lists the sibling non-concern prose at `README.md:213` and Spec Gate rows at `ENV-REFERENCE.md:254` and `:257`.
- Consumers of changed symbols: `rg -n 'SYSTEM_SPEC_GATE_COMMAND_ONLY' .skilled/hooks .skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md` returns zero matches before the change and four files after.
- Matrix axes: source (unset, env only, file only, env over file), env value (unset, `1`, `0`, empty, truthy spellings `true`, `yes`, `on`), mirror (CJS `isFlagOn`, shell `hook_flag_on`, plus the `.mjs` default export facade) and doc surface (README paragraph, env example line, ENV-REFERENCE row). Required rows: file `1` with no env is on, file `1` with env `0` is off, file `1` with empty env is off, env `1` with no file is on, unset in both is off and each truthy spelling is on.
- Algorithm invariant: in `isFlagOn` and `hook_flag_on`, a present environment key decides even when empty, only an absent key falls through to the config file, and truthy means `1`, `true`, `yes` or `on` with trimmed edges in any case (`hook-flags.cjs:162-166` and `:311-323`, `hook-flags.sh:33-41` and `:53-78`). The documentation invariant is that the README prose and the new row state the same truthy set as `isTruthy()` and never claim command-only turns enforcement off.
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state. Setup records the 32-test baseline and the line anchors. Implementation adds the README prose, the commented example line, the ENV-REFERENCE row and the two resolver tests. Verification reruns the resolver suite, the four-file `rg -l` handoff command, the default-off check and `validate.sh --strict`.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | CJS `isFlagOn('SYSTEM_SPEC_GATE_COMMAND_ONLY', env, config)` for file-only activation, environment `0` and empty overrides, truthy spellings and unset | `node --test .skilled/hooks/shared/hook-flags.test.cjs` |
| Integration | Bash `hook_flag_on SYSTEM_SPEC_GATE_COMMAND_ONLY` with a temp `HOOK_FLAGS_CONFIG` file and environment overrides. `/doctor:env` modern-table row shape checked against the parser contract | `spawnSync` bash probe inside the same `node:test` suite and the documented parser rules in `doctor-env.yaml:36-46` |
| Manual | Four-file handoff grep, commented example line, default-off grep and resolver file diff | `rg -l SYSTEM_SPEC_GATE_COMMAND_ONLY .skilled/hooks .skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md` and `rg -n '^SYSTEM_SPEC_GATE_COMMAND_ONLY=' .skilled/hooks/hook-flags.env.example` |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| `isFlagOn()` in `.skilled/hooks/shared/hook-flags.cjs:311` | Internal | Green | If it did not accept arbitrary named switches the resolver would need code changes and REQ-007 would fail |
| `hook_flag_on()` in `.skilled/hooks/shared/hook-flags.sh:73` | Internal | Green | Without it the shell precedence test in REQ-006 could not run |
| `HOOK_FLAGS_CONFIG` override in `hook-flags.cjs:156-158` and `hook-flags.sh:19-30` | Internal | Green | Without it the shell test would have to write the real repo `hook-flags.env` |
| Phase 1 `COMMAND_ONLY_ENV` and `commandOnlyMode()` in `spec-gate-core.mjs:92` and `:135-147` | Internal | Green | Docs would describe a switch the core ignores |
| `/doctor:env` reference parser contract in `.skilled/commands/doctor/env.md:54` and `doctor-env.yaml:37` | Internal | Green | The new row must keep five cells and a unique name or the inventory parse fails |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: any existing resolver test fails, the example line becomes active so the source default turns on, or the local hook-flags.env or resolver files show a diff.
- **Procedure**: revert the phase commit with `git revert <sha>`. This phase changes docs and tests only, so no runtime behavior changes and unsetting the switch in an operator environment is not needed for rollback. If the example line is somehow uncommented, restore the leading `# ` or revert the file.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | Nothing | Implementation, because the baseline count and line anchors are needed |
| Implementation | Setup and the Phase 1 core read | Verification |
| Verification | Implementation | Phase 003 start and this phase's close |
<!-- /ANCHOR:phase-deps -->

---
