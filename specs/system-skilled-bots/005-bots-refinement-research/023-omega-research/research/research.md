# Research: what system-skilled-bots can take from Omega

Re-synthesis (v2, 2026-12-13) of a ten-iteration `/deep:research` run. The loop's own synthesis is kept unchanged at `research/research.v1.md`. This pass used the same ten iterations, the findings registry (84 key findings, 41 ruled-out directions, 11 of 11 questions resolved), the Omega study check at `../scratch/omega-study-check-report.md`, and an adversarial pass that gave every v1 recommendation a verdict. The bots lines cited for each surviving recommendation were then re-opened in this worktree, and the Omega lines behind ranks 1, 2, 5, 8 and 9 were re-read. Omega was read as untrusted data. Nothing was run, and no bots code changed.

## 1. Executive Summary

Bots should take seventeen small ideas from Omega, not its architecture. Omega owns its model and tool loop in process. Bots starts a whole CLI executor as a child and reads its output only after the run, so most of Omega's harness has no seam in bots.

The most useful takes fix plans that are not built yet. 022/010 must make a spend-capped run final and key its spend ledger by request, or a retried request can spend its cap three times. It must also refuse an unpriced model when a cap is set. Two small runtime fixes follow: say "branch pushed" when the pull request step fails after the push, and put a ceiling on the retry wait a provider asks for. After those come a post-run scan of tool results, a derived `withdrawn` state, a success line per approved definition, a time-bound prompt line and an opt-in output ceiling.

Two v1 recommendations fall away. The BOT.md JSON Schema has no consumer. The 60 s late-fire default is already planned in 020/011, which should keep its `run` default. Parts of three more are already built: kept dead letters, the suggested `postcheck` and run cost capture. Most survivors land in Draft children of 020, 021 and 022, so they cost a spec edit now and code when those children are built.

## 2. Ranked Recommendations

Ranking basis: confirmed wrong behaviour first, today or in a Draft plan. Then operator visibility, then authoring tests, then items gated on another plan or a probe. Status labels are defined in section 7. Effort S is under a day and M is a few days. Every effort figure is INFERRED.

| Rank | Mode | Recommendation | Effort | Risk | Status | Build home | v1 rank |
|---|---|---|---|---|---|---|---|
| 1 | run | A spend-capped run is final, and the spend ledger is keyed by request id | S | Low | CONFIRMED | Amend 022/010 | 1 |
| 2 | run | Refuse an unpriced model when a cap is set | S | Low | CONFIRMED | Amend 022/010 | 13 |
| 3 | status | Say "branch pushed" when the pull request step fails after the push | S | Low | CONFIRMED | Amend 020/014 | 17 |
| 4 | run | Post-run scan of web and fetch tool results feeds the grant-skip flag | S | Low | CONFIRMED gap, reach REPORTED | Amend 020/012 | 2 |
| 5 | run (channels) | A ceiling on the retry wait a provider asks for | S | Low | CONFIRMED | New 021 child | 8, narrowed |
| 6 | status, run | Derived `withdrawn` needs-you state, with its resume refused | S | Low | CONFIRMED | Amend 020/014 | 4 |
| 7 | status | Success line since the approved definition | S | Low | CONFIRMED | Amend 020/014 | 3 |
| 8 | run | Prompt line with the run's absolute end time | S | Low | INFERRED gap | Amend 020/011 | 6 |
| 9 | run | Opt-in stream-byte ceiling that ends the run `output-capped` | S | Low | CONFIRMED | Amend 020/011 | 7 |
| 10 | run, status | Sighting count and trigger kind on an open memory proposal | S | Low | CONFIRMED | New 020 child | 12 |
| 11 | status | Per-bot readiness report with typed gaps | S to M | Low | INFERRED gap | Amend 022/004 | 9 |
| 12 | create | Recipe smoke run through the codex stub, network off | M | Low | CONFIRMED gap | New 020 child | 11 |
| 13 | create | Optional acceptance stub beside BOT.md, run on request only | M | Medium | CONFIRMED gap | Same new 020 child as 12 | 14 |
| 14 | schedule | Per-bot spend window over metered spend that pauses a schedule | M | Medium | INFERRED design | New 022 child after 022/010 | 16 |
| 15 | docs, benchmark | Reuse 010/011 grader labels and 010/012 doc-truth markers | S | Low | CONFIRMED gap, plan REPORTED | New 020 docs child after the 010 merges | 19 |
| 16 | run | macOS-only seatbelt write-confinement spike for gate-only kinds | M | Medium | UNKNOWN until probed | New 020 child after the probe | 18 |
| 17 | status | Reviewed regression-fixture candidates, deferred | M | Medium | REPORTED gap | New 020 child, gated on 13 and 010/011 | 15 |

### 2.1 Rank 1: a spend-capped run is final, and the ledger follows the request

- **Mode:** run.
- **Bots today (CONFIRMED):** the never-retry set holds no cost reason [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:208]. Any other failed reason routes to `retry` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:252-264], up to three attempts [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts:49]. A grep for `maxCostUsd` and `cost-capped` over `runtime/lib` finds nothing. The declared budget holds iterations, minutes and a timeout only [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:62-66].
- **Omega (CONFIRMED):** `packages/core/src/runs-attempt-budget.ts:5-11`. Each attempt opens a fresh hard-budget ledger, "so N attempts could spend N times the limit". So a failed attempt under a hard limit is terminal.
- **Plan:** 022/010 (Draft) adds `maxCostUsd` and ends a run `cost-capped` (`022/010 spec.md:96`, REQ-003 at `:131`). It keeps per-run spend across a restart (NFR-R01 at `:178`). It says nothing about retries or the ledger key.
- **Correction applied:** v1 argued from `costUsd: null` on every run. That premise is stale. 022/003 is Complete, and the record now carries `costUsd` and `costSource` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:543-544]. The gap stands. `cost-capped` does not exist yet, so this is a spec edit, not a code edit.
- **Build home:** amend `022-cloud-hosting-build/010-credential-gateway` with one REQ. `cost-capped` joins `NO_RETRY_FAILURES`. The ledger is keyed by request id, so a retry, a resume and a recovery run of the same request draw from one cap.
- **Effort and risk:** S, Low.

