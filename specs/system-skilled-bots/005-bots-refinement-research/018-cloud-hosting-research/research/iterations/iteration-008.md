# Iteration 8: closing the open UNKNOWNs before the final ranking

## Focus

This iteration followed the orchestrator's override: close the UNKNOWNs that iterations 1 to 7 left open, so the final ranking rests on evidence. The prompt pack's focus (assembling the ranked recommendation) moves to iteration 10. In priority order the targets were:

1. Model spend per million tokens and per bot run.
2. Gemini CLI, opencode and pi headless auth.
3. Codex cloud sandbox type, Copilot branch, secrets and firewall, Devin PR flow and schedules.
4. Whether GitHub Mobile can approve and merge.
5. Whether a changed skill body refuses unattended runs.
6. The Remote Control versus gateway conflict.

Edge case: partial success. Items 1, 5 and 6 closed. Items 2, 3 and 4 closed only in part (see Questions Remaining).

## Actions Taken

- Fetched Anthropic API pricing (platform.claude.com) and OpenAI API pricing (developers.openai.com after a 301 redirect).
- Fetched the Gemini CLI auth page, the Copilot agent environment and about pages, Devin scheduled sessions, Codex cloud environment (learn.chatgpt.com after a 308 redirect), the GitHub Mobile docs and product page, and the Claude Code Remote Control page.
- Read the bots runtime: `approval.ts`, `skills.ts`, `runner.ts`, `installer.ts`, `definition.ts`, `dispatch.ts`, and the deep-loop `executor-config.ts`.
- A prompt-injection screen flagged sections of the Gemini and Remote Control pages as aimed at agents. Both were treated as data only, and nothing in them was acted on.

## Findings

