# Iteration 9: Close the Q1 gaps, then challenge the ranking with effort and risk

## Focus

This iteration had two parts, set by the orchestrator.

- **A) Gap pass.** Close the last Q1 gaps: the Copilot coding agent secrets page and branch prefix, Devin's PR flow and automations, and opencode and pi headless auth.
- **B) Adversarial pass.** Try to refute the emerging ranking: one always-on Linux host, then a hybrid cloud control plane with the Mac as executor, then a per-run sandbox. Test it against four counter-cases: hosted products as the executors, GitHub Actions as scheduler and runner, a Mac mini at home on the existing tunnel, and serverless ingress. Then estimate effort and risk per component from the bots runtime file sizes, as input to iteration 10.

## Actions Taken

1. Fetched the Copilot "customize the agent environment" and "about coding agent" pages, then searched for the Copilot secrets page.
2. Fetched Devin's GitHub integration page and its automations page.
3. Grepped `cli-opencode`, `cli-pi`, their `cli-reference.md` files and `.pi/custom-providers.md` for how each executor stores credentials.
4. Fetched the Claude Code scheduled tasks page and the GitHub Actions events page (the `schedule` section).
5. Took line counts of `system-skilled-bots/runtime/lib/*.ts` and read the anchor lines for each component the recommendation would touch.

## Findings

### A) Q1 gaps

