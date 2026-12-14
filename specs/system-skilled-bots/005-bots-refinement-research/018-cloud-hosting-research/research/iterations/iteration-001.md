# Iteration 1: Q1, what the hosted agent products actually do

## Focus

Q1: verify what the operator's term "Claude duet" refers to, then establish the architecture of the hosted agent products: sandbox type, repo checkout, git push and PR flow, secrets and environment setup, triggers (chat, Slack, issues, schedule, phone) and approvals. Products covered: Claude Duet, Claude Code cloud sessions, Claude Code cloud scheduled tasks (formerly routines), Claude auto-fix for PRs, OpenAI Codex cloud, GitHub Copilot cloud agent, Cursor cloud agents, Devin.

Interpretation chosen: "Claude duet" was first checked as a literal product name before treating it as a mishearing. It is a real product (finding 1), so both readings are kept: Duet is the proactive, phone-first agent pattern, and Claude Code cloud plus scheduled tasks is the code-execution pattern. Which one the operator meant stays an open question for the operator (see Questions Remaining).

## Actions Taken

1. WebSearch for `"Claude" "duet" Anthropic`, then WebFetch of the official Claude Duet article.
2. WebFetch of the Claude Code cloud docs: cloud sessions, scheduled tasks (routines), cloud environments.
3. WebFetch of Codex cloud docs (followed a 308 redirect from developers.openai.com to learn.chatgpt.com).
4. WebFetch of two GitHub Copilot agent docs (concepts page, GitHub Actions environment page).
5. WebFetch of Cursor cloud agent docs (followed a 308 redirect from cursor.com to docs.grok.com) and two Devin docs pages.

## Findings