### 2.2 Rank 2: refuse an unpriced model when a cap is set

- **Mode:** run.
- **Bots today (CONFIRMED):** post-run capture names an unpriced model `unpriced:<model>` and leaves the cost null [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/run-cost.ts:37-39]. 022/010's edge cases cover a run with no cap and a streaming response (`022/010 spec.md:184-185`). They do not cover an unpriced model under a cap.
- **Omega (CONFIRMED):** `packages/core/src/spend-budget.ts:157-160`. With `maxRunUsd` set, "A model with no price entry cannot be checked: `block` mode refuses the call". Block is the default (`:166-171`, REPORTED).
- **Correction applied:** drop v1's "null on every run" rationale. The rule still holds for the plan.
- **Build home:** amend 022/010 with an edge case, a REQ and a checker refusal. With `maxCostUsd` set, the gateway refuses a call to a model missing from the 022/003 price table, and the run ends `cost-capped` with reason `unpriced:<model>`. The checker refuses `maxCostUsd` on a bot whose calls bypass the gateway, such as a subscription login. Post-run capture keeps reporting `unpriced` and never blocks.
- **Effort and risk:** S, Low.

### 2.3 Rank 3: say "branch pushed" when the pull request step fails after the push

- **Mode:** status.
- **Bots today (CONFIRMED, closes v1 open question 3):** `pullRequestLine` renders a failed step as `pr-failed: <reason>: <detail>` and never reads `pushed` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/run-record.ts:277-282]. A test pins `pr-failed: pr-api-failed: HTTP 422: Validation Failed` for a record with `pushed: true` [SOURCE: .skilled/skills/system-skilled-bots/runtime/tests/pull-request.vitest.ts:570-571]. A grep finds no read of the pull request evidence in `status.ts`. So the operator never learns that the branch landed.
- **Omega:** none needed. The loop raised this gap from the 022/007 idempotency check, not from an Omega line.
- **Plan:** 022/007 (Complete) says only that "the branch stays pushed and the record names the API error" (`022/007 spec.md:171`). 020/014 (Draft) plans a run-detail view over `bots show` JSON (`020/014 spec.md:50`). That view would carry the raw boolean with no words for it.
- **Build home:** amend `020-bots-logic-build/014-screen-grants-and-runs`. It takes the line fix in `run-record.ts`, for example `pr-failed (branch pushed): pr-api-failed: ...`, its test, and its display in the run-detail view.
- **Effort and risk:** S, Low.

### 2.4 Rank 4: post-run scan of tool results feeds the grant-skip flag

- **Mode:** run.
- **Bots today (CONFIRMED):** the high injection flag comes only from the request and prompt text [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:1716-1724]. The post-run scan only redacts known secrets [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:832] and runs at [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2306]. The check that keeps a standing grant from answering on a high flag runs after it [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2370-2374], so a post-run scan can feed it. A grep for `contentScan` and `tool_result` finds nothing.
- **Omega (REPORTED, held by the study check):** `packages/core/src/run-injection-taint.ts:1-22`. Once a run reads a flagged tool result, its later high-risk tool calls need approval. This happens mid-run, in process.
- **Correction applied:** name the reach honestly. Bots acts after the run, so the flag only stops a standing grant from answering the run's `[NEEDS-DECISION]` item. It undoes nothing the child already did. The inbound rules were tuned for chat text. A run that reads `injection-scan.ts` or its tests would trip `override-instructions` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/injection-scan.ts:44]. So scan web and fetch tool results only, or accept one extra ask per false positive. Only cli-claude-code's stream carries full tool results. cli-opencode's is partial or UNKNOWN, and the text-format kinds carry none (iteration 7, REPORTED). Record `contentScan: unavailable` for those kinds.
- **Plan:** none. 020/001 (Complete) added the request-text flag only. 020/012 (Draft) narrows grants by target and adds encoded-leak matching, with no tool-result scan.
- **Build home:** amend `020-bots-logic-build/012-grants-and-secrets`, which owns grant narrowing.
- **Effort and risk:** S, Low. A false positive costs one more question to the operator.

### 2.5 Rank 5: a ceiling on the retry wait a provider asks for

- **Mode:** run (channels).
- **Bots today (CONFIRMED):** the delivery queue waits `Math.max(BACKOFF_MS[attempts], retryAfterMs)` with no upper bound [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts:1524-1528]. A provider that asks for a huge wait parks the entry indefinitely.
- **Omega (CONFIRMED):** `packages/gateway/src/send-retry.ts:15` caps the wait at `SEND_RETRY_MAX_WAIT_MS = 60_000`. Its `maxAskedMs` option (`:25`) returns a failure when the asked wait is too long.
- **Correction applied:** keep the clamp only, and not Omega's 60 s. Omega's ceiling bounds an in-process sleep. Bots' durable queue should cap `nextAttemptAt` at a ceiling of hours, or fail the entry when the asked wait exceeds it, as `maxAskedMs` does. The eliminated list and section 3 cover v1's other two parts.
- **Plan:** none. 021/001 (In Review) covers pre-connect classification and WhatsApp backoff.
- **Build home:** a proposed new child, `021-messaging-channels-build/019-retry-after-ceiling`. Scope: one ceiling constant and one failure reason in `channel-queue.ts`, plus a test. Fold it into 021/001 instead only if 021/001 has not merged.
- **Effort and risk:** S, Low.

### 2.6 Rank 6: a derived `withdrawn` needs-you state

- **Mode:** status, plus run for the resume refusal.
- **Bots today (CONFIRMED):** `NeedsYouState` is `open`, `answered` or `expired` only [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts:140], derived at [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts:320-323]. The board counts open items per bot through `factsOf`, which makes a row even for a bot no longer installed [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/board.ts:160-172]. The only resume refusals are a posture or worktree change [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:1104-1110] and an invalid item. The verdict pass reports that `answer.ts` never checks whether the bot is still installed or enabled (REPORTED).
- **Omega (REPORTED):** `docs/public-docs/deploy/approvals.md:34`. An approval is pending, resolved, withdrawn or expired. Withdrawn means the run ended or moved on before anyone decided. The mapping to "bot removed or disabled" is a bots adaptation.
- **Correction applied:** v1 said 022/009 partly covers this. It does not. 022/009 binds approvals to argument digests and one use. Also, a resume after an edited and re-approved definition proceeds today, so refusing every changed-digest resume would change behaviour. Derive `withdrawn` from three facts only: the bot was removed, the bot was disabled, or its current approval no longer matches the parked run's digests.
- **Build home:** amend 020/014, and fold `withdrawn` items into its collapsed group beside `expired`.
- **Effort and risk:** S, Low.

