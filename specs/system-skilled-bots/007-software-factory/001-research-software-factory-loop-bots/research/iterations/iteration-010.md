# Iteration 10: Settling the design

## Focus
Fix the write and commit posture, give the final loop of the four bots, rule on contradictions, order runtime changes and phases.

## Actions Taken
Read the prompt pack, strategy sections 3 and 11-12, cross-checks 002 to 009 and the published-factory scout. Reopened the runner, delivery, isolation, seatbelt and drain lines the design rests on, and a few reference lines. Nothing was run.

## Findings

### F1 Posture decision
Write bots run `cli-codex` with `workspace-write` and network off. The child edits and tests; it never commits. The host commits, checks the diff and publishes. In v1 the host is an operator-side publisher script; later the runner.
- Codex keeps a linked worktree's gitdir read-only, so the child cannot commit [SOURCE: specs/system-skilled-bots/context/repositories/codex-main/codex-rs/protocol/src/permissions.rs:2373]. Delivery counts commits and ends `no-commits` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/pull-request.ts:571]. A tree with uncommitted changes is kept [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/isolation.ts:687] and its path is on the run record [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2569].
- The fan-out builder passes only `--sandbox` and `approval_policy=never` [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:4595].
- Runtime code touched by the host commit: none in v1; later runner.ts before delivery [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:3390], reusing the pinned git options (hooks off) [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/pull-request.ts:212].
- Loses, claude-code with allow rules and its temp folder: allow list is empty [SOURCE: .claude/settings.json:4], the seatbelt roots lack `/private/tmp/claude-<uid>` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:1375], per-kind writable paths are empty [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/seatbelt.ts:78], a commit was never shown, and reads and network stay open. Touches fanout-run.cjs:4622 and seatbelt.ts. Kept as the second candidate.
- Loses, per-run sandbox: the child is handed the push token [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/sandbox.ts:677], bypassing runner push guards; live vendor adapters and model access are unproven (cross-check 006).
- Loses, codex full access: the only no-change route that commits, with no OS boundary for a bot reading ticket text. Operator fallback only.
- Live probe (one run, scratch repo): the run completes, an edited file is left in the tree, the repo's test command passes inside the sandbox, `git commit` is refused, an outbound request fails, the tree is kept, and a host commit of that tree succeeds. UNKNOWN until run; dependencies, sockets and `validate.sh` inside the sandbox are the likeliest failures.
- Inference: v1 should run write bots with `isolation: shared` in a dedicated clone per bot, which the publisher resets and installs before enqueue. A fresh worktree has no installed dependencies and starts from checkout HEAD [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/isolation.ts:506]. `deliver` is refused with shared isolation [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:870], which is fine because the publisher delivers.

### F2 Shape common to all four bots
Trigger: operator-side feeder calls `bots enqueue --key --prompt` [SOURCE: .skilled/bin/bots.cjs:1419]; a bot child cannot [SOURCE: .skilled/bin/bots.cjs:515]. No GitHub event can start a bot [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:43]. Carrier: one bot, one run per unit, park and resume in the same files; no chain, no `/deep:loop`, no `/speckit:*` command in v1 (the skills are loaded by the body; headless command runs are unproven). Text is untrusted. No postcheck as test gate. Child end states: done, blocked (reason), no-op; the feeder maps runtime failures and timeouts to the tracker. Every bot refuses: no observable done check, needs a credential or service, needs test edits to pass, touches `bots/`, CI or agent config, multi-repo, or too large. The publisher also refuses those paths and secrets, never runs repo code, never force-pushes and never merges.

### F3 Ticket to pull request
- Trigger: ticket in the trigger state; key `tracker:ticket:entry`. Feeder checks: ticket open, no open PR for it, prerequisites merged, no open question for this bot, bot-PR cap not reached.
- Carrier: one `cli-codex` bot bound to a phase parent; spec packet per ticket.
- Steps: write spec and plan; park with options approve, change, reject; on approval implement with sk-code; run tests; fresh-context self-check is advisory only.
- Checks: tests in the sandbox, `validate.sh --strict`, publisher diff guard, then repo CI and the reviewer.
- Stops: plan (question), pull request (person merges). Standing grants and bypass answer only option-free questions [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:3048].
- Limits: 3,600 s per window [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts:99], 2 local fix rounds, 1 plan revision, 3 open bot PRs (my numbers, except that 2 rounds matches Stripe).
- Reviewer: a separate read-only bot on another model, plus a person.
- End states: PR opened, waiting on plan, blocked, rejected.
- One ticket at a time: an open question quarantines other requests [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:293], so the feeder holds them back.

### F4 CI and bug fixer
- Trigger: feeder sees failed CI on an open same-repo bot PR (key `pr:sha`), or a labelled bug ticket (then it follows F3).
- Carrier: `cli-codex`; feeder checks out the PR branch and clips the failing log into the prompt.
- Steps: diagnose with stated confidence; reproduce; fix; rerun the failing test.
- Checks: publisher rejects deleted or skipped tests; repo CI on the pushed head.
- Stops: none before the push on the bot's own PR branch; person merges. Protected path: ask.
- Limits: 2 attempts per PR, counted by the feeder; stop if the head moved, a person pushed, or nothing changed [SOURCE: specs/system-skilled-bots/context/repositories/machinist-main/docs/factory.md:628] [SOURCE: specs/system-skilled-bots/context/repositories/SWE-AF-main/swe_af/app.py:423].
- Reviewer: reviewer bot on the new head.
- End states: pushed, flaky or infrastructure (report, no push), blocked, no-op.
- Refuses: forks, PRs a person owns, failures it cannot reproduce.

