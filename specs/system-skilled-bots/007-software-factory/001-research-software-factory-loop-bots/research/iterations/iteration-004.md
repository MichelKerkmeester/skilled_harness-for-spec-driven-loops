# Iteration 4: Reviewer independence, stuck-loop limits and the loop shape of each bot

## Focus
What the bots runtime enforces against runaway or self-approving loops, and what each of the four bots must copy or add.

## Actions Taken
- Read the cross-check parts on CI, review and upkeep loops, and iterations 2 and 3.
- Read retry, fatigue, spend, lease, idempotency, event filter, postcheck, delivery and recursion-guard code. Nothing was run.
- Line-checked reference lines by keyword. Published web factories were not rechecked.

## Findings
1. Failing bot. A failed request is retried up to RETRY_BOUND 3 with a delay from 30 s doubling to 15 min, then quarantined; postcheck failure, cost cap, stuck error, output cap, lost lease and a spent time budget are never retried. After a streak of failed runs (default 10, repo-wide fatigueThreshold) the bot is disabled with a needs-you item. An operator pause refuses runs. stuckRepeats ends a run that repeats one tool error. There is no provider-style circuit breaker per ticket or pull request. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts:49] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts:810] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:220] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/routine-state.ts:41] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/repo-config.ts:446] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2322] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/stuck-judge.ts:159] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2707]
2. Spend. budget.maxCostUsd caps one request and needs the credential gateway; budget.maxWindowCostUsd with windowHours (default 24) caps one bot across runs and pauses it behind a decision item. The window counts only metered or gateway dollars, so subscription runs are invisible to it (inference from the basis filter). A search of runtime/lib for maxTokens, totalTokens, tokenLimit, maxRuns, runsPerDay and perDay showed no token cap and no run-count cap, and maxIterations was seen only as a declared default in runner.ts. No cap spans all bots was found: UNKNOWN beyond that search. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:725] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:76] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/spend-window.ts:507] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/spend-window.ts:6] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:3539] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:1855] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts:793]
3. Duplicates. The lease is keyed by bot, repository and spec folder, so it stops two runs of one bot, not two bots, and not a later second run for the same ticket. The event idempotency key is the source plus delivery id, so it only drops redeliveries. The open pull request check matches only the same head branch and base, and each run makes a new branch. Nothing keys on ticket, pull request number or failing check. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:497] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2171] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-record.ts:146] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-record.ts:158] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/pull-request.ts:619]
4. Self-reaction. A trigger filter is a list of event types plus at most one field equals value; no sender or self filter was found by searching event-adapters.ts, event-intake.ts and event-poll-clickup.ts for sender, actor, ignoreSelf, selfEvent, [bot] and author. A sender.type filter would use up the only field (inference), and the GitHub prompt carries only event and action. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-record.ts:432] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/event-adapters.ts:119]
5. Second reviewer in one run. A child can start one through its shell: a bot-launched child has its own executor kind on SPECKIT_CLI_DISPATCH_STACK, and the audited runner refuses only the same kind, so another CLI kind is allowed; a raw binary call is not guarded, and the other CLI needs its own login (inference; no live run seen). The builder writes that reviewer prompt and reads its verdict, so this is advice and not an enforced gate (inference). [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:1090] [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:1186] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:389]
6. Postcheck can refuse delivery: a failing postcheck makes the run failed, and delivery is skipped as run-not-completed. It is bounded at 60 s (PRECHECK_TIMEOUT_MS; only runner.ts sets or reads precheckTimeoutMs in runtime/lib and bots.cjs passes none by that search), so a model review or a slow test suite does not fit. It runs in the run tree, so a script taken from that tree can be edited by the builder (inference). [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:197] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:3172] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:3376] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:971]
7. Separate reviewer bot. A GitHub pull_request event can start one, but it gets only event and action, not the number, head or repository pull request. It must be told in its definition how to find the work: list open pull requests whose body says Opened by bots for run, skip those already reviewed at the head SHA, fetch that head, treat title, body and diff as untrusted, and post with its own credential, because the child gets no bots run token. Its tree starts from the checkout HEAD, so it must fetch the head itself. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/event-adapters.ts:119] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/pull-request.ts:619] [SOURCE: .skilled/bin/bots.cjs:4062] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/isolation.ts:535]
8. A chain can start a second bot after a completed run, which gives a different executor and model, but it carries no payload and does not advance after an answered gate (iteration 2), so it is not the v1 carrier. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:628] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:591]
9. Copyable limits from the references: 2 CI fix cycles (specs/system-skilled-bots/context/repositories/SWE-AF-main/swe_af/execution/schemas.py:1086), a ban on skipping or loosening tests (specs/system-skilled-bots/context/repositories/SWE-AF-main/swe_af/prompts/ci_fixer.py:30-56), stop when the head moved or nothing was pushed (specs/system-skilled-bots/context/repositories/SWE-AF-main/swe_af/app.py:422-434), stored retry count and no run after a person pushed (specs/system-skilled-bots/context/repositories/machinist-main/docs/factory.md:621-640), 4 review rounds (specs/system-skilled-bots/context/repositories/Archon-main/.archon/workflows/sdlc/deliver/archon-deliver.yaml:86-88), verdict derived by code (specs/system-skilled-bots/context/repositories/extensions-main/skills/github-pr-reviewer/scripts/publication.py:13-50), open bot pull request cap before the model starts (specs/system-skilled-bots/context/repositories/agentics-main/workflows/ci-coach.md:7-20). [SOURCE: specs/system-skilled-bots/context/repositories/SWE-AF-main/swe_af/execution/schemas.py] [SOURCE: specs/system-skilled-bots/context/repositories/SWE-AF-main/swe_af/prompts/ci_fixer.py] [SOURCE: specs/system-skilled-bots/context/repositories/SWE-AF-main/swe_af/app.py] [SOURCE: specs/system-skilled-bots/context/repositories/machinist-main/docs/factory.md] [SOURCE: specs/system-skilled-bots/context/repositories/Archon-main/.archon/workflows/sdlc/deliver/archon-deliver.yaml] [SOURCE: specs/system-skilled-bots/context/repositories/extensions-main/skills/github-pr-reviewer/scripts/publication.py] [SOURCE: specs/system-skilled-bots/context/repositories/agentics-main/workflows/ci-coach.md]