1. **Anthropic API prices per million tokens (fetched 2026-12-12)**, as input / cache hit / output:
   - Opus 5.5: $4 / $0.20 / $20.
   - Sonnet 5.5: $2 / $0.10 / $10.
   - Haiku 5.5: $0.10 / $0.01 / $0.50 for prompts up to 100k tokens.
   - Opus 5 and Opus 4.5 to 4.8: $5 / $0.50 / $25.
   - Fable 5.2: $8 / $0.20 / $40.

   Batch pricing is half. Fast mode on Opus 5.5 is $8 / $40. [SOURCE: https://platform.claude.com/docs/en/about-claude/pricing]
2. **Claude Managed Agents** adds $0.08 per session-hour of `running` time on top of tokens. Anthropic's worked example, a 1-hour Opus 5.5 session with 50k input and 15k output tokens, costs $0.58, or $0.428 when 40k of the input is cache reads. [SOURCE: https://platform.claude.com/docs/en/about-claude/pricing]
3. **OpenAI API prices per million tokens**, standard tier with context up to 272K, as input / cached / output:
   - gpt-6-sol: $2 / $0.20 / $10.
   - gpt-6.1-sol and gpt-6.2-sol: $2 / $0.10 / $10.
   - gpt-6.1-terra: $1 / $0.05 / $5.
   - gpt-6-luna: $0.10 / $0.01 / $0.50.
   - gpt-5.5: $5 / $0.50 / $30.
   - gpt-5.3-codex: $1.75 / $0.175 / $14.

   [SOURCE: https://developers.openai.com/api/docs/pricing]
4. **The bots runtime records no model spend today.** A run record's `budget.measured.costUsd` is always `null` with `costSource: null`, and the code comment says: "No admitted kind reports its spend to this runner yet, so the cost is unknown, never zero" [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:476]. The schema requires the field to be present [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/run-record.ts:183]. A per-run cost therefore cannot come from repo evidence.
5. **Estimated cost of a typical bot run (inferred).** Assume an agentic CLI run of about 20 turns over a 60k-token context: roughly 1.2M input tokens, about 90% of them cache hits, plus 30k output tokens.
   - Opus 5.5: about $1.20.
   - Sonnet 5.5 or gpt-6-sol: about $0.60.

   At 30 runs a month that is roughly $18 to $37, about one to two times the €16.99/mo Hetzner VM from iteration 5. Model spend is the larger or equal line, so a per-run `max_cost_usd` cap needs a measured cost source. [INFERENCE: based on findings 1, 3 and 4 and the iteration-5 VM price]
6. **Executor kinds admitted by bots.** The list is `native`, `cli-codex`, `cli-claude-code`, `cli-opencode`, `cli-cursor`, `cli-devin`, `cli-pi`, `cli-deepseek-harness` and `cli-mistral-vibe`. Gemini CLI is not an admitted kind, so its headless auth does not block a bots cloud host. [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts:11] For the record:
   - Gemini CLI headless needs `GEMINI_API_KEY`, a Vertex service account (`GOOGLE_APPLICATION_CREDENTIALS` plus project and location) or a cached login. Login with Google needs a browser.
   - The fetched page carries a banner saying Gemini CLI "was replaced by Antigravity CLI on June 18th, 2026". That is page content and was not verified elsewhere.

   [SOURCE: https://geminicli.com/docs/get-started/authentication/]
7. **Skill-body drift does refuse unattended runs.** The install record pins the SHA-256 of every `SKILL.md` the definition names [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/installer.ts:364]. `loadSkills` refuses with `skill-changed` when a body differs from its pin [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/skills.ts:160], and the runner turns that into a refusal record [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:1522]. A manual run loads bodies unpinned when no install record exists, but the install pin always wins [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/skills.ts:246].

   Consequence: a `/doctor:update` on the cloud host that changes any named skill stops every scheduled run of that bot until it is reinstalled. The scope covers only the skills the bot names, not the whole Skilled tree. [INFERENCE: from the cited lines]
8. **The full approval scope** is the `BOT.md` digest, the `bots/config.json` digest and the bot's `AGENTS.md` digest in the approval file [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/approval.ts:164], plus the per-skill pins in the install record (finding 7). The phone re-approval step recommended in iteration 7 must therefore re-pin skills too. Re-approving the definition hash alone is not enough. [INFERENCE: from findings 7 and 8]
9. **Remote Control and an `ANTHROPIC_BASE_URL` gateway cannot be combined, and no workaround is documented.** The docs say Remote Control is "not available" when `ANTHROPIC_BASE_URL` points anywhere other than `api.anthropic.com`, and tell you to "Unset the variable to use Remote Control". The same page also rules out two other setups:
   - API-key auth: "API keys are not supported".
   - `claude setup-token` and `CLAUDE_CODE_OAUTH_TOKEN` tokens: "These tokens can't establish Remote Control sessions".

   It needs a full-scope `claude auth login` on a Pro, Max, Ultra, Team or Enterprise plan. [SOURCE: https://code.claude.com/docs/en/remote-control]
10. **The Remote Control conflict does not matter for the recommended host (inferred).** The bots approval channel is its own: chat-indexed approvals over Telegram, Slack or Signal, as covered in iteration 6. So a cloud host that uses the credential gateway or `setup-token` loses only the optional Claude-app steering of a live session, not bots approvals. Remote Control would be usable only on a host that runs `cli-claude-code` with a full interactive login and no gateway. That login expires, which iteration 5 already flagged. [INFERENCE: findings 9 and iteration-006 findings]
11. **Codex cloud runs a container, not a VM.** It checks out the repo at a branch or SHA on the `universal` image and runs setup scripts in a separate Bash session. Container state is cached for up to 12 hours, and a change to the setup script, environment variables or secrets clears the cache. Agent internet access is off by default, and all egress passes through a proxy. Secrets reach the setup scripts only: "secrets are removed before the agent phase starts". The page does not describe branch naming. [SOURCE: https://learn.chatgpt.com/docs/environments/cloud-environment]
12. **Copilot coding agent environment.**
    - **Setup:** one `copilot-setup-steps` job in `.github/workflows/copilot-setup-steps.yml` on the default branch, with a maximum `timeout-minutes` of 59.
    - **Runners:** an Ubuntu runner by default, or a larger or self-hosted runner.
    - **Firewall:** the integrated firewall "is not compatible with self-hosted runners" and must be disabled there.
    - **Secrets:** set as "Agents variables or secrets" on a separate page, which was not fetched. Whether the old "copilot" Actions environment is still the mechanism is UNKNOWN.

    [SOURCE: https://docs.github.com/en/copilot/how-tos/use-copilot-agents/coding-agent/customize-the-agent-environment]

    Copilot does one branch and one PR per task, and rulesets or branch protection can block it. Cloud sandbox sessions can span repositories in one organization. The `copilot/` branch prefix is not stated, so it stays UNKNOWN. [SOURCE: https://docs.github.com/en/copilot/concepts/agents/coding-agent/about-coding-agent]
13. **Devin schedules are a legacy feature.** New work is created as automations with a Schedule trigger, written as cron or as hourly, daily or weekly presets stored in UTC. A schedule goes into `Error` status after consecutive failures. The page says nothing on PR flow or approvals, so those stay UNKNOWN. [SOURCE: https://docs.devin.ai/product-guides/scheduled-sessions]
14. **GitHub Mobile can merge.** The product page says "Whether you're reviewing a bug fix or merging code". It names "approve and merge" only for PRs that Copilot's coding agent created. The docs page lists only "Read, review, and collaborate on issues and pull requests" and "Edit files in pull requests". [SOURCE: https://github.com/mobile] [SOURCE: https://docs.github.com/en/get-started/using-github/github-mobile]

    Re-running checks and approving deployments are not documented on either page, so they stay UNKNOWN. The phone leg for a bot-authored PR (merge) is supported. Approving a review as a separate step is likely but confirmed only on Copilot PRs. [INFERENCE]

## Ruled Out

- Looking for model names in bot definitions: the repo has no top-level `bots/*/BOT.md`, and the model is per bot (`executor.model`) [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:836].
- `cost*.json` files: the only hits belong to an unrelated advisor embedder packet, with no bot-run cost data.

## Dead Ends

- The GitHub Mobile docs page carries no feature-level detail for Actions or reviews.
- The Devin scheduled-sessions page has no PR content.

## Edge Cases

- **Ambiguous input:** "the models the bots executors use". No model is fixed per kind, so this iteration priced the current flagship and mid-tier models of both vendors.
- **Contradictory evidence:** none new. The iteration-6 conflict (Remote Control versus the gateway) is confirmed and resolved as non-blocking (findings 9 and 10).
- **Missing dependencies:** the opencode and pi auth docs were not fetched, because the tool budget ran out. The Copilot "Agents secrets" page, Devin's PR docs and the GitHub Mobile feature docs were not fetched either.
- **Partial success:** 6 of 6 targets were attempted. Items 1, 5 and 6 closed. Items 2, 3 and 4 closed in part.

## Sources Consulted

- https://platform.claude.com/docs/en/about-claude/pricing
- https://developers.openai.com/api/docs/pricing
- https://geminicli.com/docs/get-started/authentication/
- https://code.claude.com/docs/en/remote-control
- https://learn.chatgpt.com/docs/environments/cloud-environment
- https://docs.github.com/en/copilot/how-tos/use-copilot-agents/coding-agent/customize-the-agent-environment
- https://docs.github.com/en/copilot/concepts/agents/coding-agent/about-coding-agent
- https://docs.devin.ai/product-guides/scheduled-sessions
- https://github.com/mobile
- https://docs.github.com/en/get-started/using-github/github-mobile
- .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:476
- .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:1522
- .skilled/skills/system-skilled-bots/runtime/lib/skills.ts:160
- .skilled/skills/system-skilled-bots/runtime/lib/skills.ts:246
- .skilled/skills/system-skilled-bots/runtime/lib/installer.ts:364
- .skilled/skills/system-skilled-bots/runtime/lib/approval.ts:164
- .skilled/skills/system-skilled-bots/runtime/lib/run-record.ts:183
- .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts:11

## Questions Answered

- None marked answered:
  - **Q1** still has gaps: the Copilot branch prefix and secrets page, and Devin's PR flow.
  - **Q5** is reserved for the final synthesis, per the orchestrator.
- **Carried-forward items now closed:**
  - Skill-digest drift refuses unattended runs: yes, with `skill-changed`.
  - GitHub Mobile can merge: yes. Approving a review is confirmed only for Copilot PRs.
  - Model token prices are known.

## Questions Remaining

- Q1 gaps: the Copilot branch prefix and the Agents secrets page, and Devin's PR, branch and approval flow.
- Q5: the ranked recommendation, architecture sketch, phased rollout, effort and risk (iteration 10).
- opencode and pi headless auth on Linux.
- Whether GitHub Mobile can re-run checks or approve deployments.

## Recommended Next Focus

Iteration 9 should close the last Q1 gaps in one targeted pass: the Copilot "Agents variables or secrets" page with the branch prefix, Devin PR and automation docs, and opencode and pi auth. Q1 can then be marked answered. Two new inputs should go into iteration 10's ranking:

- **Re-approval scope:** the phone re-approval must re-pin skill digests as well as the definition digest (findings 7 and 8).
- **Cost model:** model spend of about $18 to $37 a month at 30 runs is at or above the VM cost, and bots measures no cost today (finding 4).
