# Iteration 3: Q3 part 1, Open Inspect (background-agents) and open-managed-agents (OpenMA)

## Focus

Q3, part 1, covering the two deepest cloud references. For each one: control plane, sandbox lifecycle, repo checkout and push or PR credentials, triggers, secrets, approvals, tenancy, recovery and cost. Then what each pattern means for system-skilled-bots. UseAgent, Omnigent, TrueForge and the others are left to iteration 4, by dispatch instruction.

Abbreviations: `OI` is `/Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main` (MIT). `OMA` is `/Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/open-managed-agents-main` (Apache-2.0). Both are read-only reference clones outside this repository. The citations below give full absolute paths.

## Actions Taken

1. Read the Open Inspect architecture, lifecycle, git and harness sections of `docs/HOW_IT_WORKS.md`.
2. Grepped Open Inspect `docs/SECRETS.md`, `docs/AUTOMATIONS.md`, ADR 0004, the `docs/AUTH.md` outline and `docs/CONTROL_PLANE_CONTAINER.md`, plus the control-plane budget code and the Terraform schedule.
3. Read OpenMA `docs/architecture-overview.md` (Chinese), `docs/github-pr-flow.md` and `docs/self-host.md` (execution lease, backends, replicas).
4. Surveyed the OpenMA `scheduler`, `session-wakeup`, `quotas`, `vault-forward` and `acp-runtime` packages, and the local-worker changeset.

## Findings

### Open Inspect (background-agents)

1. **Control plane.** Cloudflare Workers coordinate and never execute code. Each session gets one Durable Object holding its own SQLite database: messages, events, artifacts, participants and the sandbox reference. A shared D1 database holds the session index, repo metadata and encrypted secrets. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/docs/HOW_IT_WORKS.md:112] [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/docs/HOW_IT_WORKS.md:197]
   - The same code also runs as one Node process in a container. SQLite files on a volume replace Durable Objects and D1, an S3 bucket replaces R2, and Litestream replicates the global DB every second. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/docs/CONTROL_PLANE_CONTAINER.md:3]
2. **Sandbox lifecycle.** There are five providers, with two lifecycle families.
   - Snapshot-restore: Modal and Vercel.
   - Persistent stop, pause or archive, then resume of the same sandbox: Daytona, E2B and Boat. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/docs/HOW_IT_WORKS.md:235]
   - Boot runs in phases: bridge connect with a 30 s heartbeat, git sync, `.openinspect/setup.sh`, `start.sh`, managed skills, then the harness. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/docs/HOW_IT_WORKS.md:300]
   - Snapshots are taken after a successful prompt and before the inactivity timeout, and never after a failed boot. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/docs/HOW_IT_WORKS.md:430]
   - ADR 0004 states that a provider timeout or lost response leaves the result unconfirmed, not cancelled. One coordinator owns checkpoint and shutdown. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/docs/adr/0004-sandbox-checkpoint-and-shutdown.md:51]
3. **Git and PR credentials.** The flow has four parts.
   - Clone and push use brokered SCM credentials from a git credential helper inside the sandbox. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/docs/HOW_IT_WORKS.md:305]
   - Commits are authored by the prompting user and committed by the bot identity.
   - PRs are opened by the control plane, not the sandbox. A GitHub login uses the user's OAuth token; otherwise the GitHub App is used.
   - Unattended automation runs always open PRs as the App, so a human can review them. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/docs/HOW_IT_WORKS.md:599] [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/docs/HOW_IT_WORKS.md:623]
4. **Triggers.** All of these multiplex onto one session primitive.
   - Clients: web, a Slack bot (LLM repo classifier plus channel routing), a GitHub bot (PR review and mentions), Linear, and an MCP server at `/mcp`. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/docs/HOW_IT_WORKS.md:255]
   - Automations: cron or run-once schedules, an inbound webhook with an API key and an `idempotencyKey`, Sentry alerts, GitHub events and Slack messages. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/docs/AUTOMATIONS.md:11] [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/docs/AUTOMATIONS.md:203]
   - A prompt sent while the agent is busy queues in the session's Durable Object. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/docs/HOW_IT_WORKS.md:502]
