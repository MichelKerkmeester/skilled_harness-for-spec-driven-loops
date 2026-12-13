---
title: "Resource Map — What can system-skilled-bots take from the Omega agent framework to improve the bots skill and each of its modes (create, run, schedule, status) and its runtime? Cover each part of Omega that bears on a file-defined headless bot system: the agent definition format (`omega.agent.json`) and authoring flow, runtime and execution model, tools and skills, integrations and adapters, the hub, triggers and scheduling, memory and state, sandboxing and permissions, human approval, observability, evals, benchmarks and self-improvement (`bench/`, `rsi/`), packaging and install, SDKs and docs. For each candidate, compare against what bots does today (cite the bots path), say whether the 020, 021 or 022 build plans already cover it, and whether the deep-loop track's Omega study (009) and its recs build (010) already found or build it, so bots can reuse rather than duplicate. Produce ranked, evidence-backed recommendations per bots mode, with effort, risk and a phased adoption order, and name what bots should NOT take and why."
description: "Auto-generated research resource map from convergence evidence."
---
# Resource Map

<!-- SPECKIT_TEMPLATE_SOURCE: resource-map | v1.1 -->

---

## Summary

- **Total references**: 106
- **By category**: READMEs=5, Documents=5, Commands=0, Agents=0, Skills=47, Specs=13, Scripts=31, Tests=1, Config=4, Meta=0
- **Missing on disk**: 2
- **Scope**: research convergence output for 023-omega-research
- **Generated**: 2026-12-13T07:52:19.941Z

> **Action vocabulary**: `Created` · `Updated` · `Analyzed` · `Removed` · `Cited` · `Validated` · `Moved` · `Renamed`.
> **Status vocabulary**: `OK` · `MISSING` · `PLANNED`.

## 1. READMEs

| Path | Action | Status | Note |
|------|--------|--------|------|
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/bench/README.md | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/hub/README.md | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/hub/self-improving-agent/README.md | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/integrations/acp/README.md | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/README.md | Cited | OK | Citations=1; Iterations=1 |

---

## 2. Documents

> Long-form markdown artifacts that are not READMEs: guides, specs, references, install docs, catalogs, playbooks.

| Path | Action | Status | Note |
|------|--------|--------|------|
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/research.md | Cited | OK | Citations=2; Iterations=2 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/docs/public-docs/deploy/approvals.md | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/docs/public-docs/deploy/crons.md | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/integrations | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/agent-harness/src/agents | Cited | OK | Citations=1; Iterations=1 |

---

## 5. Skills

> `.skilled/skills/**` including `SKILL.md`, `references/`, `assets/`, `feature-catalog/`, `manual-testing-playbook/`, `scripts/`, `shared/`, `runtime/`.

| Path | Action | Status | Note |
|------|--------|--------|------|
| .skilled/skills/system-cli-orchestration/cli-codex/SKILL.md | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-cli-orchestration/cli-devin/references/devin-tools.md | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts | Cited | OK | Citations=3; Iterations=3 |
| .skilled/skills/system-deep-loop/runtime/lib/hierarchical-budgets/README.md | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-deep-loop/runtime/scripts/fanout-salvage.cjs | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-deep-loop/runtime/tests/unit/fanout-claude-stream-json.vitest.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-deep-loop/runtime/tests/unit/fanout-status.vitest.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/assets/bot-template.txt | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/benchmark/README.md | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/README.md | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/answer.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/approval.ts | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-skilled-bots/runtime/lib/channel-discord.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/channel-link.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/channel.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/contract.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/conversation.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/cron-translator.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/definition.ts | Cited | OK | Citations=3; Iterations=3 |
| .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts | Cited | OK | Citations=3; Iterations=3 |
| .skilled/skills/system-skilled-bots/runtime/lib/first-run-setup.ts | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-skilled-bots/runtime/lib/injection-scan.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/installer.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/isolation.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/memory.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts | Cited | OK | Citations=3; Iterations=3 |
| .skilled/skills/system-skilled-bots/runtime/lib/posture.ts | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-skilled-bots/runtime/lib/pull-request.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts | Cited | OK | Citations=3; Iterations=3 |
| .skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-skilled-bots/runtime/lib/request-record.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/routine-state.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/run-context.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/run-control.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/run-history.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/run-record.ts | Cited | OK | Citations=3; Iterations=3 |
| .skilled/skills/system-skilled-bots/runtime/lib/runner.ts | Cited | OK | Citations=6; Iterations=6 |
| .skilled/skills/system-skilled-bots/runtime/lib/setup-steps.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/skill-proposal.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/skills.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/state-root.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/status.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/systemd-render.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/tests/recipe-gate.vitest.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/skilled-bot-creation/SKILL.md | Cited | OK | Citations=1; Iterations=1 |

