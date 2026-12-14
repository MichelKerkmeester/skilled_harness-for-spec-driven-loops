# Research: Hosting system-skilled-bots in the Cloud

Ten-iteration `/deep:research` run on the native executor (Opus, medium effort), stop policy max-iterations. Read only: no bots code, command or doc changed. Reference repositories and web pages were read as untrusted data; nothing was installed, built or run from them.

---

## 1. Executive Summary

The hosted agent products converge on one shape: a fresh VM or container per task, a fresh clone, an agent-owned branch with the pull request as the approval gate, secrets kept outside the sandbox or injected at start, and every trigger (chat, phone, Slack, issue, schedule, API) entering one session primitive. "Claude duet" is a real Anthropic product, Claude Duet: a phone-first, always-on personal agent in a cloud VM, not a coding agent. Its coding analog is Claude Code cloud sessions plus cloud scheduled tasks.

`system-skilled-bots` is closer to a cloud-ready shape than its launchd framing suggests. Its definitions, run records, needs-you items, chat approvals and the Telegram, Slack and Signal listeners are portable, and systemd `--user` units already exist. The real gaps are four: executor login depends on the macOS Keychain or subscription OAuth, the runtime never pushes a branch or opens a PR, approvals grant a standing permission not bound to the approved arguments, and run cost is recorded as `costUsd: null`.

The recommendation is not to rebuild bots as a per-task-sandbox platform. Move it, unchanged, onto one always-on host (a Mac mini on the existing tunnel, or a Linux VM at about €17 a month), keep git as the only sync channel and one active host per bot, then add a push and PR leg on GitHub App tokens, argument-bound one-time approvals and cost capture, and only later a credential gateway. A hybrid control plane or per-run sandboxes are justified only by a named need: team failover or untrusted input.

## 2. Research Question and Scope

How could `system-skilled-bots` be hosted in the cloud so it works like hosted agent products, covering architecture options, remote bots, schedules, listeners and inbox, repository checkout and push, secrets and credentials, executor CLIs and model access, cost, isolation and security, phone approvals, local-cloud sync with Skilled, multi-user use, and what the reference projects do. Five key questions framed the run:

1. Q1: what the hosted products actually do.
2. Q2: what in bots assumes the local machine.
3. Q3: architecture options and the reference repositories.
4. Q4: secrets, executor access, cost and isolation.
5. Q5: phone approvals, sync, team use and the ranked recommendation.

Out of scope: implementation, deployment and any code change.

## 3. Answer Overview

| Question | Answer in one line | Key evidence |
|---|---|---|
| Q1 hosted products | Per-task VM or container, fresh clone, agent branch plus PR approval, proxy or start-time secrets, multiplexed triggers | claude-duet, routines, cloud-environments, Codex cloud-environment, Copilot and Devin docs (section 5) |
| Q2 local assumptions | Most of bots ports as is; executor login, push/PR, `osascript`, tunnel and Keychain do not | `state-root.ts:117`, `installer.ts:490`, `isolation.ts:47`, `executor-audit.ts:150` |
| Q3 options | Linux VM first, hybrid second, per-run sandbox later; serverless only as ingress; no durable engine now | Open Inspect, OpenMA, UseAgent, Omnigent, TrueForge docs (section 7) |
| Q4 credentials and cost | API keys on shared hosts, GitHub App tokens, loopback credential gateway; VM about €17/month vs sandboxes about $37 to $54/month; run est. $0.60 to $1.20 (inferred) | authentication, consumer-terms, Hetzner, E2B, pricing pages (section 8) |
| Q5 approvals, sync, team | Outbound chat channels work as is; add `argsDigest` plus one-time nonce; git syncs definitions, state never syncs; one active host per bot; roles plus actor audit | `channel-approval.ts:5`, `answer.ts:28`, `approval.ts:4`, `runner.ts:12`, `skills.ts:161` (sections 9 and 10) |

## 4. Method and Evidence Limits

Each iteration covered one focus, and every iteration passed `verify-iteration.cjs` (narrative, route proof, delta). Product claims rest on official pages fetched during the run (2026-12-12); prices are date-sensitive. Iteration 10 reopened ten runtime anchors and all held; the orchestrator independently reopened `answer.ts:26-30`, `skills.ts:159-162`, `runner.ts:474-477` and `state-root.ts:115-118`, and re-ran the push/PR grep over `runtime/lib/*.ts` with zero hits. Effort figures are inferred from the size of the bots runtime (38,168 lines in `runtime/lib`), not measured. Inferences are marked [INFERENCE] or "inferred".

## 5. Hosted Agent Products (Q1)