## Per-bot tables

### Ticket to pull request

| Need | Best reference | Already in bots runtime | What to add and where | Enforced by |
|---|---|---|---|---|
| One ticket, one pull request | UNKNOWN (no reference line opened for a ticket key) | no: same head only, .skilled/skills/system-skilled-bots/runtime/lib/pull-request.ts:619 | work key (bot, ticket id) claimed in request-drain/intake before a tree is made | code |
| Build rounds, then blocked | specs/system-skilled-bots/context/repositories/cc-sdd-main/tools/cc-sdd/templates/agents/claude-code-skills/skills/kiro-impl/SKILL.md:133-136 | no: retry only, .skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts:49 | stored per-ticket round count; prompt says 2 rejected rounds then stop | code (count), prompt (rounds in run) |
| Tests pass before delivery | UNKNOWN | partial: postcheck, .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:3172, 60 s | definition key for postcheck timeout | code |
| Independent review | specs/system-skilled-bots/context/repositories/extensions-main/skills/github-pr-reviewer/scripts/publication.py:13-50 | no | reviewer bot, other model; verdict parsed by code | code and prompt |
| Plan and PR stops; human merge | specs/system-skilled-bots/context/repositories/Archon-main/.archon/workflows/sdlc/deliver/commands/ci.md:34 | yes: decision hold .skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts:793; merge is a person .skilled/skills/system-skilled-bots/runtime/lib/pull-request.ts:619 | open ready, not draft, if CI skips drafts | prompt for plan stop, code for no merge |

### CI and bug fixer

| Need | Best reference | Already in bots runtime | What to add and where | Enforced by |
|---|---|---|---|---|
| 2 fix cycles per PR | specs/system-skilled-bots/context/repositories/SWE-AF-main/swe_af/execution/schemas.py:1086 | no | persisted count per PR in routine state | code |
| No test weakening | specs/system-skilled-bots/context/repositories/SWE-AF-main/swe_af/prompts/ci_fixer.py:30-56 | no | postcheck diff check for deleted or skipped tests and CI files | code and prompt |
| Head moved, person pushed, no push | specs/system-skilled-bots/context/repositories/SWE-AF-main/swe_af/app.py:422-434 | no | compare head SHA and author before push in pull-request.ts | code |
| Flaky or infrastructure: no push | specs/system-skilled-bots/context/repositories/agentics-main/workflows/repo-assist.md:523-528 | no | body rule; rerun count per SHA stored | prompt (class), code (count) |
| Push to the existing PR branch | UNKNOWN | no: new branch per run, .skilled/skills/system-skilled-bots/runtime/lib/isolation.ts:535 | target-branch on the request; isolation and delivery accept it | code |

### Review and fix rotation