5. **Automation run semantics.** Four rules govern a run.
   - Up to 5 launch retries, with a 2-minute backoff that doubles. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/docs/AUTOMATIONS.md:482]
   - No retry once the first prompt's enqueue was attempted, because the work could repeat. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/docs/AUTOMATIONS.md:488]
   - Auto-pause after repeated consecutive failures. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/docs/AUTOMATIONS.md:643]
   - One active run at a time, so Trigger Now is rejected while a run is active. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/docs/AUTOMATIONS.md:553]
6. **Secrets.** There are four handling rules.
   - Scoped secrets: global, then team, then repository or environment, with later scopes winning. They are encrypted at rest, only key names are shown, and they are injected into the sandbox as environment variables. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/docs/SECRETS.md:3] [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/docs/SECRETS.md:37]
   - Managed OAuth refresh tokens are brokered by the control plane and never injected. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/docs/SECRETS.md:5]
   - Model-provider keys are reserved names, stored installation-wide in a provider store. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/docs/SECRETS.md:77]
   - Executor credentials:
     - Claude runs in a clean env with exactly one Anthropic credential, and the platform can hold a connected Claude subscription so users never sign in inside a sandbox. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/docs/CLAUDE_AGENT.md:3]
     - Codex gets `OPENAI_API_KEY` or a short-lived ChatGPT token from the control plane. Its `CODEX_HOME` never holds the credential. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/docs/HOW_IT_WORKS.md:570]
7. **Tenancy, cost and approvals.**
   - Tenancy: workspace roles (Owner, Administrator, Member, Viewer), teams with session visibility, personal access tokens and suspension. Sessions are multiplayer. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/docs/AUTH.md:164] [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/docs/HOW_IT_WORKS.md:44]
   - Cost:
     - A per-session mutable `max_cost_usd` (NULL means unlimited) is enforced in the budget service, and a session over it returns `BUDGET_EXHAUSTED`. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/packages/control-plane/src/session/schema.ts:121] [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/packages/control-plane/src/session/budget-service.ts:129]
     - The AWS staging control plane stops out of hours on a cron. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/terraform/environments/aws-staging/main.tf:33]
   - Approvals: no per-tool approval mechanism was found in the docs read. The PR is the approval gate. [INFERENCE: based on findings 3 and 4; UNKNOWN whether a per-action approval exists in code not read]

### open-managed-agents (OpenMA)

8. **Control plane.** OpenMA is a "meta-harness" implementing the Anthropic Managed Agents API on Cloudflare. It has three Workers:
   - `main`: API, auth and console.
   - `agent`: one per environment, holding the SessionDO with its SQLite event log and a CF Container sandbox.
   - `integrations`: Linear, GitHub and Slack webhooks.
   - Storage: D1 per tenant, KV config, and R2 for files and workspace backups. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/open-managed-agents-main/docs/architecture-overview.md:96] [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/open-managed-agents-main/docs/architecture-overview.md:124]
   - A self-host build runs as one Node process on a VPS, Mac or Docker host with SQLite, Postgres or MySQL. It requires an explicitly isolated sandbox provider and has no host-subprocess fallback. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/open-managed-agents-main/docs/self-host.md:1]
   - Postgres mode runs multiple replicas, fanning out events through LISTEN and NOTIFY. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/open-managed-agents-main/docs/self-host.md:219]
9. **Recovery and fencing.** The execution lease has a 90 s TTL with a heartbeat every TTL/3. The sandbox token's validity follows the live lease, so a lost attempt is fenced at once and its successor gets a new token. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/open-managed-agents-main/docs/self-host.md:17]
   - The harness is stateless: after a crash it replays the SQLite event log. `recovery.ts` emits `session.warning` for an interrupted stream and returns to idle until the next user message. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/open-managed-agents-main/docs/architecture-overview.md:24] [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/open-managed-agents-main/docs/architecture-overview.md:393]
