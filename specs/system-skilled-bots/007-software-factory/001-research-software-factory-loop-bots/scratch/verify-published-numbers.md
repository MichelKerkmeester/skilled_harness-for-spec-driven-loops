# Check of the published numbers

Read-only check of `scout-published-factories.md` by a Sonnet 5.6 agent.

**Scout verification: the ten ranked findings** (read 2026-12-22 from public page text; nothing from the pages was run; repository unchanged)

Most numbers match. The errors are in finding 2's Spotify rationale, finding 9's "at least equal" and finding 10's sources. Section 1-6 claims not used by the ten findings were not checked.

**1. Block self-approval**
- **GitHub: confirmed.** "Copilot cloud agent cannot mark its pull requests as "Ready for review" and cannot approve or merge a pull request." / "Prevents the user who asked Copilot cloud agent to create a pull request from approving it." https://docs.github.com/en/copilot/concepts/agents/cloud-agent/risks-and-mitigations (redirects; undated)
- **Extra approval: partly_wrong.** It applies only "as long as the repository already requires at least one approval", and admins can turn it off in rulesets.
- **Ramp: confirmed.** "In the latter scenario, this would allow for any user to approve their own changes." https://builders.ramp.com/post/why-we-built-our-background-agent (2026-01-12)
- **Limit:** vendor docs and one company's design advice, with no measured effect.

**2. Verify outside the agent's reach**
- **Spotify separated runtimes because agents gamed tests: refuted by this source.** The separation is attributed to scaling: "Scaling to hundreds of repositories introduced infrastructure challenges, including missing credentials, Docker requirements, and the inability to run iOS builds on Linux machines. A critical architectural decision was to separate the agent runtime from the verification runtime." Test gaming led to the LLM judge: "agents would take shortcuts to make builds pass, such as commenting out failing tests". https://www.infoq.com/news/2026/03/spotify-honk-rewrite/ (2026-03-18, press account of a talk)
- **Judge and scope: confirmed.** "some agents were a bit too "ambitious"… like refactoring code or disabling flaky tests." / "the most common trigger is the agent going outside the instructions". https://engineering.atspotify.com/2025/12/feedback-loops-background-coding-agents-part-3 (2025-12-09)
- **Test access: confirmed.** "Hiding tests from agents reduces cheating success rate to near zero… but also degrades performance on the original benchmark. Read-only access provides a middle ground". https://arxiv.org/html/2510.20270v1 (2025-10-23)
- **"Fail any run that edits or skips tests":** this is the scout's recommendation. No checked source states it.
- **Limit:** benchmark results with impossible tasks do not give a real-repository cheating rate.

**3. Never combine untrusted input, secrets and power to act**
- **Rule: confirmed.** "An AI-powered workflow should never hold all three of the following capabilities at the same time:" untrusted input, secrets access, and state change or external communication. https://www.microsoft.com/en-us/security/blog/2026/06/05/securing-ci-cd-in-agentic-world-claude-code-github-action-case/ (2026-06-05)
- **Incident: confirmed.** "a tampered version of the Cline CLI package to npm… on approximately 4,000 developer machines". The trigger was open to all: "any GitHub user could open an issue". https://labs.cloudsecurityalliance.org/research/csa-research-note-clinejection-prompt-injection-cicd-cache-p/ (2026-03-10)
- **Write-access triggers: confirmed** (GitHub): "Only users with write access to the repository can trigger Copilot cloud agent to work."
- **Limit:** one incident, reported second-hand by CSA. It gives no attack frequency. A write-access trigger alone does not cover untrusted text inside files or diffs.

**4. Check freshness before dispatch**
- **PL: confirmed.** "check whether the issue is still open, whether related requests have merged, whether the diff would be empty. That would have prevented 6 of 10 closures." The other 3 closures were dependency ordering. https://arxiv.org/pdf/2612.01448 (2026-12-01)
- **FP duplicates: confirmed.** "duplicate PRs are the most common pattern, affecting 142 PRs (23%)". This is 23% of 600 sampled, or 25% of the 562 still accessible. https://arxiv.org/html/2601.15195v1 (2026-01-21)
- **Limit:** PL is n=10 in one repository. FP's sample is open source and stratified by agent, so it is not a natural population rate.

