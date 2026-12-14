---
title: Deep Research Dashboard
description: Auto-generated reducer view over the research packet.
---

# Deep Research Dashboard - Session Overview

Auto-generated from JSONL state log, iteration files, findings registry, and strategy state. Never manually edited.

<!-- ANCHOR:overview -->
## 1. OVERVIEW

Reducer-generated observability surface for the active research packet.

<!-- /ANCHOR:overview -->
<!-- ANCHOR:status -->
## 2. STATUS
- Topic: How system-skilled-bots could be hosted in the cloud so it works the same way as hosted agent products such as the operator's term 'Claude duet' (verify what this refers to; Anthropic's cloud-run Claude Code agents and scheduled or background tasks), OpenAI Codex cloud tasks and bots, Devin, Cursor background agents, GitHub Copilot coding agent and similar: architecture options (managed sandboxes, containers, VMs, serverless, durable workflows), how bots, schedules, listeners and the inbox run remotely, repository checkout and git push, secrets and credentials, executor CLIs and model access in the cloud, cost, isolation and security, approvals from phone and messaging channels, keeping local and cloud in sync with Skilled, multi-user and team use, and what reference projects (background-agents/Open Inspect, useagent, open-managed-agents, omnigent, trueforge, and others in the reference repos) do. Produce ranked, evidence-backed recommendations with an architecture sketch, phased rollout, effort and risk.
- Started: 2026-12-12T15:59:19Z
- Status: COMPLETE
- Iteration: 10 of 10
- Session ID: 2026-12-12T15:59:19Z
- Parent Session: none
- Lifecycle Mode: new
- Generation: 1
- continuedFromRun: none
- stopReason: maxIterationsReached

<!-- /ANCHOR:status -->
<!-- ANCHOR:progress -->
## 3. PROGRESS

| # | Focus | Track | Ratio | Findings | Status |
|---|-------|-------|-------|----------|--------|
| 1 | Q1: verify what the hosted agent products do (start with 'Claude duet' / Claude Code on the web and scheduled tasks, Codex cloud, Copilot coding agent, Cursor background agents, Devin). | hosted-products | 0.93 | 14 | complete |
| 2 | Q2: map which parts of `.skilled/skills/system-skilled-bots/` (daemon, schedules, listeners, tunnel, intake, inbox, drain, executor dispatch, state root) assume a local machine. Compare each against the per-task-VM, P... | architecture | 0.93 | 14 | complete |
| 3 | Q3 part 1: Open Inspect (background-agents) and open-managed-agents: control plane, sandbox lifecycle, git/PR credentials, triggers, secrets, approvals, tenancy, recovery, cost, and implications for system-skilled-bots | architecture | 0.90 | 20 | complete |
| 4 | Q3 part 2: UseAgent, Omnigent, TrueForge, durable-execution examples and other repos; Q3 close with comparison table and architecture-option matrix | architecture | 0.85 | 20 | complete |
| 5 | Q4: secrets, credentials, executor CLIs and model access in the cloud: executor auth on headless Linux, vendor terms, credential gateway, GitHub App tokens, secrets storage, egress and prompt injection, VM and sandbox cost | security | 0.82 | 15 | complete |
| 6 | Q5 part 1: approvals from phone and messaging channels: bots channel binding and sender auth today, remote-host ingress/webhooks/replay, hosted phone approvals, safest approval binding | approvals | 0.82 | 14 | complete |
| 7 | Q5 part 2: local-cloud sync (git source of truth, definition-approval hash, state-root split, dual-host conflict, leases) and multi-user/team use (roster roles, per-member credentials, tenancy, audit) | sync-and-team | 0.83 | 12 | complete |
| 8 | Close earlier UNKNOWNs: model token prices and per-run cost, Gemini headless auth, Codex/Copilot/Devin gaps, GitHub Mobile approve/merge, skill-digest drift refusal, Remote Control vs gateway | - | 0.86 | 14 | complete |
| 9 | Close last Q1 gaps (Copilot secrets/branch prefix, Devin PR flow and automations, opencode/pi headless auth) and adversarially challenge the ranking with effort and risk per component | products-and-ranking | 0.81 | 13 | complete |
| 10 | Final Q5 synthesis: ranked recommendations, architecture sketch, phased rollout, effort and risk, open UNKNOWNs, Claude duet note, with a re-check of load-bearing runtime citations | synthesis | 0.71 | 7 | complete |