| Need | Best reference | Already in bots runtime | What to add and where | Enforced by |
|---|---|---|---|---|
| Fresh reviewer, max 4 rounds | specs/system-skilled-bots/context/repositories/Archon-main/.archon/workflows/sdlc/deliver/archon-deliver.yaml:86-88 | no | round count per PR; hand to a person at the cap | code |
| Verdict owned by publisher | specs/system-skilled-bots/context/repositories/extensions-main/skills/github-pr-reviewer/scripts/publication.py:13-50 | no | publisher step that derives the verdict and binds head SHA; never APPROVE | code |
| Threads and authors | specs/system-skilled-bots/context/repositories/zeroshot-main/docs/guides/forge-delivery.md:286-292 | no | act on write-access authors only; resolve only addressed threads | prompt now, code later |
| No self-trigger | specs/system-skilled-bots/context/repositories/machinist-main/docs/factory.md:621-640 | no sender filter, .skilled/skills/system-skilled-bots/runtime/lib/request-record.ts:432 | list-of-conditions filter or marker plus head SHA ledger | code |
| Builder is not reviewer | specs/system-skilled-bots/context/repositories/machinist-main/docs/factory.md:621-640 | partial: a second bot can pick its own executor | different model in reviewer definition; code check that they differ is optional | prompt and definition |

### Upkeep

| Need | Best reference | Already in bots runtime | What to add and where | Enforced by |
|---|---|---|---|---|
| Cap on open bot PRs | specs/system-skilled-bots/context/repositories/agentics-main/workflows/ci-coach.md:7-20 | no; precheck exists (.skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2327) | precheck script counting open bot PRs (60 s is enough, inference) | code (precheck script) |
| One small change, no-op allowed | specs/system-skilled-bots/context/repositories/machinist-main/examples/automations/rsi-nightly.md:10-12 | UNKNOWN ([NO-UPDATE] not reopened) | body rule plus diff size check in postcheck | prompt and code |
| Pause on repeated failure | specs/system-skilled-bots/context/repositories/machinist-main/docs/factory.md:621-640 | yes, at 10: .skilled/skills/system-skilled-bots/runtime/lib/routine-state.ts:41 | per-bot threshold 2 to 3 | code |
| Spend cap | UNKNOWN | yes, metered only: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:76 | set maxWindowCostUsd; add a runs-per-day cap for subscription executors | code |
| Independent review | specs/system-skilled-bots/context/repositories/extensions-main/skills/github-pr-reviewer/scripts/publication.py:13-50 | no | same reviewer bot | code and prompt |

## Review in v1
Recommendation (inference): a separate reviewer bot on a different executor and model, started by a schedule (a pull_request event also works), reading open bot pull requests and posting a comment-only verdict tied to the head SHA; a person merges. One run stays one builder. This is chosen over an in-run reviewer (builder controls it), postcheck (60 s) and a chain (no payload, stalls after a gate). Without new code the separation is definitional: no code stops a merge on a missing verdict; a required status plus branch protection would, and that is user repo setup.
Evidence rule: the reviewer reads the diff at a named head SHA and runs or reads current-head CI itself; the builder's claim and builder-written tests do not count alone (inference built on the references above).

## Must be added in code
- Work key per ticket, PR and failing check (intake/drain) with stored attempt and round counts
- Named event fields to the prompt (PR number, head SHA, repository) in event-adapters.ts
- Postcheck timeout as a definition key (definition.ts, runner.ts:3173)
- Run on an existing PR branch (isolation.ts, pull-request.ts)
- Trigger filter with sender condition
- Runs-per-window cap for unmetered executors (spend-window.ts or slot accounting)

## Ruled Out
- Postcheck as the review step: 60 s bound.
- In-run second model as an enforced gate: the builder controls it.

## Dead Ends
- None definitive.

## Edge Cases
- Ambiguous input: none.
- Contradictory evidence: none new.
- Missing dependencies: none.
- Partial success: tool budget reached; published factories and some cross-check reference lines were not opened.

## Sources Consulted
- runtime/lib files cited above
- scratch/crosscheck-iteration-001.md, iterations 2 and 3

## Assessment
- New information ratio: 0.78
- Questions addressed: reviewer independence, stuck-loop limits, loop shapes (partly).
- Questions answered: reviewer independence, stuck-loop limits.

## Reflection
- What worked and why: searching each limit by name in runtime/lib showed which are real code.
- What did not work and why: large outputs were truncated and cost calls.
- What I would do differently: narrower searches.

## Questions Answered
- How do the reference projects keep the reviewer independent of the builder, and what review step, model split and evidence rule should the factory bots use so an agent does not approve its own work or its own tests?
- Which stuck-loop limits (CI rounds, retries, time, spend, no-progress detection, duplicate pull request guards) do working factories use, and which exist in the bots runtime or need adding?

## Questions Remaining
Seven of the ten, loop shapes among them (published factories unchecked).

## Recommended Next Focus
The repo profile: what it holds, where it lives, and how a bot reads it, including tracker, test command, base branch, model split, round caps and budget.
