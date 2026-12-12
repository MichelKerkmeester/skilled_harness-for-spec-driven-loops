---
title: "Resource Map — Messaging channels for system-skilled-bots: what exists today in the bots runtime (channels, intake, delivery, history), which channels to support next and how (Slack, Telegram, Discord, WhatsApp, Signal, iMessage, Matrix, Microsoft Teams, email, SMS, web push, mobile push), two-way flows (answering approvals and questions from a channel, chatting with a bot, starting runs), identity and account linking, security and permissions, rate limits and delivery guarantees, rich messages and attachments, threading, local-first versus hosted relays, and what reference projects (OpenBot, openhuman, tinychannels, Orca mobile, others in the reference repos) do. Produce ranked, evidence-backed recommendations with architecture sketches, effort and risk."
description: "Auto-generated research resource map from convergence evidence."
---
# Resource Map

<!-- SPECKIT_TEMPLATE_SOURCE: resource-map | v1.1 -->

---

## Summary

- **Total references**: 57
- **By category**: READMEs=2, Documents=15, Commands=0, Agents=0, Skills=20, Specs=6, Scripts=12, Tests=0, Config=2, Meta=0
- **Missing on disk**: 5
- **Scope**: research convergence output for 017-messaging-channels-research
- **Generated**: 2026-12-12T16:38:46.206Z

> **Action vocabulary**: `Created` · `Updated` · `Analyzed` · `Removed` · `Cited` · `Validated` · `Moved` · `Renamed`.
> **Status vocabulary**: `OK` · `MISSING` · `PLANNED`.

## 1. READMEs

| Path | Action | Status | Note |
|------|--------|--------|------|
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/orca-main/cloud/README.md | Cited | OK | Citations=1; Iterations=1 |
| repositories/omnigent-main/README.md | Cited | MISSING | Citations=1; Iterations=1 |

---

## 2. Documents

> Long-form markdown artifacts that are not READMEs: guides, specs, references, install docs, catalogs, playbooks.

| Path | Action | Status | Note |
|------|--------|--------|------|
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/OpenBot-main/docs/approvals.md | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/OpenBot-main/docs/configuration.md | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/openhuman-main/crates/openhuman-core/src/tools/rules/ops_tests.rs | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/openhuman-main/crates/openhuman-core/src/tools/rules/ops.rs | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/openhuman-main/crates/openhuman-embed/src/channels.rs | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/openhuman-main/docs/gitbooks/en/developing/architecture.md | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/openhuman-main/docs/gitbooks/en/features/channels.md | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/tinychannels-main/crates/tinychannels-bus/src/module_relay.rs | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/tinychannels-main/docs/channel-architecture.md | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/tinychannels-main/docs/channel-contracts.md | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/tinychannels-main/docs/channel-delivery.md | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/tinychannels-main/docs/channel-providers.md | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/tinychannels-main/src/approvals/mod.rs | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/tinychannels-main/src/relay/mod.rs | Cited | OK | Citations=1; Iterations=1 |
| repositories/ironclaw-main/FEATURE_PARITY.md | Cited | MISSING | Citations=1; Iterations=1 |

---

## 5. Skills

> `.skilled/skills/**` including `SKILL.md`, `references/`, `assets/`, `feature-catalog/`, `manual-testing-playbook/`, `scripts/`, `shared/`, `runtime/`.