1. **Copilot secrets: a dedicated Agents category.** Copilot cloud agent has its own Agents secrets and variables, next to the Actions, Codespaces and Dependabot types. Only the Agents category reaches the agent. Setting them needs an organization owner at org level and a repository admin at repo level. Values for MCP servers must carry a `COPILOT_MCP_` prefix. Secret values are masked in session logs. Org-level sharing across repositories was added on 2026-05-08. [SOURCE: https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/configure-secrets-and-variables] [SOURCE: https://github.blog/changelog/2026-05-08-more-flexible-secrets-and-variables-for-copilot-cloud-agent] The environment page adds that "Copilot will be given its own token for its operations". [SOURCE: https://docs.github.com/en/copilot/how-tos/use-copilot-agents/coding-agent/customize-the-agent-environment]
2. **Copilot branch prefix: still UNKNOWN, now bounded.** None of the three Copilot pages fetched names a branch prefix. What they do state:
   - Copilot works on one branch at a time and opens one PR per task.
   - A ruleset or branch protection can stop it from creating or updating PRs, and admins can configure a ruleset bypass for Copilot.

   [SOURCE: https://docs.github.com/en/copilot/concepts/agents/coding-agent/about-coding-agent] The prefix is a naming detail. It changes nothing in the architecture, so Q1 can close without it.
3. **Devin's PR flow.** Devin's access comes from the organization's GitHub App installation, which needs read and write on `contents` and `pull requests`, not from the user's own permissions. An admin chooses who PRs are opened as: Devin, User, or User only. Under User only, "automations and service users still fall back to Devin". Devin can merge, and the docs recommend branch protection with required checks as the gate. No human approval step is required before a PR is opened or merged. [SOURCE: https://docs.devin.ai/integrations/gh]
4. **Devin automations.**
   - **Triggers:** Slack, Teams, GitHub, GitLab, Linear, Jira, Pylon, Incident.io, PagerDuty, cron or one-time schedules, and per-automation HTTPS webhooks.
   - **Gating:** an optional Preflight check filters events, but **Run now** bypasses it.
   - **Limits:** a per-session spend or ACU cap, and a default rate limit of 50 runs an hour.

   [SOURCE: https://docs.devin.ai/product-guides/automations] With iteration 1, Devin now fits the common shape: the GitHub App as author, the PR as the gate and a per-run cost cap.
5. **opencode headless auth works with keys and files.** Credentials are added with `opencode auth login <provider>` and stored in `~/.local/share/opencode/auth.json`. Provider keys can also be exported, for example `OPENSCALE_API_KEY` or `MINIMAX_API_KEY`. [SOURCE: .skilled/skills/system-cli-orchestration/cli-opencode/SKILL.md:98] [SOURCE: .skilled/skills/system-cli-orchestration/cli-opencode/references/cli-reference.md:181] [SOURCE: .pi/custom-providers.md:96] The repo's default OpenScale route imports a key from the macOS Keychain, so on Linux it needs an exported key or an `auth.json` copy (inferred from cli-reference.md:206).
6. **pi headless auth breaks on Linux as configured.** The repo's custom providers use pi's `!command` form, `!security find-generic-password ...`, which is a macOS Keychain call. [SOURCE: .pi/custom-providers.md:72] The portable routes are:
   - `${ENV_VAR}`, which works;
   - `pi /login`, which stores the key in `~/.pi/agent/auth.json` under the agent directory, so a different `PI_CODING_AGENT_DIR` or `HOME` cannot see it;
   - and never `{env:VAR}`, which pi sends as a literal key and gets a 401. [SOURCE: .pi/custom-providers.md:81] [SOURCE: .pi/custom-providers.md:86] [SOURCE: .pi/custom-providers.md:94]

   `pi auth check` is not a credential test [SOURCE: .pi/custom-providers.md:111], and pi's exit code is not an auth signal [SOURCE: .skilled/skills/system-cli-orchestration/cli-pi/SKILL.md:85]. A cloud host's health probe must therefore make a real round trip and read the output text.
7. **Claude cloud scheduled tasks, details for the counter-case:**
   - They run "autonomously as full Claude Code cloud sessions" and push to `claude/`-prefixed branches unless the prompt says otherwise.
   - They belong to one claude.ai account, are not shared, and act as that user.
   - Limits are 100 scheduled runs an hour per account and 30 manual or API fires an hour per task.
   - They start in auto mode. A blocked action or an ask rule leaves a permission prompt waiting in the run's web session.
   - If GitHub is disconnected, runs are skipped for up to 72 hours and then the task turns off.
   - Tasks can be routed to an organization's self-hosted environment.

   [SOURCE: https://code.claude.com/docs/en/routines] The fetched page opened with a block of agent-directed "use this search API" text, recorded here as page content and not followed.

### B) Adversarial challenge

8. **Counter-case 1: use the hosted products as the executors. This weakens the plan, it does not refute it.** A bot whose output is a PR fits Claude scheduled tasks, Codex cloud, Copilot and Devin well, with no hosting work, and they can run while the laptop is closed (finding 7). The mismatches for bots as a whole:
   - **Approvals:** answers wait in a web session or a PR review, not in bots' per-item chat approvals with expiry. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-approval.ts:5]
   - **Ownership:** each task is per account, and per-user automation is fragmented across four vendors.
   - **Executor routes:** the bots executor routes for opencode, pi, Vibe and DeepSeek have no equivalent in these products.
   - **Bots' own surfaces:** needs-you, inbox, chain and memory are bots' own (inferred).

   Verdict (inferred): add "Phase 0: route PR-producing bots to a hosted scheduled task" as a zero-code option. It is no reason to drop the self-hosted path for messaging, triage and multi-executor bots.
9. **Counter-case 2: GitHub Actions as scheduler and runner. Ruled out as the host.** The `schedule` event can be delayed under load, and "some queued jobs may be dropped". The minimum interval is 5 minutes, it runs only on the default branch, and it is disabled after 60 days without activity in a public repository. [SOURCE: https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows] Bots also need two things Actions cannot provide:
   - a persistent state root of requests, leases, needs-you items, approvals and secrets [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/state-root.ts:5];
   - long-lived Telegram long-poll and Slack Socket Mode listeners.

   A cron job cannot hold either (inferred).
10. **Counter-case 3: a Mac mini at home on the existing tunnel. This is the strongest challenge, and it changes the Phase 1 ranking.** Every macOS-specific piece stays as it is:
    - the launchd plists [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/plist-render.ts:1];
    - `osascript` desktop delivery [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/delivery.ts:269];
    - Keychain executor auth [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:157];
    - pi's `!security` keys [SOURCE: .pi/custom-providers.md:72];
    - and `cloudflared` for WhatsApp and intake.

    Executor auth, which iteration 2 called the hardest adapter, simply does not arise. Effort is about zero code (inferred). Costs: a one-off hardware purchase (price UNKNOWN, not fetched), home power and uplink as single points of failure, physical security, and the subscription-on-a-server terms question from iteration 5, which applies the same way. Contradiction recorded: the Linux VM wins on monthly cost and reliability, the Mac mini on effort. Iteration 10 should rank them as two variants of Phase 1, not one above the other.
11. **Counter-case 4: serverless ingress. Weakened to optional.** Only WhatsApp and intake need ingress, and intake binds loopback on port 47800. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/event-intake.ts:44] [SOURCE: .skilled/skills/system-skilled-bots/ARCHITECTURE.md:686] A serverless front adds one thing: buffering webhooks while the host is down. That matters only once uptime matters more than simplicity (inferred).
12. **Effort per component (inferred estimates, grounded in file sizes).** The bots runtime has 68 lib files and 38,168 lines.

    | Component | Grounding | Estimate |
    |---|---|---|
    | (a) Linux lift-and-shift | The systemd seams already exist [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/installer.ts:487]. Needed: a chat-only replacement for desktop delivery in `delivery.ts` (501 lines), env-form executor keys in place of the Keychain reads in `executor-audit.ts` (2,138 lines, Keychain paths at 157, 190 and 236), and the pi `${VAR}` swap. | 1 to 3 days, under about 200 lines |
    | (b) Push and PR leg | No `git push` or `gh pr` exists anywhere in `runtime/lib` (grep, zero hits). `isolation.ts` (737 lines) only creates the branch through sk-git [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/isolation.ts:47]. Needed: GitHub App token minting, a credential helper, PR creation, and tests. | 3 to 5 days, about 300 to 500 lines |
    | (c) Approval hardening | `argsDigest`, a one-time nonce, and re-pinning skill digests on re-approval, across `approval.ts` (173), `channel-approval.ts` (778), `answer.ts` (615) and `skills.ts` (298). | 2 to 3 days, about 150 to 250 lines |
    | (d) Cost capture | `costUsd: null` for every kind [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:476]. Per-executor usage parsing in `runner.ts` (2,208 lines). | 2 to 4 days, or folded into (e) |
    | (e) Credential and cost gateway | A new loopback proxy service. | About 1 to 2 weeks, about 400 to 800 lines |
    | (f) Hybrid control plane plus Mac executor | The state root (869), request queue (825), request drain (808) and the runner lease become a service. | About 3 to 6 weeks |
    | (g) Per-run sandbox | Needs (b), (e) and (f) first. | 6 weeks or more |

13. **Risk per component (inferred).**
    - **Mac mini variant:** low lock-in, low operator time; medium availability risk (home network).
    - **Linux VM:** low cost (about €17 a month); medium security risk, because API keys sit on a rented host until (e) exists.
    - **Push and PR leg:** a high security payoff. App tokens expire after 1 hour, and rulesets limit damage.
    - **Gateway:** it lowers the exfiltration risk iteration 5 found but adds a component to run.
    - **Hosted-product Phase 0:** high lock-in and per-account fragmentation, with model spend billed on four vendors.
    - **Per-run sandbox:** the highest cost and the most operator time. Worth it only for team or untrusted input.

## Ruled Out

- GitHub Actions as the bots host or listener runtime: dropped and delayed schedules, no persistent state root, no long-lived listeners (finding 9).
- Hosted products as a full replacement for self-hosted bots: no per-item chat approvals, per-account ownership, and no multi-executor routes (finding 8). They stay as a Phase 0 option for PR-producing bots.
- Serverless ingress as a required component: optional webhook buffering only (finding 11).

## Dead Ends

- No Copilot docs page fetched names the agent's branch prefix. Stop searching for it; it does not change the architecture.

## Edge Cases

- Ambiguous input: none.
- Contradictory evidence: Linux VM versus Mac mini for Phase 1. Cost and reliability favor the VM; effort and auth favor the Mac. Left for iteration 10 as two variants.
- Missing dependencies: the Mac mini price was not fetched (UNKNOWN). The GitHub-hosted runner job timeout was not fetched and is not used.
- Partial success: the Copilot branch prefix is unresolved but bounded.

## Sources Consulted

- https://docs.github.com/en/copilot/how-tos/copilot-on-github/customize-copilot/customize-cloud-agent/configure-secrets-and-variables
- https://github.blog/changelog/2026-05-08-more-flexible-secrets-and-variables-for-copilot-cloud-agent
- https://docs.github.com/en/copilot/how-tos/use-copilot-agents/coding-agent/customize-the-agent-environment
- https://docs.github.com/en/copilot/concepts/agents/coding-agent/about-coding-agent
- https://docs.devin.ai/integrations/gh
- https://docs.devin.ai/product-guides/automations
- https://code.claude.com/docs/en/routines
- https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows
- .pi/custom-providers.md:72, :81, :86, :94, :96, :111
- .skilled/skills/system-cli-orchestration/cli-opencode/SKILL.md:98
- .skilled/skills/system-cli-orchestration/cli-opencode/references/cli-reference.md:181
- .skilled/skills/system-cli-orchestration/cli-pi/SKILL.md:85
- .skilled/skills/system-skilled-bots/runtime/lib/*.ts (line counts), installer.ts:487, isolation.ts:47, runner.ts:476, delivery.ts:269, event-intake.ts:44, state-root.ts:5, channel-approval.ts:5, plist-render.ts:1
- .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:157

## Assessment

- New information ratio: 0.81 (9 fully new, 3 partly new, 1 restated, out of 13).
- Questions addressed: Q1, Q5 (effort and risk inputs only).
- Questions answered: Q1. The Copilot branch prefix stays UNKNOWN but does not affect the architecture.

## Reflection

- **What worked:** testing each counter-case against a concrete bots dependency (state root, listeners, Keychain, approvals) gave clear verdicts quickly.
- **What did not work:** the Copilot docs do not name a branch prefix, so three fetches went into a detail that does not matter.
- **What I would change:** fetch a Mac mini price and the GitHub-hosted runner job limits up front, so iteration 10's cost table is complete.

## Questions Answered

- Q1, closed with one bounded UNKNOWN (the Copilot branch prefix).

## Questions Remaining

- Q5: the final ranked recommendation, architecture sketch, phased rollout, effort and risk (iteration 10).

## Recommended Next Focus

Iteration 10 writes the final Q5 synthesis. Suggested inputs:

- **Phase 0:** keep the laptop, and optionally route PR-producing bots to a hosted scheduled task.
- **Phase 1:** one always-on host in one of two variants. A Mac mini on the tunnel takes about zero code. A Linux VM takes 1 to 3 days for the port.
- **Phase 2:** the push and PR leg with GitHub App tokens, then approval hardening and cost capture.
- **Phase 3:** the credential and cost gateway.
- **Phase 4:** the hybrid control plane, and only for team use the per-run sandbox.

Use the effort and risk tables in findings 12 and 13. Record the Linux-versus-Mac trade-off as an open operator choice.
