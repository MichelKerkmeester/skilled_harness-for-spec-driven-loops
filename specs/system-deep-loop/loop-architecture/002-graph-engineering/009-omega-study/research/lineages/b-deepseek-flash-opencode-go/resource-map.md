---
title: "Resource Map — Study the omega repository (future-agi/omega at commit 00e2dc56, vendored at specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega) to find concrete improvements for the system-deep-loop hub (.skilled/skills/system-deep-loop/, with its runtime/ scripts and the /deep:research, /deep:review and /deep:loop commands under .skilled/commands/deep/) and its three modes: deep-research, deep-review and deep-loop (the bounded list, rotation and graph loop runner in deep-loop/scripts/loop.cjs). Cover loop logic and stop rules, state, convergence and resume, verification and evidence trust, recursive self-improvement (omega's rsi/ folder), benchmarking and experiments, multi-agent orchestration and fan-out, automation, integration with the rest of the framework, and operator UX. Read omega's ARCHITECTURE.md and README.md first, then its packages, rsi, bench and experiments folders. For every finding name the omega source path and line, the deep-loop file it would change, what changes, the benefit, the cost and risk, and a priority (P0, P1 or P2). Say plainly when omega does something the deep-loop hub already does as well or better, so the synthesis can separate real gaps from parity."
description: "Auto-generated research resource map from convergence evidence."
---
# Resource Map

<!-- SPECKIT_TEMPLATE_SOURCE: resource-map | v1.1 -->

---

## Summary

- **Total references**: 59
- **By category**: READMEs=0, Documents=0, Commands=2, Agents=0, Skills=20, Specs=37, Scripts=0, Tests=0, Config=0, Meta=0
- **Missing on disk**: 0
- **Scope**: research convergence output for 009-omega-study
- **Generated**: 2026-12-12T19:47:22.858Z

> **Action vocabulary**: `Created` · `Updated` · `Analyzed` · `Removed` · `Cited` · `Validated` · `Moved` · `Renamed`.
> **Status vocabulary**: `OK` · `MISSING` · `PLANNED`.

## 3. Commands

> `.skilled/commands/**` and any runtime-specific command surfaces.

| Path | Action | Status | Note |
|------|--------|--------|------|
| .skilled/commands/deep/assets/deep-research.yaml | Cited | OK | Citations=3; Iterations=3 |
| .skilled/commands/deep/assets/deep-review.yaml | Cited | OK | Citations=2; Iterations=2 |

---

## 5. Skills

> `.skilled/skills/**` including `SKILL.md`, `references/`, `assets/`, `feature-catalog/`, `manual-testing-playbook/`, `scripts/`, `shared/`, `runtime/`.

| Path | Action | Status | Note |
|------|--------|--------|------|
| .skilled/skills/system-deep-loop/benchmark/README.md | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs | Cited | OK | Citations=5; Iterations=5 |
| .skilled/skills/system-deep-loop/deep-research/assets/deep-research-config.json | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-deep-loop/deep-research/assets/prompt-pack-iteration.md.tmpl | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-deep-loop/deep-research/behavior-benchmark/behavior-benchmark.md | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-deep-loop/deep-research/references/protocol/context-snapshot.md | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-deep-loop/deep-research/SKILL.md | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-deep-loop/deep-review/references/convergence/convergence.md | Cited | OK | Citations=3; Iterations=3 |
| .skilled/skills/system-deep-loop/deep-review/references/protocol/completion-criteria.md | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-deep-loop/deep-review/references/protocol/loop-protocol.md | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-deep-loop/deep-review/SKILL.md | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-deep-loop/runtime/lib/deep-loop/write-containment.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs | Cited | OK | Citations=4; Iterations=4 |
| .skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-deep-loop/runtime/scripts/fanout-pool.cjs | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs | Cited | OK | Citations=3; Iterations=3 |
| .skilled/skills/system-deep-loop/runtime/scripts/verify-iteration.cjs | Cited | OK | Citations=3; Iterations=3 |
| .skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-deep-loop/SKILL.md | Cited | OK | Citations=1; Iterations=1 |

