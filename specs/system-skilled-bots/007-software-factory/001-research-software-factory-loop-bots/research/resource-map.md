---
title: "Resource Map — How to build a first version of a software factory from system-skilled-bots: ready-made loop bots (ticket to pull request, CI and bug fixer, review and fix rotation, upkeep) that use system-spec-kit, sk-code and the other Skilled skills, are easy to fit to a user repo through one profile, carry their own human gates and are easy to extend with new bots"
description: "Auto-generated research resource map from convergence evidence."
---
# Resource Map

<!-- SPECKIT_TEMPLATE_SOURCE: resource-map | v1.1 -->

---

## Summary

- **Total references**: 119
- **By category**: READMEs=0, Documents=0, Commands=11, Agents=0, Skills=52, Specs=54, Scripts=1, Tests=0, Config=1, Meta=0
- **Missing on disk**: 0
- **Scope**: research convergence output for 001-research-software-factory-loop-bots
- **Generated**: 2026-12-22T05:55:27.380Z

> **Action vocabulary**: `Created` · `Updated` · `Analyzed` · `Removed` · `Cited` · `Validated` · `Moved` · `Renamed`.
> **Status vocabulary**: `OK` · `MISSING` · `PLANNED`.

## 3. Commands

> `.skilled/commands/**` and any runtime-specific command surfaces.

| Path | Action | Status | Note |
|------|--------|--------|------|
| .opencode/commands/bots/assets/bots-create-auto.yaml | Cited | OK | Citations=2; Iterations=2 |
| .opencode/commands/bots/create.md | Cited | OK | Citations=1; Iterations=1 |
| .skilled/commands/bots/assets/bots-create-auto.yaml | Cited | OK | Citations=1; Iterations=1 |
| .skilled/commands/deep/assets/deep-loop.yaml | Cited | OK | Citations=1; Iterations=1 |
| .skilled/commands/deep/loop.md | Cited | OK | Citations=1; Iterations=1 |
| .skilled/commands/deep/review.md | Cited | OK | Citations=1; Iterations=1 |
| .skilled/commands/doctor/bots.md | Cited | OK | Citations=1; Iterations=1 |
| .skilled/commands/speckit/assets/speckit-complete.yaml | Cited | OK | Citations=1; Iterations=1 |
| .skilled/commands/speckit/assets/speckit-implement-presentation.txt | Cited | OK | Citations=1; Iterations=1 |
| .skilled/commands/speckit/assets/speckit-implement.yaml | Cited | OK | Citations=1; Iterations=1 |
| .skilled/commands/speckit/assets/speckit-plan-presentation.txt | Cited | OK | Citations=1; Iterations=1 |

---

## 5. Skills

> `.skilled/skills/**` including `SKILL.md`, `references/`, `assets/`, `feature-catalog/`, `manual-testing-playbook/`, `scripts/`, `shared/`, `runtime/`.

