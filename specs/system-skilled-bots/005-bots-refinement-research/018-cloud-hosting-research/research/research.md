# Research: Hosting system-skilled-bots in the Cloud

Re-synthesis (v2, 2026-12-12) of a ten-iteration `/deep:research` run. The evidence base is the same ten iterations; the v1 synthesis is kept at `research/research.v1.md`. Every top-10 claim was re-opened at its file:line or re-fetched from its URL before ranking, and each carries a status: CONFIRMED (seen directly), INFERRED (reasoning from confirmed facts) or UNKNOWN. Reference repositories and web pages were read as untrusted data. Nothing was installed, built or run, and no bots code changed.

---

## 1. Executive Summary

Hosted coding agents keep working with the laptop shut, start from schedules, events, chat or an API call, deliver work as a branch plus a pull request, keep credentials out of the agent's machine, and give each task its own sandbox.

`system-skilled-bots` has the triggers, chat approvals and inbox, but runs only on one laptop, never pushes or opens a PR, and logs its executors in through the macOS Keychain.

Recommendation: make executor logins work without the Keychain, then move bots unchanged onto one always-on Linux VM (about EUR 17 a month) with the systemd path that is already built. Next, add a push-and-PR step on short-lived GitHub App tokens, and capture run cost. Before building any sandbox, test handing PR bots to the vendors' own cloud sandboxes (`claude --cloud`, `codex cloud exec`). A credential gateway, team roles, a shared control plane and own sandboxes each wait for a named trigger.

"Claude duet" is a real Anthropic product, a phone-first personal agent, not a coding agent. The architecture follows Claude Code cloud sessions and scheduled tasks, Codex cloud, Copilot, Cursor and Devin; Duet sets only the experience target.

## 2. Research Question and Scope

How could `system-skilled-bots` be hosted in the cloud so it works like hosted agent products? The scope covers architecture options, remote schedules, listeners and inbox, repository checkout and push, secrets, executor CLIs and model access, cost, isolation, phone approvals, local-cloud sync with Skilled, team use, and what the reference projects do. Five key questions framed the run:

1. Q1: what the hosted products actually do.
2. Q2: what in bots assumes the local machine.
3. Q3: architecture options and the reference repositories.
4. Q4: secrets, executor access, cost and isolation.
5. Q5: phone approvals, sync, team use and the ranked recommendation.

Out of scope: implementation, deployment and any code change.

## 3. Answer Overview

| Question | Answer in one line | Key evidence |
|---|---|---|
| Q1 hosted products | A sandbox per task, a fresh clone, an agent branch with the PR as the gate, credentials kept out of the agent, and every trigger entering one session primitive | Section 5 |
| Q2 local assumptions | Most of bots ports as is. Three things do not: the Keychain-backed executor logins, desktop delivery, and the missing push and PR step | [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:157] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/isolation.ts:46] |
| Q3 options | One always-on Linux host first. Vendor cloud sandboxes for PR bots as a cheap isolation path. A shared control plane or own sandboxes only on a named need | Sections 7 and 11 |
| Q4 credentials and cost | Headless executor logins (`setup-token` or API keys), GitHub App tokens for git, cost capture before any metered billing, a gateway only on the API-key path | Section 8 |
| Q5 approvals, sync, team | Chat approvals already work remotely and are once-only. Git carries definitions, state never syncs, one active host per bot. Team roles wait for a second approver | Sections 9 and 10 |

## 4. Method and Evidence Limits

- **Re-check method.** All ten iteration files, the state log, the strategy, the findings registry, the delta streams and the resource map were read first. The ranking was formed before v1 was opened. Each top-10 claim was then re-opened: runtime files at the cited line in this worktree, reference repositories read-only under the reference folder, and nine web pages re-fetched on 2026-12-12:
  - Claude Duet, Claude Code cloud sessions, cloud scheduled tasks, authentication and Remote Control;
  - the Anthropic Consumer Terms;
  - GitHub installation tokens;
  - Codex cloud and the Grok Build (Cursor) cloud-agent page;
  - Anthropic API and Hetzner pricing.
- **Status labels.** CONFIRMED means the quoted text or code was seen during this re-check. INFERRED means a conclusion drawn from confirmed facts. UNKNOWN means no source settles it. Claims cited only from the iterations, and not re-opened here, are marked "loop-reported".
- **Effort scale.** S is up to 3 working days, M is up to 2 weeks, L is more than 2 weeks. Every effort figure is INFERRED from runtime file sizes (68 files, 38,168 lines in `runtime/lib`), never measured.
- **Prices** come from pages fetched on 2026-12-12 and will drift.

## 5. Hosted Agent Products (Q1)

**What the recommendations are modelled on.** The architecture comes from the coding-agent products. Claude Code cloud sessions and cloud scheduled tasks are the primary Anthropic analog, followed by OpenAI Codex cloud, GitHub Copilot cloud agent, Cursor cloud agents and Devin. Claude Duet informs only the experience target (section 16).

