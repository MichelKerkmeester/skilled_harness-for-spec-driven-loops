# Scout: cloud agents as a second stage for the loop bots

Read 2026-12-22. No cloud task started, no credential used, bots runtime not run. "Inference" is my reasoning. "Vendor claim" is a vendor's statement I did not test. UNKNOWN means the pages I opened do not say.

Path shorthands: `RT` = `.skilled/skills/system-skilled-bots/runtime/lib`, `HOST` = `specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build`.

## 1. What the delegate code does today

- Two kinds, `claude-cloud` and `codex-cloud` (`RT/definition.ts:199`). Off unless `delegate.enabled: true` (`RT/repo-config.ts:287`). `gateway` and `metered` conflict with it (`.skilled/skills/system-skilled-bots/skilled-bot-creation/references/bot-definition.md:52`).
- The whole run prompt becomes the vendor task (`RT/dispatch.ts:1181`). No size check in `delegate.ts`.
- Claude: `claude --cloud=<task> --output-format json` (`RT/delegate.ts:228`), then poll every 30 s for a local reply file `<session_id>.txt` (`RT/delegate.ts:725`).
- Codex: `codex exec --cloud [--env=<id>] -- <task>`; the parser expects a `/codex/tasks/` URL and status labels. No separate status read (`RT/delegate.ts:749` onward).
- The child gets an allowlisted environment with no GitHub credential (`RT/delegate.ts`, `delegateChildEnv`).
- Recorded: `vendorTaskId`, `vendorUrl`, `vendorBranch`, `vendorState` (`RT/runner.ts:2924`), plus a `pending` pull request (`RT/runner.ts:3360`). A later opened `pull_request` event closes it only when the head branch equals a non-empty `vendorBranch`, same repo, single match (`RT/event-intake.ts:239-278`).
- Delegated runs skip egress enforcement and the stall, stuck and output judges (`RT/runner.ts:2701-2790`).

**Gaps that matter**

1. **Claude start does not work headlessly (measured, not by me).** Live record of 2026-12-21, CLI 2.1.354: "Error: --cloud requires an interactive terminal." Under a pseudo-terminal it printed plain text, no JSON and no `Session ID:` line. The record says a delegated Claude run "would end `started-unknown` every time" (`HOST/decision-record.md:57-85`).
2. **Claude completion cannot arrive (inference).** A Stop hook in a cloud VM cannot write to a local temp folder, so even a good start would end `timeout`.
3. **Codex is not verified live** (`HOST/decision-record.md:57-85`). Local `codex-cli 0.177.4` lists `--cloud` and `--env` under `codex exec --help` and rejects `codex cloud`. The official CLI reference I read (first 100k of 110k characters) shows neither flag: https://learn.chatgpt.com/docs/cli/reference. Output shape: UNKNOWN.
4. **No branch fallback.** `delegateBranch` is declared (`RT/dispatch.ts:245`) and passed (`RT/runner.ts:2840`) but `dispatchDelegate` never reads it. With no vendor-printed branch, no PR can match.

## 2. Vendors

### 2.1 Claude Code cloud scheduled tasks (routines)

Research preview. Docs: https://code.claude.com/docs/en/routines, https://platform.claude.com/docs/en/api/claude-code/routines-fire

- **Start:** schedule (no more than hourly), GitHub events, or `POST /v1/claude_code/routines/{routine_id}/fire` with a per-routine bearer token made in the web UI. Input is a saved prompt plus optional `text`: "Maximum 65,536 characters." "There is no idempotency key."
- **Read back:** the fire call returns only session ID and URL and "does not stream session output or wait". The token "grants no read access". Run history (web, `/schedule`) says how the session ended, "not whether Claude completed the work". Completion webhook or status API: none documented. Practical signal is the branch or PR.
- **Repo and environment:** repos cloned per run from the default branch; an environment sets network level (None, Limited, Full), variables, network secrets, setup script.
- **Limits and billing:** "30 per hour" per task for fires, "100 per hour" per account; scheduled runs 100 per hour. Draws subscription usage; overage only with usage credits.
- **Git:** pushes to `claude/` branches "unless your prompt directs it" elsewhere. "Commits and pull requests carry your GitHub user." Protected branches: only your branch rules stop it, and a rule your access can bypass does not block. CI on these commits: UNKNOWN. Tasks are per individual account; the API token holder can fire.
- **Questions mid-run:** auto mode; repeated blocks raise a prompt that "waits until someone answers it" in the web session.

### 2.2 Claude cloud sessions (what `claude-cloud` uses)

Docs: https://code.claude.com/docs/en/claude-code-on-the-web, https://code.claude.com/docs/en/cloud-environments

