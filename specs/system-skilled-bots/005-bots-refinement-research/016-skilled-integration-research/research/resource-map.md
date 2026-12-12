---
title: "Resource Map — How to improve system-skilled-bots across every facet of its logic and its integration into Skilled: the bot definition format and checker, the runtime (runs, scheduling, cron and listeners, daemon, queue and drain), inbox, approvals and standing grants, memory and skill proposals, chat and channels plumbing, the terminal screen, the CLI, the /bots:* commands and doctor, advisor routing, hooks, spec-kit and goal integration, how other Skilled skills (sk-code, sk-git, deep-loop, cli-external-orchestration) can use bots and be used by them, reliability, security, observability and tests. Produce ranked, evidence-backed improvement recommendations with effort and risk."
description: "Auto-generated research resource map from convergence evidence."
---
# Resource Map

<!-- SPECKIT_TEMPLATE_SOURCE: resource-map | v1.1 -->

---

## Summary

- **Total references**: 80
- **By category**: READMEs=0, Documents=4, Commands=3, Agents=0, Skills=67, Specs=1, Scripts=5, Tests=0, Config=0, Meta=0
- **Missing on disk**: 5
- **Scope**: research convergence output for 016-skilled-integration-research
- **Generated**: 2026-12-12T16:35:42.628Z

> **Action vocabulary**: `Created` · `Updated` · `Analyzed` · `Removed` · `Cited` · `Validated` · `Moved` · `Renamed`.
> **Status vocabulary**: `OK` · `MISSING` · `PLANNED`.

## 2. Documents

> Long-form markdown artifacts that are not READMEs: guides, specs, references, install docs, catalogs, playbooks.

| Path | Action | Status | Note |
|------|--------|--------|------|
| .skilled/scripts/git-hooks/post-commit | Cited | OK | Citations=2; Iterations=2 |
| .skilled/scripts/git-hooks/post-rewrite | Cited | OK | Citations=1; Iterations=1 |
| agent-deck-main/cmd/agent-deck/todo_cmd_test.go | Cited | MISSING | Citations=1; Iterations=1 |
| tinychannels-main/crates/tinychannels-runtime/src/security/mod.rs | Cited | MISSING | Citations=1; Iterations=1 |

---

## 3. Commands

> `.skilled/commands/**` and any runtime-specific command surfaces.

| Path | Action | Status | Note |
|------|--------|--------|------|
| .skilled/commands/bots/run.md | Cited | OK | Citations=1; Iterations=1 |
| .skilled/commands/bots/status.md | Cited | OK | Citations=1; Iterations=1 |
| .skilled/commands/doctor/bots.md | Cited | OK | Citations=1; Iterations=1 |

---

## 5. Skills

> `.skilled/skills/**` including `SKILL.md`, `references/`, `assets/`, `feature-catalog/`, `manual-testing-playbook/`, `scripts/`, `shared/`, `runtime/`.

| Path | Action | Status | Note |
|------|--------|--------|------|
| .skilled/skills/sk-code/description.json | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/sk-code/graph-metadata.json | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/sk-git/SKILL.md | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-advisor/runtime/lib/scorer/projection.ts | Cited | OK | Citations=4; Iterations=4 |
| .skilled/skills/system-skilled-advisor/runtime/tests/command-bridges-drift-guard.vitest.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-advisor/runtime/tools/skill-graph-tools.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/assets/bot-template.txt | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/assets/recipes/commit-reviewer/bot.txt | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/assets/recipes/review-then-fix/bot.txt | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-skilled-bots/command-metadata.json | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/feature-catalog/operator-loop/messaging-channels.md | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/feature-catalog/vault/secret-vault.md | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/hub-router.json | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/manual-testing-playbook/channels/queue-unknown-not-retried.md | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/mode-registry.json | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-skilled-bots/runtime/bots-tui/src/cli/argv.rs | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/bots-tui/src/cli/parse.rs | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/inbox.rs | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/messages.rs | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/palette.rs | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/action-kind.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/answer.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/approval-ladder.ts | Cited | OK | Citations=3; Iterations=3 |
| .skilled/skills/system-skilled-bots/runtime/lib/approval.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/channel-approval.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/channel-link.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-skilled-bots/runtime/lib/channel-signal.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/channel-slack.ts | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-skilled-bots/runtime/lib/channel-telegram.ts | Cited | OK | Citations=4; Iterations=4 |
| .skilled/skills/system-skilled-bots/runtime/lib/channel-whatsapp.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/conversation.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/definition.ts | Cited | OK | Citations=6; Iterations=6 |
| .skilled/skills/system-skilled-bots/runtime/lib/delivery.ts | Cited | OK | Citations=3; Iterations=3 |
| .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts | Cited | OK | Citations=5; Iterations=5 |
| .skilled/skills/system-skilled-bots/runtime/lib/first-run-setup.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/injection-scan.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/installer.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/launchctl-print.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/memory.ts | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/plist-render.ts | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-skilled-bots/runtime/lib/posture.ts | Cited | OK | Citations=4; Iterations=4 |
| .skilled/skills/system-skilled-bots/runtime/lib/repo-config.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts | Cited | OK | Citations=4; Iterations=4 |
| .skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts | Cited | OK | Citations=5; Iterations=5 |
| .skilled/skills/system-skilled-bots/runtime/lib/run-control.ts | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-skilled-bots/runtime/lib/runner.ts | Cited | OK | Citations=5; Iterations=5 |
| .skilled/skills/system-skilled-bots/runtime/lib/secrets.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/skill-proposal.ts | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-skilled-bots/runtime/lib/skills.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/slot-accounting.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/state-root.ts | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-skilled-bots/runtime/lib/status-index.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/status.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/systemd-render.ts | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-skilled-bots/runtime/tests | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/tests/channel-transports.vitest.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/tests/queue-property.vitest.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/tests/race.vitest.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/tests/request-queue.vitest.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/tests/retry.vitest.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/tests/runner-kill.vitest.ts | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-skilled-bots/scripts/bot-check.cjs | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-skilled-bots/scripts/recipe-instantiate.cjs | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/skilled-bot-creation/SKILL.md | Cited | OK | Citations=1; Iterations=1 |

---

## 6. Specs

> `.opencode/specs/**` and `specs/**`. Takes precedence over `Config` for spec-folder JSON metadata.

| Path | Action | Status | Note |
|------|--------|--------|------|
| specs/system-skilled-bots/005-bots-refinement-research/016-skilled-integration-research/research/iterations/iteration-010.md | Cited | OK | Citations=1; Iterations=1 |

---

## 7. Scripts

> Executable or build/test scripts: `.sh`, `.js`, `.ts`, `.mjs`, `.cjs`, `.py`.

| Path | Action | Status | Note |
|------|--------|--------|------|
| .skilled/bin/bots.cjs | Cited | OK | Citations=5; Iterations=5 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/pi-main/packages/coding-agent/examples/extensions/subagent/agents.ts | Cited | OK | Citations=1; Iterations=1 |
| background-agents-main/packages/control-plane/src/session/alarm/scheduler.ts | Cited | MISSING | Citations=1; Iterations=1 |
| background-agents-main/packages/control-plane/src/session/sandbox-shutdown.ts | Cited | MISSING | Citations=1; Iterations=1 |
| software-agent-sdk-main/clients/typescript/src/conversation/stuck-detector.ts | Cited | MISSING | Citations=1; Iterations=1 |

---