### 2.7 Rank 7: a success line since the approved definition

- **Mode:** status.
- **Bots today (CONFIRMED):** every run summary stores `definitionDigest` and `exitClass` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/status-index.ts:84] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/status-index.ts:92], filled from the run record [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/status-index.ts:310] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/status-index.ts:326]. So the line is one aggregate query. No success-rate aggregate exists. The only multi-run figures, the failure streak and fatigue, count consecutive failures (REPORTED).
- **Omega (REPORTED):** `packages/core/src/online-evals.ts:1-10`. `evaluateAgentReleaseOnlineEvalWindow` judges a release against a window of finished runs by count, pass rate and freshness.
- **Correction applied:** `definitionDigest` covers BOT.md bytes only. The approval drift check also covers `bots/config.json`, `AGENTS.md` and pinned references [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/approval.ts:242-247]. A skill change would not reset a window keyed on BOT.md. Key the line on the approval record's digests, or label it "since this BOT.md".
- **Build home:** amend 020/014. It computes the line and shows it in the run-detail view, in `bots status` text and in its JSON.
- **Effort and risk:** S, Low.

### 2.8 Rank 8: a prompt line with the run's absolute end time

- **Mode:** run.
- **Bots today (INFERRED from a widened negative search):** `buildBotPrompt` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:608] assembles the exemption, scheduled-run, spec-folder, working-place, checkout, memory, skills, decision-marker, recovery, agents, body and request blocks. None states the time bound. The runner knows the bound [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:1792] before it builds the prompt [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2124-2125]. A search for deadline, minutes left and time limit finds only kill deadlines [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2264].
- **Omega (CONFIRMED):** `packages/core/src/run-deadline.ts:26-27`. At 90% of the deadline Omega sends one in-loop message: "Finish now: give your final answer or run your last command."
- **Correction applied:** Omega's mechanism is a mid-run nudge. Bots cannot send one without a tool-loop seam. The bots form is a weaker up-front line. It carries the absolute end time in ISO form, not only minutes, so the child can check the clock with `date`. It points at the existing `[NEEDS-DECISION]` or partial-answer path.
- **Build home:** amend `020-bots-logic-build/011-schedule-and-queue-guards`, which already touches run-end behaviour.
- **Effort and risk:** S, Low.

### 2.9 Rank 9: an opt-in stream-byte ceiling

- **Mode:** run.
- **Bots today (CONFIRMED):** the child writes stdout straight to a file descriptor [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:1842-1849], so nothing caps it while the run is live. The only caps are the 20 MiB post-run read [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/run-cost.ts:432], past which cost turns `unreported` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/run-cost.ts:471], and the 1 MiB launchd agent-log trim [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/state-root.ts:676]. The stall check already reads log growth [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/run-control.ts:167-172]. That is the seam a ceiling would use.
- **Omega (CONFIRMED):** `packages/core/src/types.ts:1414-1419`. `SandboxPolicy.maxOutputBytes` is the most output one command's result keeps. Omega truncates the result with `truncated: true` and does not end the run.
- **Correction applied:** v1 called this "the one SandboxPolicy field to take". The match is weaker. Omega truncates per command. Bots cannot truncate, because the child owns the file descriptor, so bots can only end the run. Make the ceiling opt-in and give it its own no-retry reason.
- **Build home:** amend 020/011. Build the ceiling in the same live watcher as 020/011's stuck-loop judge (`020/011 spec.md:51`), which shares the no-retry routing.
- **Effort and risk:** S, Low.

### 2.10 Rank 10: a sighting count on an open memory proposal

- **Mode:** run, status.
- **Bots today (CONFIRMED):** a repeat of an open proposal returns `fact-proposed` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:584-588]. The runner then records a skip on that run only [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2531-2535], so nothing sums the repeats on the open item. The proposal item carries the run id and the fact, with the options `confirm` and `reject` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2545-2551]. The confirmed entry's source is `bot:<id> (run <runId>)` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:591].
- **Omega (REPORTED):** `packages/core/src/learning.ts:1422-1437` adds one to `evidenceCount` on a repeat and promotes after `promoteAfter`. `omega.agent.json:18-23` runs learning in candidate mode with `promoteAfter: 2`.
- **Correction applied:** half of v1's "request source" is done, because the run id sits on the item and in the entry source. What remains: in the `fact-proposed` branch, add one to a sightings count and set the last run id on the open item. Add the run's trigger kind. Show the count in status and in the needs-you view. Confirm stays mandatory, and nothing auto-promotes.
- **Build home:** a proposed new 020 child, `memory-proposal-sightings`, since 020/001 and 020/006 are Complete. Scope: the `fact-proposed` branch in `runner.ts`, two item fields in `needs-you.ts` and one status read.
- **Effort and risk:** S, Low.

### 2.11 Rank 11: a per-bot readiness report with typed gaps

- **Mode:** status.
- **Bots today (INFERRED from a negative search):** the pieces exist, but no per-bot report joins them. `replyPathState` gives typed not-ready reasons for a channel [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-approval.ts:587]. A definition names its secret [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:89]. First-run setup checks repository-level steps (REPORTED). No module checks, per bot, that its executor is logged in, its secret resolves, its GitHub App works and its `postcheck` command exists.
- **Omega (REPORTED):** `schemas/runtime-adapter.schema.json:464-495`. `RuntimeAdapterReadiness` lists required, observed and missing capabilities, protocols, credential refs, secret refs and evidence refs, plus findings.
- **Correction applied:** v1 cited 020/010 as partial coverage. 020/010 (Complete) is CLI JSON contracts and read-only allowlisting, not readiness. Reuse 022/002's per-kind login probe (`022/002 spec.md:48`) and `replyPathState`, and emit Omega-style missing lists per bot.
- **Build home:** amend `022-cloud-hosting-build/004-linux-host-move`, which adds a host readiness check to the setup walk (`022/004 spec.md:53`). Add a per-bot leg beside it. If the report is needed before hosting, open a new 020 status child instead.
- **Effort and risk:** S to M, Low.