- **Start:** web, apps, `claude --cloud "task"` (see gap 1). `claude -p "msg" --cloud <session-id>` sends a follow-up without a terminal and returns `{ok, session_id, url}` with `--output-format json`; that documents sending, not creating.
- **Read back:** session URL, `claude --teleport`, branch, PR. Status API or webhook: UNKNOWN.
- **Repo:** clones the GitHub remote at the current branch, so unpushed commits are absent (it falls back to another commit or the default branch).
- **Loaded:** `CLAUDE.md`, `.claude/rules/`, `.claude/skills/`, agents, commands; `.claude/settings.json` hooks and deny/ask rules for single-repo sessions, not allow rules. User `~/.claude` is not. `AGENTS.md`: UNKNOWN from these pages.
- **Limits:** 4 vCPUs, 16 GB RAM, 30 GB disk; setup script cached only under about five minutes; idle VMs pause and can be reclaimed. Shares plan rate limits; "no separate charge for the cloud VM". Maximum run time and concurrency number: UNKNOWN.
- **Git:** the proxy rejects branch deletion and tag pushes; "It doesn't limit which branches a push can update."
- **Questions:** answer later in the session, until the environment expires.
- **Also:** PR auto-fix reacts to CI failures and review comments, and replies under your username.

### 2.3 Claude Code GitHub Action

Docs: https://code.claude.com/docs/en/github-actions, https://raw.githubusercontent.com/anthropics/claude-code-action/main/docs/security.md

- **Start:** `@claude` comment, issue, any workflow event, cron; input is `prompt` plus `claude_args`. Size limit: UNKNOWN.
- **Read back:** Actions run state and an updated comment.
- **Environment:** your runner and Actions secrets; `CLAUDE.md` and, after checkout, repo skills. Network policy: the runner's (inference).
- **Limits and billing:** Actions minutes plus API tokens, or subscription via `CLAUDE_CODE_OAUTH_TOKEN`; `--max-turns` and workflow timeouts.
- **Git:** write access required; bots rejected unless in `allowed_bots`. "By default, commits made by Claude are unsigned." "Claude does not create pull requests automatically." CI runs on its commits with the app token, not with `GITHUB_TOKEN`. Keep branch protection (vendor advice).
- **Questions:** reply with another `@claude` comment (inference; no mid-run pause documented).

### 2.4 GitHub Copilot cloud agent and Agent tasks API

Docs: https://docs.github.com/en/rest/agent-tasks/agent-tasks (public preview)

