---
title: "DLR-001 -- Executor config"
description: "Manual validation scenario for Executor config in the runtime/ skill."
version: 1.4.4.0
---

# DLR-001 -- Executor config

This document captures the realistic user-testing contract, execution flow, and metadata for `DLR-001`.

---

## 1. OVERVIEW

Parses and normalizes per-iteration executor configuration for native and CLI-backed deep-loop dispatch.

### Why This Matters

This feature is a shared runtime primitive. If it drifts, both deep-review and deep-research inherit inconsistent loop behavior.

---

## 2. SCENARIO CONTRACT

- Objective: Confirm executor config behaves as documented and remains aligned with its implementation and tests.
- Layer partition: executor runtime.
- Real user request: `Validate Executor config and report whether the current source, script surface, and tests agree with the runtime/ contract.`
- Expected signals: Runtime behavior matches the source contract and primary regression test.
- Pass/fail: PASS if source inspection and matching tests prove the documented behavior; FAIL if expected signals are absent or contradicted.

---

## 3. TEST EXECUTION

### Prerequisites

- Working directory is repository root.
- `runtime/` source tree is present.
- Feature catalog entry exists at `references/feature-catalog/features--executor-and-prompts.md#executor-config`.

### Prompt

- Prompt: `Validate Executor config and report whether the current source, script surface, and tests agree with the runtime/ contract.`

### Commands

1. Inspect `lib/deep-loop/executor-config.ts` for the implementation contract, including the optional `contextBudget` block, each kind's `contextBudgetSurfaces` list, and the root fan-out `contextBudget` that lineage entries without their own inherit (`inheritRootContextBudget`).
2. Inspect `tests/unit/executor-config.vitest.ts` for the primary regression coverage.
3. Run or inspect the matching test assertions for this feature, including `tests/unit/context-budget.vitest.ts` for the per-kind translation and `tests/unit/dispatch-iteration.vitest.ts` for the single-iteration dispatch threading (the `--context-budget` flag, the per-kind golden argv and env cases, and the null-budget byte-identical cases).
4. Capture the source lines, command output, or test assertions that prove the expected signals.
5. Record PASS or FAIL with rationale; record SKIP only when a named sandbox blocker — an unavailable native module, a missing runtime dependency, or an unavailable external CLI credential — prevents the command from running.

### Expected Outcome

Executor config matches the documented current reality, the source anchors are accurate, and validation evidence is reproducible.

### Evidence

- Source excerpts from `lib/deep-loop/executor-config.ts` showing the anchors named in the commands above, read from the current files rather than recalled.
- Captured stdout and exit status for every command run in this section.
- Output from `tests/unit/executor-config.vitest.ts` naming the assertions that carry the expected signals.
- A triage note for any non-PASS outcome that names which expected signal was absent or contradicted.

### Failure Triage

- Source file no longer exposes the documented function, type, script argument, or output field.
- Matching test coverage is missing, renamed, or contradicts the documented behavior.
- Script or runtime output changes without corresponding catalog and playbook updates.
- Evidence is inferred from memory instead of captured from current source or command output.

---

## 4. SOURCE FILES

### Implementation

| File | Role |
|---|---|
| `lib/deep-loop/executor-config.ts` | Schema, parsing, defaults, supported flags, sandbox and permission-mode normalization. |
| `scripts/lib/context-budget.cjs` | Per-kind context budget translation, not-supported reporting and the per-run OpenCode plugin config folder a skip run writes under the OS temp folder. |
| `scripts/dispatch-iteration.cjs` | Single-iteration dispatch; threads the budget flag into the shared command builder. |

### Validation

| File | Role |
|---|---|
| `tests/unit/executor-config.vitest.ts` | Primary regression coverage for Executor config. |
| `tests/unit/context-budget.vitest.ts` | Budget translation goldens and adapter wiring. |
| `tests/unit/dispatch-iteration.vitest.ts` | Dispatch flag contract, per-kind golden argv and env, null-budget byte-identical cases. |

---

## 5. SOURCE METADATA

- Group: Executor
- Playbook ID: DLR-001
- Feature catalog entry: `references/feature-catalog/features--executor-and-prompts.md#executor-config`
- Scenario file path: `manual-testing-playbook/executor/executor-config.md`
- Canonical root source: `manual-testing-playbook/manual-testing-playbook.md`
- Expected verdict mode: GREEN when current tests and source anchors agree
- Wall-time estimate: 5-15 min

