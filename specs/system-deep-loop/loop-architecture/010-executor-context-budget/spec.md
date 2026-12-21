---
title: "Feature Specification: Executor context budget for system-deep-loop dispatch"
description: "Every executor the deep-loop runtime dispatches reads whole files and whole state logs into its context, and the measured baselines show 88k to 150k input tokens per step. This packet adds a per-executor context budget, per-kind control mapping, read and log rules in the iteration prompts, a quota-failover handoff, and a usage-per-step measurement script."
trigger_phrases:
  - "executor context budget"
  - "context budget executor"
  - "usage per step"
  - "compactAtTokens budget control"
  - "toolOutputBytes budget control"
  - "skipProjectContext budget control"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core + level2-verify + level3-arch | v2.4 -->
# Feature Specification: Executor context budget for system-deep-loop dispatch

<!-- SPECKIT_LEVEL: 3 -->

---

## EXECUTIVE SUMMARY

Measured Vibe exports show every deep-loop executor spends 88k to 150k input tokens per step, with file reads 50 to 84 percent of input, because the briefs say "read completely" and no executor runs under a context budget. This packet adds an optional `contextBudget {compactAtTokens, toolOutputBytes, skipProjectContext}` to the executor config, translates it per executor kind through only the controls each CLI is known to expose, and reports every control a kind cannot honor as not supported instead of guessing. It also puts read and log rules into the research and review iteration prompts, writes a handoff file on quota failover, and ships `usage-per-step.cjs` so the before and after input per step is measurable. A refinement pass confirmed every mapping against the installed CLIs, corrected the Claude Code output cap and completed the codex, opencode and vibe mappings, and turned a default budget on for `/deep:research` and `/deep:review` with `--context-budget=off` as the opt-out.

**Key Decisions**: the budget stays out of the invocation fingerprint (budget argv entries are excluded by index, env and config-file channels never enter the payload), native gets no flags because it inherits the parent session, pi compaction stays off because its threshold is window-relative and set only in settings files, and a default budget (`compactAtTokens` 160000, `toolOutputBytes` 16000) is on through the config templates.

**Critical Dependencies**: none blocking. Every mapping is confirmed against the installed CLI (codex 0.177.4, claude 2.1.353, opencode 2.5.1, pi 1.10.0, vibe 3.2.4); `implementation-summary.md` records how each was confirmed.

---
<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 3 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-20 |
| **Branch** | `main` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement

Every executor the system-deep-loop runtime dispatches runs with its own default context handling, and the iteration briefs tell it to read files and state logs completely. The measured baselines show the cost: 754 steps at 112.7M input tokens for one research run, an average of 88k to 150k input tokens per step across five runs, with whole-file reads of 33 to 64KB and files reread up to 137 times. Vibe compaction fires near 250k tokens because `auto_compact_threshold` is unset, so a step can carry a quarter-million tokens before anything compacts.

### Purpose

Cut input tokens per step for every executor the runtime dispatches, in every mode, by giving each executor an optional context budget translated through only the controls it actually exposes, and by making the iteration prompts themselves read less.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior

Command (run from the system-deep-loop skill root):

```bash
node runtime/scripts/usage-per-step.cjs \
  b119=~/muesli-recovery/lanes/b119-run/out \
  fcx=~/muesli-recovery/lanes/fcx-run/out \
  fes=~/muesli-recovery/lanes/fes-run/out \
  lv=~/muesli-recovery/lanes/lv-run/out \
  vr8=~/muesli-recovery/lanes/vr8-run/out
```

