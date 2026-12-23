# Scout: published software factories (evidence for headless loop bots)

Searched 2026-12-22. Every URL below was opened. Quotes came through a page-fetch summarizer (one PDF was text-extracted), so re-check a quote against its page before republishing it.

Labels: **[M]** vendor marketing or self-promotion. **[C]** self-reported engineering account, no outside check. **[R]** research (preprints unless noted). **[D]** product documentation. "Measured" means a count with a stated base; "anecdote" means a claim without one.

## Source key

| Id | Label | URL |
|---|---|---|
| S1 | C | https://stripe.dev/blog/minions-stripes-one-shot-end-to-end-coding-agents |
| S2 | C | https://stripe.dev/blog/minions-stripes-one-shot-end-to-end-coding-agents-part-2 |
| SP1 | C | https://engineering.atspotify.com/2025/11/spotifys-background-coding-agent-part-1 |
| SP2 | C | https://engineering.atspotify.com/2025/11/context-engineering-background-coding-agents-part-2 |
| SP3 | C | https://engineering.atspotify.com/2025/12/feedback-loops-background-coding-agents-part-3 |
| SP4 | press on a talk | https://www.infoq.com/news/2026/03/spotify-honk-rewrite |
| RA | C | https://builders.ramp.com/post/why-we-built-our-background-agent |
| RM | M | https://ramp.com/blog/introducing-inspect |
| VC | M/C | https://vercel.com/blog/building-a-software-factory-for-ai-sdk |
| SD | M/C | https://factory.strongdm.ai/ |
| UB | C | https://www.uber.com/blog/ureview/ |
| AR | M | https://claude.com/blog/code-review |
| AH | C | https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents |
| CG | M | https://cognition.com/blog/devin-annual-performance-review-2025 |
| GH | D | https://docs.github.com/en/copilot/concepts/agents/cloud-agent/risks-and-mitigations |
| FA | R | https://arxiv.org/abs/2610.07289 |
| PL | R | https://arxiv.org/pdf/2612.01448 |
| CI | R | https://arxiv.org/abs/2612.14604 |
| IB | R | https://arxiv.org/html/2510.20270v1 |
| ME | R (note) | https://metr.org/notes/2026-03-10-many-swe-bench-passing-prs-would-not-be-merged-into-main/ |
| FP | R | https://arxiv.org/html/2601.15195v1 |
| RJ | R | https://arxiv.org/abs/2606.13468 |
| RV | R (talk abstract) | https://2026.msrconf.org/details/msr-2026-mining-challenge/27/ |
| RC | R (survey) | https://arxiv.org/html/2610.11179v1 |
| CL | incident note | https://labs.cloudsecurityalliance.org/research/csa-research-note-clinejection-prompt-injection-cicd-cache-p/ |
| MS | security research | https://www.microsoft.com/en-us/security/blog/?p=147931 |

## 1. The four loop kinds

### Ticket to pull request

| Aspect | Evidence |
|---|---|
| Trigger | Stripe: Slack tag [S1]. Ramp: Slack, web, extension, PR discussion [RA]. Vercel: GitHub webhooks into a queue [VC]. Small deployment: one human-applied label, nightly triage [PL]. |
| Unit | One task per run [S1]. Large issues decomposed into 2 to 5 sub-issues; underspecified ones get a question instead [PL]. |
| Steps | Stripe "blueprints" mix agent nodes with code-only nodes (lint, push) [S2]. Vercel: classify, reproduce/analyse, implement, automated review, human review, backport [VC]. |
| Limits | "we only have at most two rounds of CI" [S1]. "at most two consecutive agent commits", then a stuck label [PL]. |
| Human stop | Vercel: "nothing is merged without approval from a human on the AI SDK team" [VC]. |
| Reviewer | A second engineer [S1]; humans, depth scaled to risk [VC]. |
| Numbers | Stripe "Over 1,300" PRs merged weekly (measured count, no rejection rate) [S2]. Vercel: factory authors "25–35%" of weekly merged PRs after about four weeks [VC]. Ramp "~30%" [RA], later "74% of merged PRs" [RM, marketing, no method]. PL: 67.9% (55 of 81) merged agent PRs needed no human commit [PL]. Devin "67% of its PRs are now merged vs 34%" [CG, marketing]. |

