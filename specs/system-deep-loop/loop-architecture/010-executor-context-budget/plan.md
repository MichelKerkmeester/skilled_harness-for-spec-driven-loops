---
title: "Implementation Plan: Executor context budget"
description: "Adds an optional contextBudget control to the deep loop executor config and translates it per executor kind into that CLI's own context controls. Includes a usage-per-step measurement script, prompt read and log rules, a reducer summary, and a quota failover handoff document."
trigger_phrases:
  - "executor context budget plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Executor context budget

<!-- SPECKIT_LEVEL: 3 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript (executor config, capabilities) and CommonJS Node scripts (fanout-run, quota-failover-run, context-budget lib) |
| **Framework** | None. Plain Node.js with node:test and vitest |
| **Storage** | None. JSON session exports and JSONL call logs are read, never written by the new code paths except handoff.md and vibe config.toml |
| **Testing** | vitest (runtime/tests/unit) and node:test (deep-loop/scripts/tests) |

### Overview
This implements an optional `contextBudget` object on the deep loop executor config so an operator can cap what each executor step spends on context. A new lib module translates the three budget controls (compactAtTokens, skipProjectContext, toolOutputBytes) into each executor kind's own flags, env vars, or config file keys, and the fanout and quota failover runners wire that translation into their spawn calls. A usage-per-step script measures the baseline, prompt templates and agent mirrors gain read and log rules plus a reducer summary rule, and quota failover writes a handoff.md when the budget channel fails over.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented (spec.md REQ-001 through REQ-010)
- [x] Success criteria measurable (acceptance-criteria.md, each criterion names a command and an expected output)
- [x] Dependencies identified (section 6, all Green)

### Definition of Done
- [ ] All acceptance criteria met (acceptance-criteria.md rows all Pass)
- [ ] `cd runtime && npx vitest run --no-coverage tests/unit/context-budget.vitest.ts tests/unit/usage-per-step.vitest.ts tests/unit/executor-config.vitest.ts tests/unit/executor-adapter-capabilities.vitest.ts tests/unit/quota-failover-run.vitest.ts` prints all test files passed
- [ ] `cd runtime && npx vitest run --no-coverage tests/unit/fanout-run.vitest.ts` prints 257 passed
- [ ] `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-deep-loop/loop-architecture/010-executor-context-budget --strict` prints RESULT: PASSED
- [ ] Docs updated (spec/plan/tasks/acceptance-criteria/implementation-summary plus cli references and agent mirrors)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Config addition with per-adapter translation. One new nullable field on the executor config, one new lib module that owns the per-kind mapping, and thin wiring in the two runners that spawn executors.

### Key Components
- **executor-config.ts**: owns the `contextBudgetSchema` (nullable, default null) and the `ExecutorContextBudgetSurface` type. Added to the config parse path after governor.
- **executor-adapter-capabilities.ts**: owns `contextBudgetSurface` per executor kind, declaring which channel each kind supports (flag, env, config-file, inherited) and which controls are not supported.
- **runtime/scripts/lib/context-budget.cjs**: owns the translation. `applyContextBudget` splices argv flags, `mergeBudgetEnv` merges env vars, `applyConfigToml` edits vibe config.toml with a TOML-aware writer, `formatNotSupportedWarnings` reports unsupported controls on stderr.
- **fanout-run.cjs**: wires the translation into buildLineageCommand via `contextBudgetTranslation`, `spliceBudgetArgs`, `mergeBudgetEnv`, `contextBudgetReport`. Keeps budget args out of the invocation fingerprint by passing `budgetArgIndexes` to `buildInvocationFingerprintPayload`.
- **quota-failover-run.cjs**: reads the budget from env `DEEP_LOOP_CONTEXT_BUDGET` (JSON), applies it in `attemptFor` through the prompt argument index, and writes handoff.md on quota failure when a next candidate exists.
- **runtime/scripts/usage-per-step.cjs**: reads an export.json plus the session journal and prints per-step usage with UNKNOWN per field when a source is missing.