### 2.12 Rank 12: a recipe smoke run through the codex stub

- **Mode:** create.
- **Bots today (CONFIRMED):** the recipe gate fills each recipe and runs the checker, and it never runs a recipe [SOURCE: .skilled/skills/system-skilled-bots/runtime/tests/recipe-gate.vitest.ts:4-7] [SOURCE: .skilled/skills/system-skilled-bots/runtime/tests/recipe-gate.vitest.ts:86]. A stub seam already exists. The test support puts the stub-executor folder first on `PATH` [SOURCE: .skilled/skills/system-skilled-bots/runtime/tests/runner-support.ts:26] [SOURCE: .skilled/skills/system-skilled-bots/runtime/tests/runner-support.ts:57]. All seven shipped recipes declare `runtime: {kind: cli-codex}` (grep over `assets/recipes/*/bot.txt`, 7 of 7), so the codex stub covers every recipe.
- **Omega (REPORTED):** `hub/README.md:28`. `omega hub check` runs static rules R1 to R13, then R14, a keyless test under the sign-in and network guards, then R15, a recorded-demo compare. `:34` caps a live run at `models.maxCalls`.
- **Correction applied:** no new `runtime/lib` seam is needed. For "network off", reuse the `sandbox-exec` network deny bots used once before (`001/006 scratch/network-denied.txt`, REPORTED). Assert that the run record is written and the posture is admitted. Leave out any R15-style output compare. Add a rule for 010/012's planned deep-loop-sweep recipe, which starts `/deep:*` commands that a stub cannot run meaningfully (`010/012 spec.md:159-160`, REPORTED).
- **Build home:** a proposed new 020 child, `recipe-smoke-and-acceptance-stub`, since 020/007 and 020/009 are Complete. Scope: `recipe-gate.vitest.ts` and the test support only, plus rank 13.
- **Effort and risk:** M, Low.

### 2.13 Rank 13: an optional acceptance stub, run on request only

- **Mode:** create for the stub format. `/doctor:bots` or `bots run` executes it.
- **Bots today (CONFIRMED):** the template already suggests a commented `# postcheck: npm test` [SOURCE: .skilled/skills/system-skilled-bots/assets/bot-template.txt:60-61]. The create mode cannot run anything. Its allowed tools are Read, Write, Edit, Grep and Glob [SOURCE: .skilled/skills/system-skilled-bots/skilled-bot-creation/SKILL.md:4], and it says "Never run the checker from this mode" [SOURCE: .skilled/skills/system-skilled-bots/skilled-bot-creation/SKILL.md:68]. No per-bot acceptance stub, a dry-run input plus an expected outcome, exists.
- **Omega (REPORTED):** `packages/cli/src/init-command.ts:166-172` generates a smoke eval from the brief. `:233-250` writes `omega.eval.json`, `omega.simulation.json` and the `.omega/first-run` files beside the agent spec.
- **Correction applied:** drop v1's suggested-postcheck half, which the template already does. Keep an optional acceptance stub beside BOT.md. `/doctor:bots` or `bots run` runs it once on request. The create mode never runs it. Build it on rank 12's stub harness, and offer a live-run option that names its cost.
- **Build home:** the same new 020 child as rank 12.
- **Effort and risk:** M, Medium, because a live run costs money.

### 2.14 Rank 14: a per-bot spend window that pauses a schedule

- **Mode:** schedule.
- **Bots today (CONFIRMED):** 022/003 is Complete, so the cost data exists. Every figure names its billing basis, because "a subscription-billed run's figure is an equivalent, not a charge" [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/run-cost.ts:13-15]. A `paused` switch kind already exists [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/switches.ts:26]. The deep-loop hierarchical-budgets library sits under `.skilled/skills/system-deep-loop/runtime/lib/hierarchical-budgets/`. No 020 to 022 plan has a spend window (grep, REPORTED).
- **Omega (weak, REPORTED):** Omega's local spend budget is per run only (`packages/core/src/spend-budget.ts:157-160`). Cross-run windows appear only as hosted-gateway refusal codes (`packages/studio/src/keys/one-key.ts:322-325`, `:369`).
- **Correction applied:** count only metered spend or spend the 022/010 gateway recorded. Never count subscription equivalents, or the window pauses subscription-billed bots on spend that never happened. Pause through the existing `paused` switch with a named reason, and show it in status. Cite Omega only as precedent for the refusal wording. The idea rests mostly on the deep-loop budget library (INFERRED design).
- **Build home:** a proposed new child, `022-cloud-hosting-build/016-spend-window`, after 022/010. Scope: a per-bot window over metered and gateway spend that sets the `paused` switch.
- **Effort and risk:** M, Medium, because a wrong window pauses schedules.

### 2.15 Rank 15: reuse 010/011 labels and 010/012 doc-truth markers

- **Mode:** none. This is docs and benchmark work.
- **Bots today (CONFIRMED):** `README.md`, `USER-GUIDE.md` and `INSTALL-GUIDE.md` hold zero `verified-by` or `<!-- n:` markers (`grep -c`, 0 in each).
- **Omega (REPORTED):** `README.md:55-57` and `:81-83` carry `<!-- n: key -->` spans and `<!-- verified-by: ... -->` markers. `bench/README.md:40-52` names the grader classes OFFICIAL, PORT, OURS and UNKNOWN and "publishes no blended score".
- **Correction applied:** the label half needs no bots build. 010/011 (Draft) adds optional `--grader` and `--evidence-class` rows to the shared sk-doc recorder that every skill uses (`010/011 spec.md:49,53,101`, REPORTED). The next bots playbook recording only passes the flags. The doc-truth half needs 010/012's checker. That checker scopes itself to deep-loop docs and states "no change to the bots runtime" (`010/012 spec.md:43,114`, REPORTED). 010/012 also edits the bots recipe gate, so the bots suite must run against that branch.
- **Build home:** a proposed new 020 docs child, after 010/011 and 010/012 merge. It adds markers to the three guides and passes the recorder flags. The alternative is to widen 010/012's input list.
- **Effort and risk:** S, Low.

### 2.16 Rank 16: a macOS-only seatbelt spike for gate-only kinds