- **Start:** `POST /agents/repos/{owner}/{repo}/tasks` (`prompt`, `model`, `custom_agent`, `create_pull_request`, `base_ref`, `head_ref`); issue assignment; `@copilot` on a PR. Prompt limit: UNKNOWN. API start needs Copilot Business or Enterprise, with a user or fine-grained token; installation tokens are not supported.
- **Read back:** the best of the set. Pollable states `queued, in_progress, completed, failed, idle, waiting_for_user, timed_out, cancelled`, with PR or branch artifacts, usage and error.
- **Environment:** `copilot-setup-steps.yml` job on the default branch; separate "Agents" secrets, not Actions secrets; firewall on by default. Skills and custom agents supported; `.claude/skills` is listed as a skill location (https://docs.github.com/en/copilot/reference/customization-cheat-sheet, search snippet only) but whether this agent reads it is not stated. `AGENTS.md` behaviour: UNKNOWN. https://docs.github.com/en/copilot/how-tos/use-copilot-agents/cloud-agent/customize-the-agent-environment, https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/configure-secrets-and-variables
- **Limits and billing:** "maximum execution time of 59 minutes"; one branch and one PR per task; AI credits plus compute minutes. Concurrency: UNKNOWN. https://docs.github.com/en/copilot/concepts/agents/cloud-agent/about-cloud-agent
- **Git:** commits authored by Copilot, signed, assigner as co-author; branch protections apply (admins can grant bypass); "workflows are not triggered until" review and a writer approves; requester cannot approve the PR; only writers can trigger. https://docs.github.com/en/copilot/concepts/agents/cloud-agent/risks-and-mitigations
- **Questions:** `waiting_for_user` state; steer in the session or comment on the PR (not the issue). An API reply endpoint is not listed. https://docs.github.com/en/copilot/how-tos/use-copilot-agents/cloud-agent/use-cloud-agent-on-github

### 2.5 OpenAI Codex cloud

Docs: https://learn.chatgpt.com/docs/cloud, https://learn.chatgpt.com/docs/environments/cloud-environments, https://learn.chatgpt.com/docs/third-party/github

- **Start:** web, desktop, mobile; `codex exec --cloud` (local help; third-party reports of 0.175.0 removing `codex cloud`: https://vibecoding.app/blog/codex-cli-0-175-codex-exec-cloud, seen in search results only). A public task API: none found. GitHub `@codex review` is documented for review; the page does not say a comment starts a general task. Input limit: UNKNOWN.
- **Read back:** the chat. Scriptable status: UNKNOWN. Webhook: UNKNOWN.
- **Environment:** published environment with install script; network secrets substituted by proxy; internet full or restricted (default not stated). Repo skills available. Review reads `AGENTS.md`; for cloud tasks not stated.
- **Limits and billing:** plan usage (five-hour windows, credits), VM state "recoverable for up to seven days". Run time and concurrency: UNKNOWN. https://developers.openai.com/codex/pricing (search snippet only)
- **Git:** a person opens the PR "when you're ready"; reviews post as `chatgpt-codex-connector`. Task commit author, CI, protected branches, who may trigger: UNKNOWN.
- **Questions:** follow-up in the same chat.

### 2.6 Cursor cloud agents

cursor.com redirected (308) to docs.grok.com: https://docs.grok.com/build/agents-window/cloud-agent and .../cloud-agent/api/endpoints (pages read only in part).

- **Start:** REST API with `prompt.text` (text limit not stated; 5 images of 15 MB), `@cursor` GitHub comment, Slack and others.
- **Read back:** pollable run states `CREATING, RUNNING, ... FINISHED, ERROR, CANCELLED, EXPIRED`, result and pushed branches; stream. v1 "Webhooks are coming soon".
- **Environment:** `.cursor/environment.json`, dashboard secrets, up to 50 `envVars`, outbound domain limits; `.cursor/hooks.json` runs. `AGENTS.md` and skills: UNKNOWN.
- **Git and limits:** `cursor/...` branch by default, `workOnCurrentBranch` pushes to the starting ref, `autoCreatePR`. PR credit goes to the message sender; commit author, protected branches, CI: UNKNOWN. Spend limit required; run time limit: UNKNOWN.
- **Questions:** follow-up run or `steer`; one active run per agent.

### 2.7 Jules (Google)

https://jules.google/docs/api/reference/sessions, https://jules.google/docs/usage-limits/

`/v1alpha/sessions` with API key; states include `AWAITING_USER_FEEDBACK`; `:sendMessage` and `:approvePlan`; output carries the PR. Daily/concurrent tasks 15/3, 100/15, 300/60 by plan. Prompt limit, environment, authorship: UNKNOWN (not read).

## 3. Judgement (all inference)

**When cloud is worth it:** the task is self-contained, long or parallel, needs nothing from the laptop (local services, unpushed work, local skills, gateway spend caps), and "a PR appeared" is an acceptable result. It is not worth it where the bot needs a verdict, a quick answer, its own egress list, cost record or stall judges.

| Bot | Stage that gains | Stays local | Reason |
|---|---|---|---|
| Ticket to PR | Implement, for large well-specified tickets | Intake, spec and plan, gate, final verify | The gate decides what leaves; the PR is the natural handover |
| CI and bug fixer | Later: a fix that needs a clean machine or many in parallel | Triage, log reading, reproduce | Ticket and logs may be hostile input; a cloud push uses your identity |
| Review and fix rotation | Optional extra reviewer (`@codex review`, hosted review) | The rotation, verdict and fix loop | The loop needs machine-readable findings it controls |
| Upkeep | Unattended jobs when the laptop is off | Short checks, anything using local state | Local cron already exists (`RT/cron-translator.ts`); hourly-minimum routines add a second scheduler |

Skills caveat: a cloud clone sees committed `.claude/` content only. Whether this repo's mirrors and hooks behave there is UNKNOWN; repo hooks such as write gates would run unattended and need a test.

**What the handover needs:** a pushed base branch; a self-contained task under 65,536 characters (goal, acceptance checks, forbidden paths, test command, "open a draft PR", "if blocked, write the question in the PR"); a branch name the bot chooses; a ready environment; branch protection the user cannot bypass; a deadline after which the run is reported stale; a local review of the PR before anyone merges.

**Already covered:** opt-in switch, scrubbed child environment, run record fields, `pending` PR, branch-match intake, bounded wait, honest `started-unknown`.

**Missing:** a headless start that works; a completion signal that is not a local file; a bot-chosen branch; a size check; fire-and-forget (do not hold the lease while the cloud works); stale-pending expiry (I saw none in the delegate or intake code; not searched exhaustively); a way to surface a mid-run question (no vendor path here gives one for Claude or Codex); spend visibility.

## 4. Smallest second-stage step

Add one transport: the routine `/fire` call, for ticket-to-PR's implement stage only.

1. The operator creates one routine (repo, environment, saved prompt: "do the task in the fire text, push exactly to the branch it names, open a draft PR").
2. The bot chooses `claude/bot-<runid>`, pushes nothing new itself, sends `text` with the task and branch, and stores session ID, URL and that branch as `vendorBranch`.
3. The run ends at once as "handed off, pull request pending". No retry on an unclear response, because a repeat creates a second session.
4. The existing intake closes it on `pull_request` opened; a review bot then treats that PR like any other. No PR by the deadline means a needs-you item with the session URL.

The spike harness already has a `routine` vendor against fakes (`HOST/001-vendor-sandbox-spike/implementation-summary.md:61`); it has not run live. Before any code: one operator-run live fire to prove branch obedience, draft PR creation, CI triggering and hook behaviour. Costs: the token is a new secret to store, the API is experimental, and the PR is authored as you, so you likely cannot approve it yourself on a repo requiring approval (inference). If that is unacceptable, the Copilot tasks API is the alternative: real states and a separate author, at the price of a Business or Enterprise plan and weaker reuse of `.claude/` content.