Verbatim output (baseline, before this packet's prompt changes):

```json
[
  {"executor":"b119","steps":754,"totalInputTokens":112724314,"cachedInputTokens":111897600,"outputTokens":394913,"averageContextPerStepTokens":149502},
  {"executor":"fcx","steps":241,"totalInputTokens":34938048,"cachedInputTokens":34651136,"outputTokens":153121,"averageContextPerStepTokens":144971},
  {"executor":"fes","steps":204,"totalInputTokens":22707366,"cachedInputTokens":22449664,"outputTokens":187037,"averageContextPerStepTokens":111311},
  {"executor":"lv","steps":120,"totalInputTokens":14164638,"cachedInputTokens":14025728,"outputTokens":78971,"averageContextPerStepTokens":118039},
  {"executor":"vr8","steps":43,"totalInputTokens":3802499,"cachedInputTokens":3703296,"outputTokens":63473,"averageContextPerStepTokens":88430}
]
```

Each entry also carries a `journal` cross-check read from the session journal next to the export, and an `unknown` list that names any field the usage output could not supply. An executor whose usage output cannot be read reports `UNKNOWN` on every field instead of failing the report.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope

- Add an optional `contextBudget {compactAtTokens, toolOutputBytes, skipProjectContext}` block to the executor config, universal across kinds the way `governor` is.
- Add `runtime/scripts/lib/context-budget.cjs`, which translates the budget per kind through only the controls the plan lists as known, and reports a control marked UNKNOWN as not supported.
- Call the translation from every `LINEAGE_COMMAND_ADAPTERS` entry in `fanout-run.cjs` and from `attemptFor` in `quota-failover-run.cjs`, keeping the budget out of the invocation fingerprint.
- Thread the budget through `dispatch-iteration.cjs`: one `--context-budget` JSON flag rendered by the research and review workflow YAMLs from `config.executor.contextBudget`, parsed into the dispatch context and carried on the lineage the shared `buildLineageCommand` receives, so every CLI kind's single-iteration command carries the budget on the surface its kind exposes. Native stays refused, and a null or absent budget leaves the built command byte-identical.
- Add read and log rules (grep first, at most 80 lines per read, gates and diffs to a log, failure count then tail -40) to the research and review iteration templates, the fan-out CLI output contract, and the `@deep-research` and `@deep-review` agent definitions.
- Write a handoff file from the failed attempt's last state on quota failover and start the next attempt by reading it, with the bare prompt as fallback.
- Have research and review iterations read a reducer summary plus the last 50 JSONL rows instead of the whole state log, keeping open questions verbatim and consulting, never editing, the reducer-owned list of what earlier iterations read.
- Add `runtime/scripts/usage-per-step.cjs` with a unit test, and record the baseline numbers above.
- Confirm each mapping against the installed CLI and correct or complete it: claude `bashOutputMaxChars` through `--settings` and the 100000 compact-window floor, codex `tool_output_token_limit` at four bytes per token, opencode `tool_output.max_bytes` merged into `OPENCODE_CONFIG_CONTENT`, vibe `include_project_context = false`.
- Turn a default budget on through the research and review config templates, add `--context-budget=<json>|off` to `/deep:research` and `/deep:review`, and let a root fan-out `contextBudget` reach every lineage entry that names none.
- Apply the failover budget on every helper path (pooled attempts, a call with no pool, a Vibe call) and name each handoff file per call.
- Point the read rules at the reducer-owned sections (research `SOURCES ALREADY READ`, review `FILES UNDER REVIEW`) as read-only, and regenerate the compiled deep command contracts.
- Launch the OpenCode, Pi and Vibe items of `/deep:loop` through `quota-failover-run.cjs`, so they take `DEEP_LOOP_CONTEXT_BUDGET` when it is set. Codex, Claude Code and native items keep their executor's own defaults.

### Out of Scope

- Live measurement on non-Vibe runtimes - no usage output is left there, so those executors report UNKNOWN.
- Routing the single-iteration dispatch through `quota-failover-run.cjs` - no code path hands a dispatch off to the failover helper today (verified by grep across the runtime and by git history), so there is no handoff point to pass `DEEP_LOOP_CONTEXT_BUDGET` at; the env channel remains the interface for the operator-copied single-dispatch commands the cli-* docs document.
- Per-agent context controls in the native agent mirrors - Codex agent roles and Vibe agent profiles accept compaction keys, but the mirrors are generated by system-spec-kit's agent generators, so wiring them is a generator change outside this packet.
- Compaction for opencode and pi - both compact at the model window minus a buffer, so an absolute threshold needs each model's window, which the command builder does not know.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts` | Modify | contextBudget schema field and per-kind budget surface in EXECUTOR_ADAPTER_CAPABILITIES |
| `.skilled/skills/system-deep-loop/runtime/scripts/lib/context-budget.cjs` | Create | Per-kind budget translation, config-file writer, not-supported reporting |
| `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs` | Modify | Budget call in every lineage adapter, fingerprint exclusion, CLI contract read rules |
| `.skilled/skills/system-deep-loop/runtime/scripts/quota-failover-run.cjs` | Modify | Budget in attemptFor, handoff.md on failover |
| `.skilled/skills/system-deep-loop/runtime/scripts/usage-per-step.cjs` | Create | Per-step usage measurement over Vibe exports and journals |
| `.skilled/skills/system-deep-loop/deep-research/assets/prompt-pack-iteration.md.tmpl` | Modify | Read and log rules, reducer summary rule |
| `.skilled/skills/system-deep-loop/deep-review/assets/prompt-pack-iteration.md.tmpl` | Modify | Read and log rules, reducer summary rule |
| `.skilled/skills/system-deep-loop/deep-research/SKILL.md` | Modify | Read-state rule reads reducer summary plus last 50 rows |
| `.skilled/skills/system-deep-loop/deep-review/SKILL.md` | Modify | Same rule for review |
| `.skilled/agents/deep-research.md` and `.claude/agents/deep-research.md` | Modify | Agent definition read rules and state reading |
| `.skilled/agents/deep-review.md` and `.claude/agents/deep-review.md` | Modify | Same for review |
| `runtime/tests/unit/context-budget.vitest.ts` | Create | Golden argv per kind, fingerprint invariance, failover budget and handoff |
| `.skilled/skills/system-deep-loop/runtime/scripts/dispatch-iteration.cjs` | Modify | `--context-budget` flag, parser, lineage threading, claude dispatchEnv delivery |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts` | Modify | Budget env keys admitted to the post-filter dispatchEnv channel per kind |
| `.skilled/commands/deep/assets/deep-research.yaml` and `deep-review.yaml` | Modify | Render `config.executor.contextBudget` into the dispatch args |
| `runtime/tests/unit/dispatch-iteration.vitest.ts` | Modify | Flag contract, per-kind golden argv and env, null-budget byte-identical cases |
| `runtime/tests/unit/usage-per-step.vitest.ts` | Create | Measurement script unit test with a small fixture |
| `runtime/tests/fixtures/golden-research-default/*` and `golden-review-default/*` | Modify | Regenerated golden prompt-pack fixtures |
| cli-* `references/cli-reference.md` and cli-mistral-vibe `references/guards-and-hooks.md` | Modify | Document the new controls per CLI |
| `.skilled/skills/system-deep-loop/deep-research/assets/deep-research-config.json` and `deep-review/assets/deep-review-config.json` | Modify | Default `executor.contextBudget` |
| `.skilled/commands/deep/research.md`, `review.md` and both `assets/*-presentation.txt` | Modify | `--context-budget=<json>\|off` flag and its config mapping |
| `.skilled/commands/deep/assets/compiled/*.contract.markdown` | Regenerate | Compiled contracts fresh against their sources |
| `.skilled/skills/system-deep-loop/SKILL.md`, its JSON metadata and `changelog/v2.3.9.0.md` | Modify | Hub rule, version 2.3.9.0, changelog |
| `runtime/tests/unit/executor-config.vitest.ts` | Modify | Root fan-out budget inheritance cases |
| `.skilled/commands/deep/assets/deep-loop.yaml`, `.skilled/commands/deep/loop.md` and `deep-loop/scripts/tests/loop.test.cjs` | Modify | Launch rule for OpenCode, Pi and Vibe loop items, and its contract test |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set

```text
.skilled/skills/system-deep-loop/runtime/scripts/lib/context-budget.cjs
.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs
.skilled/skills/system-deep-loop/runtime/scripts/quota-failover-run.cjs
.skilled/skills/system-deep-loop/runtime/scripts/usage-per-step.cjs
.skilled/skills/system-deep-loop/runtime/scripts/dispatch-iteration.cjs
.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts
.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts
.skilled/commands/deep/assets/deep-research.yaml
.skilled/commands/deep/assets/deep-review.yaml
.skilled/skills/system-deep-loop/deep-research/assets/deep-research-config.json
.skilled/skills/system-deep-loop/deep-review/assets/deep-review-config.json
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | `parseExecutorConfig` accepts a `contextBudget` block on every executor kind and rejects a control with a wrong type or value, and a null budget changes no command byte. |
| REQ-002 | `applyContextBudget(kind, budget)` maps each set control to the kind's known control and reports every other set control as not supported with a reason, never a guessed value. |
| REQ-003 | Every `LINEAGE_COMMAND_ADAPTERS` entry applies the budget, and the invocation fingerprint is identical with and without a budget for the same lineage. |
| REQ-004 | `attemptFor` in `quota-failover-run.cjs` applies the budget from the `DEEP_LOOP_CONTEXT_BUDGET` environment channel per executor kind. |
| REQ-005 | On quota failover with a next candidate, a handoff file named for the call is written under `quota-handoffs/` from the failed attempt's captured output and the next attempt's prompt starts by reading it; when no handoff can be written the next attempt reruns the bare prompt and says so on stderr. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-006 | The research and review iteration templates, the fan-out CLI output contract, and the `@deep-research` and `@deep-review` agent definitions carry the read and log rules: `rg -n` first, at most 80 lines per read, no whole reads over 300 lines, gates and diffs to a log file, failure count then `tail -40`. |
| REQ-007 | Research and review iterations read the reducer summary plus the last 50 JSONL rows instead of the whole state log, keep open questions verbatim, and consult the reducer-owned section that lists what earlier iterations read (research `SOURCES ALREADY READ`, review `FILES UNDER REVIEW`) without editing it. |
| REQ-008 | `usage-per-step.cjs` prints steps, total input, cached input, output and average context per step as JSON for each export it is given, and reports UNKNOWN for any executor whose usage output it cannot read. |
| REQ-009 | Native gets no budget flags because it inherits the parent session, and that is documented in the capabilities record and the cli docs. |
| REQ-010 | The golden prompt-pack fixtures are regenerated and the prompt-rendering catalog and playbook entries describe the new constraint lines. |
| REQ-011 | `dispatch-iteration.cjs` accepts the budget as one `--context-budget` JSON flag, threads it into the lineage the shared `buildLineageCommand` receives for every CLI kind, delivers env-surface controls to the child through the post-filter dispatch env channel, keeps native refused, and leaves the built command byte-identical when the budget is null or absent. |
| REQ-012 | The research and review workflow YAMLs render `config.executor.contextBudget` into the dispatch args as one single-line JSON object when set and the literal `null` when unset, so a packet written before the key existed still dispatches. |
| REQ-013 | Each kind maps every control its installed CLI is confirmed to expose: claude `bashOutputMaxChars` through `--settings` plus the compact-window floor, codex `tool_output_token_limit` at four bytes per token, opencode `tool_output.max_bytes` in the inline config, vibe `include_project_context = false`; `contextBudgetSurfaces` lists every surface a kind uses. |
| REQ-014 | A default budget is on for `/deep:research` and `/deep:review` through the config templates, `--context-budget=<json>\|off` changes or drops it, and a root fan-out `contextBudget` reaches every lineage entry that names none while an entry's own null opts out. |
| REQ-015 | The failover helper applies the budget to a call with no pool for its model and to a Vibe call, merges an opencode output cap into the inherited inline config, and names each handoff file per call. |
| REQ-016 | The compiled `/deep:research` and `/deep:review` contracts are fresh against their sources after every source edit in this packet. |
| REQ-017 | The `/deep:loop` workflow launches OpenCode, Pi and Vibe items through the live tree's `quota-failover-run.cjs`, so a set `DEEP_LOOP_CONTEXT_BUDGET` applies to them, an unset one adds no budget, and every doc that names the loop boundary states the same rule. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `node runtime/scripts/usage-per-step.cjs` on the five baseline exports prints the measured numbers in the Measured Behavior block, with an empty `unknown` list for each.
- **SC-002**: `npx vitest run tests/unit/context-budget.vitest.ts` passes, including the per-kind golden argv cases and the fingerprint invariance case.
- **SC-003**: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-deep-loop/loop-architecture/010-executor-context-budget --strict` prints `RESULT: PASSED`.
- **SC-004**: `npx vitest run tests/unit/dispatch-iteration.vitest.ts` passes, including the per-kind golden argv cases for the dispatch path and the null-budget byte-identical cases.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Per-kind control meanings depend on the installed CLI version | A later release could rename or retire a key | Each mapping was confirmed on the installed version (codex and vibe reject or flag unknown keys); an unconfirmed control maps to not-supported, never a guess |
| Risk | The invocation fingerprint changes when budget argv entries are added | A resumed lineage reads as a different invocation | Budget argv entries are excluded from the fingerprint payload by index; a test asserts invariance |
| Risk | pi compaction gets enabled by a budget | Reverses a deliberate operator decision | No threshold control is known, so compactAtTokens is not supported for pi and the switch is never flipped |
| Risk | `claude --bare` breaks OAuth | An unusable dispatch | Budget controls ride environment variables and `--settings`, never `--bare` |
| Risk | The default compaction threshold fires mid-iteration | A compacted iteration loses detail | 160000 sits above the measured average context per step and below every window; `--context-budget=off` restores executor defaults |
<!-- /ANCHOR:risks -->

---

## 7. NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: The budget translation adds no measurable dispatch latency; it is a pure function over a small object plus one config-file write for the vibe kind.

### Security
- **NFR-S01**: The budget never weakens a sandbox, permission mode or guard hook; it only adds compaction, output-cap and project-context controls.

### Reliability
- **NFR-R01**: A malformed `DEEP_LOOP_CONTEXT_BUDGET` value means no budget, never a guessed one, and a failed handoff write falls back to the bare prompt with a stderr note.

---

## 8. EDGE CASES

- Empty input: a null budget or a budget with every control null renders the exact command the executor ran before this packet.
- Maximum input: a control value that is not a positive integer is rejected at config parse time with an ExecutorConfigError.
- Failure path: an unwritable handoff path leaves the next failover attempt on the bare prompt and prints `no handoff could be written` on stderr.

---

## 9. COMPLEXITY ASSESSMENT

| Dimension | Score | Triggers |
|-----------|-------|----------|
| Scope | 20/25 | Files: 25, LOC: 2000, Systems: 6 executor kinds |
| Risk | 15/25 | Auth: N, API: N, Breaking: N (default budget on with an opt-out) |
| Research | 15/20 | Per-kind control discovery from help output and binary strings |
| Multi-Agent | 10/15 | Workstreams: 2 (runtime code, prompt and doc surfaces) |
| Coordination | 13/15 | Dependencies: 5 (config schema, adapters, failover, templates, mirrors) |
| **Total** | **73/100** | **Level 3** |

---

## 10. RISK MATRIX

| Risk ID | Description | Impact | Likelihood | Mitigation |
|---------|-------------|--------|------------|------------|
| R-001 | An inferred control meaning is wrong for a CLI version | M | M | Map only plan-listed known controls; report the rest as not supported |
| R-002 | Budget argv entries leak into the invocation fingerprint | M | L | Exclude by index; golden test asserts fingerprint invariance |
| R-003 | A config-file key lands inside the wrong TOML section | M | L | The writer inserts top-level keys before the first section header and replaces existing keys; unit tests cover it |
| R-004 | The handoff preamble lands on a flag value instead of the prompt | H | L | Per-kind prompt identification with a bare-prompt fallback; tests cover the opencode and pi shapes |

---

## 11. USER STORIES

### US-001: Bounded executor context (Priority: P0)

**As a** deep-loop operator, **I want** each dispatched executor to run under an optional context budget, **so that** input tokens per step stop growing with whole-file reads.

**Acceptance criteria:** see `acceptance-criteria.md` (rows referencing this story).

---

### US-002: Measurable input per step (Priority: P1)

**As a** deep-loop operator, **I want** a script that prints input tokens per step from the existing Vibe exports, **so that** the effect of the budget is measurable before and after.

**Acceptance criteria:** see `acceptance-criteria.md` (rows referencing this story).

---

<!-- ANCHOR:questions -->
## 12. OPEN QUESTIONS

- None blocking. Every mapping is confirmed on the installed CLI, and every control a kind does not expose reports not supported with its confirmed reason.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Verification Checklist**: See `tasks.md`

---
