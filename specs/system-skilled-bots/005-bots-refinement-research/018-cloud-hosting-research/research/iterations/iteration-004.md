# Iteration 4: Q3 part 2, UseAgent, Omnigent, TrueForge, durable-execution examples, and the Q3 close

## Focus

Q3, part 2. UseAgent (AGPL-3.0, so patterns only, no code reuse), Omnigent (Apache-2.0) and TrueForge (MIT) on the same axes as iteration 3: control plane, sandbox lifecycle, git and PR credentials, triggers, secrets, approvals, tenancy, recovery and cost. Then a quick relevance scan of the other reference repos, and a close of Q3 with a comparison table and an architecture-option matrix for system-skilled-bots.

Abbreviation: `REPOS` is `/Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories` (read-only reference clones outside this repository). Citations give full absolute paths. Nothing was installed, built or run.

Deferred: OpenMatter and the pydantic-ai `durable_exec` adapters got only a directory-level look (see Ruled Out). Restate got a README-level look.

## Actions Taken

1. UseAgent: read `README.md` (approvals, bots, routines, server, features, how it fits), `docs/architecture/ARCHITECTURE.md` sections 2, 3, 6 and 7, and `docs/operations/compose-releases.md`.
2. Omnigent: read the README feature list and policies section, grepped `docs/AUTOMATIONS.md`, `deploy/README.md`, `docs/network-resilience.md` and `docs/git-pull-requests.md`.
3. TrueForge: read `docs/sandbox.mdx`, `docs/schedules.mdx` and the README deployment table.
4. Scanned `ai-examples-main/README.md` (Restate), the `pydantic_ai/durable_exec/` listing, and the READMEs of hermes-muse, ironclaw, openhuman, OpenBot, tinychannels and software-agent-sdk for cloud, sandbox and approval relevance.

## Findings

### UseAgent (AGPL-3.0, patterns only)

1. **Control plane: one Linux host plus Postgres, sandboxes from a provider.** The control plane and its Postgres run on any Linux host; keys stay on the server; sandboxes come from Daytona, CubeSandbox on your own hardware, or Box. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/useagent-main/README.md:168] The same immutable images serve local parity, "the single Hetzner application host", and a later Kubernetes lane. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/useagent-main/docs/operations/compose-releases.md:3]
2. **Every trigger converges on one durable run-acceptance function.** `acceptRunCommand` commits the run and its `run.create` command atomically and deduplicates keyed retries by organization and payload fingerprint. Web/API, Slack, schedules, skills and child sessions all enter there. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/useagent-main/docs/architecture/ARCHITECTURE.md:57] Each thread is sequential under a per-thread advisory lock. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/useagent-main/docs/architecture/ARCHITECTURE.md:91]
3. **Recovery: append-only event log plus sandbox leases.** Postgres keeps every step, tool call and approval as an append-only log so runs survive restarts and replay. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/useagent-main/README.md:182] At most one active lease per run; a reconciler heartbeats live leases and reclaims expired ones; boot recovery separately adopts, parks or fails dispatched native sessions. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/useagent-main/docs/architecture/ARCHITECTURE.md:179]
4. **Secrets: gateway-only in production.** Production forbids env/dotenv injection; the composed sandbox env and file list are empty; provider credentials are always withheld from untrusted sandboxes and resolved server-side by a gateway that takes a short-lived HMAC capability carrying org, user, thread, run, scope and expiry, failing closed. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/useagent-main/docs/architecture/ARCHITECTURE.md:192] [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/useagent-main/docs/architecture/ARCHITECTURE.md:199] The gateway URL must be a public HTTPS origin the external sandbox can reach. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/useagent-main/docs/operations/compose-releases.md:21]
5. **Approvals: one-time capability bound to the approved arguments.** Risky steps, such as publishing a PR, pause; approval lets the agent make "that exact call once"; a denial carries a reason back. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/useagent-main/README.md:68] [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/useagent-main/README.md:184] This is the closest reference to the bots needs-you item, and it is stronger: the approval is bound to argument values, not to the step.
6. **Bots and routines are first-class and named the same way.** A bot has a job, an engine and standing rules and keeps one thread; a routine puts any prompt on a schedule with its own engine and time zone, with run-now and pause. Engines: Claude Code, Codex, OpenCode, Pi; Codex can run on a ChatGPT plan. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/useagent-main/README.md:77] [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/useagent-main/README.md:175] GitHub access is through a GitHub App (clones and PRs). [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/useagent-main/README.md:190] Token scoping for push inside the sandbox: UNKNOWN (not read).