- **Claude Code cloud sessions** (CONFIRMED):
  - A session "keeps running after you close your laptop" on an Anthropic-managed VM, or on an organization's self-hosted environment.
  - It "counts toward your plan's usage limits" with "no separate charge for the cloud VM".
  - `claude --cloud "<task>"` creates one; "each --cloud command creates its own cloud session".
  - `claude -p "<msg>" --cloud <session-id> --output-format json` returns `{ok, session_id, url}`.
  - GitHub credentials "never enter a session's VM"; a GitHub proxy attaches them server-side.

  [SOURCE: https://code.claude.com/docs/en/claude-code-on-the-web]
- **Claude Code cloud scheduled tasks**, formerly routines (CONFIRMED):
  - A task is "a saved Claude Code configuration: a prompt, one or more repositories, and a set of connectors".
  - Triggers are a schedule (no more than hourly), an API POST with a bearer token, and GitHub events.
  - Each run clones the repositories fresh and pushes to `claude/`-prefixed branches.
  - Tasks belong to one account and are "not shared with teammates".
  - They skip runs for up to 72 hours while GitHub is disconnected, then turn off.
  - They are a research preview.

  [SOURCE: https://code.claude.com/docs/en/routines]
- **Codex cloud** (CONFIRMED): "Each task has its own workspace and can keep working while your computer is asleep". The user commits or opens "a pull request when you're ready". "Saving an HTTP secret also allows access to its domains." [SOURCE: https://learn.chatgpt.com/docs/cloud] It runs a container, and secrets are removed before the agent phase (loop-reported). [SOURCE: https://learn.chatgpt.com/docs/environments/cloud-environment]
- **Cursor cloud agents** (CONFIRMED as page content): they "run in isolated VMs in the cloud", and "Secrets are injected when an agent starts". The page is served from docs.grok.com under a Grok Build brand; the corporate relationship is UNKNOWN. [SOURCE: https://docs.grok.com/build/agents-window/cloud-agent]
- **Copilot cloud agent and Devin** (loop-reported):
  - Copilot works on one branch and opens one PR per task, with a 59-minute cap on Actions and a separate Agents secrets category. [SOURCE: https://docs.github.com/en/copilot/concepts/agents/coding-agent/about-coding-agent]
  - Devin opens PRs through the org's GitHub App, has cron, webhook and app triggers, and a per-session spend cap. [SOURCE: https://docs.devin.ai/integrations/gh] [SOURCE: https://docs.devin.ai/product-guides/automations]
- **The common shape** (INFERRED from the above):
  - a sandbox per task and a fresh clone;
  - an agent-owned branch, with the PR plus branch rules as the gate;
  - credentials kept outside the agent or injected at start;
  - a domain egress allowlist;
  - many triggers feeding one session primitive.

  Claude Duet confirms the credential rule: it "never directly sees your passwords or sign-in tokens", following the Claude Managed Agents design (CONFIRMED). [SOURCE: https://claude.com/en/resources/articles/claude-duet]

## 6. What in system-skilled-bots Assumes the Local Machine (Q2)

- **Already portable** (CONFIRMED):
  - Definitions travel with the clone.
  - Linux schedules are built: `defaultSeams` answers through systemd user units. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/installer.ts:490]
  - Calendar timers carry `Persistent=true`, so a fire missed while the host was down runs once at boot. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/systemd-render.ts:266]
  - Running while logged out is a documented one-line operator step, `loginctl enable-linger`. [SOURCE: .skilled/skills/system-skilled-bots/INSTALL-GUIDE.md:400]
  - The state root defaults to `${XDG_STATE_HOME:-$HOME/.local/state}/system-skilled-bots` on the host's own disk. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/state-root.ts:117]
- **Breaks on Linux and needs a change:**
  - **Executor logins.** The child env allowlist exists for "macOS credential auth for CLI executors (e.g. claude OAuth keychain lookup)". [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:157] pi's repo providers read keys with a `!security` Keychain command. [SOURCE: .pi/custom-providers.md:72] Vibe's sign-in key read returns null off macOS. [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:243]
  - **Desktop delivery** is built on `osascript`. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/delivery.ts:269] The install guide says "Desktop delivery still needs macOS". [SOURCE: .skilled/skills/system-skilled-bots/INSTALL-GUIDE.md:62]
  - **The TUI** has no prebuilt Linux binary. Build it with cargo, or use it over SSH. [SOURCE: .skilled/skills/system-skilled-bots/INSTALL-GUIDE.md:341]
- **Missing everywhere, not just in the cloud** (CONFIRMED): no push or PR step exists. A widened grep for `git push`, `'push'`, `gh pr` and `pulls` over `runtime/lib/*.ts` returns zero hits. Branch creation goes only through sk-git. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/isolation.ts:46]
- **The macOS variant has its own trap** (INFERRED):
  - The launchd jobs load into the `gui/<uid>` domain. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/installer.ts:499]
  - Claude Code's docs note that the Keychain can be "locked in an SSH session". [SOURCE: https://code.claude.com/docs/en/authentication]
  - So a headless Mac runs bots only while a console session stays logged in. After a power cut with FileVault on, nothing runs until someone logs in.

## 7. Reference Repositories and the Option Matrix (Q3)

- **Every reference ships a single-host tier.** All five pair a thin control plane with disposable execution, and each also runs as one process with SQLite or Postgres on a single host:
  - Open Inspect, as one Node container. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/docs/CONTROL_PLANE_CONTAINER.md:3]
  - UseAgent, in production on "the single Hetzner application host". [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/useagent-main/docs/operations/compose-releases.md:4]

  That supports one host as the first step (INFERRED).
- **Git** (CONFIRMED):
  - Open Inspect pushes "using brokered SCM credentials from the sandbox credential helper". [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/docs/HOW_IT_WORKS.md:612]
  - It opens an unattended automation's PR "with the GitHub App", so a person can review it. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/docs/HOW_IT_WORKS.md:623]
  - OpenMA injects the token only for `git` and `gh`, so `echo $GITHUB_TOKEN` is empty. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/open-managed-agents-main/docs/github-pr-flow.md:65]
  - Fine-grained PATs cannot read check runs. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/omnigent-main/docs/git-pull-requests.md:71]