- **Mode:** run.
- **Bots today (CONFIRMED):** a kind whose sandbox is only an approval or tool gate is admitted read-only, and only a kind with an OS-level boundary may write [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/posture.ts:9-10]. Every executor starts at one spawn call [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:1845], which an argv-rewriting wrapper fits. A nested codex fails at startup [SOURCE: .skilled/skills/system-cli-orchestration/cli-codex/SKILL.md:246-247]. The candidates are cli-claude-code, cli-opencode and cli-devin (iteration 8).
- **Omega (REPORTED):** `packages/core/src/sandbox-shell-confinement.ts:15-50`. macOS seatbelt confines writes in the kernel and leaves reads open. Mode `auto` reports unenforced, and mode `required` fails closed. It is Omega's only local mechanism.
- **Correction applied:** the payoff is narrower than v1 said. Hosting moves to a Linux VPS (022/004), and Omega has no Linux mechanism, so a seatbelt wrapper protects only a macOS host. The edit lands in deep-loop's `executor-audit.ts`, a cross-skill file, so it needs coordination with 010/009 (Draft). Posture admits `workspace-write` for a gate-only kind only in `required` mode. Whether seatbelt nests under each kind is UNKNOWN.
- **Build home:** a proposed new 020 child, `seatbelt-spike`, opened only after the live nesting probe in section 5 and coordinated with 010/009.
- **Effort and risk:** M, Medium, because a wrong profile can break executor logins.

### 2.17 Rank 17: reviewed regression-fixture candidates, deferred

- **Mode:** status.
- **Bots today (REPORTED negative search):** a grep for `regression` over `runtime/lib` and `scripts` finds nothing. `benchmark/` holds only hub playbook and routing reports. No path turns a failed run into a fixture candidate.
- **Omega (REPORTED):** `packages/core/src/regression-packs.ts:11-12,22-23` defines candidate, reviewed, rejected and promoted packs with `sourceRunIds`. `hub/self-improving-agent/README.md:31` says "Promotion requires more matching answers and no loss of a previous match".
- **Correction applied:** v1 said to reuse 010/010 fixtures. That is wrong. 010/010 builds planted-defect fixtures for `/deep:review`, research and loop, not for bot runs. This idea needs a runnable fixture format first, which is rank 13's stub. A stub run cannot test prompt behaviour, and a live run is not deterministic. So "no lost pass" must use repeats and a paired rule. The right reuse is 010/011's ADR-003, a paired sign rule with a regression cap (`010/011 spec.md:176`, REPORTED).
- **Build home:** a later new 020 child, `regression-candidates`, opened after rank 13 ships and 010/011 lands.
- **Effort and risk:** M, Medium, because of review load.

## 3. Already Done or Already Planned

Do not build these again. Each row names where the work lives.

| Item | State | Evidence |
|---|---|---|
| Late-fire `catch_up` key (v1 rank 5) | ALREADY_PLANNED | 020/011 adds `run`, `skip` or a maximum lateness, refused as `misfire-skipped`, with `run` as the default (`020/011 spec.md:49,88`). Cite Omega's `STUDIO_CRON_LATE_MS = 60_000` (`packages/studio/src/runs/crons.ts:16-18,40-41`) in its ADR-001 as precedent only |
| On-time, late and catch-up classes for fires | ALREADY_DONE | [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/slot-accounting.ts:37], grace bounded at 120 s to 7200 s [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/slot-accounting.ts:43-45] |
| Last missed slot | Reader ALREADY_DONE, not shown | `readLastFire` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/slot-accounting.ts:268] has test callers only. 020/011 or a status child renders it |
| Resent dead letters kept with time (part of v1 rank 8) | ALREADY_DONE | `dismissedAt` and `resentAs` on the original [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-queue.ts:153-156]. 021/012 is Complete |
| Credential scrubbing in channel errors (part of v1 rank 8) | ALREADY_DONE | `redactToken` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel.ts:892], used across the adapters (counts REPORTED) |
| Suggested `postcheck` (part of v1 rank 14) | ALREADY_DONE | [SOURCE: .skilled/skills/system-skilled-bots/assets/bot-template.txt:60-61] |
| Run id as a memory proposal's source (part of v1 rank 12) | ALREADY_DONE | [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:591] |
| Duplicate memory proposal refusal | ALREADY_DONE | 020/001 is Complete [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:584-588] |
| Run cost capture (v1's premise for ranks 1 and 13) | ALREADY_DONE | 022/003 is Complete [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:543-544] |
| Idempotent push and pull request | ALREADY_DONE | 022/007 is Complete. It never force-pushes [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/pull-request.ts:8] and updates an open pull request instead of creating one [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/pull-request.ts:609-613] |
| Strict unknown-key refusal with a near-key hint | ALREADY_DONE | [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:185] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:363] |
| Collected refusal list for authors | ALREADY_DONE | 020/009 is Complete: `scripts/bot-check.cjs --bot --json` (REPORTED) |
| Per-run spend cap and `cost-capped` | ALREADY_PLANNED | 022/010 (`spec.md:96,131`). Ranks 1 and 2 amend it |
| Argument digest and one-time nonce per item | ALREADY_PLANNED | 022/009 (`spec.md:49`) |
| Host readiness check | ALREADY_PLANNED | 022/004 (`spec.md:53`). Rank 11 adds a per-bot leg |
| Per-kind executor login probe | ALREADY_PLANNED, In Review | 022/002 (`spec.md:48`) |
| Opt-in stuck-loop judge on the live stream | ALREADY_PLANNED | 020/011 (`spec.md:51`). Rank 9 shares its watcher |
| Stranger reply cooldown | ALREADY_PLANNED | 020/012 (`spec.md:52`) |
| Egress allowlist and shared leases | ALREADY_PLANNED | 022/011 and 022/013 |
| Grader-class labels in the shared recorder | ALREADY_PLANNED, outside bots | 010/011 (REPORTED). Rank 15 only uses them |

## Eliminated Alternatives

The do-not-take list, updated by the verdict pass. Omega paths are relative to the Omega root (section 7).