### F5 Review and fix rotation
- Trigger: feeder sees an unreviewed head on a bot PR; key `pr:sha`. Fix half: blocking findings on that head.
- Carrier: two bots. Reviewer is `read-only`, different model; publisher posts its final text as a comment. Fixer is a write bot with the F4 mechanics.
- Steps: review diff against ticket; findings with path and line and a verdict; fixer addresses blocking ones; reviewer rereads the new head.
- Checks: verdict names the head sha; findings are verified by the reviewer before posting.
- Stops: never approves; person merges.
- Limits: 2 fix rounds, stop when the same finding survives a round or nothing is pushed (Archon allows 4 rounds, which I do not copy) [SOURCE: specs/system-skilled-bots/context/repositories/Archon-main/.archon/workflows/sdlc/deliver/archon-deliver.yaml:86].
- End states: clear for human review, handed to person, no-op.
- Refuses: unchanged head, diff too large to read, forks.

### F6 Upkeep
- Trigger: cron with precheck that prints `[SILENT]` when its own PR is open.
- Carrier: `cli-codex`, dedicated clone, one chore type per bot.
- Steps: baseline tests first; pick one evidenced small change; edit; retest.
- Checks: tests, diff guard, CI. Stops: PR only. Limits: 1 open PR, 1 change per tick, pause after 2 consecutive failures (operator or feeder applies it) [SOURCE: specs/system-skilled-bots/context/repositories/machinist-main/RSI.md:62].
- Reviewer: reviewer bot plus person. End states: PR, `[NO-UPDATE]`, blocked.
- Refuses: red baseline, performance work without a benchmark, major upgrades.

## Contradictions and rulings
| Claim | Ruling | Evidence |
|---|---|---|
| Iterations 2, 4: a GitHub event starts the fixer or reviewer | False; poll | definition.ts:43 |
| Iteration 3: wrapped claude, opencode or pi carry writes | None works as built | cross-check 003; seatbelt.ts:78 |
| Iteration 5: config re-read is a gap to fix first | False | runner.ts:2853 (cross-check 005) |
| Postcheck is the test gate | No: 60 s, host, unconfined, terminal | runner.ts:197, 3173 |
| Iteration 7: pull-request is a gate stop to build | Drop; a person merges anyway | pull-request.ts (cross-check 007) |
| Iteration 4: nothing keys on a ticket | `enqueue --key` does | bots.cjs:1419 |
| Iteration 1: Archon, Machinist stop at a human merge | Both can auto-merge; do not copy | cross-check 001 |
| Iteration 1: zeroshot 4 rounds, Symphony 20 turns per ticket | 10; per session | cross-check 001 |
| Branch prefix guard stops fixer loops | Not when pushing to the PR branch; store a count | cross-check 001 |
| Plan question can be grant-answered | Only if option-free | runner.ts:3048 |
| Iteration 9: shared fixes reach bots automatically | Pinned parts need re-approval; unpinned change unseen | cross-check 009 |
| Iteration 8: add a GitHub event source first | Poller first, webhooks later | cross-check 008 |

## Runtime changes, in order (none required for v1 if the probe passes)
| # | Change | File | Unblocks | Size | Operator script instead? |
|---|---|---|---|---|---|
| 1 | Host commit plus diff guard before delivery, pinned commit id | runner.ts, pull-request.ts | built-in delivery | medium | yes (v1) |
| 2 | Hold or defer per ticket instead of quarantine | request-drain.ts, runner.ts | several tickets in flight | medium | yes, feeder holds back |
| 3 | Deliver to an existing PR branch; base tree on delivery base | isolation.ts, pull-request.ts | fixer in worktrees | large | yes |
| 4 | Per-tree setup step | runner.ts, repo-config.ts | tests in worktrees | medium | yes, dedicated clone |
| 5 | Send plan text with the question | dispatch.ts, delivery.ts | answering from phone or ticket | medium | yes |
| 6 | Postcheck timeout, output, confinement | runner.ts | runtime test gate | medium | yes, repo CI |
| 7 | GitHub event source and PR fields | definition.ts, event-adapters.ts | webhooks | medium | yes, poller |
| 8 | claude-code writable temp root and allow flags | seatbelt.ts, fanout-run.cjs | a second write executor | small | partly: allow rules in settings, not the temp root |

## Build phases
0. Probe (F1). Check: all seven observations recorded.
1. Ticket bot, feeder, publisher on a scratch repo. Check: one real ticket gives one PR by a bot identity after a recorded plan approval; the same key again makes no run; a diff touching `bots/` is refused.
2. Reviewer bot. Check: one comment per head sha, none on an unchanged head, no approval.
3. CI fixer. Check: a planted failure is fixed on the same branch; a third attempt is refused; a skipped test is refused.
4. Review-fix rotation. Check: a planted blocking finding is fixed and re-reviewed, and the loop ends by round 2.
5. Upkeep. Check: a second tick with its PR open prints `[SILENT]`.
6. Recipes with one repo profile, then runtime changes 1 to 3. Check: `/bots:create --recipe` installs a bot on a second repo and phase 1 passes there.

Ticket ships first: the other bots act on pull requests it produces and reuse its feeder and publisher.

## What stays out
Auto-merge, webhooks, chains, `/deep:loop` and `/speckit:*` carriers, cloud agents, delegated runs, parallel tickets, forks and people's PRs, a create command, a second tracker.

## Only the operator can decide
First tracker; the publisher's identity (a separate bot account or App, inference: an author cannot approve their own PR); whether CI may run agent-written code with repo secrets; the limit numbers; whether full access is an acceptable fallback if the probe fails.

## Questions Answered
The loop-shapes question. The headless-workflow question stays open: the carrier is chosen, but no live run exists.

## Questions Remaining
Can a bot run a Skilled workflow headless (needs a live run).

## Recommended Next Focus
Synthesis, then the Phase 0 probe.