- **Credentials:** UseAgent's production sandbox secrets are "gateway-only" (CONFIRMED). [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/useagent-main/docs/architecture/ARCHITECTURE.md:199]
- **Multi-host recovery:** OpenMA binds the sandbox token to a 90 s execution lease, so a lost attempt is fenced at once (CONFIRMED). [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/open-managed-agents-main/docs/self-host.md:19]
- **Hybrid:** an `oma bridge daemon` runs the agent loop in the user's local Claude Code or Codex (CONFIRMED). [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/open-managed-agents-main/docs/architecture-overview.md:120]
- **Automation rules bots already has.** v1 listed Open Inspect's and Omnigent's automation rules as worth porting (iteration 3, finding 19). Bots already has the three that matter (CONFIRMED):
  - a failure-streak fatigue stop [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/routine-state.ts:274] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:94];
  - idempotency keys on intake [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/event-intake.ts:508];
  - one active run per bot, through the lease [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:12].
- **Option fit for bots** (INFERRED):
  - A. One always-on Linux VM: first.
  - B. A PaaS container with a volume: a variant of A, without scale-to-zero.
  - C1. Vendor cloud sandboxes as delegated executors: new in v2, for PR bots, spike first.
  - D. A hybrid control plane: only on a named need.
  - C2. Own per-run sandboxes: last.
  - E. Serverless: an ingress front at most.
  - F. A durable workflow engine: not now.

## 8. Credentials, Executors, Cost and Isolation (Q4)

- **Claude Code precedence** (CONFIRMED): `ANTHROPIC_AUTH_TOKEN`, then `ANTHROPIC_API_KEY`, then `apiKeyHelper`, then `CLAUDE_CODE_OAUTH_TOKEN`. "In non-interactive mode ( -p ), the key is always used when present." `claude setup-token` mints "a one-year OAuth token" for "CI pipelines, scripts, or other environments where interactive browser login isn't available". [SOURCE: https://code.claude.com/docs/en/authentication]
- **What bots passes through** (CONFIRMED): the allowlist passes the `CLAUDE_`, `CLAUDE_CODE_` and `ANTHROPIC_` prefixes, so a `setup-token` in `CLAUDE_CODE_OAUTH_TOKEN` reaches the child unchanged. [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:177]
  - Trap (INFERRED): a stray `ANTHROPIC_API_KEY` in the host's unit environment silently moves Claude runs from plan limits to metered billing.
- **Repo policy** (CONFIRMED): cli-claude-code "authenticates through the Claude subscription OAuth only" and names `setup-token` for CI. [SOURCE: .skilled/skills/system-cli-orchestration/cli-claude-code/SKILL.md:81] cli-codex "authenticates through ChatGPT OAuth only". [SOURCE: .skilled/skills/system-cli-orchestration/cli-codex/SKILL.md:61] A shared host needs that policy text amended for API keys.
- **pi, opencode and Vibe** (CONFIRMED):
  - `pi auth check` "is not a credential test"; only a real round trip proves a key. [SOURCE: .pi/custom-providers.md:111]
  - Off macOS, Vibe falls back to a plain Mistral key, and "any other Mistral key bills the API budget". [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:230]
  - So a Linux host moves Vibe bots onto metered billing the day it starts (INFERRED).
- **Terms** (CONFIRMED text, INFERRED reading): the Consumer Terms forbid access "through automated or non-human means ... Except when you are accessing our Services via an Anthropic API Key or where we otherwise explicitly permit it", and forbid making an account "available to anyone else". [SOURCE: https://www.anthropic.com/legal/consumer-terms]
  - This is not a cloud-only question. Bots already run subscription-authenticated executors unattended from launchd on the laptop today.
  - A single operator using their own `setup-token` on their own host is plausibly the "explicitly permit" case, since the docs name CI and scripts. A shared host needs API keys.
- **Git tokens** (CONFIRMED): an installation access token "will expire after 1 hour", and `repositories` or `repository_ids` narrow it to named repositories. [SOURCE: https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-an-installation-access-token-for-a-github-app]
- **Costs** (CONFIRMED prices, INFERRED totals):
  - Hetzner CPX22 (2 vCPU, 4 GB, 80 GB) is EUR 16.99 a month excluding VAT. [SOURCE: https://www.hetzner.com/cloud/regular-performance/]
  - Claude Opus 5.5 is $4 input and $20 output per million tokens. [SOURCE: https://platform.claude.com/docs/en/about-claude/pricing]
  - The loop's estimate of $0.60 to $1.20 per run is INFERRED, because bots records `costUsd: null` for every kind. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:477]
  - At 30 runs a month, metered model spend is likely at or above the VM bill.
  - Per-run sandboxes come to about $37 to $54 a month at 225 hours (loop-reported prices, not re-fetched).
- **Gateway trade-off** (CONFIRMED): Remote Control is unavailable when `ANTHROPIC_BASE_URL` points away from api.anthropic.com, with API keys, or with `setup-token` tokens. [SOURCE: https://code.claude.com/docs/en/remote-control] Bots approvals do not use Remote Control, so this costs only optional live steering (INFERRED).

## 9. Approvals From Phone and Messaging Channels (Q5)

- **The transports already suit a remote host** (CONFIRMED):
  - Telegram long-polls and clears any webhook on probe. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-telegram.ts:416]
  - Slack Socket Mode "never opens a port". [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-slack.ts:5]
  - Signal talks to a loopback daemon. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-signal.ts:63]
  - Only WhatsApp and event intake listen, both on loopback. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-whatsapp.ts:63] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/event-intake.ts:42]
  - The approval index is persisted, so "a restart cannot lose the question a chat is holding". [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-approval.ts:5]
- **Correction to v1: chat approvals are already once-only** (CONFIRMED). v1 said every answer writes a standing grant. In fact:
  - A chat answer calls the answer seam with `{ itemId, text }` and no scope. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-approval.ts:685]
  - An absent scope "records once, never an allow beyond this run". [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/answer.ts:98]
  - Only the explicit scope `always` writes a standing grant. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/answer.ts:75]
  - That grant is capped at 24 hours. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/state-root.ts:361]
