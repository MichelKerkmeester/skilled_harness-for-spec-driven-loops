# Iteration 10: Cross-cut ranking and verification

## Focus

This is the final pass. It reads iterations 1 to 9, reopens the cited code for the strongest recommendations, merges duplicates and ranks the result by value against effort and risk, grouped into fix waves with the test each fix needs. All five key questions were already answered, so this iteration answers none of them anew. It confirms, weakens or refutes the claims behind those answers.

## Actions Taken

1. Read `research.md` and the findings of iterations 3 and 7, which `research.md` summarises least.
2. Reopened the definition, posture, drain and runner code for the Q1 and Q2 claims: runtime default, runtime key pass-through, signal handling, drain retry routing, killed-run reason and the manual-run approval.
3. Reopened the approval ladder and its runner call site, the Telegram poll loop and probe, the listener status row, the queue claim and sidecar code, and the git-hook gate.
4. Reopened the spec-folder prompt line, the skill caps, the `review-then-fix` recipe, the installer throttles, the skill proposal template, the memory-full refusal, the advisor's hand-written `/bots:create` row and the post-rewrite hook.
5. Checked test coverage for the drain routing, the runner-kill reason and the transport `start()` loops.

## Findings

### Verification verdicts

1. **Confirmed: the runner has no signal handler.** A grep of `runner.ts` and `run-control.ts` for `process.on(`, `SIGTERM` and `SIGHUP` finds only code that signals child groups, never a handler for the runner itself [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/run-control.ts:310] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:653]. A killed run is closed later with reason `unknown` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:569], and the test asserts that value [SOURCE: .skilled/skills/system-skilled-bots/runtime/tests/runner-kill.vitest.ts:89].
2. **Confirmed: the drain retries `maxDurationReached` and `timeout`.** `NO_RETRY_FAILURES` holds only four reasons [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:195], and every other `failed` reason falls through to `retry` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:225-229]. **Weakened (test gap):** iteration 9 said no test pins this routing. A `routeOutcome` describe block already exists [SOURCE: .skilled/skills/system-skilled-bots/runtime/tests/request-queue.vitest.ts:397], but the assertions read cover only refusal routing [SOURCE: .skilled/skills/system-skilled-bots/runtime/tests/request-queue.vitest.ts:407-408]. So the fix extends that block rather than adding a new file.
3. **Confirmed, with a narrowing nuance: standing grants ignore the run's injection warnings.** `decideApproval` reads only the kind and the grant [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/approval-ladder.ts:77-80]. The runner reaches the grant only under extra lexical guards: no options, one named kind, a word-list match and a grant-eligible word [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:1888-1897]. None of those guards reads `injectionWarnings`, which the runner already carries [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:206-207]. The guards make a grant hit narrower than iteration 3 implied, but they do not check the target or the request's origin, so both recommendations stand.
4. **Confirmed and sharpened: the Telegram poll loop cannot tell a revoked token from a transient failure.** The probe classifies HTTP 401 as `rejected` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-telegram.ts:397-398], but `pollOnce` maps every non-409 status to `poll-failed` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-telegram.ts:777-781]. The loop then sleeps 5 s and polls again forever [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-telegram.ts:936-943] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-telegram.ts:69]. The fix can reuse the probe's 401 check. The listener status row knows only `up` and `down` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/status.ts:154]. No Telegram `start()` test was found, while the Slack transport's `start()` is tested [SOURCE: .skilled/skills/system-skilled-bots/runtime/tests/channel-transports.vitest.ts:853].
5. **Confirmed: an absent runtime defaults to `native`, which posture always refuses.** [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:126] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:270] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/posture.ts:95-96]. The misplaced doc comment from iteration 1 is still there [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:123-124].
6. **Confirmed: unknown runtime keys pass through silently.** `parseRuntime` spreads the raw object [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:274], and only three keys are forwarded [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/posture.ts:45].
7. **Confirmed: a manual run approves drift with no notice.** The drift check runs only for non-manual runs, and a manual run calls `approveDefinition(..., by: 'manual-run')` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:1261-1277].
8. **Code path confirmed, race still inferred: the stale-sidecar deletion.** `writeOwner` removes a dead holder's sidecar and retries [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts:542-545], and a lost rename deletes the path it wrote [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts:562-566]. That path can by then hold the winning drain's sidecar. A two-claimer test is needed to prove the race [INFERENCE: interleaving was not executed, per the no-tests constraint].
9. **Confirmed: a skill proposal ships a placeholder and a host-local path, and nothing refuses confirm on the placeholder.** The template writes "Rewrite this line before the skill goes live." [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/skill-proposal.ts:138] and the absolute run folder [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/skill-proposal.ts:129]. A grep of `runtime/lib` finds that string nowhere else, so no confirm-time check reads it. The advisor discovers skills only through `graph-metadata.json` [SOURCE: .skilled/skills/system-skilled-advisor/runtime/lib/scorer/projection.ts:1570].
10. **Confirmed: `spec_folder` reaches the prompt unvalidated** as "Treat it as the answer to the spec folder question" [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:612-616].
11. **Confirmed (throttle), inferred (absence of detection): the kept-alive jobs restart on a fixed 60 s throttle** [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/installer.ts:205-211]. This pass did not grep again for crash-loop detection, so that absence rests on iteration 8.
12. **Confirmed: the advisor's `/bots:create` row is hand-written** with its own keywords [SOURCE: .skilled/skills/system-skilled-advisor/runtime/lib/scorer/projection.ts:793-797]. The drift guard's `ownedSignals` uses are all metadata projections [SOURCE: .skilled/skills/system-skilled-advisor/runtime/tests/command-bridges-drift-guard.vitest.ts:141] [SOURCE: .skilled/skills/system-skilled-advisor/runtime/tests/command-bridges-drift-guard.vitest.ts:266], which is consistent with iteration 7's finding that no subset assertion exists.
13. **Confirmed: the skill caps block most Skilled skills.** The caps are 16,384 bytes per body and 20,480 per list [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/skills.ts:29-32], with no path segment allowed in a name [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/skills.ts:26]. Measured again: `sk-git/SKILL.md` is 33,735 bytes, `deep-review/SKILL.md` 23,873 and `sk-code/SKILL.md` 14,831 (wc -c, this iteration).
14. **Confirmed: `review-then-fix` edits code in the shared tree** (`isolation: shared`) [SOURCE: .skilled/skills/system-skilled-bots/assets/recipes/review-then-fix/bot.txt:7].
15. **Weakened: the memory room check at proposal time.** The `memory-full` refusal exists at write time [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/memory.ts:237-240]. The proposal path checks type, length and secrets [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2020-2038], and no room check appeared in the lines read. The full raising path was not read, so the claim is likely but unconfirmed.
16. **Confirmed: the git-hook gate silently drops commit bots** when `gitHookTrigger` is false [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts:297].
17. **Confirmed: post-rewrite has no bots leg** and says the commit pairs on stdin are unused [SOURCE: .skilled/scripts/git-hooks/post-rewrite:5-10].
18. **Refuted: none.** No claim reopened in this pass was contradicted by the code. CLI `--json` usage and exit-code findings (iteration 5) and the same-user secrets threat model (iterations 8 and 9) were not reopened, so they stay at their original confidence.

