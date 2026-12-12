---
title: "Resource Map — How system-skilled-bots could be hosted in the cloud so it works the same way as hosted agent products such as the operator's term 'Claude duet' (verify what this refers to; Anthropic's cloud-run Claude Code agents and scheduled or background tasks), OpenAI Codex cloud tasks and bots, Devin, Cursor background agents, GitHub Copilot coding agent and similar: architecture options (managed sandboxes, containers, VMs, serverless, durable workflows), how bots, schedules, listeners and the inbox run remotely, repository checkout and git push, secrets and credentials, executor CLIs and model access in the cloud, cost, isolation and security, approvals from phone and messaging channels, keeping local and cloud in sync with Skilled, multi-user and team use, and what reference projects (background-agents/Open Inspect, useagent, open-managed-agents, omnigent, trueforge, and others in the reference repos) do. Produce ranked, evidence-backed recommendations with an architecture sketch, phased rollout, effort and risk."
description: "Auto-generated research resource map from convergence evidence."
---
# Resource Map

<!-- SPECKIT_TEMPLATE_SOURCE: resource-map | v1.1 -->

---

## Summary

- **Total references**: 82
- **By category**: READMEs=6, Documents=23, Commands=2, Agents=0, Skills=35, Specs=3, Scripts=12, Tests=0, Config=1, Meta=0
- **Missing on disk**: 1
- **Scope**: research convergence output for 018-cloud-hosting-research
- **Generated**: 2026-12-12T16:42:08.093Z

> **Action vocabulary**: `Created` · `Updated` · `Analyzed` · `Removed` · `Cited` · `Validated` · `Moved` · `Renamed`.
> **Status vocabulary**: `OK` · `MISSING` · `PLANNED`.

## 1. READMEs

| Path | Action | Status | Note |
|------|--------|--------|------|
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/ai-examples-main/README.md | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/omnigent-main/deploy/README.md | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/omnigent-main/README.md | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/trueforge-main/README.md | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/useagent-main/README.md | Cited | OK | Citations=1; Iterations=1 |
| useagent-main/README.md | Cited | MISSING | Citations=1; Iterations=1 |

---

## 2. Documents

> Long-form markdown artifacts that are not READMEs: guides, specs, references, install docs, catalogs, playbooks.

| Path | Action | Status | Note |
|------|--------|--------|------|
| .pi/custom-providers.md | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/docs/adr/0004-sandbox-checkpoint-and-shutdown.md | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/docs/AUTH.md | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/docs/AUTOMATIONS.md | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/docs/CLAUDE_AGENT.md | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/docs/CONTROL_PLANE_CONTAINER.md | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/docs/HOW_IT_WORKS.md | Cited | OK | Citations=2; Iterations=2 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/docs/SECRETS.md | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/terraform/d1/migrations/0071_rbac_foundation.sql | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/terraform/d1/migrations/0072_rbac_audit_fidelity.sql | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/terraform/d1/migrations/0083_teams.sql | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/omnigent-main/docs/AUTOMATIONS.md | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/omnigent-main/docs/git-pull-requests.md | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/omnigent-main/docs/network-resilience.md | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/open-managed-agents-main/.changeset/adr-0018-local-agent-worker-cli.md | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/open-managed-agents-main/docs/architecture-overview.md | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/open-managed-agents-main/docs/architecture.md | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/open-managed-agents-main/docs/github-pr-flow.md | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/open-managed-agents-main/docs/self-host.md | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/trueforge-main/docs/sandbox.mdx | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/trueforge-main/docs/schedules.mdx | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/useagent-main/docs/architecture/ARCHITECTURE.md | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/useagent-main/docs/operations/compose-releases.md | Cited | OK | Citations=1; Iterations=1 |

---

## 3. Commands

> `.skilled/commands/**` and any runtime-specific command surfaces.

| Path | Action | Status | Note |
|------|--------|--------|------|
| .skilled/commands/doctor/symlink.md | Cited | OK | Citations=1; Iterations=1 |
| .skilled/commands/doctor/update.md | Cited | OK | Citations=1; Iterations=1 |

---

## 5. Skills

> `.skilled/skills/**` including `SKILL.md`, `references/`, `assets/`, `feature-catalog/`, `manual-testing-playbook/`, `scripts/`, `shared/`, `runtime/`.