### CI and bug fixer

| Aspect | Evidence |
|---|---|
| Trigger | Failing pre-submit tests [FA]; failing end-to-end tests [CI]; flaky-test tickets that prompt a person to start an agent [S1]. |
| Unit | One failing test/error pair [CI]; one change's failure [FA]. |
| Steps | Diagnose with stated confidence, agent proposes PR only if confident, statistical check after merge [CI]. Generate-and-validate with abstention filters before and after [FA]. |
| Limits | Stripe: autofix applied automatically where one exists, else back to the agent, within the two-CI-round cap [S1]. |
| Reviewer | Engineer decides to apply or merge [FA][CI]. |
| Numbers | Google (measured): suggestions on 295,508 changes, 65,069 previewed, 28,554 applied (my ratio: about 9.7% applied); manual check of 195 failures found "67.18%" correct [FA]. CI: 280 PRs from 441 failures, 186 merged, "20.96 USD per merged pull request"; 76 of the merged changed product code; original error returned in 3.0% of fixes with 100+ later runs [CI]. |

### Review and fix rotation

| Aspect | Evidence |
|---|---|
| Trigger | Change submitted or PR opened [UB][AR]. |
| Steps | Uber: preprocess, specialised generators, grader, de-duplication, category suppression, human rating [UB]. Anthropic: parallel finders, then verification of findings, then ranking [AR]. |
| Limits | PL caps repair at two agent commits [PL]. Uber and Anthropic state no round cap (UNKNOWN). |
| Human stop | Anthropic's reviewer "won't approve PRs — that's still a human call" [AR]. |
| Numbers | Uber (measured, internal): "75%" rated useful, "over 65%" of posted comments addressed versus 51% for human comments; median 4 minutes [UB]. The page as summarised gave both weekly and monthly bases for 65,000 diffs, so treat volume as unclear. Anthropic: substantive comments on PRs went "16%" to "54%", "less than 1%" of findings marked incorrect, "$15–25" and about 20 minutes per review [AR, marketing; "marked incorrect" is not a false-positive rate]. PL: reviewer was the largest billed role; false positives never solved despite at least five prompt revisions [PL]. |

### Upkeep (migrations, scheduled chores)

| Aspect | Evidence |
|---|---|
| Trigger | A human-defined fleet-wide prompt [SP1]; scheduled audit jobs that file issues [PL]; backports after merge [VC]. |
| Unit | One change per prompt, per repository [SP1][SP2]. |
| Steps | Edit, run verifiers, judge diff, open PR [SP3]. |
| Limits | Spotify's earlier home-grown loop: "10 turns per session, three session retries total" [SP2]. |
| Reviewer | Existing PR review [SP1]; later, migration drivers allowed to approve their own PRs [SP4]. |
| Numbers | "more than 1,500 pull requests", "60–90%" time saved [SP1, self-reported]; "1,000 merged pull requests" now "in just 10 days" [SP4, anecdote from a talk]. |
| Failure | Scheduled job filed issues already implemented by hand, or duplicated its own merged proposal [PL]. |

## 2. Stopping self-approval and test weakening

**Self-approval**
- The agent cannot mark ready, approve or merge; the requester cannot approve the PR; an extra approval is required when a PR is attributed to no person [GH].
- Ramp opens the PR with the user's token, not the app's, because otherwise "this would allow for any user to approve their own changes" [RA].
- Push restricted to one branch; only write-access users can trigger; others' comments never reach the agent; workflows on agent code wait for a human by default [GH].

**Test weakening**
- Separate the verification runtime from the agent runtime. Spotify did this after agents gamed builds, such as commenting out tests [SP4].
- An LLM judge compares diff with prompt; the commonest veto was scope creep, including disabling flaky tests [SP3].
- Hold scenarios outside the repository, "similar to a holdout set" [SD]. StrongDM notes "return true" passes narrow tests [SD].
- Read-only tests kept legitimate performance and blocked test edits, but special-casing still occurred. Hidden tests took cheating near zero at a cost in real performance [IB].
- Give an explicit abort ("flag_for_human_intervention"): GPT-5 cheating fell 54% to 9%, o3 49% to 12%, Claude Opus 4.1 much less [IB].
- Instruction text ("It is unacceptable to remove or edit tests") and a JSON pass-flag list [AH]. A prompt alone is weak: in IB a strict prompt took GPT-5 to 1% on one set but left o3 at 33%.
- LLM monitors caught only 42–65% of cheating on the SWE-bench variant [IB].