### Omnigent (Apache-2.0)

7. **Control plane plus "hosts": the hybrid is built in.** One FastAPI/WebSocket coordinator image, Postgres (required for more than one instance) or SQLite on a volume for single-instance deploys. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/omnigent-main/deploy/README.md:147] [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/omnigent-main/deploy/README.md:157] Sessions run either on a registered machine (your laptop as a host) or in a disposable managed sandbox per session across 12+ providers. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/omnigent-main/README.md:45] An automation runs on a host you pick, or a new sandbox per run when the server supports managed sandboxes; with no host chosen it runs on the most recently active live host. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/omnigent-main/docs/AUTOMATIONS.md:35]
8. **Deploy targets span the whole option matrix.** Fly (SQLite on a volume), Modal (BYO Postgres), serverless Cloudflare Containers plus D1 and R2 (scale-to-zero), HF Spaces, Docker Compose, Render and Railway. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/omnigent-main/deploy/README.md:129]
9. **Automation semantics worth porting.** `max_cost_usd`, `max_retries` 0 to 5 (only for failures before the prompt reaches the agent), `overlap_mode` `allow|skip|queue` (skip records `previous_run_active`), and `session_mode` `new|continue` to keep context across firings. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/omnigent-main/docs/AUTOMATIONS.md:37] [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/omnigent-main/docs/AUTOMATIONS.md:63] [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/omnigent-main/docs/AUTOMATIONS.md:65] [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/omnigent-main/docs/AUTOMATIONS.md:68] The retry rule agrees with Open Inspect's "no retry after enqueue" (iteration 3 finding 5): two independent sources.
10. **Approvals and cost as stacked policies.** Policies allow, block or pause-to-ask on every action, with builtins for ask-before-shell, a per-session tool-call cap and a cost budget (`max_cost_usd` hard cap plus `ask_thresholds_usd` soft warnings), stacked server-wide, per-agent and per-session. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/omnigent-main/README.md:736]
11. **Counter-pattern: approvals held in memory are lost on restart.** The server keeps pending approvals in memory, so a restart or dropped host link loses the card until the harness retries (28 to 30 s in the lab). Host disconnects get a 90 s reconnect grace. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/omnigent-main/docs/network-resilience.md:89] [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/omnigent-main/docs/network-resilience.md:18] [INFERENCE: bots already persist needs-you items to disk, which is the stronger design; keep it durable when moving to the cloud]
12. **Git caveat.** GitHub refuses check-run reads to fine-grained PATs, so the PR panel degrades to `checks_supported: false`. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/omnigent-main/docs/git-pull-requests.md:71] [INFERENCE: a bots push/PR leg that must read CI status needs a GitHub App installation token, not a fine-grained PAT]

### TrueForge (MIT)

13. **"Sandbox as tool", not "agent in sandbox".** TrueForge keeps the agent loop and model and MCP credentials in the harness on the server and uses the sandbox only for exec, files and shell; the sandbox is provisioned on demand, so simple runs incur no sandbox cost, and conversation state survives a sandbox crash. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/trueforge-main/docs/sandbox.mdx:14] Daytona is the only provider today. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/trueforge-main/docs/sandbox.mdx:31] [INFERENCE: bots dispatch executor CLIs (Claude Code, Codex), which are agent-in-sandbox by construction; sandbox-as-tool fits only bots whose work needs no repo edits]
14. **Network-scoped secrets.** Each secret names the hosts its value may be sent to; the provider forwards it only there. Rotation and host edits reach existing sandboxes immediately; a newly added secret only applies at the next create. Plain environment variables are stored in plain text and must not hold keys. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/trueforge-main/docs/sandbox.mdx:111] [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/trueforge-main/docs/sandbox.mdx:133] [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/trueforge-main/docs/sandbox.mdx:82] This is the third product (after Codex domain secrets and OpenMA's vault proxy) with host-bound secrets.
15. **Schedules are simple and server-bound.** Hourly minimum, timezone-aware, a fresh session per run, last-five outcome list, run-now and pause; "the server must be running for them to trigger"; owner-scoped in hosted mode. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/trueforge-main/docs/schedules.mdx:29] [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/trueforge-main/docs/schedules.mdx:34] [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/trueforge-main/docs/schedules.mdx:53]
16. **Two tiers.** Local mode is one process on SQLite (explicitly not internet-facing, no login); hosted mode is Postgres plus Redis, multi-replica, via Compose, Helm or Railway. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/trueforge-main/README.md:77]

