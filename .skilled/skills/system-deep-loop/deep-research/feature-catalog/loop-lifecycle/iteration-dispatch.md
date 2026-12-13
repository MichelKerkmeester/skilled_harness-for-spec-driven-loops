---
title: "Iteration dispatch"
description: "Runs one fresh-context research cycle through the LEAF agent and reducer sync path."
trigger_phrases:
  - "iteration dispatch"
  - "dispatch research iteration"
  - "fresh-context iteration"
  - "reducer-owned packet state"
  - "loop body execution"
version: 1.14.2.0
---

# Iteration dispatch

## 1. OVERVIEW

Dispatches one fresh-context deep-research iteration, captures its evidence, and syncs reducer-owned packet state afterward.

Iteration dispatch is the main loop body. It gives the LEAF agent a clean context window for one focused pass, then hands the new evidence to the capture step and the reducer-owned packet surfaces.

---

## 2. HOW IT WORKS

Before each dispatch, the workflow reads `deep-research-config.json`, `deep-research-state.jsonl`, and `deep-research-strategy.md`, checks the optional pause sentinel, and builds a short state summary for the agent prompt. The agent contract is strict. `.skilled/agents/deep-research.md` reads the packet files first, chooses one focus, performs 3 to 5 research actions, writes a new `iteration-NNN.md` file, appends one JSONL record, and only updates `research/research.md` when `progressiveSynthesis` is enabled.

Once `post_dispatch_validate` exits 0, the workflow runs `record-iteration-evidence.cjs` for the accepted iteration. The capture step masks the narrative with `redactSecrets` when that library resolves, hashes each file citation's cited lines and binds its quote, redacts and hashes any leaf snapshot under `source-snapshots/iter-NNN/`, and records read coverage from the executor log: citations are compared only for a claude or opencode log, a fan-out lineage records `deferred`, and every other format records `unsupported`. It then records each finding's declared `oracleKind` and the runner-derived `trustTier` from the delta, copies the `evidenceUse` declaration, and derives a seal over the narrative and the delta. It writes one `evidence/iter-NNN.json` sidecar and keeps snapshot text and log text out of it.

After the agent finishes, the loop does not treat the strategy, dashboard, or findings registry as agent-owned surfaces. Instead, the workflow runs `reduce-state.cjs`, which rewrites the machine-owned strategy anchors, refreshes `findings-registry.json`, and regenerates `deep-research-dashboard.md`. The reducer also reads every evidence sidecar, so the registry carries an `evidenceIntegrity` block of drifted and `quote_not_found` citations, tier-ordered findings and contaminated iterations, and the dashboard prints the matching warning sections. Each later iteration's validation re-checks the earlier sidecars for citation drift and a seal mismatch, and the reducer re-checks every sidecar, including the last iteration's. That reducer pass is the live sync point between raw iteration output and the readable packet state.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/commands/deep/research.md` | Command | Describes the iterate phase, state-summary injection, capture and reducer sync boundary. |
| `.skilled/commands/deep/assets/deep-research.yaml` | Workflow | Dispatches the LEAF agent, checks the pause sentinel, runs the capture step after validation and runs the reducer after each iteration. Confirm mode adds pause and review gates. |
| `.skilled/agents/deep-research.md` | Agent | Defines the single-iteration read, research, write, and progressive-synthesis rules. |
| `.skilled/skills/system-deep-loop/runtime/scripts/record-iteration-evidence.cjs` | Capture | Writes the `evidence/iter-NNN.json` sidecar with citation hashes and quote statuses, snapshot hashes, read coverage, oracle kinds and trust tiers, evidence use and the seal. |
| `.skilled/skills/system-deep-loop/deep-research/scripts/reduce-state.cjs` | Reducer | Synchronizes strategy, findings registry, and dashboard from iteration artifacts, evidence sidecars and events. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/iteration-execution-and-state-discipline/iteration-reads-state-before-research.md` | Manual playbook | Verifies every iteration reads state before researching. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/iteration-execution-and-state-discipline/iteration-writes-iteration-jsonl-and-strategy-update.md` | Manual playbook | Verifies the iteration file and JSONL append contract. |
| `.skilled/skills/system-deep-loop/deep-research/manual-testing-playbook/iteration-execution-and-state-discipline/strategy-next-focus-and-exhausted-approach-discipline.md` | Manual playbook | Verifies next-focus selection and exhausted-approach discipline. |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/deep-research-reducer.vitest.ts` | Vitest | Verifies reducer sync writes stable registry, strategy, and dashboard outputs from iteration state. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/record-iteration-evidence.vitest.ts` | Vitest | Verifies citation binding, snapshot redaction, seal derivation, read coverage, trust tiers and evidence use. |

---

## 4. SOURCE METADATA

- Group: Loop lifecycle
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `loop-lifecycle/iteration-dispatch.md`
Related references:
- [initialization.md](initialization.md) — Initialization
- [convergence-check.md](../../feature-catalog/loop-lifecycle/convergence-check.md) — Convergence check