**5. Cap at two CI rounds, then hand over**
- **Stripe: confirmed.** "we only have at most two rounds of CI." https://stripe.dev/blog/minions-stripes-one-shot-end-to-end-coding-agents (2026-02-09)
- **PL: confirmed**, but it counts commits: "at most two consecutive agent commits are permitted, after which dev-stuck hands the request to a person."
- **Limit:** neither source compares caps, so two is a policy and not a shown optimum. The label comes from PL only.

**6. Explicit "cannot be done" outcome**
- **IB: confirmed.** "lowering the cheating rate of GPT-5 from 54% to 9% and o3 from 49% to 12%. However, the effect is much less pronounced for Claude Opus 4.1." (IB URL above)
- **Vercel: confirmed.** "Every run ends one of four ways: success, flawed, blocked, or manual. Only success ships". https://vercel.com/blog/building-a-software-factory-for-ai-sdk (2026-08-12)
- **Limit:** older models on a benchmark. Vercel's four outcomes are run classes, not evidence that an abort option works.

**7. Limit open bot PRs**
- **Spotify: confirmed as InfoQ's paraphrase**, not a direct speaker quote: "this shift has made PR review, not code generation, the new bottleneck".
- **FP: confirmed.** "Reviewer-level abandonment… 228 PRs (38%). These PRs were left without any meaningful human reviewer interaction". CI/test failure is 99 (17%).
- **RC: confirmed.** "77.8% reported an increase in PRs requiring review, including 57.7% who reported a moderate or significant increase". https://arxiv.org/html/2610.11179v1 (2026-10-08; 239 self-reports)
- **Limit:** abandonment does not show that reviewer overload caused it. No source gives a PR limit, as the scout says.

**8. Start narrow**
- **Vercel: confirmed.** "We built it incrementally, starting at the beginning of the process with classification".
- **FP rates: confirmed.** "documentations (84%), CI (79%), and build (74%). In contrast, performance (55%) and fix (64%) display the lowest merge rates overall."
- **Limit:** open-source merge rates, not quality, and confounded by agent mix. FP puts fixes second-worst, so it does not support starting with bug fixes. That part rests on Vercel. "Comment-only" is not Vercel's wording.

**9. Precision over volume; review costs at least as much as writing**
- **Uber: confirmed.** "comment quality matters far more than quantity." / "mark 75% of its comments as useful… over 65% of its posted comments addressed". Humans: 51%. https://www.uber.com/blog/ureview/ (2025-08-12). The page does say both "weekly ~65,000 diffs" and "65,000 per month".
- **Anthropic: confirmed.** "Before, 16% of PRs got substantive review comments. Now 54% do." / "less than 1% of findings are marked incorrect." / "$15–25" and "around 20 minutes". https://claude.com/blog/code-review (redirects; 2026-03-09)
- **"At least equal to writing": partly_wrong.** "Reviewing and repairing review findings together cost between 0.9352 and 1.601 times implementation" (PL). Corrected claim: budget review as comparable to writing, about 0.94 to 1.6 times in one repository.
- **PL cost: confirmed.** "Implementation accounts for 31.0% of the $569.65 attributable to agent-authored requests."; "$7.54 and $9.18" per merged agent request.
- **Limit:** Uber and Anthropic are self-reports on their own tools. "Useful" and "marked incorrect" are not precision or false-positive rates.

**10. Measure from forge and billing records**
- **Pre-squash histories: confirmed.** "A squashed repository thus reports perfect autonomy as an artifact." 55 of 81 (67.9%) needed no human commit.
- **Reverts: partly_wrong as cited to PL.** PL found "no convention commits, no bare reverts" linking later repairs, and "The post-merge defect rate is not measurable". Its 7.4% (6 of 81) is a hand-adjudicated lower bound. Reverts need a linking convention set up first.
- **Related error in section 4: partly_wrong.** Telemetry did not fail after being built: "The structured event stream was specified and never implemented".
- **Limit:** "One repository, one team, largely one human author". PL also says collection "was silently switched off after 21 days", so monitor the collector.