| Path | Action | Status | Note |
|------|--------|--------|------|
| .skilled/skills/system-cli-orchestration/cli-claude-code/SKILL.md | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-cli-orchestration/cli-codex/SKILL.md | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-cli-orchestration/cli-opencode/references/cli-reference.md | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-cli-orchestration/cli-opencode/SKILL.md | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-cli-orchestration/cli-pi/SKILL.md | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-deep-loop/runtime/lib/deep-loop/atomic-state.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts | Cited | OK | Citations=3; Iterations=3 |
| .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-skilled-bots/ARCHITECTURE.md | Cited | OK | Citations=4; Iterations=4 |
| .skilled/skills/system-skilled-bots/runtime/lib/answer.ts | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-skilled-bots/runtime/lib/approval-ladder.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/approval.ts | Cited | OK | Citations=3; Iterations=3 |
| .skilled/skills/system-skilled-bots/runtime/lib/channel-approval.ts | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-skilled-bots/runtime/lib/channel-link.ts | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-skilled-bots/runtime/lib/channel-signal.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/channel-slack.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/channel-telegram.ts | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-skilled-bots/runtime/lib/channel-whatsapp.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/delivery.ts | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/event-intake.ts | Cited | OK | Citations=3; Iterations=3 |
| .skilled/skills/system-skilled-bots/runtime/lib/host-tools.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/identity.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/installer.ts | Cited | OK | Citations=3; Iterations=3 |
| .skilled/skills/system-skilled-bots/runtime/lib/isolation.ts | Cited | OK | Citations=3; Iterations=3 |
| .skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-skilled-bots/runtime/lib/plist-render.ts | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-skilled-bots/runtime/lib/posture.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/run-control.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/runner.ts | Cited | OK | Citations=4; Iterations=4 |
| .skilled/skills/system-skilled-bots/runtime/lib/secrets.ts | Cited | OK | Citations=3; Iterations=3 |
| .skilled/skills/system-skilled-bots/runtime/lib/skills.ts | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-skilled-bots/runtime/lib/state-root.ts | Cited | OK | Citations=4; Iterations=4 |
| .skilled/skills/system-skilled-bots/runtime/lib/systemd-render.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-doctor/SKILL.md | Cited | OK | Citations=1; Iterations=1 |

---

## 6. Specs

> `.opencode/specs/**` and `specs/**`. Takes precedence over `Config` for spec-folder JSON metadata.

| Path | Action | Status | Note |
|------|--------|--------|------|
| specs/system-skilled-bots/005-bots-refinement-research/018-cloud-hosting-research/research/deep-research-strategy.md | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/005-bots-refinement-research/018-cloud-hosting-research/research/iterations/iteration-006.md | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/005-bots-refinement-research/018-cloud-hosting-research/research/iterations/iteration-010.md | Cited | OK | Citations=1; Iterations=1 |

---

## 7. Scripts

> Executable or build/test scripts: `.sh`, `.js`, `.ts`, `.mjs`, `.cjs`, `.py`.

| Path | Action | Status | Note |
|------|--------|--------|------|
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/packages/control-plane/src/session/budget-service.ts | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/packages/control-plane/src/session/schema.ts | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/packages/shared/src/triggers/types.ts | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/packages/web/src/hooks/use-personal-access-tokens.ts | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/omnigent-main/omnigent/preferences.py | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/open-managed-agents-main/packages/quotas/src/index.ts | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/open-managed-agents-main/packages/scheduler/src/ports.ts | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/open-managed-agents-main/packages/session-wakeup/src/index.ts | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/open-managed-agents-main/packages/vault-forward/src/index.ts | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/open-managed-agents-main/scripts/migrate-work-publications.ts | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/trueforge-main/python/trueforge_sdk/src/trueforge_sdk/types/me.py | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/useagent-main/frontend/app/(workspace)/settings/team-api.ts | Cited | OK | Citations=1; Iterations=1 |

---

## 9. Config

> Machine-readable configuration: `.json`, `.jsonc`, `.yaml`, `.yml`, `.toml`, `.env.example`.

| Path | Action | Status | Note |
|------|--------|--------|------|
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/open-managed-agents-main/packages/managed-runtime-e2b/package.json | Cited | OK | Citations=1; Iterations=1 |

---