| Path | Action | Status | Note |
|------|--------|--------|------|
| .skilled/skills/sk-code/sk-code-quality/scripts/lib/quality-config-discovery.cjs | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/sk-code/sk-code-quality/scripts/lib/quality-config-schema.cjs | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts | Cited | OK | Citations=3; Iterations=3 |
| .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-skilled-bots/assets/bot-template.txt | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-skilled-bots/assets/recipes/clickup-code-review/bot.txt | Cited | OK | Citations=3; Iterations=3 |
| .skilled/skills/system-skilled-bots/assets/recipes/commit-reviewer/bot.txt | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/assets/recipes/README.md | Cited | OK | Citations=3; Iterations=3 |
| .skilled/skills/system-skilled-bots/assets/recipes/scheduled-deep-review/bot.txt | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/bots-tui/src/cli/write.rs | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/answer.ts | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-skilled-bots/runtime/lib/approval.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/channel-approval.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/channel-email.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/channel-link.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/channel-slack.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/channel-terminal.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/definition.ts | Cited | OK | Citations=6; Iterations=6 |
| .skilled/skills/system-skilled-bots/runtime/lib/delegate.ts | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-skilled-bots/runtime/lib/delivery.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts | Cited | OK | Citations=10; Iterations=10 |
| .skilled/skills/system-skilled-bots/runtime/lib/egress.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/event-adapters.ts | Cited | OK | Citations=6; Iterations=6 |
| .skilled/skills/system-skilled-bots/runtime/lib/event-intake.ts | Cited | OK | Citations=5; Iterations=5 |
| .skilled/skills/system-skilled-bots/runtime/lib/event-poll-clickup.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/git-credential.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/github-app.ts | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-skilled-bots/runtime/lib/injection-scan.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/installer.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/isolation.ts | Cited | OK | Citations=6; Iterations=6 |
| .skilled/skills/system-skilled-bots/runtime/lib/memory.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts | Cited | OK | Citations=3; Iterations=3 |
| .skilled/skills/system-skilled-bots/runtime/lib/posture.ts | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-skilled-bots/runtime/lib/pull-request.ts | Cited | OK | Citations=7; Iterations=7 |
| .skilled/skills/system-skilled-bots/runtime/lib/repo-config.ts | Cited | OK | Citations=4; Iterations=4 |
| .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts | Cited | OK | Citations=5; Iterations=5 |
| .skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-skilled-bots/runtime/lib/request-record.ts | Cited | OK | Citations=3; Iterations=3 |
| .skilled/skills/system-skilled-bots/runtime/lib/routine-state.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/routine.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/runner.ts | Cited | OK | Citations=12; Iterations=12 |
| .skilled/skills/system-skilled-bots/runtime/lib/sandbox.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/seatbelt.ts | Cited | OK | Citations=5; Iterations=5 |
| .skilled/skills/system-skilled-bots/runtime/lib/secrets.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/spend-window.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/stuck-judge.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/tests/chain.vitest.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/scripts/bot-check.cjs | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/scripts/recipe-instantiate.cjs | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/skilled-bot-creation/references/bot-definition.md | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/README.md | Cited | OK | Citations=1; Iterations=1 |

---

## 6. Specs

> `.opencode/specs/**` and `specs/**`. Takes precedence over `Config` for spec-folder JSON metadata.