| Omega piece | Why bots should not take it | Evidence |
|---|---|---|
| Generated BOT.md JSON Schema (v1 rank 10, dropped) | No consumer earns it. BOT.md is YAML frontmatter inside Markdown, so editor schema binding does not attach. The collecting checker already gives authors the full refusal list. A schema adds a second contract and a parity test to keep. Revisit if a form-based editor, in bots-tui or a 022 hosted UI, needs one | Omega `schemas/agent-spec.schema.json`. No `*.schema.json` under the skill (find). [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:185] |
| Hashing the pairing code (part of v1 rank 8) | A salted hash of a six-digit code falls to a million guesses for anyone who can read `links.json`. That reader can already write a link directly. The pending code already carries an expiry and a failure count | Omega `packages/gateway/src/pairing.ts:7-18`. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-link.ts:268] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-link.ts:677] |
| Omega's 60 s as the `catch_up` default (part of v1 rank 5) | It is stricter than bots' own 120 s minimum grace. It would skip normal launchd jitter and every fire after a laptop wake. 020/011 keeps `run` as the default | [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/slot-accounting.ts:43]. `020/011 spec.md:88` |
| Omega's 60 s send-retry ceiling as is | It bounds an in-process sleep. A durable queue needs a ceiling of hours (rank 5) | `packages/gateway/src/send-retry.ts:15` |
| A mid-run deadline nudge | It needs the runtime's own tool loop. Rank 8 is the up-front form | `packages/core/src/run-deadline.ts:26-27` |
| Per-command output truncation | The child owns the stdout file descriptor, so bots can only end the run (rank 9) | [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:1842-1849] |
| In-process harness internals: society, compaction, python sessions, defer-tools, provider retry | No seam. Bots starts one CLI child at one spawn site and hands its stdout to a file | [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:1845] |
| OpenTelemetry export and the file trace sink | No 020 or 022 spec mentions it (grep, no hit). The run record already writes one durable record per run. Revisit only if 022 hosting adds a collector | iteration 5 |
| `rsi/` lab and the `bench/` harness | Built for self-modifying code. The one piece worth taking, grader-class labels, arrives through 010/011 (rank 15) | `bench/README.md:52`, iteration 5 |
| Durable-task step journal, compensation, multi-answer interrupts | Parity at CLI grain. `bots answer` parks one item and resumes it as one idempotent request keyed by the item id. The drain quarantines orphaned claims | [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/answer.ts:5-7] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:640-642] |
| ACP as an executor kind, `tools/` release tooling, `skills/` content | ACP is a server that lets editors drive Omega. `EXECUTOR_KINDS` has no `acp` entry (grep, 0 hits). Bots pins skills by reference with digest approval | iterations 2 and 9 |
| Warn-only unknown keys and `product-boundary.json` | Strict refusal is safer unattended. The boundary file is an open-core packaging fence | [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:286] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:308] |
| Cron store and scheduler loop, IANA time zones, DST rules, per-firing idempotency keys | Bots renders launchd and systemd jobs, and the lease covers double runs. 020/011 leaves overlap, DST and lease liveness untouched as already covered (`020/011 spec.md:43`). Caveat: 020/011 records a rare stale-sidecar claim race that can still run one request twice. It plans the fix there, and the race is no reason to take Omega's store | iteration 3 |
| Per-command approval nonces | Bots has no tool-call seam. 022/009 plans the nonce per needs-you item, the right grain here | `022/009 spec.md:49` |
| In-process send retry, in-memory replay guard, stranger-started pairing, recorded-demo compare | Bots' durable queue and seen records are stronger. The operator starts every link. Agent output is not deterministic. The retry-after ceiling is a separate keep (rank 5) | [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-link.ts:444] |
| Automatic memory writes and lesson auto-promotion | Every fact becomes a needs-you item with `confirm` and `reject`. Rank 10 adds a count, never promotion | [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2545-2551] |
| Mid-run taint and tool-result rewriting | It needs the runtime to own the tool loop. Bots reads the child stream only after the run (rank 4) | [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2306] |
| npm, PyPI and Homebrew packaging, the Python SDK | Bots ships inside `.skilled` and has no server API. Containers are a partial exception. 022/004 and 022/005 have no container plan (grep, 0 hits), so a host image is an open question for 022/005, not a reason to adopt Omega's packaging | iteration 6 |
| 010/007 `run-cost-budget.ts` as the per-run cap | Still Draft in the 726 worktree, with no such file (REPORTED). It admits at research-iteration boundaries, which a bot run does not have. The per-run cap belongs to 022/010 | iteration 6 |
| A separate idempotency layer for push | 022/007 already pushes without force and checks open pull requests first. The only leftover is rendering (rank 3) | [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/pull-request.ts:8] |

## 4. Phased Adoption Order

| Phase | Ranks | Work | Exit check |
|---|---|---|---|
| 0: spec edits, no code | 1 and 2 into 022/010. 3, 6 and 7 into 020/014. 8 and 9 into 020/011. 4 into 020/012. 11 into 022/004 | Each Draft spec gains the REQ, edge case or scope line named in section 2 | Each amended child passes `validate.sh --strict` with `RESULT: PASSED` |
| 1: small runtime fixes with no dependency | 3 (the line fix only), 5, 10 | The `pullRequestLine` wording, the retry-after ceiling and the sighting count | A test pins `pr-failed (branch pushed)`. A queue test caps or fails a huge retry-after. A repeated proposal raises the count on the open item |
| 2: built with their Draft homes | 1, 2, 4, 6, 7, 8, 9, 11 | Land inside 022/010, 020/012, 020/014, 020/011 and 022/004 as each is built | A retried `cost-capped` request draws one cap. An unpriced model under a cap is refused. A removed bot's items read `withdrawn` |
| 3: authoring tests | 12, then 13 | One new 020 child on the codex stub harness | Every shipped recipe runs once through the stub with the network denied |
| 4: gated | 14 after 022/010. 15 after 010/011 and 010/012 merge. 16 after the nesting probe, with 010/009. 17 after 13 and 010/011 | Each opens only when its gate clears | The gate itself, named in section 2 |

## 5. Open Questions and Live Probes