10. **Sandbox.** CF Containers are the native sandbox, with workspace backups to R2. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/open-managed-agents-main/docs/architecture-overview.md:185]
    - Runtime adapters exist for Blaxel, BoxLite, Daytona, E2B, Modal, Node, Sprites, Superserve and Vercel. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/open-managed-agents-main/packages/managed-runtime-e2b/package.json:1] [INFERENCE: based on the `packages/managed-runtime-*` directory listing]
11. **Git and credentials.** A `github_repo` resource carries a write-only `authorization_token`, never returned by the API.
    - The clone uses the token in the URL once, and the token is then removed from the remote.
    - A credential helper reads `GITHUB_TOKEN` from the per-exec env, and `registerCommandSecrets` scopes the token to `git` and `gh` only, so `echo $GITHUB_TOKEN` is empty. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/open-managed-agents-main/docs/github-pr-flow.md:14] [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/open-managed-agents-main/docs/github-pr-flow.md:62]
    - A `command_secret` vault credential is injected only into a named command's exec. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/open-managed-agents-main/docs/github-pr-flow.md:77]
    - The outbound proxy adds `Authorization` by URL prefix, so the sandbox never sees the raw token. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/open-managed-agents-main/docs/architecture-overview.md:443]
    - On a 401 the proxy refreshes the OAuth token once. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/open-managed-agents-main/packages/vault-forward/src/index.ts:1]
    - Known gap: `gh` is installed at warmup, adding about 30 s. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/open-managed-agents-main/docs/github-pr-flow.md:195]
12. **Triggers.**
    - The platform scheduler port has only two methods, `register` and `start`/`stop` over cron jobs. It is used for housekeeping (Linear dispatch, memory and webhook retention). [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/open-managed-agents-main/packages/scheduler/src/ports.ts:1]
    - Per-session scheduled wakeups exist as their own contract. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/open-managed-agents-main/packages/session-wakeup/src/index.ts:43]
    - Inbound work arrives through the integrations Worker (Linear, GitHub, Slack), Feishu through OpenMatter, and GitLab MR mentions. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/open-managed-agents-main/docs/self-host.md:333]
    - UNKNOWN: whether OpenMA has user-facing cron automations equivalent to Open Inspect's. None were found in the packages surveyed.
13. **Local hybrid.** A `RuntimeRoom` Durable Object pairs an `oma bridge daemon` on the user's machine with the session, so the agent loop runs in the user's local Claude Code or Codex over ACP while the cloud keeps the session. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/open-managed-agents-main/docs/architecture-overview.md:120]
    - `oma local` and `oma worker` run standalone over `LocalSubprocessSandbox` and an append-only JSONL event log. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/open-managed-agents-main/.changeset/adr-0018-local-agent-worker-cli.md:5]
14. **Tenancy and cost.**
    - Per-tenant D1 routing, and a daily session-creation cap per tenant enforced by `QuotaService`. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/open-managed-agents-main/packages/quotas/src/index.ts:56]
    - A `cost_report` route plus `cost-attribution-*` packages per platform. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/open-managed-agents-main/docs/architecture-overview.md:158]

### What these patterns mean for system-skilled-bots

15. **Both split a thin, durable control plane from a disposable sandbox,** and both also ship a single-process self-host build with SQLite and a volume. That is the same shape as iteration 2's cheapest path, one always-on Linux host with a persistent state root. It is a proven first step, and per-task sandboxes can be added behind a provider seam later. [INFERENCE: based on findings 1, 8 and research.md Q2 consequence]
16. **The missing push and PR leg in bots should copy two patterns:**
    - OpenMA's per-exec credential scoping: a token visible only to `git` and `gh`, removed from the remote after clone.
    - Open Inspect's identity split: an App-authored PR for unattended schedule runs, the user's identity for commit authorship.

    Bots schedules are unattended by definition, so they fall on the App side. [INFERENCE: based on findings 3, 11 and research.md Q2 worktree note]