---

## 6. Specs

> `.opencode/specs/**` and `specs/**`. Takes precedence over `Config` for spec-folder JSON metadata.

| Path | Action | Status | Note |
|------|--------|--------|------|
| specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/bench/fan-out-overhead/run.mjs | Cited | OK | Citations=1; Iterations=1 |
| specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/bench/README.md | Cited | OK | Citations=1; Iterations=1 |
| specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/experiments/POLICY.md | Cited | OK | Citations=2; Iterations=2 |
| specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/experiments/README.md | Cited | OK | Citations=2; Iterations=2 |
| specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/agent-harness/src/agents/budget.ts | Cited | OK | Citations=2; Iterations=2 |
| specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/agent-harness/src/agents/session-checkpoints.ts | Cited | OK | Citations=1; Iterations=1 |
| specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/agent-server/src/serve/crons.ts | Cited | OK | Citations=1; Iterations=1 |
| specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/contracts/ground-truth.ts | Cited | OK | Citations=2; Iterations=2 |
| specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/process-queue/scheduler.ts | Cited | OK | Citations=1; Iterations=1 |
| specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/process/tree.ts | Cited | OK | Citations=1; Iterations=1 |
| specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/promotion/engine.ts | Cited | OK | Citations=1; Iterations=1 |
| specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/promotion/rules.ts | Cited | OK | Citations=1; Iterations=1 |
| specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/promotion/types.ts | Cited | OK | Citations=1; Iterations=1 |
| specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/runtime/durable-process-kernel.ts | Cited | OK | Citations=1; Iterations=1 |
| specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/runtime/preemption-controller.ts | Cited | OK | Citations=1; Iterations=1 |
| specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/runtime/release-gate.ts | Cited | OK | Citations=1; Iterations=1 |
| specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/sandbox-conformance/cases.ts | Cited | OK | Citations=1; Iterations=1 |
| specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/sandbox-secrets/broker.ts | Cited | OK | Citations=1; Iterations=1 |
| specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/society/distributed-society-scale.test.ts | Cited | OK | Citations=1; Iterations=1 |
| specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/work-agent/citation-binding.ts | Cited | OK | Citations=2; Iterations=2 |
| specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/secret-redaction.ts | Cited | OK | Citations=1; Iterations=1 |
| specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/memory/src/contracts.ts | Cited | OK | Citations=1; Iterations=1 |
| specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/README.md | Cited | OK | Citations=1; Iterations=1 |
| specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/adversarial-refutation.mjs | Cited | OK | Citations=1; Iterations=1 |
| specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/brain-memory.mjs | Cited | OK | Citations=1; Iterations=1 |
| specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/context-pruning.mjs | Cited | OK | Citations=1; Iterations=1 |
| specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/fitness-attribution.mjs | Cited | OK | Citations=1; Iterations=1 |
| specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/genome-evolution.mjs | Cited | OK | Citations=1; Iterations=1 |
| specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/independent-verify.mjs | Cited | OK | Citations=1; Iterations=1 |
| specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/landlock-exec.py | Cited | OK | Citations=1; Iterations=1 |
| specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/population-selection.mjs | Cited | OK | Citations=1; Iterations=1 |
| specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/promotion-ladder.mjs | Cited | OK | Citations=1; Iterations=1 |
| specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/source-path-firewall.mjs | Cited | OK | Citations=1; Iterations=1 |
| specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/triangulate.mjs | Cited | OK | Citations=1; Iterations=1 |
| specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/README.md | Cited | OK | Citations=1; Iterations=1 |
| specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/runtime/rsi-git-matrix.mjs | Cited | OK | Citations=1; Iterations=1 |
| specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/scripts/check-public-docs.mjs | Cited | OK | Citations=1; Iterations=1 |

---