### Ranked table

Effort is S, M or L. Risk is the risk of making the change. Wave 1 is small, safe and high-value. Wave 2 is observability and integration correctness. Wave 3 is larger design work.

| Rank | Recommendation | Evidence | Effort | Risk | Verdict | Wave | Test needed |
|---|---|---|---|---|---|---|---|
| 1 | Add a SIGTERM/SIGHUP handler to the runner that signals the child group, writes a `runner-killed` terminal record and releases the lease. Merges iteration 2 rows 1 and 5. | runner.ts:569, run-control.ts:310 | M | med | confirmed | 1 | Update `runner-kill.vitest.ts:89` to expect `runner-killed`. Add a signal test that spawns the runner, sends SIGTERM and asserts the record, the child group gone and the lease released. |
| 2 | Quarantine `maxDurationReached` in the drain, and make a `timeout` retry opt-in. | request-drain.ts:195,225-229 | S | low | confirmed (test gap weakened) | 1 | Extend the `routeOutcome` describe block (request-queue.vitest.ts:397) with a table of failed reasons. |
| 3 | Stop a Telegram listener on HTTP 401 from `getUpdates`, reusing the probe's 401 check. Give all three listeners one capped exponential backoff and a credential-rejected needs-you item. | channel-telegram.ts:397,777-781,936-943 | S-M | low | confirmed | 1 | A `start()` loop test with a 401 `getUpdates` fixture that asserts the loop ends and raises one item. |
| 4 | Skip standing grants for a run whose request tripped a `high` injection rule. | approval-ladder.ts:77-80, runner.ts:1888-1897,206 | S | low | confirmed (narrower scope) | 1 | A runner test: a granted kind plus an injection warning still asks. |
| 5 | Refuse an absent runtime as `runtime-undeclared`, and fix the misplaced comment. | definition.ts:123-126,270, posture.ts:95-96 | S | low | confirmed | 1 | A definition test for a missing runtime block. Check that the existing `executor-kind-native` tests still pass. |
| 6 | Refuse unknown runtime keys and schema-check the forwarded ones. Add did-you-mean suggestions. | definition.ts:274, posture.ts:45 | S | low | confirmed | 1 | Definition tests for a typo key (`reasoning_effort`) and a bad `reasoningEffort` value. Check that every recipe still parses. |
| 7 | When a manual run approves drift, print the drifted files and record `approval-renewed-over-drift`. Optionally require `--approve`. | runner.ts:1261-1277, approval.ts:162-171 | S | low | confirmed | 1 | A runner test: a drifted manual run records the observation and lists the files. |
| 8 | Default `review-then-fix` to `isolation: worktree`. | review-then-fix/bot.txt:7 | S | low | confirmed | 1 | A recipe-instantiate test asserts the isolation value. The checker passes on the instantiated bot. |
| 9 | Fix the stale-sidecar race: remove only your own sidecar, and age a claim without a sidecar from its claim time. | request-queue.ts:542-545,562-566 | S | low | race inferred | 2 | A deterministic two-claimer test beside race.vitest.ts with a pre-seeded dead sidecar. |
| 10 | Report listener health: record each poll's last success or error, add a `degraded` state and flag it in `/doctor:bots`. Report kept-alive jobs that are crash-looping. Merges iteration 8 row 3 and iteration 9 row 2. | status.ts:154, installer.ts:205-211 | M | low | confirmed / absence inferred | 2 | Status tests for a listener in an error loop and a job with repeated exits. Add playbook scenarios to the channels category. |
| 11 | Refuse to confirm a skill proposal that still holds the placeholder or an absolute run path. Install proposals under a bots-owned folder, or generate and validate `graph-metadata.json`. Merges iterations 4 and 6. | skill-proposal.ts:129,138, projection.ts:1570 | S (refuse) / M (metadata) | low / med | confirmed | 2 | An answer test: confirm refuses while the placeholder is present. An advisor projection test sees the installed skill. |
| 12 | Validate `spec_folder` in the parser and the checker. Later, inject the packet's goal slice and add an optional `validate.sh` postcheck. | dispatch.ts:612-616, definition.ts:420-424 | S (validate) / M (goal) | low / med | confirmed | 2 (validate), 3 (goal) | Definition tests for bad shapes. A checker test for a folder that does not exist. |
| 13 | Make the checker report `trigger.git-hook-disabled` when a bot has a git-hook trigger while `gitHookTrigger` is false. | request-queue.ts:297 | S | low | confirmed | 2 | A bot-check fixture with the trigger set and the config flag false. |
| 14 | Make the advisor drift guard assert that the hand-written bots bridge keywords are a subset of `ownedSignals`, or derive the row. Pin the misrouted prompts as fixtures. | projection.ts:793-797, drift-guard.vitest.ts:141,266 | S | low | confirmed | 2 | The new subset assertion, plus routing fixtures for the two prompts from iteration 6. |
| 15 | Check memory room when a proposal is raised. Dedupe repeated facts. | memory.ts:237-240, runner.ts:2020-2038 | S | low | weakened (not fully traced) | 2 | Read the full raising path first. Then add a runner test: a full memory raises no review item. |
| 16 | Add a reference form for pinned skills (digest-pinned, read instead of inlined) so hub modes and large skills can be named. | skills.ts:26,29-32 | M | low | confirmed | 3 | Skills tests: a reference entry pins its digest and refuses on change. A size-cap test for inline entries is unchanged. |
| 17 | Add a bots leg to post-rewrite that supersedes requests for rewritten SHAs, or key commit requests by patch-id. | post-rewrite:5-10, request-queue.ts:305-309 | M | low | confirmed | 3 | A hook test that feeds `<old> <new>` pairs and asserts one live request per bot. |
| 18 | Narrow standing grants by target (recipient, channel or domain), and log grant issue and revoke events. | approval-ladder.ts:77-80, state-root.ts:383,415-427 | M | med | confirmed | 3 | Ladder tests for matching and non-matching targets, and a history file test. |
| 19 | Write down the secrets threat model (same OS user, detection-based separation). Prefer the keychain backend, and match encoded variants. | dispatch.ts:378-379 (iteration 8) | M | med | not reopened (inferred) | 3 | A dispatch test: a base64-encoded secret in output is withheld. |
| 20 | CLI: emit a `usage` refusal object under `--json`, give each verb its own help, add an internal-error exit code, and give write verbs a JSON form. | iteration 5 | S-M | low-med | not reopened | 3 | CLI tests for `--json` usage errors and the exit codes. |