- **The real remaining gap** (CONFIRMED): nothing binds an approval to the exact arguments. The grant keys are `kind, action, rung, scope, grantedBy, grantedAt`. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts:166] UseAgent's gated tools "resume with a one-time capability bound to the arguments you approved". [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/useagent-main/README.md:185]
  - This matters only for actions with no gate after them: an external send, a merge, a deploy or a secret use.
  - Once the push-and-PR step exists, PR review gates code changes (INFERRED).

## 10. Local-Cloud Sync and Team Use (Q5)

- **Approval is per host by design** (CONFIRMED). An unattended run runs only bytes an operator approved: a hash of `BOT.md`, `AGENTS.md` and `bots/config.json`, written "only at the points an operator acts: installing a schedule, enabling a bot, and running a bot by hand". [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/approval.ts:5]
  - Installs also pin each named skill body. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/installer.ts:365]
  - A changed body refuses with `skill-changed`. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/skills.ts:161]
  - So every `git pull` or `/doctor:update` on the host needs a reinstall of the bots it touched. Without that, their scheduled runs refuse (INFERRED).
- **State never syncs, so leases cannot coordinate hosts** (CONFIRMED). The state root holds "everything a run must not be able to write". [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/state-root.ts:5]
  - Identity is shared across clones. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/identity.ts:5]
  - The lease is reclaimed by local pid. [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/atomic-state.ts:161]
  - So a bot enabled on both the laptop and the VM fires twice (INFERRED).
- **Skilled on the host**: a release-pinned copy kept current with `/doctor:update`, whose `record-base` also takes `--pin=<full-sha>` (CONFIRMED). [SOURCE: .skilled/commands/doctor/update.md:43]
- **Team** (CONFIRMED current state):
  - The roster is an owner plus members, all equal approvers. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-link.ts:103]
  - The definition approval records only the act (`install`, `enable` or `manual-run`). [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/approval.ts:39]
  - The install record does name "The installing operator". [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/installer.ts:360] v1 missed this partial actor trail.

## 11. Recommendations

Ranked by value toward "works like the hosted coding agents", with dependencies shown. The build order is in section 14. Evidence status refers to the load-bearing claims re-checked in this pass.