| # | Question | What it decides | Probe or owner |
|---|---|---|---|
| 1 | Does seatbelt nest under cli-claude-code, cli-opencode and cli-devin? | Rank 16 | One `sandbox-exec` run per kind with a write-confining profile, as iteration 8 describes |
| 2 | Does cli-opencode's stream carry tool output, and does cli-deepseek-harness emit tool events? | Rank 4's reach | One headless run per kind that fetches a web page, then read `stdout.log` |
| 3 | How often would the inbound rules flag ordinary tool results? | Rank 4's scope | Replay saved cli-claude-code stream logs through `scanInboundText` over tool-result blocks and count high hits |
| 4 | Which retry-after ceiling fits the providers? | Rank 5's constant | Operator decision, informed by each adapter's provider docs |
| 5 | Does the `sandbox-exec` network deny still work on the current macOS? | Rank 12's network-off run | One probe |
| 6 | Should the success line key on the approval digests or on BOT.md alone? | Rank 7's wording | Design decision inside 020/014 |
| 7 | Will 010/009's `executor-config.ts` edits and 010/012's recipe-gate edit keep the bots suite green? | Merge safety for ranks 12, 15 and 16 | Run the bots runtime suite against those branches |
| 8 | Does Omega's `chunk.ts` tag-safe chunking beat bots' message splitting, and does every bots webhook transport carry a stable message id? | A possible channel take | Carried from v1 and not settled (iteration 4) |
| 9 | Does the Linux host need a container image? | 022/005 scope | Host-deploy decision inside 022/005 |

v1's open question 3, how status renders a pushed run with no pull request, is now closed by rank 3.

## 6. Research Question and Scope

What can system-skilled-bots take from the Omega agent framework to improve the bots skill, each of its modes (create, run, schedule, status) and its runtime? For each candidate the loop compared bots today, coverage by the 020, 021 and 022 build plans, and coverage by the deep-loop Omega study (009) and recs build (010). Out of scope: changing bots code, running anything from Omega, and editing the 005 parent docs.

The loop closed eleven key questions: Q1 definition format and authoring, Q2 runtime, tools, skills, adapters and memory, Q3 triggers, hub, sandboxing and approval, Q4 observability, evals, bench and rsi, Q5 coverage, packaging, SDKs, docs and the do-not-take list, plus six questions fed in from the Omega study check (seatbelt, gateway modules, run taint, approval record, lesson promotion, run-cost reuse).

| Omega area | Verdict for bots | Ranks |
|---|---|---|
| Agent definition | Keep strict unknown-key refusal. No generated schema | none |
| Authoring flow (`omega init`, hub check) | A recipe smoke run and an optional acceptance stub | 12, 13 |
| Runtime and execution | A time-bound line and an opt-in output ceiling | 8, 9 |
| Tools, skills, ACP | Nothing to take | none |
| Gateway and channels | A retry-after ceiling only | 5 |
| Triggers and scheduling | Already planned in 020/011. A spend window later | 14 |
| Memory | A sighting count. Never auto-promote | 10 |
| Sandboxing | A macOS-only seatbelt spike after a probe | 16 |
| Approval | A derived `withdrawn` state, a post-run tool-result scan | 4, 6 |
| Observability and evals | A success line, readiness report, regression candidates later | 7, 11, 17 |
| Spend control | Final `cost-capped` runs and the unpriced-model rule in 022/010 | 1, 2 |
| Docs and benchmark | Reuse 010/011 labels and 010/012 markers | 15 |
| Push and pull request | A status wording fix only | 3 |

## 7. Method and Evidence Limits

- **Inputs.** The ten iteration files, the findings registry, the study check and the v1 synthesis. An adversarial pass then gave each of v1's nineteen recommendations a verdict: KEEP, KEEP_AMENDED, ALREADY_PLANNED, ALREADY_DONE or DROP. It found eleven KEEP_AMENDED, six KEEP, one ALREADY_PLANNED and one DROP. Three KEEP_AMENDED rows also carried parts already done.
- **Re-check.** This pass re-opened every bots line cited in section 2 in this worktree, the plan lines of 020/011, 020/012, 020/014, 022/002, 022/004, 022/007, 022/009 and 022/010, and the status line of every 020, 021 and 022 child. It re-read the Omega lines behind ranks 1, 2, 5, 8 and 9 and the 60 s late-fire constant.
- **Status labels.** CONFIRMED means this pass saw the code or text at the cited line. REPORTED means the verdict pass, the study check or an iteration saw it, and this pass did not re-open it. INFERRED means a negative search or design reasoning. UNKNOWN means only a live probe settles it.
- **Path roots.** Bots paths are relative to this repository. Omega paths are relative to `/Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/`. 010 paths are relative to `/Users/michelkerkmeester/worktrees/public/726-omega-recs-build/specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/`. A short form such as `022/010 spec.md:96` means `specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/010-credential-gateway/spec.md:96`.
- **Limits.** Nothing was executed. Several "bots has no X" claims rest on negative searches and carry INFERRED. 020/011, 020/012, 020/014, 022/004 and 022/010 are Draft, so their final shape may change. The 010 children live in another worktree and were not re-opened here.

## 8. Re-synthesis Verification