- **"Claude duet" is a real product, Claude Duet**: a proactive personal and business agent app in a VM with its own browser. It is phone-first, sends a morning brief, checks connected apps periodically, asks before important actions, and is not a coding agent. [SOURCE: https://claude.com/en/resources/articles/claude-duet] The code-execution analog is Claude Code cloud sessions plus cloud scheduled tasks (formerly routines). [SOURCE: https://code.claude.com/docs/en/routines]
- **The products converge on one shape** [INFERENCE: iteration-001 findings 3-12]:
  - one ephemeral VM or sandbox per task, booted from a cached setup script or snapshot;
  - a fresh repo clone per run;
  - an agent-owned branch (`claude/`), with the PR as the approval gate and rulesets as the hard limit;
  - triggers multiplexed onto one session primitive: chat, mobile, Slack, issue and PR events, API POST, cron;
  - a domain egress allowlist.
- **Secrets follow two models.** Some products attach them through a proxy so they never enter the sandbox: Claude's GitHub proxy and network secrets, and Codex's domain-bound HTTP secrets. [SOURCE: https://code.claude.com/docs/en/cloud-environments] Others inject them as environment variables at session start: Devin and Cursor. [SOURCE: https://docs.devin.ai/onboard-devin/repo-setup]
- **Limits worth carrying forward:**
  - Copilot on Actions has a 59-minute session cap and one PR per task. [SOURCE: https://docs.github.com/en/copilot/concepts/agents/coding-agent/about-coding-agent]
  - Claude scheduled tasks are per-account, not shared with a team, with hourly per-trigger limits. [SOURCE: https://code.claude.com/docs/en/routines]
  - Claude auto-fix cannot see merge conflicts because GitHub sends no webhook for them. [SOURCE: https://code.claude.com/docs/en/claude-code-on-the-web]
- **Open:**
  - the Codex sandbox type;
  - Copilot branch naming and its secrets page;
  - Devin's PR flow, schedules and approvals;
  - whether the operator meant the Duet app or Claude Code cloud.

**Q1 close (iteration 9):**

- **Q1 closed**, with one bounded UNKNOWN: the Copilot branch prefix, which no fetched docs page names.
  - **Copilot:** passes only its dedicated Agents secrets and variables to the agent. They are set by an org owner or a repo admin, MCP values use a `COPILOT_MCP_` prefix, and secrets are masked in logs. [SOURCE: https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/configure-secrets-and-variables]
  - **Devin:** opens PRs through the org's GitHub App, as Devin, as the user, or as the user only, with automations falling back to Devin. It can merge, and branch protection is the only documented gate. [SOURCE: https://docs.devin.ai/integrations/gh] Automations add cron, webhook and app triggers, a per-session spend cap and a limit of 50 runs an hour, and **Run now** bypasses Preflight. [SOURCE: https://docs.devin.ai/product-guides/automations]
- **opencode and pi on Linux:**
  - opencode works headless with `auth.json` or exported keys.
  - The repo's pi providers read keys through the macOS Keychain (`!security`), so a Linux host needs `${VAR}` keys.
  - `pi auth check` and pi exit codes are not credential tests.

  [SOURCE: .pi/custom-providers.md:72] [SOURCE: .pi/custom-providers.md:111]

## 6. What in system-skilled-bots Assumes the Local Machine (Q2)

- **Portable as-is:** `BOT.md` and `bots/`, run records, needs-you items and answers, the Telegram long-poll and Slack Socket Mode listeners, chat delivery and chat-indexed approvals, and the ClickUp poll. [SOURCE: .skilled/skills/system-skilled-bots/ARCHITECTURE.md:24] [SOURCE: .skilled/skills/system-skilled-bots/ARCHITECTURE.md:674]
- **Needs an adapter:**
  - The state root, a `$HOME/.local/state` default, needs a persistent volume. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/state-root.ts:117]
  - Schedules and the drain trigger need nothing new on Linux, because the systemd `--user` seams and units are already built. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/installer.ts:490]
  - The Signal daemon needs a sidecar. [SOURCE: .skilled/skills/system-skilled-bots/ARCHITECTURE.md:581]
  - Intake binds loopback and needs ingress. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/event-intake.ts:45]
  - The vault needs a file or secret-manager backend. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/secrets.ts:71]
  - Worktrees need a new push and PR leg, because the runtime has no push today. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/isolation.ts:47]
- **Hardest adapter, executor auth:** the child env allowlist exists for macOS keychain OAuth (`HOME`, `USER`, `__CF_USER_TEXT_ENCODING`), and pi and Vibe read keys from the Keychain. The cloud path is the admitted API-key prefixes. [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:150] [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:175]
- **Must be replaced:**
  - `osascript` desktop delivery. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/delivery.ts:269]
  - The `cloudflared` tunnel, where ingress exists.
  - Keychain logins.
  - The pid-lease plus rename queue, for multi-host only.
  - The local-only TUI, unless it runs over SSH. [SOURCE: .skilled/skills/system-skilled-bots/ARCHITECTURE.md:706]
- **Consequence** [INFERENCE: iteration-002 finding 14]: the cheapest remote path is a lift-and-shift onto one always-on Linux host with a persistent disk. A per-task-VM design needs the state root turned into a control-plane service first.

## 7. Reference Repositories and the Option Matrix (Q3)

### Open Inspect and open-managed-agents

- **Shared shape: a thin, durable control plane and a disposable sandbox.** Both run on Cloudflare (a Durable Object SQLite store per session), and both also ship a single-process self-host build on SQLite and a volume.
  - Open Inspect: one Node container plus Litestream.
  - OpenMA: Node on SQLite, Postgres or MySQL, with multi-replica on Postgres.
  - [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/docs/CONTROL_PLANE_CONTAINER.md:3] [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/open-managed-agents-main/docs/self-host.md:1]
