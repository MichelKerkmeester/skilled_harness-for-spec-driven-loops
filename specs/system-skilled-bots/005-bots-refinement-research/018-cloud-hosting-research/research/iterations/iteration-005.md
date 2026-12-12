# Iteration 5: Q4, secrets, credentials, executor CLIs, model access, cost and isolation

## Focus

Q4. How executor CLIs authenticate on a headless Linux host (API key versus subscription token), what the vendor terms say about subscription use on a server, a bots credential gateway shape, GitHub App tokens for the push/PR leg, secrets storage, sandbox isolation and egress, prompt-injection exposure from chat channels, and hosting cost with cited numbers. Selected interpretation: "executor CLIs" means the ones system-skilled-bots dispatches through the repo's cli skills (Claude Code, Codex, opencode, pi); Gemini was in the brief but has no cli skill in this repo, so it was checked only once.

## Actions Taken

1. Read Claude Code's authentication page (credential storage, precedence, `setup-token`), the Agent SDK overview and Anthropic's Consumer Terms.
2. Read the Codex auth page (redirected from developers.openai.com to learn.chatgpt.com) for headless login, `auth.json` and the automation guidance.
3. Read GitHub's installation-access-token page.
4. Read pricing pages for Hetzner Cloud (Regular Performance), Fly.io, Modal, E2B and Daytona.
5. Grepped this repo's executor cli skills for their auth policy and the bots runtime for its secrets backend and chat trust gates. Read the Open Inspect credential-broker sections and OpenMA's credential-proxy statement.
6. Failed: the Gemini CLI auth doc URL returned 404 (no retry, to stay within budget).

## Findings

### Executor auth on headless Linux