| Path | Action | Status | Note |
|------|--------|--------|------|
| .skilled/skills/system-skilled-bots/manual-testing-playbook/channels/queue-unknown-not-retried.md | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/answer.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/channel-approval.ts | Cited | OK | Citations=4; Iterations=4 |
| .skilled/skills/system-skilled-bots/runtime/lib/channel-link.ts | Cited | OK | Citations=4; Iterations=4 |
| .skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts | Cited | OK | Citations=6; Iterations=6 |
| .skilled/skills/system-skilled-bots/runtime/lib/channel-signal.ts | Cited | OK | Citations=3; Iterations=3 |
| .skilled/skills/system-skilled-bots/runtime/lib/channel-slack.ts | Cited | OK | Citations=4; Iterations=4 |
| .skilled/skills/system-skilled-bots/runtime/lib/channel-telegram.ts | Cited | OK | Citations=6; Iterations=6 |
| .skilled/skills/system-skilled-bots/runtime/lib/channel-whatsapp.ts | Cited | OK | Citations=4; Iterations=4 |
| .skilled/skills/system-skilled-bots/runtime/lib/channel.ts | Cited | OK | Citations=3; Iterations=3 |
| .skilled/skills/system-skilled-bots/runtime/lib/conversation.ts | Cited | OK | Citations=5; Iterations=5 |
| .skilled/skills/system-skilled-bots/runtime/lib/delivery.ts | Cited | OK | Citations=2; Iterations=2 |
| .skilled/skills/system-skilled-bots/runtime/lib/event-intake.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/injection-scan.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/installer.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/plist-render.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/request-record.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/lib/secrets.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/runtime/tests/channel-conformance.vitest.ts | Cited | OK | Citations=1; Iterations=1 |
| .skilled/skills/system-skilled-bots/skilled-bot-execution/references/messaging-channels.md | Cited | OK | Citations=2; Iterations=2 |

---

## 6. Specs

> `.opencode/specs/**` and `specs/**`. Takes precedence over `Config` for spec-folder JSON metadata.

| Path | Action | Status | Note |
|------|--------|--------|------|
| specs/system-skilled-bots/003-openbot-parity-build/011-messaging-channels/spec.md | Cited | OK | Citations=2; Iterations=2 |
| specs/system-skilled-bots/005-bots-refinement-research/017-messaging-channels-research/research/iterations/iteration-003.md | Cited | OK | Citations=2; Iterations=2 |
| specs/system-skilled-bots/005-bots-refinement-research/017-messaging-channels-research/research/iterations/iteration-004.md | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/005-bots-refinement-research/017-messaging-channels-research/research/iterations/iteration-005.md | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/005-bots-refinement-research/017-messaging-channels-research/research/iterations/iteration-010.md | Cited | OK | Citations=1; Iterations=1 |
| specs/system-skilled-bots/005-bots-refinement-research/017-messaging-channels-research/research/research.md | Cited | OK | Citations=2; Iterations=2 |

---

## 7. Scripts

> Executable or build/test scripts: `.sh`, `.js`, `.ts`, `.mjs`, `.cjs`, `.py`.

| Path | Action | Status | Note |
|------|--------|--------|------|
| .skilled/bin/bots.cjs | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/OpenBot-main/app/src/lib/delivery.ts | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/orca-main/cloud/packages/connector-contract/src/access-request-messages.ts | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/orca-main/cloud/packages/connector-contract/src/action-messages.ts | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/orca-main/cloud/packages/connector-contract/src/bot-askers.ts | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/orca-main/cloud/packages/connector-contract/src/connect-login-seal.ts | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/orca-main/cloud/packages/push-contract/src/push-limits.ts | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/orca-main/cloud/packages/push-contract/src/send-messages.ts | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/orca-main/cloud/packages/relay-contract/src/protocol-limits.ts | Cited | OK | Citations=1; Iterations=1 |
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/orca-main/mobile/src/bots/mobile-permission-mode-copy.ts | Cited | OK | Citations=1; Iterations=1 |
| repositories/open-managed-agents-main/packages/email/src/index.ts | Cited | MISSING | Citations=1; Iterations=1 |
| repositories/open-managed-agents-main/packages/slack/src/webhook/signature.ts | Cited | MISSING | Citations=1; Iterations=1 |

---

## 9. Config

> Machine-readable configuration: `.json`, `.jsonc`, `.yaml`, `.yml`, `.toml`, `.env.example`.

| Path | Action | Status | Note |
|------|--------|--------|------|
| /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/OpenBot-main/api/openapi.yaml | Cited | OK | Citations=1; Iterations=1 |
| repositories/ironclaw-main/registry/channels/discord.json | Cited | MISSING | Citations=1; Iterations=1 |

---
