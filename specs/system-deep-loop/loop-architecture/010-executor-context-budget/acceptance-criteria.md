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
| AC-001 | REQ-001 | Given an executor config, When it carries a `contextBudget` block on any kind, Then `parseExecutorConfig` accepts it, rejects a wrong-typed or non-positive control with an ExecutorConfigError, and a null budget changes no command byte | `npx vitest run --no-coverage tests/unit/executor-config.vitest.ts` passes the null-default and three parsing cases; schema at `R/lib/deep-loop/executor-config.ts:79` | Met | - | 443476bc8c2 |
| AC-002 | REQ-002 | Given a kind and a budget, When `applyContextBudget(kind, budget)` runs, Then each set control maps to the kind's known control and every other set control is reported not supported with a reason, never a guessed value | `npx vitest run --no-coverage tests/unit/context-budget.vitest.ts` prints 20 passed; translator at `R/scripts/lib/context-budget.cjs:80`, warnings at `R/scripts/lib/context-budget.cjs:164` | Met | - | 443476bc8c2 |
| AC-003 | REQ-003 | Given a lineage, When every `LINEAGE_COMMAND_ADAPTERS` entry applies the budget, Then the invocation fingerprint is identical with and without a budget for the same lineage | fingerprint invariance case in `tests/unit/context-budget.vitest.ts` passes; wiring at `R/scripts/fanout-run.cjs:4389` and `R/scripts/fanout-run.cjs:4401`; `npx vitest run --no-coverage tests/unit/fanout-run.vitest.ts` prints 257 passed | Met | - | 443476bc8c2 |
| AC-004 | REQ-004 | Given a quota failover, When `attemptFor` runs with `DEEP_LOOP_CONTEXT_BUDGET` set, Then the budget is applied per executor kind through the prompt argument index | failover budget cases in `tests/unit/context-budget.vitest.ts` pass; env channel at `R/scripts/quota-failover-run.cjs:47`, attempt at `R/scripts/quota-failover-run.cjs:127`; `npx vitest run --no-coverage tests/unit/quota-failover-run.vitest.ts` passes | Met | - | 443476bc8c2 |
| AC-005 | REQ-005 | Given a quota failure with a next candidate, When the failover runs, Then `handoff.md` is written from the failed attempt's captured output and the next prompt starts by reading it, and when no handoff can be written the next attempt reruns the bare prompt and says so on stderr | handoff and bare-prompt-fallback cases in `tests/unit/context-budget.vitest.ts` pass; writer at `R/scripts/quota-failover-run.cjs:169`, call site at `R/scripts/quota-failover-run.cjs:418` | Met | - | 443476bc8c2 |
| AC-006 | REQ-006 | Given the research and review iteration templates, the fan-out CLI output contract, and the agent definitions, When they render, Then they carry the read and log rules: `rg -n` first, at most 80 lines per read, no whole reads over 300 lines, gates and diffs to a log file, failure count then `tail -40` | `npx vitest run --no-coverage tests/unit/prompt-pack.vitest.ts` passes; rules at `deep-research/assets/prompt-pack-iteration.md.tmpl:41` and `deep-review/assets/prompt-pack-iteration.md.tmpl:122` | Met | - | 8f0399179bc |
| AC-007 | REQ-007 | Given a research or review iteration, When it reads state, Then it reads the reducer summary plus the last 50 JSONL rows instead of the whole state log, keeps open questions verbatim, and keeps a SOURCES ALREADY READ list | golden suites print 26 passed; rule at `deep-research/assets/prompt-pack-iteration.md.tmpl:42` and `deep-review/assets/prompt-pack-iteration.md.tmpl:123` | Met | - | 8f0399179bc |
| AC-008 | REQ-008 | Given an export, When `usage-per-step.cjs` runs on it, Then it prints steps, total input, cached input, output and average context per step as JSON, and reports UNKNOWN for any executor whose usage output it cannot read | `npx vitest run --no-coverage tests/unit/usage-per-step.vitest.ts` prints 4 passed; report shape at `R/scripts/usage-per-step.cjs:139`; proof run on the five baselines prints the Measured Behavior numbers with an empty unknown list | Met | - | 9e7b34ec959 |
| AC-009 | REQ-009 | Given the native kind, When a budget is set, Then native gets no budget flags because it inherits the parent session, and that is documented in the capabilities record and the cli docs | surface type at `R/lib/deep-loop/executor-config.ts:186` and the native entry at `R/lib/deep-loop/executor-config.ts:200`; cli docs carry the note | Met | - | 9e7b34ec959 |
| AC-010 | REQ-010 | Given the prompt-rendering surfaces, When the packet closes, Then the golden fixtures are regenerated and the catalog and playbook entries describe the new constraint lines | `npx vitest run --no-coverage tests/unit/research-depth-mode-golden.vitest.ts tests/unit/review-depth-mode-golden.vitest.ts` prints 26 passed without update mode; catalog subsection at `R/feature-catalog/prompt-rendering/research-prompt-pack-contract.md:34` | Met | - | 8f0399179bc |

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

Every criterion is Met on observed evidence, so nothing blocks closure; the strict validator run and the lane summary are tracked as tasks T017 and T018.
<!-- /ANCHOR:closure -->