- iterationsCompleted: 10
- keyFindings: 326
- openQuestions: 1
- resolvedQuestions: 4

<!-- /ANCHOR:progress -->
<!-- ANCHOR:questions -->
## 4. QUESTIONS
- Answered: 4/5
- [x] Q1: What do the hosted agent products (Claude Code on the web / cloud and scheduled tasks, the operator's term 'Claude duet', OpenAI Codex cloud, Devin, Cursor background agents, GitHub Copilot coding agent) actually do architecturally: sandbox type, repo checkout, git push and PR flow, secrets, triggers and approvals?
- [x] Q2: Which parts of system-skilled-bots (bots, schedules, listeners, daemon, tunnel, intake, inbox, drain, executor dispatch, state root) assume a local machine, and what would each need to run remotely?
- [x] Q3: What architecture options fit (managed sandboxes, containers, VMs, serverless, durable workflows), and how do the reference repos (Open Inspect/background-agents, useagent, open-managed-agents, omnigent, trueforge and others) implement control plane, sandbox, triggers and recovery?
- [x] Q4: How should secrets, credentials, executor CLIs and model access, cost, isolation and security work in a cloud deployment?
- [ ] Q5: How do approvals from phone and messaging channels, local-cloud sync with Skilled, and multi-user or team use work, and what is the ranked recommendation with architecture sketch, phased rollout, effort and risk? [legacy-import]

<!-- /ANCHOR:questions -->
<!-- ANCHOR:uncovered-questions -->
## Uncovered Questions
- Count: 1
- [ ] Q5: How do approvals from phone and messaging channels, local-cloud sync with Skilled, and multi-user or team use work, and what is the ranked recommendation with architecture sketch, phased rollout, effort and risk?

<!-- /ANCHOR:uncovered-questions -->
<!-- ANCHOR:trend -->
## 5. TREND
- newInfoRatio sparkline: ████▇▆▆▅▅▄▄▅▅▅▅▆▅▄▃▁
- score sparkline: ████▇▆▆▅▅▄▄▅▅▅▅▆▅▄▃▁
- Last 3 ratios: 0.86 -> 0.81 -> 0.71
- Stuck count: 0
- Guard violations: none recorded by the reducer pass
- convergenceScore: 0.71
- coverageBySources: {"claude.com":1,"code":46,"code.claude.com":6,"core.telegram.org":1,"developers.openai.com":1,"docs.devin.ai":5,"docs.fly.io":1,"docs.github.com":6,"docs.grok.com":1,"docs.slack.dev":2,"e2b.dev":1,"geminicli.com":1,"github.blog":1,"github.com":1,"learn.chatgpt.com":3,"modal.com":1,"openai.com":1,"other":60,"platform.claude.com":1,"siliconangle.com":1,"www.anthropic.com":1,"www.daytona.io":1,"www.hetzner.com":1,"yourstory.com":1}
- Advisory events: none

<!-- /ANCHOR:trend -->
<!-- ANCHOR:dead-ends -->
## 6. DEAD ENDS
- Relying on the old developers.openai.com and cursor.com doc URLs: both now 308-redirect elsewhere. (iteration 1)
- The Devin intro page does not cover PR flow, schedules or approvals; next time go straight to integration or API subpages. (iteration 1)
- Treating "Claude duet" as a mishearing only: it is a real product (finding 1). The mishearing reading (Claude Code cloud or scheduled tasks) is kept as the code-execution analog, not discarded. (iteration 1)
- Looking for an existing push or PR step in the bots runtime: none exists. (iteration 2)
- None this iteration. (iteration 2)
- Treating systemd support as hypothetical: the Linux seams and unit renderer are built and tagged `[built: other-recommendations]`. [SOURCE: .skilled/skills/system-skilled-bots/ARCHITECTURE.md:295] (iteration 2)
- Open Inspect provider-specific docs (Modal, E2B, Boat): the lifecycle families in finding 2 cover the decision, and per-provider detail belongs to Q4 cost work. (iteration 3)
- The rest of the OpenMA Chinese overview beyond §5: its architecture and credential sections were sufficient for Q3. (iteration 3)
- A content grep with `--include=*.md` failed under zsh globbing in one scan; it was rerun with quoting. (iteration 4)
- OpenMatter and the pydantic-ai `durable_exec` internals were not read past listings; the durable-workflow option (F) is ruled lower on fit, not on a full read. (iteration 4)
- Serverless as the primary bots host: long-poll listeners and multi-minute executor CLI runs do not fit request-scoped compute (inference from Q2 findings and Omnigent's split of a Cloudflare serverless deploy target from its hosts). (iteration 4)
- Fine-grained PATs for the push/PR leg (iteration 4 finding 12, now backed by the App-token scoping in finding 9). (iteration 5)
- Gemini CLI auth doc at github.com/google-gemini/gemini-cli/.../authentication.md: 404. No cli-gemini skill exists here, so Gemini is low priority. (iteration 5)
- Proxying a Claude subscription OAuth token through a shared gateway: the Consumer Terms forbid sharing account credentials and making an account available to others, and the Agent SDK note forbids third parties offering claude.ai login. [SOURCE: https://www.anthropic.com/legal/consumer-terms] (iteration 5)
- **Remote Control as the bots approval channel while a credential gateway is in use.** The two are incompatible (finding 10). (iteration 6)
- **Signed button payloads as the main defence.** The index already resolves server-side and pins channel and conversation, so signing the `approval-v1` string adds little (finding 13). (iteration 6)
- **Telegram webhooks on the single-VM path.** They add ingress and a secret header for no gain over long-poll, and they disable `getUpdates` (finding 8). (iteration 6)
- GitHub mobile PR review was not fetched this iteration (budget). It is not a dead end, only deferred. (iteration 6)
- None definitive. (iteration 7)
- Putting host ownership or approvals into `bots/config.json` or git: a run with checkout write access can edit them [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/state-root.ts:41]. (iteration 7)
- Syncing the user state root between hosts (rsync, Syncthing, a shared volume): it would copy approvals, secrets and channel links across trust boundaries and still not fix pid-based leases [INFERENCE: findings 3 and 5]. (iteration 7)
- `cost*.json` files: the only hits belong to an unrelated advisor embedder packet, with no bot-run cost data. (iteration 8)
- Looking for model names in bot definitions: the repo has no top-level `bots/*/BOT.md`, and the model is per bot (`executor.model`) [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:836]. (iteration 8)
- The Devin scheduled-sessions page has no PR content. (iteration 8)
- The GitHub Mobile docs page carries no feature-level detail for Actions or reviews. (iteration 8)
- GitHub Actions as the bots host or listener runtime: dropped and delayed schedules, no persistent state root, no long-lived listeners (finding 9). (iteration 9)
- Hosted products as a full replacement for self-hosted bots: no per-item chat approvals, per-account ownership, and no multi-executor routes (finding 8). They stay as a Phase 0 option for PR-producing bots. (iteration 9)
- No Copilot docs page fetched names the agent's branch prefix. Stop searching for it; it does not change the architecture. (iteration 9)
- Serverless ingress as a required component: optional webhook buffering only (finding 11). (iteration 9)
- No new approaches were ruled out this iteration. The earlier ones are restated in Findings 2: GitHub Actions as the host, a durable workflow engine now, serverless as required, and hosted products as a full replacement. (iteration 10)
- None new. (iteration 10)

<!-- /ANCHOR:dead-ends -->
<!-- ANCHOR:divergent-pivots -->
## 6A. DIVERGENT PIVOTS
- Completed pivots: 0
- Failed pivots: 0
- Audited overrides: 0
- Saturated: none yet
- Pivot lineage: none yet
- Remaining frontier: none recorded

<!-- /ANCHOR:divergent-pivots -->
<!-- ANCHOR:next-focus -->
## 7. NEXT FOCUS
Research is complete. The next step is the workflow's final synthesis, then a build packet for Phase 1 once the operator picks the Mac mini or Linux VM variant. Push the subscription-terms question (UNKNOWN 1) to Anth...

<!-- /ANCHOR:next-focus -->
<!-- ANCHOR:active-risks -->
## 8. ACTIVE RISKS
- None active beyond normal research uncertainty.

<!-- /ANCHOR:active-risks -->
<!-- ANCHOR:blocked-stops -->
## 9. BLOCKED STOPS
No blocked-stop events recorded.

<!-- /ANCHOR:blocked-stops -->
<!-- ANCHOR:graph-convergence -->
## 10. GRAPH CONVERGENCE
- graphConvergenceScore: 0.00
- graphDecision: [Not recorded]
- graphBlockers: none recorded

<!-- /ANCHOR:graph-convergence -->