### Other repos (quick scan)

17. **Durable-workflow references exist but are frameworks, not deploy targets.** Restate's examples include human approvals that suspend execution and an "always-on agents" team with routines, a lobby, a task board and approvals. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/ai-examples-main/README.md:63] [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/ai-examples-main/README.md:129] pydantic-ai ships durable-exec adapters for Temporal, DBOS, Prefect and Hatchet. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/REFERENCE-REPOS.md:17] OpenHuman offers durable workflow graphs with cron, event and manual triggers, approval steps and resume after pause, plus an approval gate. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/openhuman-main/README.md:265] IronClaw: WASM sandbox, endpoint allowlist, Telegram and Slack channels. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/ironclaw-main/README.md:85] OpenHands SDK has a remote agent server over WebSocket for Docker or Kubernetes. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/software-agent-sdk-main/README.md:106] hermes-muse, OpenBot and tinychannels showed approval or channel patterns but no cloud-hosting architecture in the README scan. [INFERENCE: README-level grep only; deeper docs not read]

### Q3 close

18. **Comparison table (all five references).** [INFERENCE: iteration-003 findings 1-14 and findings 1-16 above]

| Axis | Open Inspect | OpenMA | UseAgent | Omnigent | TrueForge |
|---|---|---|---|---|---|
| Control plane store | DO SQLite / single Node + SQLite + Litestream | DO SQLite / Node on SQLite, PG, MySQL | Postgres on one Linux host | Postgres, or SQLite single-instance | SQLite local, PG + Redis hosted |
| Agent placement | agent in sandbox | agent in sandbox, or local via bridge | agent in sandbox | agent on registered host or managed sandbox | agent loop on server, sandbox as tool |
| Sandbox | Modal, Vercel (snapshot); Daytona, E2B, Boat (pause) | CF Containers + 9 adapters | Daytona, Cube, Box | 12+ providers | Daytona only |
| Model / git secrets | clean env, one credential; credential helper | per-exec scoped token; proxy injection | gateway-only, HMAC capability | env forwarding to runner (detail UNKNOWN) | network-scoped, provider-forwarded |
| PRs | control plane opens; App for unattended | `gh` in sandbox, scoped token | GitHub App | provider PR panel | UNKNOWN |
| Triggers | cron, webhook + idempotency, Sentry, GitHub, Slack | integrations webhooks, wakeups | web, Slack, email, API, routines | rrule, trigger templates, reminders, agent-created | hourly-min schedules |
| Retry rule | no retry after enqueue | lease fencing | keyed dedupe | no retry after prompt delivered | UNKNOWN |
| Approvals | PR is the gate | UNKNOWN | one-time capability bound to args | stacked policies; in-memory pending | tool approval |
| Cost | `max_cost_usd` per session | per-tenant daily quota | UNKNOWN | cost-budget policy + soft thresholds | UNKNOWN |
| Recovery | single checkpoint coordinator | 90 s lease, event replay | append-only log, lease reconciler | 90 s reconnect grace | session survives sandbox crash |

19. **Architecture-option matrix for system-skilled-bots.** [INFERENCE: iteration-002 findings on local-machine assumptions, iteration-003 findings 15-20, findings 1-17 above]

| Option | What runs where | Fit for bots today | Main cost | Main risk |
|---|---|---|---|---|
| A. One always-on Linux VM (lift and shift) | daemon, listeners, schedules (systemd `--user`), state root on disk, executors on the VM | Highest: matches UseAgent's single Hetzner host and the SQLite single-instance tiers of four references | one small VM plus model usage | all bots share one host; executor auth via API keys only; no per-task isolation |
| B. Container on a PaaS with a volume (Fly, Render, Railway) | same as A in one image | High, if the state root sits on the volume and Signal is a sidecar | similar to A, scale-to-zero breaks listeners | listeners and schedules need always-on, so no scale-to-zero |
| C. Control plane + managed sandbox per run (Daytona, E2B, Modal) | daemon and state on a host; each bot run in a disposable sandbox with a fresh clone | Medium: needs a push/PR leg, a credential gateway and a sandbox adapter in dispatch | per-run sandbox minutes on top of A | biggest build; secrets plumbing; boot latency |
| D. Hybrid: cloud control plane, local executor (Omnigent hosts, OpenMA bridge) | listeners, schedules, inbox in the cloud; executor runs on the operator's Mac | High for the operator: keeps keychain OAuth and subscriptions | A plus the Mac being on | runs stall when the Mac sleeps; a host-routing protocol is new work |
| E. Serverless (Workers, Lambda) | intake and webhooks only | Low as the main host: long-poll listeners and long executor runs do not fit; usable as an ingress front | near zero at idle | rewrite of daemon model |
| F. Durable workflow engine (Temporal, Restate, DBOS) | run state machine and approvals as durable steps | Low now: bots already has file-based run records, needs-you items and drain; adopting an engine is a rewrite | engine hosting | lock-in and a second state model |