## Questions Answered

None newly answered. All five were answered in iterations 1 to 9. This pass confirms 15 of the claims behind them, weakens 2 (the drain test gap and the memory room check), leaves the sidecar race inferred, and refutes none.

## Questions Remaining

- The default read and network policy of the Codex and Cursor OS sandboxes (UNKNOWN since iteration 9).
- Whether the memory-proposal raising path checks room anywhere outside the lines read (rank 15).
- Whether `git rebase` fires post-commit for each replayed commit (UNKNOWN since iteration 7).

## Ruled Out

- Rereading every iteration in full. `research.md` already summarises iterations 1 to 6, 8 and 9, so only iterations 3 and 7 were read in detail.

## Reflection

- What worked: reopening the call site as well as the function caught nuance a function-only read misses. The runner's lexical grant guards narrowed rank 4, and the probe's 401 branch gives rank 3 a ready-made check.
- What did not work: confirming that something is absent across a whole file needs a full read or a precise grep. Rank 15 stays weakened because only a slice of the raising path was read.
- What I would do differently: before ranking, grep each "missing X" claim against its whole module.

## Recommended Next Focus

Synthesis: fold this ranked table into `research.md` as the final ordering. Before wave 2 starts, trace rank 15 fully, and run the two-claimer test for rank 9 in the implementation packet.