- **Sandbox lifecycle (Open Inspect):** snapshot-restore on Modal and Vercel, or persistent pause and resume on Daytona, E2B and Boat. A snapshot is taken after a successful prompt and before the idle timeout, and never on a failed boot. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/docs/HOW_IT_WORKS.md:235]
- **Recovery (OpenMA):** a 90 s execution lease, with the sandbox token bound to the lease, so a lost attempt is fenced. A stateless harness replays the event log. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/open-managed-agents-main/docs/self-host.md:17]
- **Git:**
  - Open Inspect uses a brokered credential helper. PRs are opened by the control plane, and unattended automation PRs are always App-authored. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/docs/HOW_IT_WORKS.md:623]
  - OpenMA scopes the token per exec to `git` and `gh`, removes it from the remote after clone, and injects other credentials through the outbound proxy. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/open-managed-agents-main/docs/github-pr-flow.md:62]
- **Triggers:** Open Inspect has rich automations (cron, webhook with an `idempotencyKey`, Sentry, GitHub, Slack), up to 5 retries, no retry after enqueue, auto-pause and one active run. OpenMA has integrations webhooks and per-session wakeups; its user cron automations are UNKNOWN. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/docs/AUTOMATIONS.md:482]
- **Executor credentials:** Open Inspect holds the Claude subscription or key platform-side and gives each harness a clean env with exactly one credential, or a short-lived token. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/docs/CLAUDE_AGENT.md:3]
- **Cost:** a per-session `max_cost_usd` (Open Inspect) and a per-tenant daily quota (OpenMA).
- **Hybrid:** OpenMA's `oma bridge daemon` runs the agent loop on the user's local Claude Code or Codex while the cloud keeps the session. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/open-managed-agents-main/docs/architecture-overview.md:120]
- **For bots** [INFERENCE: iteration-003 findings 15-20]:
  - the one-Linux-host path is the validated first step;
  - the push and PR leg should copy per-exec credential scoping and App-authored PRs for unattended runs;
  - the automation rules port directly;
  - a lease-bound fencing token is needed only for multi-host;
  - a bridge-daemon hybrid would keep keychain auth on the Mac.

### UseAgent, Omnigent, TrueForge and the option matrix

- **UseAgent (AGPL, patterns only):** one Linux host plus Postgres (a single Hetzner host in production), sandboxes from Daytona, Cube or Box. Every trigger enters one idempotent `acceptRunCommand`. Production secrets are gateway-only behind a short-lived HMAC capability, and an approval grants a one-time capability bound to the approved arguments. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/useagent-main/docs/architecture/ARCHITECTURE.md:57] [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/useagent-main/docs/architecture/ARCHITECTURE.md:199] [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/useagent-main/README.md:68]
- **Omnigent:** a coordinator plus registered hosts (your Mac) or a managed sandbox per session, so the hybrid is native. Automations carry `max_cost_usd`, `max_retries` (only before the prompt is delivered), `overlap_mode` and `session_mode`. Policies stack cost caps and ask-before-shell. Pending approvals are held in memory and lost on restart, a counter-pattern. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/omnigent-main/docs/AUTOMATIONS.md:35] [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/omnigent-main/docs/AUTOMATIONS.md:65] [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/omnigent-main/docs/network-resilience.md:89]
- **TrueForge:** sandbox-as-tool (agent loop and keys stay on the server), network-scoped secrets, hourly-minimum schedules that need the server running, and SQLite local versus Postgres plus Redis hosted. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/trueforge-main/docs/sandbox.mdx:14] [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/trueforge-main/docs/sandbox.mdx:111]
- **Git:** fine-grained PATs cannot read check runs, so a bots push/PR leg should use a GitHub App token. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/omnigent-main/docs/git-pull-requests.md:71]
- **Q3 answer** [INFERENCE: iteration-004 findings 18-20]. The ranked fit for system-skilled-bots:
  - A, one always-on Linux VM, first.
  - D, a hybrid with a cloud control plane and the executor on the Mac, second.
  - C, a managed sandbox per run, later, once a push/PR leg and a credential gateway exist.
  - B, a PaaS container with a volume, as an A variant without scale-to-zero.
  - E, serverless, as an ingress front only.
  - F, a durable workflow engine, not now.

Repo paths above are relative to the reference repos folder (see iteration-004 for absolute paths).

## 8. Credentials, Executors, Cost and Isolation (Q4)

