---
title: "Acceptance Criteria: Executor context budget"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "executor context budget acceptance criteria"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Executor context budget

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 010-executor-context-budget
**Level:** 3
**Status:** Complete
**Date:** 2026-12-20
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one. In the Verification cell, `R` is `.skilled/skills/system-deep-loop/runtime`.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given an executor config, When it carries a `contextBudget` block on any kind, Then `parseExecutorConfig` accepts it, rejects a wrong-typed or non-positive control with an ExecutorConfigError, and a null budget changes no command byte | `npx vitest run --no-coverage tests/unit/executor-config.vitest.ts` passes the null-default and three parsing cases; schema at `R/lib/deep-loop/executor-config.ts:79` | Met | - | c5428c439e5:1a96e528992f |
| AC-002 | REQ-002 | Given a kind and a budget, When `applyContextBudget(kind, budget)` runs, Then each set control maps to the kind's known control and every other set control is reported not supported with a reason, never a guessed value | `npx vitest run --no-coverage tests/unit/context-budget.vitest.ts` prints 20 passed; translator at `R/scripts/lib/context-budget.cjs:80`, warnings at `R/scripts/lib/context-budget.cjs:164` | Met | - | c5428c439e5:536c5268f1d0 |
| AC-003 | REQ-003 | Given a lineage, When every `LINEAGE_COMMAND_ADAPTERS` entry applies the budget, Then the invocation fingerprint is identical with and without a budget for the same lineage | fingerprint invariance case in `tests/unit/context-budget.vitest.ts` passes; wiring at `R/scripts/fanout-run.cjs:4389` and `R/scripts/fanout-run.cjs:4401`; `npx vitest run --no-coverage tests/unit/fanout-run.vitest.ts` prints 257 passed | Met | - | c5428c439e5:4c80246dec82 |
| AC-004 | REQ-004 | Given a quota failover, When `attemptFor` runs with `DEEP_LOOP_CONTEXT_BUDGET` set, Then the budget is applied per executor kind through the prompt argument index | failover budget cases in `tests/unit/context-budget.vitest.ts` pass; env channel at `R/scripts/quota-failover-run.cjs:47`, attempt at `R/scripts/quota-failover-run.cjs:127`; `npx vitest run --no-coverage tests/unit/quota-failover-run.vitest.ts` passes | Met | - | c5428c439e5:97dc3b5b0caa |
| AC-005 | REQ-005 | Given a quota failure with a next candidate, When the failover runs, Then `handoff.md` is written from the failed attempt's captured output and the next prompt starts by reading it, and when no handoff can be written the next attempt reruns the bare prompt and says so on stderr | handoff and bare-prompt-fallback cases in `tests/unit/context-budget.vitest.ts` pass; writer at `R/scripts/quota-failover-run.cjs:169`, call site at `R/scripts/quota-failover-run.cjs:418` | Met | - | c5428c439e5:3ac6f25ca0ef |
| AC-006 | REQ-006 | Given the research and review iteration templates, the fan-out CLI output contract, and the agent definitions, When they render, Then they carry the read and log rules: `rg -n` first, at most 80 lines per read, no whole reads over 300 lines, gates and diffs to a log file, failure count then `tail -40` | `npx vitest run --no-coverage tests/unit/prompt-pack.vitest.ts` passes; rules at `deep-research/assets/prompt-pack-iteration.md.tmpl:41` and `deep-review/assets/prompt-pack-iteration.md.tmpl:122` | Met | - | c5428c439e5:6dac4d75eb2a |
| AC-007 | REQ-007 | Given a research or review iteration, When it reads state, Then it reads the reducer summary plus the last 50 JSONL rows instead of the whole state log, keeps open questions verbatim, and consults the reducer-owned read list (research `SOURCES ALREADY READ`, review `FILES UNDER REVIEW`) without editing it | golden suites print 26 passed after regeneration; rule at `deep-research/assets/prompt-pack-iteration.md.tmpl:42` and `deep-review/assets/prompt-pack-iteration.md.tmpl:123` | Met | - | c5428c439e5:aa8bb4d131e9 |
| AC-008 | REQ-008 | Given an export, When `usage-per-step.cjs` runs on it, Then it prints steps, total input, cached input, output and average context per step as JSON, and reports UNKNOWN for any executor whose usage output it cannot read | `npx vitest run --no-coverage tests/unit/usage-per-step.vitest.ts` prints 4 passed; report shape at `R/scripts/usage-per-step.cjs:139`; proof run on the five baselines prints the Measured Behavior numbers with an empty unknown list | Met | - | c5428c439e5:1f2a3220829c |
| AC-009 | REQ-009 | Given the native kind, When a budget is set, Then native gets no budget flags because it inherits the parent session, and that is documented in the capabilities record and the cli docs | surface type at `R/lib/deep-loop/executor-config.ts:186` and the native entry at `R/lib/deep-loop/executor-config.ts:200`; cli docs carry the note | Met | - | c5428c439e5:5a2ed7ff11ca |
| AC-010 | REQ-010 | Given the prompt-rendering surfaces, When the packet closes, Then the golden fixtures are regenerated and the catalog and playbook entries describe the new constraint lines | `npx vitest run --no-coverage tests/unit/research-depth-mode-golden.vitest.ts tests/unit/review-depth-mode-golden.vitest.ts` prints 26 passed without update mode; catalog subsection at `R/feature-catalog/prompt-rendering/research-prompt-pack-contract.md:34` | Met | - | c5428c439e5:dcb146aa9b34 |
| AC-011 | REQ-011 | Given a single-executor dispatch iteration, When the executor config carries a `contextBudget`, Then `dispatch-iteration.cjs` parses the one `--context-budget` JSON flag, threads the budget into the lineage every CLI kind's command build reads, delivers env-surface controls through the post-filter dispatch env channel, keeps native refused, and leaves the built command byte-identical when the budget is null or absent | `cd R && npx vitest run --no-coverage tests/unit/dispatch-iteration.vitest.ts` prints 73 passed, 3 skipped (pre-existing ancestry guards), 0 failed with all 19 context budget cases green; flag parser at `R/scripts/dispatch-iteration.cjs:314`, lineage threading at `R/scripts/dispatch-iteration.cjs:474`, claude dispatch env delivery at `R/scripts/dispatch-iteration.cjs:698`, env allowlist at `R/lib/deep-loop/executor-audit.ts:1623` | Met | - | c5428c439e5:04db4c8afa63 |
| AC-012 | REQ-012 | Given the research and review workflow YAMLs, When they render `cli_dispatch_args`, Then both carry `--context-budget "{config.executor.contextBudget}"`, so a set budget reaches the dispatch as one single-line JSON object and an unset budget renders the literal `null` that the parser accepts | both workflow YAMLs parse as YAML and carry the flag at `.skilled/commands/deep/assets/deep-research.yaml:1656` and `.skilled/commands/deep/assets/deep-review.yaml:1851`; the flag contract cases in `tests/unit/dispatch-iteration.vitest.ts` accept the literal `null` and reject malformed JSON with exit 64 | Met | - | c5428c439e5:7581ace8a4de |
| AC-013 | REQ-013 | Given each CLI kind, When a full budget is applied, Then claude passes `--settings {"bashOutputMaxChars":N}` and sets the compact window (with the 100000 floor and `CLAUDE_AUTOCOMPACT_PCT_OVERRIDE` below it), codex passes `tool_output_token_limit` at ceil(bytes/4), opencode merges `tool_output.max_bytes` into `OPENCODE_CONFIG_CONTENT`, vibe writes `include_project_context = false`, and every kind's `contextBudgetSurfaces` matches what its builder emits | `cd R && npx vitest run --no-coverage tests/unit/context-budget.vitest.ts tests/unit/dispatch-iteration.vitest.ts` passes (context-budget 28 passed; dispatch-iteration 72 passed, 3 skipped under the Claude Code ancestry guard); mappings confirmed on codex 0.177.4 (`codex debug prompt-input`, `-c` type rejection), claude 2.1.353 docs, opencode 2.5.1 (`--standalone debug config`), vibe 3.2.4 (effective config load); mappings at `R/scripts/lib/context-budget.cjs:114`, `R/scripts/lib/context-budget.cjs:146`, `R/scripts/lib/context-budget.cjs:158` and `R/scripts/lib/context-budget.cjs:188` | Met | - | af87c25ed10 |
| AC-014 | REQ-014 | Given `/deep:research` or `/deep:review`, When no flag is passed, Then the config template's default budget reaches `config.executor.contextBudget`, `--context-budget=off` writes null, and a root fan-out `contextBudget` reaches every lineage entry without its own while an entry's own null opts out | both config templates parse as JSON with the default block; both presentation assets and command docs carry the flag; the three root-inheritance cases in `tests/unit/executor-config.vitest.ts` pass; default at `deep-research/assets/deep-research-config.json:35`, inheritance at `R/lib/deep-loop/executor-config.ts:920` | Met | - | 40846912992 |
| AC-015 | REQ-015 | Given the failover helper, When a call has no pool for its model or targets Vibe, Then the budget still applies (opencode gains `--standalone`, Vibe writes it into the call home's config), an opencode output cap merges into the inherited inline config, a non-object inherited config exits 2, and each handoff file is named per call under `quota-handoffs/` | inline merge, no-pool budget, no-pool exact-argv and handoff-folder cases in `tests/unit/context-budget.vitest.ts` pass; `tests/unit/quota-failover-run.vitest.ts` passes; no-pool path at `R/scripts/quota-failover-run.cjs:186`, handoff folder at `R/scripts/quota-failover-run.cjs:202` | Met | - | af87c25ed10 |
| AC-016 | REQ-016 | Given the compiled deep command contracts, When their sources change in this packet, Then both are regenerated and the drift checks pass | `compile-command-contracts.cjs --command deep/research --write` and `deep/review --write` exit 0; `tests/unit/check-contract-drift.vitest.ts` and `tests/unit/render-command-contract.vitest.ts` print 33 passed; flag row at `.skilled/commands/deep/assets/compiled/deep-research.contract.markdown:235` | Met | - | bb9a472c44e |
| AC-017 | REQ-017 | Given a `/deep:loop` item on OpenCode, Pi or Vibe, When the workflow dispatches it, Then it launches through the live tree's `quota-failover-run.cjs`, a budget saved in `hook-flags.env` reaches the call from another working folder, and an unset variable leaves the call's arguments as given | `node --test` on the deep-loop script tests prints 230 pass; stub `opencode` and `pi` binaries run from another folder received `tool_output.max_bytes` 9000 and `--no-context-files` with the variable saved, and their arguments unchanged without it; rule `budget_rule` in `.skilled/commands/deep/assets/deep-loop.yaml` | Met | - | bedcde614db |

`Verified-At` stays last because `check-completion.sh` reads Status and Waiver by position. When a row turns `Met`, write the commit its evidence was observed at, plus `:<digest12>` when the rule hands one out, so EVIDENCE_STATE_FINGERPRINT can warn once a watched path moves past it.

### Status values

| Value | Meaning |
|-------|---------|
| `Met` | Verified. The Verification cell names evidence that was actually observed. |
| `Unmet` | Not yet satisfied. Blocks closure. |
| `Waived` | Deliberately not pursued. Requires an ADR in the Waiver cell. |
| `Superseded` | Replaced by a different criterion or decision. Requires an ADR in the Waiver cell. |

### Waiver cell

Write `-` when the row is `Met` or `Unmet`. Write `ADR-NNN` when the row is
`Waived` or `Superseded`, naming a decision record that exists in
`decision-record.md`. A waiver naming an ADR that is not there fails validation:
the point of a waiver is that someone recorded the reasoning, so an unbacked
waiver is treated as an unmet criterion rather than as a pass.
<!-- /ANCHOR:criteria -->

---

<!-- ANCHOR:closure -->
## 3. CLOSURE STATEMENT

**Closeable:** Yes

Every criterion is Met on observed evidence, so nothing blocks closure. The refinement pass added AC-013 to AC-016, the loop item lane added AC-017, and the strict validator run is tracked as task T031.
<!-- /ANCHOR:closure -->