### Data Flow
Operator sets `contextBudget` in the executor config or `DEEP_LOOP_CONTEXT_BUDGET` in env. The runner parses it through `contextBudgetSchema`, looks up the kind's surface in the capabilities table, and calls the lib to produce argv additions, env additions, or a config file edit. Unsupported controls produce a stderr warning and are never guessed. The spawn then runs with the translated controls. The invocation fingerprint filters the budget argv indexes so the same logical invocation keeps the same identity whether or not a budget is set. Separately, usage-per-step reads export.json and the journal to report input, cached, and output tokens per step.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This is a feature, not a fix, but the change touches env precedence, schema boundaries, and shared policy, so the inventory below records each surface.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| executor-config.ts schema | Owns executor config parsing | update: added contextBudgetSchema, nullable default null | executor-config.vitest.ts parsing tests |
| EXECUTOR_KIND_FLAG_SUPPORT | Declares which kinds take which flags | unchanged: contextBudget deliberately not added, it is universal and optional | executor-adapter-capabilities.vitest.ts |
| executor-adapter-capabilities.ts | Declares per-kind adapter capability | update: added contextBudgetSurface to the interface and all 6 entries | executor-adapter-capabilities.vitest.ts |
| fanout-run.cjs buildLineageCommand | Builds the spawn argv and env per attempt | update: budget translation wired before fingerprint, fingerprint filters budgetArgIndexes | context-budget.vitest.ts adapter wiring tests, fanout-run.vitest.ts |
| buildInvocationFingerprintPayload | Builds the identity payload from argv | update: accepts budgetArgIndexes and filters them out of the payload | fingerprint invariance test in context-budget.vitest.ts |
| finalizeLineageCommand | Records effectiveConfig and redactedArgs | update: adds optional contextBudget to effectiveConfig only when set, redactedArgs computed separately and still shows budget args | fanout-effective-config.vitest.ts, fanout-lineage-run-identity.vitest.ts |
| quota-failover-run.cjs attemptFor | Spawns one failover candidate | update: withBudget wrapper applies env budget via promptArgIndex | quota-failover-run.vitest.ts, context-budget.vitest.ts failover tests |
| quota failover main loop | Tracks candidates and writes state | update: writes handoff.md on quota failure when a next candidate exists | context-budget.vitest.ts handoff tests |
| prompt pack templates | Render the iteration prompt | update: added READ AND LOG RULES and READ THE REDUCER SUMMARY constraint bullets | prompt-pack.vitest.ts, golden fixtures regenerated |
| agent mirrors (.skilled, .claude) | Carry the agent instructions | update: invariant bullets and state reading steps | check-agent-mirror-sync.cjs --all prints OK |
| cli reference docs | Document each executor CLI | update: appended CONTEXT BUDGET CONTROLS section per kind | manual review, version bumps per sk-doc rule |
| dispatch-iteration.cjs singleIterationLineage | Builds the lineage every kind's command is built from | update: carries contextBudget from the new --context-budget JSON flag into the lineage the shared builder receives, null when absent | dispatch-iteration.vitest.ts flag contract and per-kind lineage cases |
| dispatch-iteration.cjs buildClaudeDispatch | Delivers the claude command and its env | update: passes the builder's budget env as dispatchEnv so it reaches the child after the per-kind filter | dispatch-iteration.vitest.ts claude env case |
| executor-audit.ts DISPATCH_ENV_KEYS | Admits post-filter dispatch env keys per kind | update: budget env keys added for cli-claude-code and cli-opencode | executor-audit suites, dispatch-iteration.vitest.ts env cases |
| deep-research.yaml and deep-review.yaml cli_dispatch_args | Render the dispatch command line | update: renders --context-budget from config.executor.contextBudget as single-line JSON or literal null | executor-branch-contract.vitest.ts |

Required inventories:
- Same-class producers: `rg -n 'governor' runtime/lib/deep-loop/executor-config.ts` shows the pattern contextBudget follows.
- Consumers of changed symbols: `rg -n 'contextBudget|contextBudgetSurface|applyContextBudget' runtime --glob '*.ts' --glob '*.cjs'` lists every consumer.
- Matrix axes: executor kind (6) times control (3) times channel (flag, env, config-file, inherited, not-supported). Every row is either mapped to a plan-known control or reported not-supported on stderr.
- Algorithm invariant: the invocation fingerprint never changes when only the budget changes. Adversarial cases: budget args at the end of argv, budget args before a trailing dash, env-only channels, config-file channels. All covered by the fingerprint invariance test.
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.

Phase 1 measures the baseline with the new usage-per-step script. Phase 2 adds the config field, the lib, the adapter wiring, the failover channel, the prompt rules, and the docs. Phase 3 runs every suite, the strict validator, and the proof run.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | context-budget lib goldens, TOML writer, per-kind adapter wiring, fingerprint invariance, failover budget and handoff, usage-per-step parsing, executor-config parsing | vitest |
| Integration | fanout-run full suite (257 tests), quota-failover-run suite, effective-config and lineage-identity suites, prompt-pack and golden suites | vitest |
| Loop scripts | deep-loop/scripts/tests including loop.test.cjs | node:test |
| Manual | usage-per-step.cjs proof run on the 5 recorded baselines, validate.sh --strict on this packet | node, bash |