- **Executor auth on Linux:**
  - **Claude Code** stores its login in `~/.claude/.credentials.json` (0600). Precedence is `ANTHROPIC_AUTH_TOKEN`, then `ANTHROPIC_API_KEY`, then `apiKeyHelper`, then `CLAUDE_CODE_OAUTH_TOKEN`, then `/login`. `claude setup-token` mints a one-year subscription token for CI and scripts. A `/login` expires, and an unattended session stalls when it does. [SOURCE: https://code.claude.com/docs/en/authentication]
  - **Codex** on a headless host uses a device-code login (beta, must be enabled) or a copied plaintext `~/.codex/auth.json`. Its docs name an API key as "the recommended default for automation". [SOURCE: https://learn.chatgpt.com/docs/auth]
- **The terms leave subscription use on a server unsettled.**
  - The Consumer Terms (effective Oct 8, 2025) ban automated access except via an API key or explicit permission, and ban account sharing. [SOURCE: https://www.anthropic.com/legal/consumer-terms]
  - The docs offer `setup-token` for CI. Third parties may not offer claude.ai login. [SOURCE: https://code.claude.com/docs/en/agent-sdk/overview]
  - Reading [INFERENCE]: a single-operator `setup-token` is plausibly allowed. A team or shared host needs API keys.
- **Repo blocker:** cli-claude-code and cli-codex are subscription-OAuth-only by policy. [SOURCE: .skilled/skills/system-cli-orchestration/cli-claude-code/SKILL.md:81] [SOURCE: .skilled/skills/system-cli-orchestration/cli-codex/SKILL.md:61]
- **Gateway shape** [INFERENCE]: a loopback proxy holds the real keys. The executor gets `ANTHROPIC_BASE_URL` and a per-run, short-lived capability as `ANTHROPIC_AUTH_TOKEN` or through `apiKeyHelper`. The proxy enforces `max_cost_usd`. This copies Open Inspect's fail-closed short-lived access and OpenMA's "no credential in the agent's address space" rule. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/docs/HOW_IT_WORKS.md:796]
- **Git:** GitHub App installation tokens expire after 1 hour and can be scoped to repositories and permissions. Mint one per run and per repo, and serve it through a credential helper. [SOURCE: https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-an-installation-access-token-for-a-github-app]
- **Secrets storage:** the bots file vault backend (0600) works on Linux; put it on an encrypted volume. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/secrets.ts:71]
- **Prompt injection:** the chat roster gate and the untrusted label limit who can start a run. They do not stop exfiltration, so the cloud setup also needs the gateway, short-lived tokens and an egress allowlist. [SOURCE: .skilled/skills/system-skilled-bots/ARCHITECTURE.md:302]
- **Cost (fetched 2026-12-12):**
  - **Always-on hosts:**
    - Hetzner CPX22 (2 vCPU, 4 GB): €16.99/mo. CPX02: €5.49/mo. Both HEL1, excluding VAT. [SOURCE: https://www.hetzner.com/cloud/regular-performance/]
    - Fly 1 GB: $6.70/mo. [SOURCE: https://docs.fly.io/about/pricing]
  - **Per-run sandboxes:**
    - E2B and Daytona: $0.0504/vCPU-h plus $0.0162/GiB-h. E2B Hobby has a 1-hour session cap; Pro is $150/mo. [SOURCE: https://e2b.dev/pricing] [SOURCE: https://www.daytona.io/pricing]
    - Modal Sandboxes: 3x list. [SOURCE: https://modal.com/pricing]
  - At about 225 sandbox hours a month, sandboxes cost roughly $37 to $54 against a flat €17 VM [INFERENCE].
  - Model spend dominates. Per-token prices are UNKNOWN.

### Gaps closed in iteration 8

- **Model prices (fetched 2026-12-12), per million tokens, as input / cache hit / output:**
  - Claude Opus 5.5: $4 / $0.20 / $20.
  - Claude Sonnet 5.5: $2 / $0.10 / $10.
  - Claude Haiku 5.5: $0.10 / $0.01 / $0.50.
  - OpenAI gpt-6-sol: $2 / $0.20 / $10.
  - OpenAI gpt-6.1-terra: $1 / $0.05 / $5.

  [SOURCE: https://platform.claude.com/docs/en/about-claude/pricing] [SOURCE: https://developers.openai.com/api/docs/pricing]
- **Per-run cost is not measured.** Bots records `costUsd: null` for every kind. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:476]
  - An estimated run costs about $0.60 to $1.20, or $18 to $37 a month at 30 runs [INFERENCE]. That is at or above the cost of the VM.
- **Skill drift blocks unattended runs.** Install pins each named `SKILL.md` digest, and a changed body refuses with `skill-changed`. A phone re-approval must re-pin skills as well as the definition digest. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/skills.ts:160]
- **Remote Control:**
  - It is barred with a gateway `ANTHROPIC_BASE_URL`, API keys or `setup-token`, and no workaround is documented.
  - The conflict does not block bots, because bots approvals use its own chat channels [INFERENCE].

  [SOURCE: https://code.claude.com/docs/en/remote-control]
- **Hosted products:**
  - Codex cloud runs a container, caches it for up to 12 hours, and removes secrets before the agent phase. [SOURCE: https://learn.chatgpt.com/docs/environments/cloud-environment]
  - Copilot uses a `copilot-setup-steps` job with a 59-minute cap. Its firewall is off on self-hosted runners. [SOURCE: https://docs.github.com/en/copilot/how-tos/use-copilot-agents/coding-agent/customize-the-agent-environment]
  - Devin schedules are now automations. [SOURCE: https://docs.devin.ai/product-guides/scheduled-sessions]
- **GitHub Mobile** can merge a PR. [SOURCE: https://github.com/mobile]
- **Still UNKNOWN:**
  - the Copilot branch prefix and its secrets page;
  - Devin's PR flow;
  - opencode and pi headless auth;
  - re-running checks from GitHub Mobile.
- **Gemini CLI** is not a bots executor kind. [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts:11]

## 9. Approvals From Phone and Messaging Channels (Q5)

- **Today:**
  - Telegram (long-poll), Slack (Socket Mode) and Signal (loopback `signal-cli` daemon) are outbound only. Only the WhatsApp webhook and event intake are inbound, through `cloudflared` to loopback. [SOURCE: .skilled/skills/system-skilled-bots/ARCHITECTURE.md:686]
  - An answer resolves from a persisted `approvals.json` index keyed by item id and pinned to channel and conversation, with an expiry. The button payload `approval-v1:<itemId>:<index>` is unsigned. Group chats are refused. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-approval.ts:5]
  - Sender auth is the provider sender id, a 6-digit, 5-minute pairing link, and the `operators.json` roster. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-link.ts:225]
- **Gap:** an answer also writes a standing grant for bot and action kind for N hours, and the item carries no digest of the arguments. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/answer.ts:27] UseAgent binds a one-time capability to the approved arguments. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/useagent-main/README.md:185]
- **Remote host:** Telegram, Slack and Signal need no ingress. WhatsApp and intake need the named tunnel or a TLS reverse proxy. Telegram webhooks disable `getUpdates`, so keep long-poll. Slack Socket Mode allows up to 10 sockets, any of which may receive a payload, and is barred from the public Marketplace. [SOURCE: https://core.telegram.org/bots/api] [SOURCE: https://docs.slack.dev/apis/events-api/using-socket-mode]
- **Hosted products:** an outbound relay, push notifications and a server-side pending item, with credentials kept on the host. [SOURCE: https://openai.com/index/work-with-codex-from-anywhere/] Claude Remote Control is unavailable when `ANTHROPIC_BASE_URL` points at a gateway, which conflicts with the iteration-5 credential gateway. [SOURCE: https://code.claude.com/docs/en/remote-control]
- **Recommended binding** [INFERENCE]:
  - Keep the index as the authority.
  - Add an `argsDigest` to the item.
  - Mint a one-time nonce capability on approval and consume it under the lock.
  - Verify the digest at the gated step.
  - Disable standing grants for high-risk kinds on a remote host.
  - Sign callbacks only for out-of-chat links or cross-host answers.

## 10. Local-Cloud Sync and Team Use (Q5)

- **Git is the source of truth for definitions; approval stays per host.** The approval hash over `BOT.md`, the bot's `AGENTS.md` and `bots/config.json` lives in the per-host user state root and is written only on install, enable or a manual run [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/approval.ts:4]. A pulled definition change therefore stops unattended runs on the cloud host until it is re-approved there. A remote host needs a phone re-approve path bound to the new digest (inferred).
- **Never sync the user state root.** Requests, leases, switches, needs-you items, records, installs, receipts, routines, memory and secrets live outside every checkout [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/state-root.ts:5]. Git carries `BOT.md`, `bots/` and the Skilled tree, and each host keeps its own state.
- **Dual-host conflict.** The lease is pid, start token, nonce and heartbeat in a host-local root [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:12], so a bot scheduled on both laptop and cloud fires twice. Phase 1 should have one active host per bot. A remote compare-and-swap lease is needed only for team failover (inferred).
- **Skilled on the remote host.** Use a vendored copy or a host-local clone pinned to a release tag, kept current with `/doctor:update` on the host [SOURCE: .skilled/commands/doctor/update.md:43]. Do not use a symlink to the laptop checkout. Whether skill-body drift after an update refuses unattended runs is UNKNOWN [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/installer.ts:444].
- **Team use.** The roster is one owner plus members, and both are approvers with no grades [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-link.ts:102]. Approvals record the act, not the person [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/approval.ts:38]. Open Inspect is the closest reference: owner, administrator, member and viewer roles, teams with repository grants, channel bindings and secrets, authorization audit rows, and person versus bot PR attribution (iteration-007 findings 8-11). The minimum for bots is a per-bot owner, approvers per action kind, an actor on every approval, and the bot owner's executor credential for cost attribution. The target is one shared service user, not multi-tenant hosting (inferred).
- **GitHub Mobile** covers PR review, editing and notifications. Whether you can approve or merge from it is UNKNOWN from the docs page we fetched.

## 11. Recommendations

Ranked. Effort is inferred from file sizes; phases refer to section 14.

| Rank | Recommendation | Why | Effort | Risk | Phase |
|---|---|---|---|---|---|
| 1 | Run bots on one always-on host: a Mac mini on the existing tunnel or a Linux VM, operator's choice | The hosted pattern needs a control plane bots lacks; the references also run single-process on SQLite and a volume; systemd units already exist [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/installer.ts:490] [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/docs/CONTROL_PLANE_CONTAINER.md:3] | Mac mini ~0 days; VM 1 to 3 days, about €17/month [SOURCE: https://www.hetzner.com/cloud/regular-performance/] | Home outage (Mac); keys on a rented host (VM) | 1 |
| 2 | Keep chat channels outbound; give ingress only to WhatsApp and intake | Telegram long-poll, Slack Socket Mode and Signal need no inbound path [SOURCE: .skilled/skills/system-skilled-bots/ARCHITECTURE.md:686] | None | Low | 1 |
| 3 | Git carries `BOT.md`, `bots/` and a release-pinned Skilled; never sync the state root; one active host per bot | Approval hash and pid leases are host-local [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/state-root.ts:5] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:12] | Configuration only | Double fire if a bot stays enabled on both hosts | 1 |
| 4 | Add a push and PR leg on per-run, per-repo GitHub App installation tokens via a credential helper | No push code exists (zero grep hits); fine-grained PATs cannot read check runs [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/omnigent-main/docs/git-pull-requests.md:71]; tokens expire in 1 hour [SOURCE: https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-an-installation-access-token-for-a-github-app] | 3 to 5 days | Wrong-repo or force push; rulesets mitigate | 2 |
| 5 | Harden approvals: `argsDigest` on the item, one-time nonce consumed under the lock, phone re-approval that re-pins definition and skill digests | Today an answer writes a standing grant per bot and action kind [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/answer.ts:28]; a changed skill refuses with `skill-changed` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/skills.ts:161] | 2 to 3 days | Replayed or mis-bound approval | 2 |
| 6 | Capture run cost and enforce a per-run cap, later through a loopback credential and cost gateway | `costUsd` is null for every run [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:476]; model spend likely exceeds the host cost [INFERENCE] | Capture 2 to 4 days; gateway 1 to 2 weeks | Unbounded spend; another service to run | 2 and 3 |
| 7 | Use API keys, not subscription logins, on any shared or team host | Consumer Terms ban automated access except via API key and ban account sharing [SOURCE: https://www.anthropic.com/legal/consumer-terms]; repo cli skills are subscription-only by policy [SOURCE: .skilled/skills/system-cli-orchestration/cli-claude-code/SKILL.md:81] | Policy change plus key setup | Cost rises; policy amendment needed | 1 (VM) or 3 |
| 8 | Switch executor keys to environment form on Linux | pi reads provider keys through the macOS Keychain [SOURCE: .pi/custom-providers.md:72] | 1 day (inferred) | Keys in env of child processes until the gateway lands | 1 (VM) |
| 9 | Optional Phase 0: move PR-only bots to hosted scheduled tasks | Zero code; per account, `claude/` branches [SOURCE: https://code.claude.com/docs/en/routines] | ~0 days | Lock-in; no chat approvals | 0 |
| 10 | Add team roles and record the actor on every approval | Roster has only owner and members, both approve [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-link.ts:102]; approvals record the act, not the person [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/approval.ts:38] | About 1 week | Ungraded approvers | 3 |
| 11 | Hybrid control plane (cloud state and channels, executor on a registered Mac) only on a named need | OpenMA bridge daemon and Omnigent hosts show the pattern [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/open-managed-agents-main/docs/architecture-overview.md:120] | 3 to 6 weeks | Distributed-state bugs | 4 |
| 12 | Per-run sandbox (E2B, Daytona) only for untrusted input | Matches hosted products, but needs the gateway, App tokens and a state service first [INFERENCE] | 6 weeks or more | Cost, operator time | 4 |

## Eliminated Alternatives

| Alternative | Why eliminated | Evidence |
|---|---|---|
| GitHub Actions as the bots host | Schedules can be delayed or dropped, 5-minute minimum, no persistent state root or listeners | [SOURCE: https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows] |
| Hosted products as a full replacement for bots | No per-item chat approvals, per-account ownership, no multi-executor routes; kept as optional Phase 0 | [SOURCE: https://code.claude.com/docs/en/routines] |
| Serverless as the primary host or required ingress | Long-poll listeners and long executor runs do not fit request-scoped compute; only WhatsApp and intake need ingress | iteration-004, iteration-009 |
| A durable workflow engine (Temporal, Restate, DBOS) now | Needs a running engine; bots' durability unit is one run with a record | iteration-004 |
| Syncing the user state root between hosts | Copies per-host trust facts and does not fix pid leases | [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/state-root.ts:5] |
| Host ownership or approvals in `bots/config.json` | A run with checkout write access can edit it | [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/approval.ts:4] |
| Proxying a Claude subscription OAuth token through a shared gateway | Consumer Terms forbid account sharing; third parties may not offer claude.ai login | [SOURCE: https://code.claude.com/docs/en/agent-sdk/overview] |
| Claude Remote Control as the approval path behind a gateway | Unavailable with a gateway `ANTHROPIC_BASE_URL`, API keys or `setup-token` | [SOURCE: https://code.claude.com/docs/en/remote-control] |
| Telegram webhooks on a single host | Adds ingress and disables `getUpdates` for no gain | [SOURCE: https://core.telegram.org/bots/api] |
| Signed button payloads as the main defence | The index already resolves server-side, pinned to the chat | [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-approval.ts:5] |

## Divergence Map

- Saturated directions: none recorded; the run used convergence mode `default` with stop policy max-iterations, so no divergent pivot ran.
- Pivots taken: none. Completed pivots 0, failed pivots 0, audited overrides 0.
- Breadth covered by focus, not by pivots: hosted products (1, 8, 9), bots local assumptions (2), reference repositories (3, 4), credentials and cost (5, 8), approvals (6), sync and team (7), adversarial pass (9), final ranking (10).
- Remaining frontier: the UNKNOWNs in section 12. This map documents breadth; it does not claim the topic converged.

## 12. Open Questions

1. **Whether Anthropic allows a subscription `setup-token` on an always-on personal server.** If not, rank 7 moves into Phase 1 for every host and API-key spend rises. Next step: written confirmation from Anthropic support.
2. **Real per-run cost.** `costUsd` is null, so the $0.60 to $1.20 estimate is inferred. If runs cost much more, rank 6 (the gateway cap) moves above rank 4.
3. **The operator's Phase 1 choice.** Mac mini versus Linux VM is a preference trade: effort and auth on one side, cost and reliability on the other. The Mac mini price was not fetched.
4. **Team need.** If a second approver arrives soon, rank 10 moves into Phase 2.
5. **Untrusted input.** If bots will act on public issues or external webhooks, the sandbox (rank 12) and egress allowlist move earlier.
6. **Bounded, not ranking-changing:** the Copilot branch prefix, re-running checks from GitHub Mobile, and OpenMA user cron automations.

## 13. Architecture Sketch

```text
                         PHONE (operator, team approvers)
     Telegram / Slack / Signal apps          GitHub Mobile (review, merge)
              |  ^  approve / deny                  |  ^ PR notifications
              v  |  (argsDigest + one-time nonce)   v  |
 ============ outbound only =========================================================
                                                    |
 +------------------------- CONTROL HOST (one per bot set) -------------------------+
 |  variant A: Mac mini at home (launchd, Keychain, osascript, cloudflared)         |
 |  variant B: Linux VM (systemd --user units, env keys, chat-only delivery)        |
 |                                                                                  |
 |  scheduler: launchd / systemd timers -> request queue -> drain -> runner         |
 |  listeners: Telegram long-poll, Slack Socket Mode, signal-cli sidecar            |
 |  ingress:   WhatsApp webhook + event intake (127.0.0.1:47800)                    |
 |             <- cloudflared named tunnel or TLS reverse proxy (only inbound path) |
 |                                                                                  |
 |  STATE ROOT (persistent, encrypted volume; never synced)                         |
 |    requests, leases, needs-you, approvals.json, grants, records,                 |
 |    definition + skill digest pins, file vault (0600)                             |
 |                                                                                  |
 |  runner --> worktree (sk-git branch) --> executor CLI                            |
 |                 |                     (claude / codex / opencode / pi / vibe)    |
 |                 |                            | ANTHROPIC_BASE_URL + short token  |
 |                 |                            v                                   |
 |                 |               CREDENTIAL + COST GATEWAY (Phase 3, loopback)    |
 |                 |               real model keys, max_cost_usd, spend -> costUsd  |
 |                 |                            |                                   |
 |                 v                            v                                   |
 |        PUSH/PR LEG (Phase 2)          model APIs (Anthropic, OpenAI, ...)        |
 |        GitHub App token, 1 h, per repo, via credential helper                    |
 +-----------------|----------------------------------------------------------------+
                   v
             GitHub: bot branch -> PR (App-authored) -> rulesets + checks -> merge

 LAPTOP (local dev)
   git pull/push of Skilled + BOT.md + bots/   <== git is the only sync channel ==>
   bots for this bot set disabled locally (one active host per bot)
   Skilled on the host pinned to a release tag, updated with /doctor:update,
   then a phone re-approve that re-pins definition + skill digests
```

Later stages (Phase 4, only if team or untrusted input demands it):

```text
 HYBRID                                         PER-RUN SANDBOX
 +------------------------------+               +------------------------------+
 | CONTROL PLANE SERVICE        |               | CONTROL PLANE SERVICE        |
 | state root as a DB, queue,   |               | (as left) + sandbox broker   |
 | CAS lease with fencing token,|               +--------------+---------------+
 | channels, approvals, gateway |                              |
 +------+---------------+-------+                 per run: E2B / Daytona VM from
        |               |                         a snapshot, fresh clone,
  cloud executor   Mac registered executor        egress allowlist, no keys inside,
  (VM worker)      (bridge daemon, Keychain       gateway token + App token only
                    auth stays on the Mac)
```

## 14. Phased Rollout, Effort and Risk

| Phase | What | Entry criteria | Exit criteria |
|---|---|---|---|
| 0 (optional) | Keep the laptop as the bots host. Move PR-only bots to a hosted scheduled task if they must run with the laptop shut. | None | Each moved bot has produced one PR on a `claude/`-style branch, and its laptop schedule is disabled. |
| 1 | One always-on host, Mac mini or Linux VM (operator choice), with outbound channels, the tunnel for WhatsApp and intake, a pinned Skilled tag, and one active host per bot. | The operator picks the variant. For the VM: env-form keys for every executor kind in use, and a decision on API key versus `setup-token`. | For 7 days, every scheduled bot fires once on the host and zero times on the laptop. A phone approval round-trips. A restart loses no pending question. A health probe makes a real model round trip per executor. |
| 2 | Push and PR leg, approval hardening, cost capture. | Phase 1 exit. A GitHub App installed on the target repos with `contents` and `pull_requests` write, and rulesets on protected branches. | An unattended run opens an App-authored PR. A token is never stored in the clone's remote. A re-used or argument-mismatched approval is refused in a test. A skill update triggers a phone re-approve that re-pins. Run records carry a non-null `costUsd` for at least the Claude kind. |
| 3 | Credential and cost gateway; team roles and per-approver audit if more than one person approves. | Phase 2 exit. Per-run spend data from at least 2 weeks to set `max_cost_usd`. | No executor process env holds a real model key. A run over its cap is stopped by the gateway. Every approval record names its actor. |
| 4 (conditional) | Hybrid control plane, then a per-run sandbox. | A named need: team failover, more concurrency than one host serves, or untrusted input (public issues, external webhooks). | A failover drill: the second host takes the lease with fencing, with no double fire. For sandboxes, an exfiltration test against the egress allowlist. |

### Effort and risk

| Component | Effort (inferred) | Main risk | Mitigation |
|---|---|---|---|
| Mac mini variant | About 0 days plus hardware (price UNKNOWN) | Home power and uplink outage | UPS, outage alert on the operator's phone (inferred) |
| Linux VM variant | 1 to 3 days, about €17 a month | Keys on a rented host | Encrypted volume now, gateway in Phase 3 |
| Push and PR leg | 3 to 5 days | Wrong-repo or force push | 1-hour per-repo App token, rulesets |
| Approval hardening | 2 to 3 days | A replayed or mis-bound approval | `argsDigest` plus one-time nonce |
| Cost capture | 2 to 4 days | Unbounded spend | Fold into the gateway cap |
| Gateway | 1 to 2 weeks | Another service to run | Loopback-only, fail closed |
| Team roles and audit | About 1 week | Ungraded approvers | Per-kind approver lists |
| Hybrid control plane | 3 to 6 weeks | Distributed-state bugs | Only on a named need |
| Per-run sandbox | 6 weeks or more | Cost and operator time | Only for untrusted input |

Every effort figure is inferred from file sizes in iteration 9, not measured.

## 15. Evidence Boundaries

- Product behavior and prices come from official pages fetched on 2026-12-12; they can change.
- Effort is inferred from runtime file sizes; nothing was prototyped.
- The per-run cost estimate is inferred because bots records no cost.
- Reference repository claims come from their docs and code as read; nothing was run.
- Licenses: UseAgent and Pane are AGPL-3.0, cmux and Paneflow GPL-3.0; patterns only, no code lift.

## 16. Workflow and Scope Notes

- "Claude duet": Claude Duet is a real Anthropic product, a proactive personal and business agent. It runs in a cloud VM with its own browser, is phone-first, sends a morning brief, checks connected apps on a schedule, and asks before important actions. It is not a coding agent [SOURCE: https://claude.com/en/resources/articles/claude-duet]. For the operator's ask, it sets the experience target, not the architecture: always on with the laptop shut, scheduled check-ins, results and approval questions on the phone, and asking before acting. The cloud-run coding analog is Claude Code cloud sessions plus cloud scheduled tasks [SOURCE: https://code.claude.com/docs/en/routines]. Phase 1 with outbound chat channels gives bots the Duet experience. Phase 2 adds the coding-agent half: App-authored PRs that the operator merges from GitHub Mobile. Which of the two products the operator meant stays an inference, because the operator has not been asked.
- No bots code, command or doc changed. The 005 parent's docs were not edited.
- Executor: native subagents on Opus at medium effort, one per iteration; `verify-iteration.cjs` passed for all ten.

## 17. References

- Iteration narratives: `iterations/iteration-001.md` to `iterations/iteration-010.md`.
- Delta streams: `deltas/iter-001.jsonl` to `deltas/iter-010.jsonl`.
- Prior reference-repo review: `specs/system-skilled-bots/004-continuous-improvement/002-reference-repo-review/research/research.md`.
- Reference repositories index: `/Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/REFERENCE-REPOS.md`.
- Bots architecture: `.skilled/skills/system-skilled-bots/ARCHITECTURE.md`.

## Convergence Report
- Stop reason: maxIterationsReached
- Total iterations: 10
- Questions answered: 4 / 5 (the reducer left Q5 unticked; iteration 10 recorded it in answeredQuestions and sections 11 to 14 answer it)
- Remaining questions: 1 in the registry (Q5, see above); the follow-up UNKNOWNs are in section 12
- Last 3 iteration summaries: run 8: close earlier UNKNOWNs (0.86); run 9: Q1 close and adversarial pass (0.81); run 10: final Q5 synthesis (0.71)
- Convergence threshold: 0.05
- Divergence summary: no divergent pivots recorded
- Segment transitions, wave scores, and checkpoint metrics are experimental and omitted from the live report.