| Path | Action | Status | Note |
|------|--------|--------|------|
| specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/012-doc-truth-and-run-scheduling/implementation-summary.md | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/007-advisor-routing-and-recipes/implementation-summary.md | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/007-push-and-pr-step/implementation-summary.md | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/decision-record.md | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/005-seatbelt-nesting-spike/decision-record.md | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/007-software-factory/001-research-software-factory-loop-bots/research/deep-research-strategy.md | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/007-software-factory/001-research-software-factory-loop-bots/research/iterations/iteration-002.md | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/007-software-factory/001-research-software-factory-loop-bots/scratch/scout-cloud-agents.md | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/context/repositories/agentics-main/README.md | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/context/repositories/agentics-main/workflows/ci-coach.md | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/context/repositories/agentics-main/workflows/ci-doctor.md | Cited | OK | Citations=2; Iterations=2 |
| specs/system-skilled-bots/context/repositories/agentics-main/workflows/pr-fix.md | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/context/repositories/agentics-main/workflows/repo-assist.md | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/context/repositories/Archon-main/.archon/config.yaml | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/context/repositories/Archon-main/.archon/workflows/sdlc/CONSTITUTION.md | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/context/repositories/Archon-main/.archon/workflows/sdlc/deliver/archon-deliver.yaml | Cited | OK | Citations=4; Iterations=4 |
| specs/system-skilled-bots/context/repositories/Archon-main/.archon/workflows/sdlc/review/archon-review.yaml | Cited | OK | Citations=2; Iterations=2 |
| specs/system-skilled-bots/context/repositories/Archon-main/.archon/workflows/sdlc/ship/archon-ship.yaml | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/context/repositories/Archon-main/packages/core/src/config/config-loader.ts | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/context/repositories/Archon-main/packages/docs-web/src/content/docs/guides/approval-nodes.md | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/context/repositories/Archon-main/README.md | Cited | OK | Citations=2; Iterations=2 |
| specs/system-skilled-bots/context/repositories/cc-sdd-main/README.md | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/context/repositories/cc-sdd-main/tools/cc-sdd/templates/agents/claude-code-skills/skills/kiro-impl/SKILL.md | Cited | OK | Citations=2; Iterations=2 |
| specs/system-skilled-bots/context/repositories/claude-code-action-main/docs/security.md | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/context/repositories/claude-code-action-main/examples/ci-failure-auto-fix.yml | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/context/repositories/claude-code-action-main/src/github/utils/sanitizer.ts | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/context/repositories/claude-code-action-main/src/github/validation/permissions.ts | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/context/repositories/codex-main/codex-rs/protocol/src/permissions.rs | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/context/repositories/cyrus-main/apps/cli/src/services/ConfigService.ts | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/context/repositories/cyrus-main/packages/core/src/config-schemas.ts | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/context/repositories/extensions-main/skills/github-pr-reviewer/scripts/publication.py | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/context/repositories/fabro-main/.fabro/project.toml | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/context/repositories/fabro-main/.fabro/workflows/implement-issue/workflow.fabro | Cited | OK | Citations=2; Iterations=2 |
| specs/system-skilled-bots/context/repositories/fabro-main/.fabro/workflows/implement-plan/workflow.fabro | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/context/repositories/fabro-main/lib/foundation/fabro-config/src/parse.rs | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/context/repositories/machinist-main/docs/configuration.md | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/context/repositories/machinist-main/docs/factory.md | Cited | OK | Citations=4; Iterations=4 |
| specs/system-skilled-bots/context/repositories/machinist-main/docs/pipelines.md | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/context/repositories/machinist-main/examples/pipelines/cross-model-review.yaml | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/context/repositories/machinist-main/examples/pipelines/pr-only-observe.yaml | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/context/repositories/machinist-main/examples/pipelines/spec-and-build.yaml | Cited | OK | Citations=2; Iterations=2 |
| specs/system-skilled-bots/context/repositories/machinist-main/examples/pipelines/verify-before-publish.yaml | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/context/repositories/machinist-main/internal/config/config.go | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/context/repositories/machinist-main/RSI.md | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/context/repositories/SWE-AF-main/swe_af/app.py | Cited | OK | Citations=2; Iterations=2 |
| specs/system-skilled-bots/context/repositories/SWE-AF-main/swe_af/execution/ci_gate.py | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/context/repositories/SWE-AF-main/swe_af/execution/coding_loop.py | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/context/repositories/SWE-AF-main/swe_af/execution/schemas.py | Cited | OK | Citations=3; Iterations=3 |
| specs/system-skilled-bots/context/repositories/SWE-AF-main/swe_af/prompts/ci_fixer.py | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/context/repositories/symphony-main/elixir/lib/symphony_elixir/config.ex | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/context/repositories/symphony-main/elixir/lib/symphony_elixir/workflow.ex | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/context/repositories/symphony-main/elixir/WORKFLOW.md | Cited | OK | Citations=4; Iterations=4 |
| specs/system-skilled-bots/context/repositories/zeroshot-main/docs/assets/review-loop/review-loop.graph.json | Cited | OK | Citations=2; Iterations=2 |
| specs/system-skilled-bots/context/repositories/zeroshot-main/docs/guides/forge-delivery.md | Cited | OK | Citations=2; Iterations=2 |

---

## 7. Scripts

> Executable or build/test scripts: `.sh`, `.js`, `.ts`, `.mjs`, `.cjs`, `.py`.

| Path | Action | Status | Note |
|------|--------|--------|------|
| .skilled/bin/bots.cjs | Cited | OK | Citations=7; Iterations=7 |

---

## 9. Config

> Machine-readable configuration: `.json`, `.jsonc`, `.yaml`, `.yml`, `.toml`, `.env.example`.

| Path | Action | Status | Note |
|------|--------|--------|------|
| .utcp_config.json | Cited | OK | Citations=1; Iterations=1 |

---