The one command that answers "is it done" is the strict validator plus the vitest run listed in Definition of Done. Both must print PASSED and all-passed respectively.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Node.js v26 | External | Green | All scripts and tests stop |
| vitest in runtime | Internal | Green | Unit and integration suites stop |
| system-spec-kit build (dist) | Internal | Green | validate.sh and mirror checks stop |
| Baseline export.json files under ~/muesli-recovery/lanes | External | Green | P7 measurement and the proof run have no input |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: Any acceptance criterion fails after merge, or a spawned executor misbehaves under a translated budget control.
- **Procedure**: Revert the commits listed in implementation-summary.md. The config field is nullable with default null, so removing the wiring returns every runner to its prior behavior with no data migration. handoff.md files already written are plain text and can be deleted. The vibe config.toml edit is applied per run to a copied file, so no persistent state needs cleanup.
<!-- /ANCHOR:rollback -->

---


---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Phase 1: Setup (baseline measurement) | None | Phase 2 (the plan numbers come from the baseline) |
| Phase 2: Implementation | Phase 1 | Phase 3 |
| Phase 3: Verification | Phase 2 | Close |
<!-- /ANCHOR:phase-deps -->

---


---

<!-- ANCHOR:dependency-graph -->
## L3: DEPENDENCY GRAPH

```
┌──────────────┐     ┌──────────────┐     ┌──────────────┐
│  P7 measure  │────►│  P1 config   │────►│  P2/P3 lib   │
│  baseline    │     │  +surface    │     │  +adapters   │
└──────────────┘     └──────────────┘     └──────┬───────┘
                                                 │
                          ┌──────────────────────┼──────────────────────┐
                          │                      │                      │
                    ┌─────▼─────┐          ┌─────▼─────┐          ┌─────▼─────┐
                    │ P5 failover│          │ P4/P6     │          │ P7 docs   │
                    │ handoff    │          │ prompts   │          │ cli refs  │
                    └─────┬─────┘          └─────┬─────┘          └─────┬─────┘
                          │                      │                      │
                    └─────┴──────────────────────┴──────────────────────┘
                          │
                    ┌─────▼─────┐
                    │  Verify   │
                    │  + commit │
                    └───────────┘
```

### Dependency Matrix

| Component | Depends On | Produces | Blocks |
|-----------|------------|----------|--------|
| P7 usage-per-step script | None | Baseline numbers, measurement tool | P2 (plan numbers), summary |
| P1 config schema + surface | P7 | contextBudgetSchema, contextBudgetSurface | P2, P3 |
| P2/P3 lib + adapter wiring | P1 | Translated argv/env/config per kind | P4, P5, verification |
| P5 failover budget + handoff | P2 | DEEP_LOOP_CONTEXT_BUDGET channel, handoff.md | Verification |
| P4/P6 prompt rules + reducer summary | P2 | Template and mirror bullets, golden fixtures | Verification |
| P7 cli docs + mirrors | P2, P4 | CONTEXT BUDGET CONTROLS sections, synced mirrors | Verification |
| Verification + commits | All above | Green suites, PASSED validator, clean tree | Close |
<!-- /ANCHOR:dependency-graph -->

---

<!-- ANCHOR:critical-path -->
## L3: CRITICAL PATH

1. **P7 baseline measurement** - already done, numbers recorded in spec.md - CRITICAL
2. **P1 config schema and surface** - already done, tests green - CRITICAL
3. **P2/P3 lib and adapter wiring** - already done, tests green - CRITICAL
4. **P5 failover channel and handoff** - already done, tests green - CRITICAL
5. **Packet docs and strict validation** - remaining, the long pole - CRITICAL
6. **Full verification re-run and commits** - remaining - CRITICAL

**Total Critical Path**: The remaining work is the packet docs, the strict validator, the verification re-run, and the commits. The implementation itself is done and tested.

**Parallel Opportunities**:
- Packet docs (plan, tasks, acceptance criteria) can be written while the verification suites re-run.
- cli docs and mirror syncs are independent of the packet docs.
<!-- /ANCHOR:critical-path -->

---

<!-- ANCHOR:milestones -->
## L3: MILESTONES

| Milestone | Description | Success Criteria | Target |
|-----------|-------------|------------------|--------|
| M1 | Baseline measured | `node runtime/scripts/usage-per-step.cjs <export.json>` prints per-step usage for all 5 baselines | Done |
| M2 | Budget translation working | context-budget.vitest.ts prints 20 passed, fanout-run.vitest.ts prints 257 passed | Done |
| M3 | Packet validated and committed | validate.sh --strict prints RESULT: PASSED, git status clean, cbud-summary.md written | In progress |
<!-- /ANCHOR:milestones -->

---

## L3: ARCHITECTURE DECISION RECORD

### ADR-001: Budget kept out of the invocation fingerprint

**Status**: Accepted

**Context**: The fanout runner builds an invocation fingerprint from the spawn argv so the same logical invocation keeps the same identity across retries. Adding budget flags to argv would change the fingerprint for the same logical run.