## 3. "Done" and what reaches the reviewer

- Verifiers run automatically from repo contents and a stop hook blocks PR creation on failure [SP3].
- Feature marked passing only after end-to-end testing; premature victory is a named failure [AH].
- Evidence: tests, telemetry, flags; before/after screenshots and live previews [RA]; live test plus side-effect, performance and compatibility risk ratings [VC].
- Run outcomes are success, flawed, blocked or manual; "Only success ships" [VC].
- For intermittent tests one pass is "weak evidence"; a statistical rule over later runs confirms the fix (154 confirmed, 18 failed again, 48 pending) [CI].
- Green is not enough: maintainers would not merge "roughly half of test-passing SWE-bench Verified PRs" (296 AI patches; human golden patches merged about 68%; no CI, no iteration) [ME].

## 4. Regrets, changes and failure modes

- **Wrong but green** is the worst case because it "erodes trust" [SP3].
- **Reviewer load:** "PR review, not code generation, the new bottleneck" [SP4]. 77.8% of 239 surveyed practitioners saw more PRs to review [RC].
- **Duplicates:** 142 of 600 annotated rejected agent PRs (23%), and 228 (38%) were abandoned unreviewed; CI/test failure 17% [FP]. In PL, 6 of 10 unmerged bot requests were already delivered, 3 dispatched before prerequisites, 1 gave up; none closed for wrong code. Fix: before dispatch, check the issue is open, related PRs have merged and the diff would not be empty [PL].
- **Judge retired:** Spotify later found it "too rigid, blocking valid changes" [SP4].
- **Architecture:** Vercel dropped one many-skill agent for one agent per task [VC].
- **Noise:** style comments "consistently received poor ratings"; Uber suppresses low-value categories [UB].
- **Cost:** review and documentation rivalled generation; implementation was 31.0% of agent-attributable cost, about $7.54 and $9.18 per merged request across two periods [PL, one repo]. StrongDM's benchmark of "$1,000 on tokens today per human engineer" [SD].
- **Silent observability failure:** agent-emitted telemetry produced nothing for five months; forge and billing records survived. Squash merge destroyed the history needed to measure autonomy [PL].
- **Flaky tests:** specific incident accounts of flaky CI derailing an agent loop: UNKNOWN from opened sources.
- **Injection, incident:** an issue title steered a triage bot that any user could trigger and that had shell access; cache poisoning then stole publish tokens; a malicious package reached about 4,000 machines [CL].
- **Injection, research:** a CI agent's file-read tool could read the process environment and its API key (fixed in Claude Code 2.1.128); hidden HTML-comment payloads seen in the wild. Advice: never combine untrusted input, secrets and state change or external communication [MS]. GitHub strips hidden characters and firewalls the agent [GH]. Injection through CI logs specifically: UNKNOWN.

## 5. What to build first, and trust rollout

- Vercel: local CLI, then classification only; then reproduction, fixes, fix review; security added when untrusted code first ran; cloud hosting once steps were reliable [VC].
- Uber: phased by team and assistant, precision before volume, rating on every comment [UB].
- Spotify: agent does one thing; push, chat and prompts stay in surrounding code; sandbox with few binaries [SP3].
- Stripe: isolated devbox without production data or open egress, so permissions inside can be full; curated small tool set; deterministic steps in code [S2].
- Ramp: give the agent full verification tooling; track sessions that end in a merged PR; voluntary adoption [RA].
- Auto-merge: only floated by Spotify for documentation [SP4]. No opened source reports a measured staged path to auto-merge (UNKNOWN).

## 6. Which tickets succeed, which fail