| Rank | Recommendation | Why | Evidence status | Effort | Risk | Depends on |
|---|---|---|---|---|---|---|
| 1 | **Move bots unchanged onto one always-on Linux VM.** Keep the state root on the VM's disk, open zero inbound ports, switch desktop delivery to chat and run `loginctl enable-linger`. Fallback for a zero-code start: a Mac that stays logged in at the console. | Gives "keeps working with the laptop shut", the trait every hosted product shares. The systemd path is built and catches up missed fires [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/installer.ts:490] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/systemd-render.ts:266]. Linger is a documented step [SOURCE: .skilled/skills/system-skilled-bots/INSTALL-GUIDE.md:400]. CPX22 costs EUR 16.99 a month [SOURCE: https://www.hetzner.com/cloud/regular-performance/]. The Mac path needs a GUI login [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/installer.ts:499]. | CONFIRMED: seams, linger, catch-up, price, GUI domain. INFERRED: the systemd path works live (only CI-tested so far); the headless-Mac failure mode. | S | Medium: keys on a rented host; first live Linux run | 3, 4 |
| 2 | **Add a push-and-PR step.** Mint a per-run GitHub App installation token scoped to one repo and serve it through a git credential helper, never in the remote URL. Unattended PRs are authored by the App. PR review plus branch rules are the gate. | This is the output every coding-agent product delivers, and bots has none: zero grep hits, and branches come only from sk-git [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/isolation.ts:46]. Tokens expire in 1 hour and can be repo-scoped [SOURCE: https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-an-installation-access-token-for-a-github-app]. The pattern matches Open Inspect and OpenMA [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/docs/HOW_IT_WORKS.md:623] [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/open-managed-agents-main/docs/github-pr-flow.md:65]. | CONFIRMED: the gap, the token behaviour, the reference patterns. INFERRED: effort. | M | Low to medium: a wrong-repo push, limited by repo-scoped tokens and branch rules | A GitHub App installed by the operator. Host-independent, so it can be built on the laptop first |
| 3 | **Make executor logins headless.** Claude: `setup-token` as `CLAUDE_CODE_OAUTH_TOKEN` on a one-operator host, API keys on a shared one. Codex: a copied `auth.json`, device-code login or an API key. pi: `${VAR}` keys instead of `!security`. Keep `ANTHROPIC_API_KEY` out of the unit environment unless metered billing is intended. Probe health with a real model round trip. Amend the cli-claude-code and cli-codex auth policy text. | The one part of bots that actually breaks on Linux [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:157] [SOURCE: .pi/custom-providers.md:72]. The token passes the allowlist [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:177]. In `-p` mode an API key wins [SOURCE: https://code.claude.com/docs/en/authentication]. `pi auth check` is not a credential test [SOURCE: .pi/custom-providers.md:111]. | CONFIRMED: allowlist, precedence, Keychain reads, policy text. INFERRED: that the terms permit a single-operator `setup-token`. | S | Medium: terms ambiguity; long-lived tokens on disk | None. Prerequisite of 1 |
| 4 | **Keep chat outbound and give ingress only to WhatsApp and event intake**, through the existing named tunnel or a TLS reverse proxy. | Telegram, Slack and Signal need no inbound path [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-slack.ts:5] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-telegram.ts:416]. Intake binds loopback [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/event-intake.ts:42] and already dedupes events [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/event-intake.ts:508]. Reachable GitHub webhooks give bots the "GitHub event" trigger that Claude scheduled tasks have [SOURCE: https://code.claude.com/docs/en/routines]. | CONFIRMED | S, inside 1 | Low | 1 |
| 5 | **One active host per bot, git as the only sync channel, never sync the state root, plus a host deploy routine:** pull or `/doctor:update`, then reinstall each bot whose definition or named skills changed. | The lease is host-local [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:12] and identity is shared [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/identity.ts:5], so a bot enabled on two hosts fires twice. Approval and skill pins refuse unattended runs after drift [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/approval.ts:5] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/skills.ts:161]. | CONFIRMED: the mechanisms. INFERRED: the double fire and the routine. | S | Medium: a silent double fire or a silent refusal when the routine is skipped | 1 |
| 6 | **Capture per-run cost into `costUsd` before any executor moves to metered billing.** That moment is day one for Vibe on Linux. | `costUsd` is null for every kind [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:477]. Off macOS, Vibe bills the API budget [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:230]. Opus 5.5 costs $4 / $20 per million tokens [SOURCE: https://platform.claude.com/docs/en/about-claude/pricing]. | CONFIRMED: the gap and the prices. UNKNOWN: which executors report usage in machine-readable output. | M | Low | None; should land before 3's API-key option |
| 7 | **Spike: hand PR-producing bots to the vendors' cloud sandboxes instead of building one.** Candidates are `claude --cloud "<task>"`, a Claude cloud scheduled task fired through its API trigger, and `codex cloud exec`. Bots keeps the schedule, chat, approvals and inbox. The result comes back as a PR, which intake can watch. | It gives per-task VMs with GitHub credentials kept out of the VM and no separate VM charge [SOURCE: https://code.claude.com/docs/en/claude-code-on-the-web]. The Codex CLI ships `codex cloud` with `exec`, `status` and `diff` [SOURCE: .skilled/skills/system-cli-orchestration/cli-codex/references/cli-reference.md:532]. Own sandboxes are L effort. | CONFIRMED: the vendor surfaces exist. INFERRED: the fit with the bots run model. UNKNOWN: the completion signal and the run-record mapping. | S spike, M to integrate | Medium: per-account limits, research-preview surfaces, bots posture not enforced inside the vendor VM | 4 (intake ingress to see the PR) |
| 8 | **Credential and cost gateway, only on the API-key path or a shared host.** A loopback proxy holds the real keys. Each run gets `ANTHROPIC_BASE_URL` plus a short-lived token. The proxy enforces `max_cost_usd` and records spend. Add an egress allowlist. | Keeps model keys out of the executor's environment, as Claude cloud, Duet, OpenMA and UseAgent do [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/useagent-main/docs/architecture/ARCHITECTURE.md:199]. Claude Code supports a bearer token to a gateway [SOURCE: https://code.claude.com/docs/en/authentication]. It costs Remote Control [SOURCE: https://code.claude.com/docs/en/remote-control]. | CONFIRMED: the hooks and the trade-off. INFERRED: the design. | M | Medium: one more service to run, but it lowers exfiltration risk | 6 (spend data for caps), 3 (the API-key decision) |
| 9 | **Narrow approval hardening.** Add an argument digest and a one-time nonce only for gated actions with no later gate (external send, merge, deploy, secret use). Keep `always` grants terminal-only. Later, a phone re-approve for definition and skill drift. | Chat approvals are already once-only [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-approval.ts:685] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/answer.ts:98]. Grants carry no argument digest [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts:166]. | CONFIRMED: current behaviour. INFERRED: residual risk. | M | Low | 2 (which actions stay ungated), 5 |
| 10 | **Team use, only once a second approver exists.** Per-bot owner, approvers per action kind, an actor on every definition approval, and each owner's own API keys. | The roster is flat [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-link.ts:103]. The approval records only the act [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/approval.ts:39], while the install record names the operator [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/installer.ts:360]. Terms forbid sharing an account [SOURCE: https://www.anthropic.com/legal/consumer-terms]. | CONFIRMED: current state. INFERRED: design. | M | Medium | 3, 9 |
| 11 | **Conditional: a hybrid control plane** (a shared state service with a compare-and-swap lease and fencing, the Mac as a registered executor), only for failover or a remote-first team. | OpenMA's lease fencing and bridge daemon show the pattern [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/open-managed-agents-main/docs/self-host.md:19] [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/open-managed-agents-main/docs/architecture-overview.md:120]. | CONFIRMED: the pattern. INFERRED: the fit. | L | High: a new distributed system | 10 |
| 12 | **Conditional: own per-run sandboxes** (E2B, Daytona), only for untrusted input, and only if rank 7's vendor sandboxes do not fit. | This is the full hosted shape, but it needs a state service, a gateway and the PR step first. | INFERRED; sandbox prices loop-reported | L | High: cost and operator time | 2, 8, 11 |

## Eliminated Alternatives