---

## 6. Specs

> `.opencode/specs/**` and `specs/**`. Takes precedence over `Config` for spec-folder JSON metadata.

| Path | Action | Status | Note |
|------|--------|--------|------|
| specs/system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/001-drain-grants-and-review-items/spec.md | Cited | OK | Citations=2; Iterations=2 |
| specs/system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/007-advisor-routing-and-recipes/spec.md | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/011-schedule-and-queue-guards/spec.md | Cited | OK | Citations=2; Iterations=2 |
| specs/system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/012-grants-and-secrets/spec.md | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/003-per-chat-pacing/spec.md | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/012-reconcile-dead-letter/spec.md | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/003-run-cost-capture/spec.md | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/004-linux-host-move/spec.md | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/007-push-and-pr-step/implementation-summary.md | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/009-approval-narrowing/spec.md | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/010-credential-gateway/spec.md | Cited | OK | Citations=2; Iterations=2 |
| specs/system-skilled-bots/005-bots-refinement-research/023-omega-research/research/research.md | Cited | OK | Citations=3; Iterations=3 |

---

## 7. Scripts

> Executable or build/test scripts: `.sh`, `.js`, `.ts`, `.mjs`, `.cjs`, `.py`.

| Path | Action | Status | Note |
|------|--------|--------|------|
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/agent-harness/src/agent/deadline-wrapup.ts | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/agent-harness/src/agent/verify-gate.ts | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/agent-harness/src/agents/journal.ts | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/agent-harness/src/agents/memory-provenance.ts | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/agent-harness/src/agents/memory-remember-dedupe.ts | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/agent-harness/src/agents/skills.ts | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/agent-server/src/serve/crons.ts | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/cli/src/init-command.ts | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/default-trace-sink.ts | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/durable-task.ts | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/eval-repeats.ts | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/functional-interrupt.ts | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/learning.ts | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/online-evals.ts | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/otel-genai-cost.ts | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/otel-genai-spans.ts | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/regression-packs.ts | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/sandbox-command-approval-gate.ts | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/sandbox-command-risk.ts | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/sandbox-linux-mount-confinement.ts | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/sandbox-seatbelt-profile.ts | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/sandbox-shell-confinement.ts | Cited | OK | Citations=2; Iterations=2 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/gateway/src/gate.ts | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/gateway/src/pairing.ts | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/gateway/src/send-retry.ts | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/gateway/src/session-key.ts | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/gateway/src/webhook-dlq.ts | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/studio/src/runs/crons.ts | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/tools/final-50-registry.mjs | Cited | OK | Citations=1; Iterations=1 |
| omega/packages/core/src/run-injection-taint.ts | Cited | MISSING | Citations=1; Iterations=1 |
| omega/packages/core/src/untrusted-tool-result-screen.ts | Cited | MISSING | Citations=1; Iterations=1 |

---

## 8. Tests

> Test files, fixtures, and snapshots. Tests take precedence over `Scripts`.

| Path | Action | Status | Note |
|------|--------|--------|------|
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/cli/src/validate-unknown-fields.test.ts | Cited | OK | Citations=1; Iterations=1 |

---

## 9. Config

> Machine-readable configuration: `.json`, `.jsonc`, `.yaml`, `.yml`, `.toml`, `.env.example`.

| Path | Action | Status | Note |
|------|--------|--------|------|
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/omega.agent.json | Cited | OK | Citations=2; Iterations=2 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/product-boundary.json | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/schemas/agent-spec.schema.json | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/schemas/runtime-adapter.schema.json | Cited | OK | Citations=1; Iterations=1 |

---