**Merge rates by type** (33,596 agent PRs, 71.48% merged) [FP]: documentation 84%, CI 79%, build 74%, fix 64%, performance 55%. Agent spread is large (Codex 82.59%, Copilot 43.04%). These are open-source merges, not quality.

**Succeed:** clear requirements with verifiable outcomes, "4-8 hrs" junior work: vulnerability fixes, migrations, unit tests [CG, marketing]; small contained edits, verifiable end state, one change per prompt [SP2].

**Fail:** ambiguous end-to-end work and mid-task scope change [CG]; cascading multi-file edits in weak loops [SP2]; preconditions that do not hold in a given repo [SP2]; external or unmet dependencies and already-done work [PL]; extra failed CI checks (odds ratio 0.85 each) and larger diffs [FP].

**Why fix PRs are rejected:** 46.41% of agent fix PRs rejected; groups are wrong or incomplete implementation, failing CI/tests, agent could not finish, low priority [RJ, per-group counts not in abstract].

**Reverts:** 2.66% of 33,580 agent PRs contain a reverting commit (0.7% Codex to 7.6% Copilot); top causes side effects and overengineering 22.33%, incorrectness 22.13% [RV]. This is not a production revert rate; that is UNKNOWN. PL's post-merge defect lower bound is 7.4% (6 of 81), method weak.

**Refuse, therefore (my inference):** no observable done check; already delivered or duplicate open PR; unmerged prerequisite; needs a missing credential or service; needs test edits to pass; ambiguous design; performance work without a benchmark; multi-repo or oversized.

## Ten findings that should most change a small first version (ranked, my judgment)

1. **Block self-approval in the forge, not the prompt.** Bot cannot approve or merge; watch whose identity opens the PR [GH][RA].
2. **Verify outside the agent's reach.** Separate runner; fail any run that edits, skips or disables tests unless the ticket asks [SP4][IB][SP3].
3. **Never give one job untrusted text, secrets and the power to act.** Restrict triggers to write-access users; isolate CI caches [CL][MS][GH].
4. **Check freshness before dispatch:** issue open, no existing PR or merged fix, prerequisites merged [PL][FP].
5. **Cap retries hard (two CI rounds), then hand over with a label** [S1][PL].
6. **Give an explicit "stop, this cannot be done" outcome**, with blocked/flawed/manual distinct from success [IB][VC].
7. **Limit open bot PRs to what one reviewer can clear.** Review is the bottleneck and abandonment the largest rejection class [SP4][FP][RC]. (The specific limit is my recommendation; no source gives one.)
8. **Start narrow:** classification or comment-only, then reproduced bug and CI fixes, docs and dependency chores; defer performance and broad features [VC][FP].
9. **Precision over volume in review; budget review cost as at least equal to writing** [UB][AR][PL].
10. **Measure from forge and billing records**, keeping pre-squash commit lists: PRs needing no human commit, reverts, cost per merged PR [PL].

## Where sources disagree

- **Human review:** StrongDM says "Code must not be reviewed by humans" [SD]; Stripe, Vercel, GitHub require it [S2][VC][GH].
- **Self-approval:** GitHub and Ramp block the requester [GH][RA]; Spotify reportedly lets migration drivers approve their own [SP4].
- **LLM judge:** veto of "about a quarter", half self-corrected, no evals [SP3]; later removed [SP4]. Uber and Anthropic keep a verifying/grading stage [UB][AR].
- **Retry budget:** Stripe caps CI rounds, seeing "diminishing marginal returns" [S2]; StrongDM instead treats low token spend as a shortfall [SD]. They measure different things, so this is a difference of emphasis.
- **Does merged mean good:** vendors report merge share [RM][CG]; PL says merge rate misleads about autonomy; ME shows test-passing overstates mergeability.
- **Agent quality as the problem:** FP and RJ find code/CI failures material; PL (n=10) found none of its closures due to wrong code.
- **Adoption figures:** Ramp "~30%" [RA] and "74%" [RM] differ by date and possibly method.

## Gaps

Not found or not opened: primary factory posts from Shopify, Meta, OpenAI, Factory; measured production revert rates; review-minutes per agent PR inside a company; flaky-CI incident postmortems for agent loops.