| Claim | Status | What was opened |
|---|---|---|
| No cost reason in the never-retry set, and other failures retry | CONFIRMED | request-drain.ts:208, 252-264. request-queue.ts:49. Grep for `maxCostUsd` and `cost-capped`, no hit |
| `costUsd` is null on every run (v1) | REFUTED | runner.ts:543-544 writes `costUsd` and `costSource`. 022/003 status line reads Complete |
| 022/010 is silent on retries and on unpriced models under a cap | CONFIRMED | 022/010 spec.md:96, 131, 178, 184-185 |
| Omega makes a failed attempt under a hard budget terminal | CONFIRMED | Omega runs-attempt-budget.ts:5-11 |
| Omega refuses an unpriced model under `maxRunUsd` | CONFIRMED | Omega spend-budget.ts:157-160 |
| `pr-failed` never says the branch was pushed | CONFIRMED | run-record.ts:277-282. pull-request.vitest.ts:570-571. Grep of status.ts, no hit |
| The injection flag reads request text only, and the grant check follows the post-run scan | CONFIRMED | runner.ts:1716-1724, 832, 2306, 2370-2374. injection-scan.ts:44 |
| Retry-after has no upper bound | CONFIRMED | channel-queue.ts:1524-1528. Omega send-retry.ts:15, 25 |
| Resent dead letters are kept | CONFIRMED | channel-queue.ts:153-156 |
| Needs-you has no `withdrawn` state | CONFIRMED | needs-you.ts:140, 320-323. board.ts:160-172. runner.ts:1104-1110 |
| Run summaries already hold the digest and exit class | CONFIRMED | status-index.ts:84, 92, 310, 326. approval.ts:242-247 |
| The prompt states no time bound | INFERRED | dispatch.ts:608. runner.ts:1792, 2124-2125, 2264. Omega run-deadline.ts:26-27 |
| Nothing caps the live stream | CONFIRMED | executor-audit.ts:1842-1849. run-cost.ts:432, 471. state-root.ts:676. run-control.ts:167-172. Omega types.ts:1414-1419 |
| A repeated memory proposal is counted nowhere on the item | CONFIRMED | runner.ts:584-591, 2531-2535, 2545-2551 |
| The codex stub covers every recipe | CONFIRMED | runner-support.ts:26, 57. Seven of seven recipes declare cli-codex |
| The create mode cannot run anything, and the template suggests a postcheck | CONFIRMED | skilled-bot-creation/SKILL.md:4, 68. bot-template.txt:60-61 |
| A `paused` switch exists and cost carries a billing basis | CONFIRMED | switches.ts:26. run-cost.ts:13-15 |
| The bots guides hold no doc-truth markers | CONFIRMED | `grep -c` on README.md, USER-GUIDE.md, INSTALL-GUIDE.md, 0 each |
| Gate-only kinds are admitted read-only | CONFIRMED | posture.ts:9-10. executor-audit.ts:1845. cli-codex/SKILL.md:246-247 |
| Late fires are classed, and the minimum grace is 120 s | CONFIRMED | slot-accounting.ts:37, 43-45, 268. Omega crons.ts:16-18, 40-41. 020/011 spec.md:49, 88 |
| Child statuses (Draft, In Review, Complete) | CONFIRMED | The status line of every 020, 021 and 022 `spec.md` |

## 9. Changed From v1

**Dropped**

- v1 rank 10, the generated BOT.md JSON Schema. No consumer earns it (eliminated list).
- From v1 rank 8: the dead-letter keep, which 021/012 built, and the pairing-code hash, which adds no protection.
- From v1 rank 14: the suggested `postcheck`, which the template already carries.

**Moved to already planned**

- v1 rank 5, the 60 s lateness default. 020/011 already plans `catch_up`, and 60 s is stricter than bots' 120 s minimum grace. Omega becomes an ADR-001 citation only.

**Re-ranked**

- The unpriced-model rule rises from 13 to 2, because it amends the same Draft spec as rank 1 and closes a hole before it is built.
- "Pushed, no pull request" rises from 17 to 3. It was UNKNOWN and is now a confirmed rendering gap with a one-line fix.
- The retry-after ceiling rises from 8 to 5 after narrowing to the one confirmed gap.
- The recipe smoke run and the acceptance stub share one child as ranks 12 and 13.
- Regression candidates fall from 15 to 17, gated on rank 13 and 010/011.

**Corrected**

- v1 said bots records `costUsd: null` on every run. 022/003 is Complete, and the record carries a cost and its source.
- v1 said 022/009 partly covers `withdrawn`. It covers argument digests, not stale items.
- v1 said 020/010 partly covers readiness. 020/010 is CLI contracts and allowlisting.
- v1 said to reuse 010/010 fixtures. 010/010 builds deep-loop fixtures. 010/011's ADR-003 is the right reuse.
- v1 framed Omega's `maxOutputBytes` as a run-ending cap. It truncates per command.
- v1 framed Omega's deadline as a warning bots could copy. It is a mid-run nudge, and bots gets only an up-front line.
- v1 rested the spend window on Omega. Omega's basis is weak, and subscription equivalents must not count.
- v1 called the seatbelt wrapper the one larger item. It protects only a macOS host now that hosting moves to Linux.

**Closed**

- v1 open question 3, the rendering of a pushed run with no pull request.

**Kept**

- The core finding: take small ideas, not Omega's architecture.
- Every v1 eliminated alternative, now with fresh evidence and three additions.

## Divergence Map

- Saturated directions: none recorded. The run used stop policy max-iterations, so no divergent pivot ran (0 completed, 0 failed, 0 overrides).
- Breadth by focus: definition and authoring (1), runtime and memory (2), scheduling, sandboxing and approval (3), hub and gateway (4), observability and evals (5), spend control, coverage and packaging (6), run taint (7), seatbelt (8), Q1 and Q2 closure and the draft ranking (9), verification (10).
- The study-check input widened the frontier before iteration 3 with six inbox questions. All six closed.
- This re-synthesis added no search direction. It re-checked existing evidence against the current worktree, which surfaced the merged 022/003 cost capture and the confirmed `pushed` rendering gap.
- Remaining frontier: the live probes in section 5.

## 10. References

- Iterations: `research/iterations/iteration-001.md` to `iteration-010.md`. Deltas in `research/deltas/`. Findings registry: `research/findings-registry.json`. Resource map: `research/resource-map.md`. The v1 synthesis: `research/research.v1.md`.
- Omega study check: `../scratch/omega-study-check-report.md`.
- Bots runtime: `.skilled/skills/system-skilled-bots/runtime/lib/`, tests in `runtime/tests/`, the create mode in `skilled-bot-creation/`.
- Build plans: `specs/system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/`, `021-messaging-channels-build/` and `022-cloud-hosting-build/`.
- Deep-loop: the 009 Omega study and the 010 recs build, at the roots in section 7.

## Convergence Report

- Stop reason: maxIterationsReached
- Total iterations: 10
- Questions answered: 11 / 11
- Remaining questions: 0
- Last 3 iteration summaries: run 8: seatbelt confinement of cli-* children (0.79). Run 9: Q1 and Q2 closed with the ranked draft (0.88). Run 10: verification and final ranking (0.69)
- Convergence threshold: 0.05 (telemetry only under stop policy max-iterations, newInfoRatio stayed between 0.69 and 0.90)
- Divergence summary: no divergent pivots recorded
- Re-synthesis: v2 on 2026-12-13, with an adversarial verdict pass and targeted re-checks, and no new loop iterations. Seventeen of nineteen v1 recommendations survive.