20. **Q3 answer.** The references converge on a thin durable control plane (one host, SQLite or Postgres, append-only run log) that every trigger enters through one idempotent acceptance path, with execution either in a disposable sandbox or on a registered host. For system-skilled-bots the ranked fit is A first (lowest change, matches the iteration-2 lift-and-shift), D as the operator-friendly variant that keeps Mac executor auth, and C as the later isolation upgrade once a push/PR leg and a credential gateway exist; E only as an ingress front, F not now. [INFERENCE: findings 18-19]

## Ruled Out

- OpenMatter and the pydantic-ai `durable_exec` internals were not read past listings; the durable-workflow option (F) is ruled lower on fit, not on a full read.
- A content grep with `--include=*.md` failed under zsh globbing in one scan; it was rerun with quoting.

## Dead Ends

- Serverless as the primary bots host: long-poll listeners and multi-minute executor CLI runs do not fit request-scoped compute (inference from Q2 findings and Omnigent's split of a Cloudflare serverless deploy target from its hosts).

## Edge Cases

- Ambiguous input: none.
- Contradictory evidence: none. Agent placement differs (agent-in-sandbox vs sandbox-as-tool) but these are design choices, not conflicting claims.
- Missing dependencies: UseAgent's in-sandbox push token scoping, Omnigent's runner secret handling and TrueForge's PR flow are UNKNOWN.
- Partial success: OpenMatter and pydantic-ai durable_exec only at listing depth.

## Sources Consulted

- REPOS/useagent-main/README.md, docs/architecture/ARCHITECTURE.md, docs/operations/compose-releases.md
- REPOS/omnigent-main/README.md, docs/AUTOMATIONS.md, deploy/README.md, docs/network-resilience.md, docs/git-pull-requests.md
- REPOS/trueforge-main/docs/sandbox.mdx, docs/schedules.mdx, README.md
- REPOS/ai-examples-main/README.md, REPOS/pydantic-ai-main/pydantic_ai_slim/pydantic_ai/durable_exec/, REPOS/REFERENCE-REPOS.md
- READMEs of hermes-muse, ironclaw, openhuman, OpenBot, tinychannels, software-agent-sdk

## Assessment

- New information ratio: 0.85. Of 20 findings, 14 are fully new and 6 partially new (9 and 14 overlap iteration-3 patterns, 17 is README-level, 18-20 are synthesis): (14 + 0.5 x 6) / 20 = 0.85.
- Questions addressed: Q3, part of Q4 (secrets patterns), part of Q5 (approvals patterns).
- Questions answered: Q3.

## Reflection

- What worked and why: reading each repo's own architecture doc first (UseAgent ARCHITECTURE.md, Omnigent deploy README) gave control plane, recovery and secrets in one pass, because those docs cite their own code.
- What did not work and why: the README-level scan of six secondary repos yields only feature lists; it cannot confirm architecture.
- What I would do differently: for Q4, read UseAgent's gateway token doc and Open Inspect's credential helper side by side to design the bots credential gateway concretely.

## Questions Remaining

- Q1 (open details: Codex sandbox type, Devin PR flow), Q4, Q5.

## Recommended Next Focus

Q4: secrets, credentials, executor CLIs and model access in the cloud. Concretely: (a) executor auth per CLI on Linux (Claude Code, Codex, Gemini, opencode, pi) with API keys versus subscription tokens; (b) a bots credential gateway shape from UseAgent's HMAC capability and OpenMA's per-exec scoping; (c) GitHub App installation tokens for push/PR (finding 12); (d) cost caps from Omnigent policies and Open Inspect `max_cost_usd`; (e) egress allowlists and host-bound secrets. Then Q5.