1. **"Claude Duet" is a real Anthropic product, and it is not a coding agent.** The official page describes "a new app where Claude works as a proactive agent" for professionals and small business owners. It runs in "a virtual machine with its own browser", so "it doesn't require your laptop or phone to be on". It ships as a standalone iOS and Android app and on claude.ai, separate from the main Claude app. It sends a morning brief, checks connected accounts periodically and "messages you only when something needs your attention". The user talks to it by text or voice in one ongoing thread. It reaches 6,000+ marketplace connectors (Gmail, Slack, Stripe, HubSpot and more). It is "built to check with you before important actions, like sending an email or making a purchase", but does not always ask during scheduled tasks. Some actions are blocked even with approval, such as moving money. The user can watch its browser and take over. [SOURCE: https://claude.com/en/resources/articles/claude-duet] Press coverage confirms an October 2026 research-preview launch on Opus 5.5 that checks accounts "every few hours". [SOURCE: https://siliconangle.com/2026/10/22/anthropic-introduces-claude-duet-a-proactive-ai-agent-for-professionals/]

2. **Contradiction about Duet's availability, resolved in favour of the official page.** Search-result coverage says the preview is waitlisted for US Pro and Max users. The official page now says it "is now available on Pro, Max, Ultra, and Team plans in supported countries" with no waitlist (not in the EEA, the UK or Switzerland), and carries a December 10 update saying it left research preview. The official page is newer and better supported. [SOURCE: https://claude.com/en/resources/articles/claude-duet] [SOURCE: https://siliconangle.com/2026/10/22/anthropic-introduces-claude-duet-a-proactive-ai-agent-for-professionals/]

3. **Claude Code cloud sessions run on a VM that Anthropic manages, or on an organization's self-hosted environment.** "The session keeps running after you close your laptop, and you can check on it or steer it from any device." Usage counts toward plan limits and "there's no separate charge for the cloud VM". Sessions start from the web, the mobile app's Code tab, the Desktop app, or `claude --cloud "<task>"` in a terminal. [SOURCE: https://code.claude.com/docs/en/claude-code-on-the-web]

4. **Claude cloud keeps GitHub credentials outside the sandbox.** GitHub access comes from the Claude GitHub App or from `/web-setup`, which sends the local `gh` token to the account. "In Anthropic-hosted environments, your GitHub credentials stay encrypted on Anthropic's servers and never enter a session's VM. GitHub operations from the VM go through the GitHub proxy, which attaches the credential on the server side." [SOURCE: https://code.claude.com/docs/en/claude-code-on-the-web] Other API keys work the same way as "network secrets": "The key is stored outside the session's VM, and Anthropic's agent proxy adds it to requests for the hosts you list". Plain environment variables are readable by "Anyone who uses the environment". The setup script runs before the agent proxy connects, so it never receives secrets, and its result is cached. [SOURCE: https://code.claude.com/docs/en/cloud-environments]

5. **Claude cloud session lifecycle: pause, restore, reclaim.** "After a few minutes without activity, a session's VM pauses with its files saved. Your next message restores the same VM." If the paused VM is reclaimed, reopening the session provisions a fresh VM. Network access has levels; the Default environment is "Limited", reaching package registries and an allowlist. [SOURCE: https://code.claude.com/docs/en/cloud-environments]

6. **How work moves between local and cloud in Claude Code.** `--cloud` clones "your current directory's GitHub remote at your current branch, so push first". It can instead upload a git bundle of history plus uncommitted tracked changes, capped at 100 MB. Handoff from CLI to cloud is one-way: `--teleport` pulls a cloud session into the terminal, but an existing terminal session cannot be pushed to the cloud. `claude -p "<msg>" --cloud <session-id>` queues a message into a running session for steering or CI, and returns `{ok, session_id, url}` as JSON. Remote Control is the separate feature for steering a *local* session from a phone. [SOURCE: https://code.claude.com/docs/en/claude-code-on-the-web]

7. **Claude Code cloud scheduled tasks (formerly "routines") are the closest Anthropic analog to system-skilled-bots.** A task is "a saved Claude Code configuration: a prompt, one or more repositories, and a set of connectors". Triggers are a schedule (presets or cron in UTC, or one-off), an API trigger ("an HTTP POST to the task's own endpoint with a bearer token"), and GitHub events such as `pull_request.opened`. Each repository "is cloned at the start of a run. Claude creates `claude/`-prefixed branches for its changes". Branch protection or rulesets are the push control. Tasks "belong to your individual claude.ai account. They are not shared with teammates". Each way of starting a run has an hourly limit. They can be created conversationally with `/schedule`, and they are still a research preview. [SOURCE: https://code.claude.com/docs/en/routines]

8. **Claude auto-fix is event-driven PR babysitting.** With the GitHub App installed, Claude "receives GitHub events for the PR including new review comments and CI check failures". It pushes clear fixes and "asks you before acting" on ambiguous ones. "GitHub does not emit a webhook when the base branch advances and creates a merge conflict", so auto-fix cannot react to conflicts on its own. Replies post under the user's GitHub identity with a Claude Code label. [SOURCE: https://code.claude.com/docs/en/claude-code-on-the-web]

9. **OpenAI Codex cloud uses one workspace per task, with environments and domain-bound secrets.** "Each task has its own workspace and can keep working while your computer is asleep." Environments have an install script and a start skill that Codex can generate by inspecting the repo. A published environment is reused across tasks. Internet access is set per environment: all public internet, package-manager domains, or added domains. "Saving an HTTP secret also allows access to its domains." Documented triggers are web, desktop, mobile and Slack. The user commits or opens a PR "when you're ready". The sandbox type (container or VM) and the push mechanics are UNKNOWN from the fetched page. [SOURCE: https://learn.chatgpt.com/docs/cloud]

10. **GitHub Copilot cloud agent offers three execution environments and one PR per task.** The options are a cloud sandbox, a GitHub Actions runner, or a remote custom environment. "Each Copilot session that runs on GitHub Actions has a maximum execution time of 59 minutes." Copilot "can only work on one branch at a time and can open one pull request per task". Rulesets can block it. Entry points include GitHub Mobile, IDEs, Copilot CLI, the Agents tab, Teams and Slack. "Automations let you define a task once and have Copilot run it on a schedule or in response to repository events." Copilot CLI remote control keeps running on "your original local machine, which must stay online". [SOURCE: https://docs.github.com/en/copilot/concepts/agents/coding-agent/about-coding-agent] Setup lives in `.github/workflows/copilot-setup-steps.yml`, which must hold a single `copilot-setup-steps` job and only runs from the default branch. Runners are limited to Ubuntu x64 or Windows 64-bit, and ephemeral single-use self-hosted runners are recommended. "The firewall is not compatible with self-hosted runners." [SOURCE: https://docs.github.com/en/copilot/how-tos/use-copilot-agents/coding-agent/customize-the-agent-environment] Branch naming, Actions-approval rules on Copilot PRs, and the secrets page were not fetched: UNKNOWN this iteration.

11. **Cursor cloud agents (formerly background agents) run in isolated VMs with snapshot or Dockerfile environments.** Agents "run in isolated VMs in the cloud with full development environments". They clone from GitHub, GitLab, Azure DevOps or Bitbucket Cloud, work on their own branch, push, and open PRs in each repo they change. Environments come from agent-led setup, a saved snapshot, or a Dockerfile in `.cursor/environment.json`. Secrets are workspace- or team-scoped and "injected when an agent starts", and "Agents already running won't pick up new secrets". Triggers are web, desktop, iOS, Android PWA, Slack, Linear, GitHub or Bitbucket comments (`@cursor`), and an API. Hooks from `.cursor/hooks.json` (such as `beforeShellExecution`) run in the cloud. [SOURCE: https://docs.grok.com/build/agents-window/cloud-agent]

12. **Devin boots every session from a fresh copy of a VM snapshot.** The environment is "a Linux-based virtual machine with your repositories cloned, tools installed, dependencies resolved", with Windows and macOS snapshots as options. A snapshot is "a frozen, bootable image that every session starts from", and "Session changes don't persist back to the snapshot". Config is in declarative YAML "blueprints". Secrets are encrypted and "injected as environment variables during builds and sessions". SCM access comes through connections (GitHub, GitLab, Bitbucket, Azure DevOps). [SOURCE: https://docs.devin.ai/onboard-devin/repo-setup] Triggers are the web app, Slack, Teams, the API, and Devin for Terminal `/handoff` to the cloud. The PR mechanics, scheduling and the approval model are UNKNOWN from the fetched pages. [SOURCE: https://docs.devin.ai/get-started/devin-intro]

13. **The products converge on one architecture.** [INFERENCE: based on findings 3-12] Its parts:
   - (a) one ephemeral VM or sandbox per task, booted from a cached setup script or snapshot (Claude, Codex, Cursor, Devin, Copilot setup steps);
   - (b) the repo cloned fresh per run;
   - (c) the agent pushes to its own branch (`claude/` for Claude), and the PR is the primary approval gate, with branch protection and rulesets as the hard limit;
   - (d) triggers multiplexed onto one session primitive: chat, mobile, Slack or Teams, issue and PR events, API POST, cron;
   - (e) egress governed by a domain allowlist.

   Secrets follow one of two models: proxy-attached, where the secret never enters the sandbox (Claude network secrets and the GitHub proxy, and Codex domain-bound HTTP secrets as far as documented), or env-injected at session start (Devin, Cursor). Per-command approval is rare in hosted mode. Approval sits at the PR, plus "ask on ambiguity" (Claude auto-fix) or "ask before important actions" (Duet).

14. **Two products need the local machine online, and the rest do not.** Claude Remote Control and Copilot CLI remote control steer a session that keeps running on the local machine, which "must stay online". Every other surface above runs with the laptop off. [SOURCE: https://docs.github.com/en/copilot/concepts/agents/coding-agent/about-coding-agent] [SOURCE: https://code.claude.com/docs/en/claude-code-on-the-web] This is the same local-versus-hosted split system-skilled-bots faces today. [INFERENCE: prior packet 004/002 scoped bots as a local, file-based tool, per the strategy Known Context, specs/system-skilled-bots/005-bots-refinement-research/018-cloud-hosting-research/research/deep-research-strategy.md:398]

## Ruled Out

- Treating "Claude duet" as a mishearing only: it is a real product (finding 1). The mishearing reading (Claude Code cloud or scheduled tasks) is kept as the code-execution analog, not discarded.
- Relying on the old developers.openai.com and cursor.com doc URLs: both now 308-redirect elsewhere.

## Dead Ends

- The Devin intro page does not cover PR flow, schedules or approvals; next time go straight to integration or API subpages.

## Edge Cases

- Ambiguous input: "Claude duet" could mean the Duet app or Claude Code cloud. Both are documented, and the operator's intent stays an open question.
- Contradictory evidence: Duet availability (waitlist in press, general availability on the official page); resolved toward the official page (finding 2).
- Missing dependencies: the Cursor docs URL redirects to docs.grok.com, and the page is branded "Grok Build" while still referencing `.cursor/` and `@cursor`. Whether Cursor was rebranded or acquired is UNVERIFIED, so it is recorded as observed page content only. The Codex sandbox type and the Devin PR, schedule and approval details are UNKNOWN.
- Partial success: all fetches succeeded. Some product facets were not on the fetched pages, and those are marked UNKNOWN.

## Sources Consulted

- https://claude.com/en/resources/articles/claude-duet
- https://siliconangle.com/2026/10/22/anthropic-introduces-claude-duet-a-proactive-ai-agent-for-professionals/
- https://code.claude.com/docs/en/claude-code-on-the-web
- https://code.claude.com/docs/en/routines
- https://code.claude.com/docs/en/cloud-environments
- https://learn.chatgpt.com/docs/cloud
- https://docs.github.com/en/copilot/concepts/agents/coding-agent/about-coding-agent
- https://docs.github.com/en/copilot/how-tos/use-copilot-agents/coding-agent/customize-the-agent-environment
- https://docs.grok.com/build/agents-window/cloud-agent
- https://docs.devin.ai/get-started/devin-intro
- https://docs.devin.ai/onboard-devin/repo-setup
- specs/system-skilled-bots/005-bots-refinement-research/018-cloud-hosting-research/research/deep-research-strategy.md:398

## Assessment

- New information ratio: 0.93 (13 fully new findings, 1 partially new: finding 14 restates the prior packet's local scoping)
- Questions addressed: Q1
- Questions answered: Q1. The architecture is established for all products, with named UNKNOWNs: Codex sandbox type, Copilot branch naming and secrets, and Devin PR, schedule and approvals.

## Reflection

- What worked and why: going to official docs pages per product, and following redirects, gave quotable facts. Grepping the large persisted Claude docs pages for specific terms kept the extraction cheap.
- What did not work and why: Devin's intro page is marketing-level, so the architecture facts needed the repo-setup page. Copilot's concepts page leaves branch naming and secrets to subpages.
- What I would do differently: fetch secrets and integration subpages directly for Copilot and Devin.

## Questions Answered

- Q1 (with the UNKNOWNs listed in Assessment).

## Questions Remaining

- Q2-Q5 untouched.
- For the operator: did "Claude duet" mean the Duet app (proactive, phone-first, VM with browser) or Claude Code cloud and scheduled tasks? Both shape the design: Duet for the approvals and inbox UX, scheduled tasks for bots, schedules and listeners.
- Small Q1 gaps: Codex sandbox type; Copilot `copilot/` branch naming and the Agents secrets page; Devin PR flow, schedules and approvals; Claude self-hosted environments (the runner model).

## Recommended Next Focus

Q2: map which parts of `.skilled/skills/system-skilled-bots/` (daemon, schedules, listeners, tunnel, intake, inbox, drain, executor dispatch, state root) assume a local machine. Compare each against the per-task-VM, PR-gate and trigger-multiplex pattern in finding 13. Also note Claude self-hosted environments (`ccpool_` runners) as a candidate "bring your own runner" route for Q3.