1. **Claude Code on Linux stores its login in `~/.claude/.credentials.json` (mode 0600)** and picks credentials in this order: cloud provider, `ANTHROPIC_AUTH_TOKEN` (bearer, for an LLM gateway or proxy), `ANTHROPIC_API_KEY`, `apiKeyHelper` script output, `CLAUDE_CODE_OAUTH_TOKEN`, Anthropic profile/federation, then the `/login` subscription OAuth. In `-p` mode an `ANTHROPIC_API_KEY` that is present is always used. [SOURCE: https://code.claude.com/docs/en/authentication]
2. **`claude setup-token` mints a one-year OAuth token for "CI pipelines, scripts, or other environments where interactive browser login isn't available".** It needs a Pro, Max, Ultra, Team or Enterprise plan, it is passed as `CLAUDE_CODE_OAUTH_TOKEN`, and it cannot open Remote Control sessions or fetch claude.ai connectors. `--bare` mode does not read it. [SOURCE: https://code.claude.com/docs/en/authentication] A normal `/login` expires, use does not extend it, and an unattended background session "stops making progress" after it expires. [SOURCE: https://code.claude.com/docs/en/authentication] [INFERENCE: on a cloud host, a `/login` session needs a renewal alarm. The one-year `setup-token` or an API key avoids the mid-run expiry.]
3. **The terms do not settle whether subscription use on a server is allowed.** The Consumer Terms (effective Oct 8, 2025) forbid accessing the Services "through automated or non-human means, whether through a bot, script, or otherwise" "Except when you are accessing our Services via an Anthropic API Key or where we otherwise explicitly permit it", and forbid sharing account credentials or making an account "available to anyone else". [SOURCE: https://www.anthropic.com/legal/consumer-terms] The Claude Code docs explicitly offer `setup-token` for CI and scripts. [SOURCE: https://code.claude.com/docs/en/authentication] The Agent SDK page says third-party developers may not "offer claude.ai login or rate limits for their products" unless previously approved. [SOURCE: https://code.claude.com/docs/en/agent-sdk/overview] [INFERENCE: one operator running their own bots on their own server with their own `setup-token` is plausibly the "explicitly permit" case, since the docs name CI and scripts. Giving teammates that token or a shared host is account sharing and is not allowed. The Console API key is the only path the terms clearly allow. This is a reading of the terms, not legal advice, and UNKNOWN until Anthropic confirms it.]
4. **Codex on a headless host:** the page prefers device-code login (`codex login --device-auth`, beta, which must first be enabled in ChatGPT security settings or workspace permissions). The fallback is copying `~/.codex/auth.json` from a machine with a browser. `auth.json` is a plaintext file of access tokens, to be treated "like a password". For CI the page says "API keys are still the recommended default for automation" (`printenv OPENAI_API_KEY | codex login --with-api-key`) and "Don't expose Codex execution in untrusted or public environments"; an API key bills standard API pricing rather than plan credits. Enterprise access tokens (`CODEX_ACCESS_TOKEN`) are for "trusted scripts, schedulers, and private CI runners". [SOURCE: https://learn.chatgpt.com/docs/auth] The page does not say whether ChatGPT-plan sign-in is banned on servers: UNKNOWN.
5. **This repo's executor skills are subscription-only by policy, which blocks the API-key cloud path as written.** cli-claude-code "authenticates through the Claude subscription OAuth only ... It does not use an `ANTHROPIC_API_KEY`" (it names `setup-token` for CI/CD). [SOURCE: .skilled/skills/system-cli-orchestration/cli-claude-code/SKILL.md:81] cli-codex "authenticates through **ChatGPT OAuth only** ... The skill does not use an OpenAI API key." [SOURCE: .skilled/skills/system-cli-orchestration/cli-codex/SKILL.md:61] opencode logs in per provider with `opencode auth login <provider>` [SOURCE: .skilled/skills/system-cli-orchestration/cli-opencode/SKILL.md:98]. pi reaches six providers, several of them metered or flat-price plans (`openscale`, `llmgateway`), plus the ChatGPT sign-in through `openai`. [SOURCE: .skilled/skills/system-cli-orchestration/cli-pi/SKILL.md:65] [INFERENCE: on a cloud host the portable options are `setup-token` for Claude, a copied `auth.json` or device code for Codex, and provider keys for pi and opencode. An API-key mode for the claude and codex skills would be a policy change in those skill files.]
6. **Gemini CLI headless auth: UNKNOWN.** The doc URL returned 404, and this repo has no cli-gemini skill (`.skilled/skills/system-cli-orchestration/` lists claude-code, codex, cursor, deepseek-harness, devin, mistral-vibe, opencode and pi). [SOURCE: .skilled/skills/system-cli-orchestration/cli-pi/SKILL.md:65] Low priority for bots.

### Credential gateway, GitHub tokens and secrets storage

7. **Open Inspect's account mode is a working credential broker.** The sandbox gets a managed marker instead of the provider key, calls a sandbox-authenticated `POST /sessions/:id/provider-auth/:provider/access-token`, receives short-lived access with `Cache-Control: no-store`, and fails closed if the auth snapshot is incomplete. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/docs/HOW_IT_WORKS.md:796] For Codex it hands `OPENAI_API_KEY` or a short-lived ChatGPT access token to the process, and `CODEX_HOME` "never holds the OpenAI credential". [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/docs/HOW_IT_WORKS.md:575] OpenMA keeps vault credentials only in the main worker, so "a prompt-injected agent has no credential to leak because there is none in its address space". [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/open-managed-agents-main/docs/architecture.md:142]
8. **Claude Code already has the hooks a bots gateway needs:** `ANTHROPIC_AUTH_TOKEN` as a bearer to an LLM gateway or proxy (with `ANTHROPIC_BASE_URL`), and `apiKeyHelper` for "short-lived tokens fetched from a vault". [SOURCE: https://code.claude.com/docs/en/authentication] [INFERENCE: proposed bots gateway shape. A loopback proxy on the bots host holds the real model keys. Each run gets a short-lived capability bound to its run id and expiry (UseAgent's HMAC capability, iteration 4), and the executor child gets only `ANTHROPIC_BASE_URL` plus that capability as `ANTHROPIC_AUTH_TOKEN`. The proxy swaps in the real key, applies the per-run `max_cost_usd`, and is revoked when the run ends. This works with API keys. A subscription OAuth token cannot be proxied this way under the terms in finding 3. For option A (one VM, no sandbox), the gateway buys revocation and cost caps, not true secret isolation, because the executor runs as the same user.]
9. **GitHub App installation tokens fit the push/PR leg.** They "expire after 1 hour". `repositories` or `repository_ids` (up to 500) narrows a token to specific repos, and `permissions` narrows its scope. Omit them and the token gets every repo and every permission of the installation. [SOURCE: https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-an-installation-access-token-for-a-github-app] Open Inspect pushes with "brokered SCM credentials from the sandbox credential helper" and lets the control plane open the PR. [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/docs/HOW_IT_WORKS.md:612] [INFERENCE: mint one token per run, scoped to the one repo with `contents:write` and `pull_requests:write`, served through a git credential helper rather than written into the remote URL. With iteration 4 finding 12, this replaces fine-grained PATs.]
10. **The bots vault already has a Linux-ready backend.** `SecretBackend = 'keychain' | 'file'`, and the file backend is a 0600 file under the identity's secrets folder. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/secrets.ts:71] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/secrets.ts:6] [INFERENCE: for option A, put the file backend on an encrypted volume and keep executor tokens (`CLAUDE_CODE_OAUTH_TOKEN`, `auth.json`) in the same 0600 discipline. A cloud secret manager is needed only for option C. TrueForge's warning that plain env vars are stored in plain text (iteration 4 finding 14) argues against putting keys in a PaaS env panel.]

### Isolation, egress and prompt injection

11. **Bots already gates who can start a run from chat and marks request text as untrusted.** The Telegram, Slack, WhatsApp and Signal transports call `mayStartFromChat` before enqueueing, so an actor not on the roster queues nothing. `dispatch.ts` wraps non-answer request text in a block labelled `REQUEST_UNTRUSTED_LABEL`. [SOURCE: .skilled/skills/system-skilled-bots/ARCHITECTURE.md:302] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-telegram.ts:587] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:433] [INFERENCE: these stop strangers and label the text, but a label does not stop an injected instruction inside fetched content from exfiltrating a credential the executor can read. In the cloud that risk grows with open egress and long-lived tokens on disk. The mitigations are the gateway (finding 8), 1-hour per-repo GitHub tokens (finding 9) and an egress allowlist covering only the model gateway, github.com and the chat APIs. That allowlist is the same domain-allowlist pattern hosted products use (iteration 1). Codex's own docs warn against running Codex in untrusted environments (finding 4).]

### Cost (prices as fetched 2026-12-12)

12. **One always-on VM is cheap.** Hetzner Regular Performance (EUR, excluding VAT):
    - CPX02: 1 vCPU, 1 GB, 20 GB NVMe, €5.49/mo (HEL1), €0.0088/h.
    - CPX12: 2 vCPU, 2 GB, €9.99/mo.
    - CPX22: 2 vCPU, 4 GB, 80 GB, €16.99/mo (HEL1), €0.0272/h.
    - At least 20 TB of traffic is included for EU servers. No effective date is shown.

    [SOURCE: https://www.hetzner.com/cloud/regular-performance/] Fly.io shared-cpu-1x with 1 GB costs $6.70/mo, shared-cpu-2x with 2 GB costs $13.39/mo, and volumes cost $0.15/GB/mo. [SOURCE: https://docs.fly.io/about/pricing]
13. **Per-run sandboxes are priced per second:**
    - E2B: $0.000014 per vCPU-s and $0.0000045 per GiB-s. Hobby is $0 with a one-time $100 credit and a 1-hour session cap. Pro is $150/mo with a 24-hour cap. [SOURCE: https://e2b.dev/pricing]
    - Daytona: $0.0504/vCPU-h, $0.0162/GiB-h and $0.000108/GiB-h disk after 5 free GiB, billed per second, with $200 of free compute. [SOURCE: https://www.daytona.io/pricing]
    - Modal Sandboxes: $0.00003942 per physical core per second and $0.00000667 per GiB-s ("non-preemptible rates of 3x list price"). The Starter plan includes $30/mo of compute. [SOURCE: https://modal.com/pricing]

    [INFERENCE: worked out from those rates. A 2 vCPU / 4 GiB sandbox costs about $0.166/h on E2B or Daytona and about $0.238/h on Modal (1 physical core ≈ 2 vCPU). At 30 runs/day of 15 minutes (about 225 h/mo), that is roughly $37/mo on E2B or Daytona and $54/mo on Modal, plus E2B Pro's $150/mo if runs exceed 1 hour. That is two to three times a flat CPX22, before model spend.]
14. **Model spend is the dominant and least bounded cost.** A Claude `setup-token` or ChatGPT sign-in uses plan limits, while API keys bill per token. On Codex, an API key "uses standard API pricing instead of included ChatGPT plan credits". [SOURCE: https://learn.chatgpt.com/docs/auth] Per-token prices were not fetched this iteration: UNKNOWN. [INFERENCE: the per-run `max_cost_usd` cap (Open Inspect, Omnigent; iterations 3 and 4) works only on the metered path, where the gateway can count tokens. On the subscription path, plan rate limits are the only cap.]

### Q4 answer (synthesis)

15. **Recommended Q4 design for option A, the one Linux VM.**
    - Claude: a Console API key through a loopback gateway by default. `setup-token` is acceptable only for a single-operator host and never for a shared or team host (findings 3 and 8).
    - Codex: an API key, or a copied `auth.json` or device-code login for single-operator use (finding 4).
    - pi and opencode: metered provider keys (finding 5).
    - Git: per-run, per-repo GitHub App tokens through a credential helper (finding 9).
    - Storage: the bots file vault on an encrypted volume (finding 10).
    - Network: an egress allowlist plus the existing chat roster and untrusted labelling (finding 11).
    - Spend: per-run cost caps enforced at the gateway (finding 14).
    - Option C (per-run sandbox) adds no secrets to the sandbox, only short-lived capabilities, and costs two to three times more compute (finding 13).
    - Option D (the hybrid) avoids the terms question by keeping subscription executors on the Mac.

    [INFERENCE: findings 1-14]

## Ruled Out

- Proxying a Claude subscription OAuth token through a shared gateway: the Consumer Terms forbid sharing account credentials and making an account available to others, and the Agent SDK note forbids third parties offering claude.ai login. [SOURCE: https://www.anthropic.com/legal/consumer-terms]
- Fine-grained PATs for the push/PR leg (iteration 4 finding 12, now backed by the App-token scoping in finding 9).

## Dead Ends

- Gemini CLI auth doc at github.com/google-gemini/gemini-cli/.../authentication.md: 404. No cli-gemini skill exists here, so Gemini is low priority.

## Edge Cases

- Ambiguous input: "executor CLIs" read as the repo's dispatched cli skills. Gemini was deferred.
- Contradictory evidence: the Consumer Terms' automated-access ban versus the Claude Code docs offering `setup-token` for CI and scripts. Both are cited, and the conflict is unresolved (finding 3).
- Missing dependencies: Gemini doc 404; per-token model prices not fetched; the Hetzner page shows no price-effective date.
- Partial success: 15 of 16 research actions succeeded.

## Sources Consulted

- https://code.claude.com/docs/en/authentication
- https://code.claude.com/docs/en/agent-sdk/overview
- https://www.anthropic.com/legal/consumer-terms
- https://learn.chatgpt.com/docs/auth
- https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-an-installation-access-token-for-a-github-app
- https://www.hetzner.com/cloud/regular-performance/
- https://docs.fly.io/about/pricing
- https://e2b.dev/pricing
- https://www.daytona.io/pricing
- https://modal.com/pricing
- .skilled/skills/system-cli-orchestration/cli-claude-code/SKILL.md:81, cli-codex/SKILL.md:61, cli-opencode/SKILL.md:98, cli-pi/SKILL.md:65
- .skilled/skills/system-skilled-bots/runtime/lib/secrets.ts:71, dispatch.ts:433, channel-telegram.ts:587, ARCHITECTURE.md:302
- Reference repos (read only): background-agents-main/docs/HOW_IT_WORKS.md:575, 612, 796; open-managed-agents-main/docs/architecture.md:142

Observation: both code.claude.com pages carry frontmatter with agent-directed instructions ("Use this search API ..."). They were treated as page data and not followed.

## Assessment

- New information ratio: 0.82 (12 fully new, 3 partially new out of 15).
- Questions addressed: Q4.
- Questions answered: Q4, with the per-token model prices and Gemini auth left UNKNOWN.

## Reflection

- What worked and why: the vendors' own auth pages give the precedence order and the CI guidance in one read, and grepping the repo's cli skills showed at once that the skills' subscription-only policy is the real blocker.
- What did not work and why: the Gemini doc path had moved (404), and the guessed URL was not checked against an index first.
- What I would do differently: fetch the Anthropic and OpenAI API pricing pages to put a number on model spend per run.

## Questions Answered

- Q4: How should secrets, credentials, executor CLIs and model access, cost, isolation and security work in a cloud deployment? Answered by finding 15, with caveats: model per-token prices are UNKNOWN, and whether subscription use on a server is allowed rests on an inference about the terms.

## Questions Remaining

- Q1 (open items: Codex sandbox type, Copilot branch and secrets, Devin PR flow).
- Q5: approvals from phone and messaging channels, local-cloud sync with Skilled, multi-user and team use, and the final ranked recommendation.

## Recommended Next Focus

Q5: approvals from phone and messaging channels (reuse the bots chat-indexed approvals, and UseAgent's one-time capability bound to the approved arguments), local-cloud sync of `BOT.md`/`bots/` with Skilled (git as the sync channel versus a state replica), and multi-user and team use. Team use forces API keys per finding 3. Then the ranked recommendation, architecture sketch, phased rollout, effort and risk. If budget allows, fetch the Anthropic and OpenAI API pricing pages to close finding 14.