**Decision**: Adapters pass `budgetArgIndexes` and `buildInvocationFingerprintPayload` filters those indexes out of the payload. Env and config-file channels never enter the payload. `redactedArgs` (the preview) is computed separately and still includes the budget args so the operator sees them.

**Consequences**:
- Positive: the same logical invocation keeps its identity whether or not a budget is set, so lineage and retry logic are unaffected.
- Negative: two runs that differ only in budget share a fingerprint. Mitigation: effectiveConfig records the contextBudget when set, so the difference is still visible in the lineage record.

**Alternatives Rejected**:
- Include budget args in the fingerprint: rejected because it would split one logical invocation into many identities and break retry and lineage assumptions.

### ADR-002: contextBudget shaped like governor, universal and optional

**Status**: Accepted

**Context**: The config already has a governor object with per-kind translation. The budget needs the same shape but must not be gated per kind.

**Decision**: contextBudget is a nullable object with default null, added after governor in the schema. It is not added to EXECUTOR_KIND_FLAG_SUPPORT and not added to the allOptionalFields scan. Every kind accepts it; kinds that cannot honor a control report not-supported on stderr.

**Consequences**:
- Positive: one config shape for all kinds, no per-kind config schema split.
- Negative: a kind can silently accept a budget it cannot honor. Mitigation: formatNotSupportedWarnings always reports unsupported controls on stderr, never guesses.

**Alternatives Rejected**:
- Per-kind config fields: rejected because it duplicates the schema six times and invites drift.

### ADR-003: Unsupported controls are reported, never guessed

**Status**: Accepted

**Context**: Each executor CLI exposes different context controls, and some plan-named controls have no equivalent in some CLIs.

**Decision**: Only controls confirmed on the installed CLI are mapped. Anything else maps to not-supported with its confirmed reason, reported on stderr via formatNotSupportedWarnings. The mapping table lives in the lib and in each cli-* reference.

**Consequences**:
- Positive: no silent misconfiguration, the operator always knows what was not applied.
- Negative: some budgets apply partially. Mitigation: the stderr warning names each unapplied control.

**Alternatives Rejected**:
- Best-effort guessing: rejected because a wrong guess is worse than a loud skip.

**Amendment (refinement pass)**: codex `toolOutputBytes` now converts to `tool_output_token_limit` at four bytes per token. That is not a guess in the sense above: Codex itself counts tool output in approximate tokens with the four-byte estimate its open-source truncation code uses, so the converted cap is as precise as Codex's own count. The installed binary does not expose the ratio, which the codex reference states.

### ADR-004: Handoff preamble single-line for argv, double-newline for stdin

**Status**: Accepted

**Context**: Quota failover passes the handoff preamble to the next candidate either as an argv prompt or on stdin, and the call logs are line-based.

**Decision**: The preamble is single-line when it travels in argv (so line-based call logs stay parseable) and uses `\n\n` when it travels on stdin. handoff.md is written to dirname(resolveQuotaStateFile(env)) when that resolves, else os.tmpdir(). The fallback is the bare prompt plus a stderr note.

**Consequences**:
- Positive: call logs stay line-parseable, the handoff document has a predictable home.
- Negative: handoff.md used one shared path per state file directory, so concurrent failovers could collide. Resolved in the refinement pass: each handoff file is named per process and time under `quota-handoffs/`.

**Alternatives Rejected**:
- Always multi-line preamble: rejected because it breaks line-based call log parsing.

### ADR-005: A default budget is on, with an explicit opt-out

**Status**: Accepted

**Context**: The measured baselines show 88k to 150k input tokens per step, and an opt-in budget that nobody sets saves nothing. Executor defaults compact late (Codex and Vibe models near the window) and let tool output run to 50KB or more.

**Decision**: The research and review config templates carry `executor.contextBudget` = `compactAtTokens` 160000, `toolOutputBytes` 16000, `skipProjectContext` null. `--context-budget=<json>` changes it, `--context-budget=off` writes null, and a fan-out root budget reaches every lineage entry that names none. `skipProjectContext` stays off by default because the project instruction files carry repo rules an iteration must follow.

**Consequences**:
- Positive: every new run is bounded without operator action, and an existing config without the key still dispatches unchanged (the YAMLs render `null`).
- Negative: 160000 can compact a long iteration that would have fit a larger window. Mitigation: it sits above the measured average context per step, and the opt-out is one flag. 16000 bytes matches Vibe's own bash default and sits inside Claude Code's 4000 to 128000 character range.
- pi and opencode print a not-supported warning for `compactAtTokens` on every default run; pi compaction stays off by deliberate default.

**Alternatives Rejected**:
- Keep the budget opt-in: rejected because nothing set it and the measured cost stayed.
- Default `skipProjectContext: true`: rejected because it drops repo rules from the iteration.

---