| Approach | Reason Eliminated | Evidence | Iteration(s) |
|---|---|---|---|
| GitHub Actions as the bots host | Scheduled runs can be delayed or dropped, the minimum interval is 5 minutes, and it has no persistent state root and no long-lived listeners | [SOURCE: https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows] | 9 |
| Hosted products as a full replacement for bots | Per-account ownership, no per-item chat approvals, no opencode, pi or Vibe routes. Kept as delegated executors (rank 7), not as the host | [SOURCE: https://code.claude.com/docs/en/routines] | 9 |
| Serverless as the main host or as required ingress | Long-poll listeners and multi-minute executor runs do not fit request-scoped compute. Only WhatsApp and intake need ingress | [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/event-intake.ts:42] | 4, 9 |
| A durable workflow engine now | A second state model and a rewrite. Bots already has run records, needs-you items and a drain | [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/ai-examples-main/README.md:63] | 4 |
| Syncing the user state root between hosts | Copies per-host trust facts (approvals, links, secrets) and still leaves pid leases host-local | [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/state-root.ts:5] | 7 |
| Host ownership or approvals in `bots/config.json` or git | A run with checkout write access can edit them | [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/approval.ts:5] | 7 |
| Proxying a Claude subscription token through a shared gateway | The terms forbid making an account available to anyone else | [SOURCE: https://www.anthropic.com/legal/consumer-terms] | 5 |
| Claude Remote Control as the approval path behind a gateway | Unavailable with a gateway `ANTHROPIC_BASE_URL`, API keys or `setup-token` | [SOURCE: https://code.claude.com/docs/en/remote-control] | 6, 8 |
| Telegram webhooks on a single host | Adds ingress, and `getUpdates` stops while a webhook is set | [SOURCE: https://core.telegram.org/bots/api] | 6 |
| Signed button payloads as the main defence | The index resolves server-side, pinned to channel and conversation | [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-approval.ts:5] | 6 |
| Fine-grained PATs for the push step | GitHub refuses check-run reads to them | [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/omnigent-main/docs/git-pull-requests.md:71] | 4, 5 |
| Porting Open Inspect's automation rules (new in v2) | Already built: failure-streak fatigue stop, intake idempotency, one run per bot through the lease | [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/routine-state.ts:274] | 3 |
| Approval hardening for every remote answer (new in v2) | Chat answers are already once-only. Hardening is narrowed to ungated action kinds (rank 9) | [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/answer.ts:98] | 6 |
| Dead ends (navigation only) | The Devin intro and scheduled-sessions pages have no PR content. No Copilot page names its branch prefix. The Gemini auth URL returned 404, and Gemini is not a bots executor kind | [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts:11] | 1, 5, 8, 9 |

## Divergence Map

- Saturated directions: none recorded. The run used stop policy max-iterations, so no divergent pivot ran (0 completed, 0 failed, 0 overrides).
- Breadth covered by focus: hosted products (iterations 1, 8, 9), local assumptions (2), reference repositories (3, 4), credentials and cost (5, 8), approvals (6), sync and team (7), an adversarial pass (9) and the v1 ranking (10).
- What this re-synthesis added to that breadth:
  - the vendor-sandbox-as-executor option, built from evidence in iterations 1 and 9 plus the repo's cli-codex reference;
  - the headless-Mac failure mode;
  - the chat once-only correction.

  These are combinations of existing evidence, not new search directions.

## 12. Open Questions

| # | Question | Why it matters | What would settle it |
|---|---|---|---|
| 1 | Did the operator mean the Claude Duet app or Claude Code cloud? | Very little changes. Either way, ranks 1, 3 and 4 deliver the always-on, phone-first experience. The Claude Code reading raises the weight of ranks 2 and 7 | One question to the operator |
| 2 | Does Anthropic permit a single operator's `setup-token` on an always-on personal host? The same question applies to bots on the laptop today | If not, every Claude run moves to API keys, and ranks 6 and 8 move into Wave 1 | Written confirmation from Anthropic support, or an explicit doc statement |
| 3 | Does the systemd path work end to end on a real Linux VM? | Rank 1 is "S" only if it does. So far it is CI-tested with a fake `systemctl` and `systemd-analyze verify` | The Wave 1 soak: 7 days plus a reboot drill |
| 4 | Which executors report token usage or cost in machine-readable output? | It decides whether rank 6 can parse output or must wait for the gateway (rank 8) | One headless run per executor kind, then read the output |
| 5 | Can a bots run start `claude --cloud` or `codex cloud exec`, get a session or task id, and learn when the work finished? | It decides whether rank 7 replaces rank 12 for PR bots | The Wave 0 spike, with one real bot per vendor |
| 6 | What does a run really cost? | It sets the `max_cost_usd` caps, and it can move rank 8 earlier | Two weeks of rank 6 data |
| 7 | Will bots act on untrusted input (public issues, external webhooks)? | If yes, the egress allowlist, rank 8 and rank 7 or 12 move earlier | An operator decision |
| 8 | Is a second approver coming? | If yes, rank 10 moves into Wave 3 | An operator decision |
| 9 | Mac variant only: does the console login come back after a power cut with FileVault on? | It is the Mac variant's main availability risk | A reboot drill, only if the Mac is chosen |
| 10 | Bounded, not ranking-changing: the Copilot branch prefix, re-running checks from GitHub Mobile, OpenMA user cron automations, and the Cursor and Grok relationship | None | Not worth more research |

## 13. Architecture Sketch

```text
                    PHONE (operator)
   Telegram / Slack / Signal / WhatsApp          GitHub Mobile (review, merge)
          |  ^ approve / deny (once-only)                 ^  PR notifications
          v  |                                            |
 ======== outbound only (WhatsApp + intake via tunnel) ==|=========================
 +------------------------- LINUX VM (always on, zero inbound ports) -------------+
 |  systemd --user (linger on): timers (Persistent=true), drain path unit,         |
 |    kept-alive listeners, signal-cli sidecar, intake on 127.0.0.1:47800        |
 |  STATE ROOT on the VM disk (never synced): requests, leases, needs-you,         |
 |    approvals.json, definition + skill pins, file vault (0600), run records     |
 |                                                                                |
 |  runner -> worktree (sk-git branch) -> executor CLI                            |
 |     |        creds: CLAUDE_CODE_OAUTH_TOKEN or API keys, pi ${VAR}, no Keychain  |
 |     |        cost: costUsd captured per run (Wave 2)                            |
 |     |        later: loopback gateway, ANTHROPIC_BASE_URL + short token (Wave 3) |
 |     v                                                                           |
 |  PUSH/PR STEP (Wave 2): GitHub App token, 1 h, one repo, via credential helper  |
 |     |                                                                           |
 |  DELEGATE (Wave 0 spike, Wave 2 if it passes): claude --cloud / codex cloud     |
 |     |   exec -> vendor VM per task, vendor-held GitHub credentials             |
 +-----|-------------------------------------------------------------------------+
       v
  GitHub: bot or claude/ branch -> PR (App-authored) -> branch rules + checks -> merge
       |
       +--> GitHub webhook -> tunnel -> intake (closes the loop for delegated runs)

 LAPTOP: edit BOT.md, bots/, Skilled; git push. Bots disabled locally for any bot the VM runs.
 HOST DEPLOY: git pull or /doctor:update on the VM, then reinstall changed bots (re-approve, re-pin).
```

Later, conditional stages: a shared state service with a fenced lease and the Mac as a registered executor (rank 11), then own per-run sandboxes (rank 12).

## 14. Phased Rollout, Effort and Risk

### Build order in waves

| Wave | Ranks | What it unlocks | Exit criteria |
|---|---|---|---|
| 0: decisions and spikes, no runtime code | Inputs to 1, 2, 3 and 7 | A known host, auth path and PR route before code is written | The host variant is chosen (Linux VM recommended). An auth path is set per executor kind, with the Anthropic question sent. A GitHub App is installed on target repos with `contents` and `pull_requests` write, and branch rules are set. The rank 7 spike has run once per vendor |
| 1: host move | 3, then 1 with 4 and 5. Also 6 if any bot uses Vibe or an API key | Bots run with the laptop shut. Phone approvals work from anywhere. GitHub events reach intake | For 7 days every scheduled bot fires once on the VM and zero times on the laptop. A reboot loses no pending question, and missed calendar fires catch up. Each executor passes a real round-trip probe |
| 2: hosted-style output | 2 and 6, plus 7 if the spike passed. Rank 2 can start on the laptop in parallel with Wave 1 | Bots deliver reviewable PRs like the hosted agents, mergeable from GitHub Mobile. Spend is visible | An unattended run opens an App-authored PR. No token is ever written to the clone's remote. Run records carry a non-null `costUsd` |
| 3: hardening | 9, and 8 only on the API-key path | Exact-call approvals for ungated actions. No model key in the executor's environment. Cost caps | A reused or argument-mismatched approval is refused in a test. A run over its cap is stopped. No executor environment holds a real model key |
| 4: conditional | 10, 11, 12 | Team approvers, failover, untrusted input | Each starts only on its named trigger (open questions 7 and 8) |

### Effort and risk

| Component | Effort (INFERRED) | Main risk | Mitigation |
|---|---|---|---|
| Linux VM move (ranks 1, 3, 4, 5) | S each, about 1 week together | First live run of the systemd path; keys on a rented host | A soak plus a reboot drill; an encrypted disk; zero inbound ports |
| Mac fallback | Near zero code | Console login lost after a power cut | Only with an always-logged-in session and a UPS |
| Push-and-PR step | M (3 to 5 days) | A wrong-repo push | A repo-scoped 1-hour token; branch rules |
| Cost capture | M (2 to 4 days) | Unbounded metered spend | Land it before any metered switch |
| Vendor-sandbox delegation | S spike, M integration | Lock-in; research-preview APIs | Per bot, opt-in, behind a spike |
| Gateway | M (1 to 2 weeks) | Another service to run | Loopback-only; fail closed |
| Approval narrowing | M (2 to 3 days) | A mis-bound approval on an ungated action | An argument digest plus a one-time nonce |
| Team roles | M (about 1 week) | Ungraded approvers | Per-kind approver lists |
| Hybrid control plane | L (3 to 6 weeks) | Distributed-state bugs | Only on a named need |
| Own sandboxes | L (6 weeks or more) | Cost and operator time | Only if rank 7 does not fit |

## 15. Evidence Boundaries

- **Product facts and prices** come from official pages re-fetched on 2026-12-12, and they change. Copilot, Devin, Codex cloud-environment and sandbox prices are loop-reported, not re-fetched.
- **Two observations, nothing more:**
  - The Cursor cloud-agent docs are served under a Grok Build brand.
  - Several Claude docs pages carry agent-directed instructions.

  Both were treated as page data, and nothing in them was acted on.
- **Effort and per-run cost are INFERRED.** Nothing was prototyped, and bots records no cost.
- **The systemd path is CI-tested,** with golden units, a fake `systemctl` and `systemd-analyze verify`. A live end-to-end run is not on record.
- **Licenses:** UseAgent and Pane are AGPL-3.0, and cmux and Paneflow are GPL-3.0. They are a source of patterns only, never code.

## 16. Workflow and Scope Notes

- **"Claude duet": checked against the evidence.** Anthropic's article "Introducing Claude Duet" (October 21, 2026) describes "a new app where Claude works as a proactive agent" for "professionals and small business owners". It has "a virtual machine with its own browser", sends "a short brief" each morning, reaches 6,000+ marketplace connectors, and is "built to check with you before important actions". A December 10, 2026 update says it is out of research preview (all CONFIRMED). [SOURCE: https://claude.com/en/resources/articles/claude-duet]
  - The page describes no repositories, branches or pull requests, so it is not a coding agent.
  - The loop's reading, that the operator named a real product, is supported. Whether the operator meant it is UNKNOWN (open question 1).
  - What this synthesis is modelled on: Claude Code cloud sessions and cloud scheduled tasks as the primary analog, then Codex cloud, Copilot cloud agent, Cursor cloud agents and Devin.
  - Duet contributes only experience targets (phone-first, proactive check-ins, ask before important actions) and one design confirmation: credentials kept out of the agent.
  - A "morning brief" bot is a bot definition, not infrastructure, so the Duet reading changes no rank.
- **Scope:** no bots code, command or doc changed, and the 005 parent and sibling packets were not edited.
- **This pass:** a re-synthesis by Opus at xhigh effort on 2026-12-12, from the existing evidence plus targeted re-checks. The v1 synthesis was written by a native Opus executor at medium effort.

## Changed From v1

**Re-ranked**

- **Push-and-PR step, from 4 to 2.** It is the defining output of every product the ask names, and it does not depend on the host move, so it can start on the laptop.
- **Executor logins merged and raised to 3.** v1 ranks 7 and 8 became one recommendation, because they are the one Linux prerequisite of rank 1.
- **Approval hardening, from 5 to 9, and narrowed.** Its premise was partly wrong: chat answers are once-only (section 9).
- **Cost capture split out of the gateway** (v1 rank 6) and tied to the first metered switch. Vibe on Linux makes that day one.

**Changed position**

- **The host choice now has a recommendation.** v1 left Mac mini versus Linux VM to the operator. This pass recommends the Linux VM, for four reasons:
  - the ask is cloud;
  - the Mac path needs a console GUI login [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/installer.ts:499];
  - Linux linger is already documented;
  - systemd catches up missed fires.

  The Mac stays as a zero-code fallback.

**Merged**

- **v1 rank 9 ("Phase 0: move PR-only bots to hosted scheduled tasks") is folded into new rank 7.** It now delegates to vendor sandboxes while bots stays the control plane, so approvals, inbox and schedules stay in one place.

**Added**

- Rank 7, the vendor-sandbox-as-executor spike.
- The `ANTHROPIC_API_KEY` precedence trap.
- The Vibe billing shift off macOS.
- The headless-Mac failure mode.
- Duet's credential design as a confirming source.
- The observation that the terms question already applies to bots on the laptop.

**Dropped**

- Porting the reference automation rules, because bots already has them (section 7).

**Corrected**

- **"Approvals record the act, not the person"** is partly wrong: the install record names the installing operator [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/installer.ts:360].
- **Stale contradictions inside v1:** v1 section 10 still called skill drift and GitHub Mobile merge UNKNOWN after section 8 closed both, and v1 section 8 listed opencode and pi headless auth as UNKNOWN after section 5 closed it.
- **Citation fixes:**
  - Relative reference-repo citations are now absolute paths.
  - The Telegram webhook clear is at `channel-telegram.ts:416`, not `:139`.
  - The OpenMA execution lease is at `self-host.md:19`.

**Kept**

- One host before any sandbox.
- Outbound channels.
- Git as the only sync channel, and one active host per bot.
- GitHub App tokens rather than PATs.
- The conditional status of the hybrid control plane and own sandboxes.
- All eliminated alternatives.

## 17. References

- Iteration narratives: `research/iterations/iteration-001.md` to `iteration-010.md`. Delta streams: `research/deltas/iter-001.jsonl` to `iter-010.jsonl`. Resource map: `research/resource-map.md`. The v1 synthesis: `research/research.v1.md`.
- Bots architecture and runtime: `.skilled/skills/system-skilled-bots/ARCHITECTURE.md` and `.skilled/skills/system-skilled-bots/runtime/lib/`.
- Prior reference-repo review: `specs/system-skilled-bots/004-continuous-improvement/002-reference-repo-review/research/research.md`.
- Reference repositories index (read-only, untrusted data): `/Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/REFERENCE-REPOS.md`.
- URLs re-fetched on 2026-12-12:
  - https://claude.com/en/resources/articles/claude-duet
  - https://code.claude.com/docs/en/claude-code-on-the-web
  - https://code.claude.com/docs/en/routines
  - https://code.claude.com/docs/en/authentication
  - https://code.claude.com/docs/en/remote-control
  - https://www.anthropic.com/legal/consumer-terms
  - https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-an-installation-access-token-for-a-github-app
  - https://learn.chatgpt.com/docs/cloud
  - https://docs.grok.com/build/agents-window/cloud-agent
  - https://platform.claude.com/docs/en/about-claude/pricing
  - https://www.hetzner.com/cloud/regular-performance/

## Convergence Report

- Stop reason: maxIterationsReached
- Total iterations: 10
- Questions answered: 5 of 5 in substance. The findings registry still lists Q5 as open, because the reducer did not tick it after iteration 10 recorded it as answered. This is a reducer artifact, not a research gap.
- Last three iterations: run 8 closed the earlier UNKNOWNs (0.86), run 9 closed Q1 and ran the adversarial pass (0.81), and run 10 wrote the v1 synthesis (0.71).
- Convergence threshold: 0.05. Divergent pivots: none.
- Re-synthesis: v2 on 2026-12-12. It re-checked every top-10 claim, with no new loop iterations.