17. **Executor auth.** Neither reference depends on a host keychain. Open Inspect keeps the subscription or key in the control plane and hands each harness a clean env with exactly one credential, or a short-lived token. This maps onto bots' existing child env allowlist through the admitted API-key prefixes, not the keychain-era `HOME` and `USER` passthrough. [INFERENCE: based on finding 6 and iteration-002 executor-audit finding]
18. **Multi-host recovery.** OpenMA's execution lease plus a lease-bound fencing token is the concrete replacement for bots' pid-lease if bots ever run on more than one host. Single-host deployment does not need it. [INFERENCE: based on finding 9 and research.md Q2 "pid-lease plus rename queue, for multi-host only"]
19. **Portable rules for bots, regardless of hosting.** Open Inspect's automation rules can apply to bots schedules and intake as they stand:
    - an idempotency key on webhook intake;
    - no retry after the work was enqueued;
    - exponential launch retry capped at 5;
    - auto-pause after consecutive failures;
    - one active run per automation;
    - a per-run `max_cost_usd`.

    [INFERENCE: based on findings 5 and 7]
20. **OpenMA's bridge daemon is a hybrid option:** cloud owns the triggers, inbox and approvals while the executor runs on the operator's Mac with keychain auth intact. It sidesteps the hardest Q2 gap at the cost of needing the Mac online. [INFERENCE: based on finding 13 and research.md Q2 executor-auth gap]

## Ruled Out

- The rest of the OpenMA Chinese overview beyond §5: its architecture and credential sections were sufficient for Q3.
- Open Inspect provider-specific docs (Modal, E2B, Boat): the lifecycle families in finding 2 cover the decision, and per-provider detail belongs to Q4 cost work.

## Dead Ends

- None this iteration.

## Edge Cases

- Ambiguous input: "OpenMA" also names OpenMatter, a sibling repo. Only `open-managed-agents-main` was covered here; OpenMatter's event-loop pattern is deferred to iteration 4.
- Contradictory evidence: none.
- Missing dependencies: none.
- Partial success: findings 7 (approvals) and 12 (user cron automations in OpenMA) are UNKNOWN beyond the docs read.

## Sources Consulted

- background-agents-main: `docs/HOW_IT_WORKS.md`, `docs/SECRETS.md`, `docs/AUTOMATIONS.md`, `docs/adr/0004-sandbox-checkpoint-and-shutdown.md`, `docs/AUTH.md`, `docs/CONTROL_PLANE_CONTAINER.md` and `docs/CLAUDE_AGENT.md`
- background-agents-main code: `packages/control-plane/src/session/schema.ts` and `budget-service.ts`, and `terraform/environments/aws-staging/main.tf`
- open-managed-agents-main docs: `docs/architecture-overview.md`, `docs/github-pr-flow.md` and `docs/self-host.md`
- open-managed-agents-main packages: `scheduler`, `session-wakeup`, `quotas`, `vault-forward` and `acp-runtime`, plus `.changeset/adr-0018-local-agent-worker-cli.md`

## Assessment

- New information ratio: 0.9 (18 of 20 findings fully new, 2 partially new restatements of the iteration 2 gaps)
- Questions addressed: Q3
- Questions answered: none. Q3 still needs UseAgent, Omnigent, TrueForge and the others (iteration 4), plus the architecture-options comparison.

## Reflection

- What worked and why: the repos' own architecture and secrets docs are precise and line-addressable, so a grep for lifecycle and credential terms found the load-bearing passages without reading the code.
- What did not work and why: the OpenMA overview is in Chinese, and its scheduler surface is housekeeping-only, so its trigger story needed package-level reads.
- What I would do differently: grep the Open Inspect source for an approval or permission tool before calling approvals PR-only.

## Questions Answered

- None fully. Q3 is half covered.

## Questions Remaining

- Q1, Q3, Q4 and Q5.

## Recommended Next Focus

Q3 part 2: UseAgent (AGPL, patterns only), Omnigent, TrueForge, OpenMatter, and the durable-execution examples (Restate ai-examples, pydantic-ai durable_exec), on the same axes. Then close Q3 with an architecture-options matrix: single host, control plane plus managed sandbox, durable workflow engine, and the local-executor bridge hybrid.
