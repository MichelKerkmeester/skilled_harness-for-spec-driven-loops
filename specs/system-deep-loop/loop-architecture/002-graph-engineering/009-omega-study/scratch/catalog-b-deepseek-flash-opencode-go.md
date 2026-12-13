# Catalog: lineage b-deepseek-flash-opencode-go (omega study)

Source-checked catalog of the ten iterations of this lineage. omega paths are relative to `specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/`. deep-loop paths are relative to the repo root. Absence greps ran under `bash -c` over `P=".skilled/skills/system-deep-loop .skilled/commands/deep"` as `grep -rEI -e "<pattern>" $P | wc -l`. Positive control: `isRecoverable` -> 2 hits in 1 file (`deep-loop/scripts/loop.cjs`). Lineage priority is the final word from iteration 10 where it spoke.

Status totals: 40 findings (HOLDS 32, PARTIAL 8, FAILS 0, UNCHECKED 0). 10 parity entries (HOLDS 8, PARTIAL 2).

### B-01 Structured stop record with a write-effect ledger
- Area: state/resume
- Lineage priority: P1 (iterations: 1,10. Iteration 10 F4 merges it with B-02 into one two-layer budget recommendation, ledger row 7)
- omega: `packages/agent-harness/src/agents/budget.ts:109` quote: "export class WriteLedger {" (stop record `budgetExhaustion` at :131, the "Writes with UNKNOWN effect (inspect before retrying)" text at :141)
- deep-loop: `.skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs:2183` quote: "recoveryHint: reviewBlockedStopRecoveryHint(stopDecision, config)," | absence grep: `uncertainWrites|completedWrites|writeLedger|WriteLedger` -> 2 hits (both a test helper `writeLedgerFrames` in verify-iteration.vitest.ts)
- Change: add completed and uncertain write inventories plus a one-line continuation to terminal stop rows in `deep-loop/scripts/loop.cjs` and the research closeout.
- Benefit / Cost / Risk: no blind retry after a write-bearing stop / schema growth / executors must expose which calls write.
- Check: PARTIAL because the omega half holds and no stop row carries write inventories, but deep-loop already has a continuation-style `recoveryHint` on review blocked stops and a `receipts-and-effect-recovery` lib whose `in_doubt` verdict maps to `operator_required` (`runtime/lib/receipts-and-effect-recovery/effect-gateway.ts:345`), which the lineage never mentions.

### B-02 Multi-dimensional session budget ledger with helper reservation
- Area: loop logic
- Lineage priority: P1 (iterations: 1,10. Iteration 10 F2 scopes it to single-executor research because fan-out already has cost and token caps, F4 merges it with B-01)
- omega: `packages/agent-harness/src/agents/budget.ts:12` quote: "export class ModelCallLedger {" (helper gate `claimHelper()` at :48, `maxTokens`/`maxUsd` at :126-127)
- deep-loop: `.skilled/skills/system-deep-loop/deep-research/assets/deep-research-config.json:18` quote: "\"maxDurationMinutes\": 120," | absence grep: `maxUsd|maxCostUsd|maxModelCalls|maxTokenBudget|maxCostUnits` -> 20 hits (all fan-out guards and their tests)
- Change: wire the existing `runtime/lib/hierarchical-budgets` authority into single-executor research dispatch and config instead of authoring a new ledger.
- Benefit / Cost / Risk: runs stop on money and tokens and the ceiling survives resume / executor usage reporting differs / over-tight defaults stop productive runs.
- Check: HOLDS because omega does this and single-executor research has no token or cost cap, and the deep-loop primitive that would do it (`runtime/lib/hierarchical-budgets`, "Reserves, settles and replays token, cost, iteration and wall-time budgets") is dark: 0 importers in `runtime/scripts`, `deep-loop/scripts` or `.skilled/commands/deep`.

### B-03 Advisory checkpoint index with history digests
- Area: state/resume
- Lineage priority: P2 (iterations: 1,10)
- omega: `packages/agent-harness/src/agents/session-checkpoints.ts:46` quote: "export const MAX_SESSION_CHECKPOINTS = 500;" (sha256 digest at :62, "the list is advisory, the committed state is the truth" at :101)
- deep-loop: `.skilled/commands/deep/assets/deep-research.yaml:590` quote: "step_classify_session:" | absence grep: `checkpoints\.json|from-checkpoint|fromCheckpoint` -> 0 hits
- Change: add an advisory per-iteration digest index beside the state log written by the append gateway, with list and fork semantics on the command.
- Benefit / Cost / Risk: resume detects a truncated or edited state log / extra I/O / the index must never become a second source of truth.
- Check: HOLDS because omega keeps a bounded advisory digest list and deep-loop has none (it only records a `prior_tail_digest` of the old state log at restart, `deep-research.yaml:637`), with cited lines :57 and :97 off by about five (correct lines :62 and :101).

### B-04 Retry-from-checkpoint attempt lineage for single-executor runs
- Area: state/resume
- Lineage priority: P1 (iterations: 1,10. Iteration 10 F3 narrows it to single-executor redispatch and per-focus ceilings)
- omega: `packages/core/src/harness-os/process/tree.ts:167` quote: "Retry a FAILED or KILLED process from its last durable checkpoint (3B.7): spawn a NEW process" (`retry_limit_exceeded` at :174, retryCount at :187)
- deep-loop: `.skilled/commands/deep/assets/deep-research.yaml:1734` quote: "redispatch_once: \"On the FIRST failure of the mechanical command check for this iteration, re-run step_dispatch_iteration exactly once" | absence grep: `retryOf|retryCount|retry_count` -> 16 hits (all fan-out pool and its tests)
- Change: record `retryOf` and `retryCount` per attempt in the research iteration schema and enforce a per-focus retry ceiling in the dispatch step.
- Benefit / Cost / Risk: auditable bounded retries / attempt ids per executor / must keep one-redispatch as the default.
- Check: HOLDS because omega keeps immutable retry lineage and single-executor research has only a one-shot redispatch (cited line 1731 drifted to 1734), while fan-out already counts retries.

### B-05 Preemption as a resumable paused transition
- Area: orchestration/fan-out
- Lineage priority: P2 (iterations: 1. Absent from the iteration 10 final ledger)
- omega: `packages/core/src/harness-os/runtime/durable-process-kernel.ts:57` quote: "it is the existing `running -> paused` transition (a RESUMABLE state, `resume` returns it to `running`)" (controller `queue.defer` without spending a retry at `preemption-controller.ts:10`)
- deep-loop: `.skilled/commands/deep/assets/deep-research.yaml:1072` quote: "step_check_pause_sentinel:" | absence grep: `preempt` -> 2 hits (both a `preempts:` yaml key about confirm-mode resume blocks)
- Change: add a cooperative preempt flag checked at safe points in `fanout-run.cjs` that persists an iteration checkpoint before reclaiming the slot.
- Benefit / Cost / Risk: priority-aware fan-out without losing work / safe-point semantics per executor / a preempt between a write and its record stays uncertain.
- Check: HOLDS because omega models preemption as resumable pause plus deferral and deep-loop has only a loop-boundary pause sentinel (omega quote line has a semicolon in source, rendered as a comma here).

### B-06 Oracle kind and trust tier on verification claims
- Area: verification/evidence
- Lineage priority: P1 (iterations: 2,10. Iteration 10 F5 orders it after citation binding)
- omega: `packages/memory/src/contracts.ts:291` quote: "export type GroundTruthTrustTier = \"strong\" | \"medium\" | \"weak\";" (release gate caps recorded verdicts at medium, `release-gate.ts:12-14`)
- deep-loop: `.skilled/skills/system-deep-loop/runtime/scripts/verify-iteration.cjs:14` quote: "fields proving the leaf ran as itself (mode, target_agent, agent_definition_loaded," | absence grep: `trustTier|oracleKind|verifierId|trust_tier` -> 0 hits
- Change: have `verify-iteration.cjs` and the iteration schema emit `oracleKind`, `trustTier` and `verifierId`, and make synthesis refuse claims below the required tier.
- Benefit / Cost / Risk: citation-only claims cannot pass as executed evidence / schema migration / tier must be policy, not model self-report.
- Check: HOLDS because omega separates contract tier from receipt and deep-loop records no oracle kind or tier anywhere.

### B-07 Producer and verifier independence
- Area: verification/evidence
- Lineage priority: P1 (iterations: 2,10. Ledger row 6 merges it with B-08)
- omega: `packages/core/src/harness-os/promotion/rules.ts:346` quote: "description: \"No passing receipt may be graded by the same identity that produced the subject.\","
- deep-loop: `.skilled/skills/system-deep-loop/runtime/lib/blinded-adjudication/validation.ts:371` quote: "producerId: requireIdentity(input.producerId, '$.producerId')," | absence grep: `producerId|verifiedBy|producer_id` -> 14 hits (blinded-adjudication tests and lib only)
- Change: wire the existing `runtime/lib/blinded-adjudication` producer identity into research and review records so self-graded findings stay unconfirmed.
- Benefit / Cost / Risk: a P0 no longer rests on the model that asserted it / an extra verification pass / must surface unverified rather than block normal runs.
- Check: HOLDS because the omega rule is real and the deep-loop primitive that carries producer identity is dark (0 importers outside `runtime/lib` and tests), which the lineage missed.

### B-08 Effective verifier quorum for high-severity conclusions
- Area: verification/evidence
- Lineage priority: P1 (iterations: 2,10)
- omega: `packages/core/src/harness-os/promotion/rules.ts:288` quote: "id: \"quorum-demanded\"," (policy `GroundTruthQuorumPolicy` at `packages/memory/src/contracts.ts:320`)
- deep-loop: `.skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs:469` quote: "sourceDiversity: 1.5," | absence grep: `quorum` -> 132 hits (divergent-pivot council seat quorum, partial-failure-policy, blinded-adjudication validation "Minimum effective independence cannot exceed quorum" at validation.ts:301)
- Change: count distinct verifier identities per answered question in `convergence.cjs` and require a policy quorum before a P0 or key answer resolves.
- Benefit / Cost / Risk: hard questions close on independent confirmation / slower convergence / apply to high-impact claims only with telemetry first.
- Check: HOLDS because live convergence counts sources not verifiers and the only verifier-quorum logic (blinded-adjudication) is dark.

### B-09 Evidence-hygiene flags and freshness budget
- Area: verification/evidence
- Lineage priority: P2 (iterations: 2. Not carried into the final ledger)
- omega: `packages/core/src/harness-os/promotion/types.ts:56` quote: "readonly allowBenchmarkGold?: boolean;" (freshness rule at `rules.ts:197`, gold rule at `rules.ts:365`)
- deep-loop: none cited | absence grep: `benchmarkGold|evidenceHygiene|privateDataUsed` -> 0 hits
- Change: add `evidenceHygiene` fields to the iteration record and a synthesis warning when a claim relies on declared gold.
- Benefit / Cost / Risk: contaminated evidence is visible / operators must declare usage / declaration is self-reported.
- Check: HOLDS because omega defaults gold and private data to reject and deep-loop has no such field.

### B-10 Loop repairs as promotion decisions with rollback linkage
- Area: verification/evidence
- Lineage priority: P2 (iterations: 2. Not carried into the final ledger)
- omega: `packages/core/src/harness-os/promotion/engine.ts:205` quote: "export function decideRollback(input: DecideRollbackInput): PromotionDecision {" (`rollbackRef` at :166)
- deep-loop: `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:964` quote: "if (options.status === 'repaired' && (!options.oldCmd || !options.reason || !options.newCmd)) {" | absence grep: `grep -Eic "rollback|supersede|promot" deep-loop/scripts/loop.cjs` -> 0
- Change: add `promotion` and `rollback` rows with `supersedes` linkage to `loop-state.jsonl` written by `loop.cjs`.
- Benefit / Cost / Risk: reversible audited transitions / more state surface / runner must accept historic rows.
- Check: HOLDS because omega links rollback to the decision it supersedes and loop.cjs has no rollback or promotion row.

### B-11 Multi-tier promotion ladder with Wilson bands
- Area: rsi
- Lineage priority: P2 (iterations: 3,10. Was P1, ledger row 15 downgrades it)
- omega: `rsi/components/promotion-ladder.mjs:30` quote: "good as the champion, i.e. the candidate's Wilson UPPER bound is not below the" (source uses a dash before "i.e.", replaced here), probe floor and Wilson ramp at `rsi/components/genome-evolution.mjs:50-71`
- deep-loop: `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:729` quote: "stop = 'no_progress';" | absence grep: `[Ww]ilson|champion|niche-elite` -> 0 hits
- Change: add a candidate and exploration lifecycle for graph-mode improvement items in `loop.cjs` driven by repeated-trial intervals.
- Benefit / Cost / Risk: noisy single failures stop discarding improvements / repeated trials / must not weaken the champion gate.
- Check: HOLDS because omega has the ladder and loop.cjs status is binary verify plus done, no_progress, capped and blocked.

### B-12 Protected-path firewall for self-improvement loops
- Area: rsi
- Lineage priority: P2 (iterations: 3,10. Was P1, ledger row 15 downgrades it)
- omega: `rsi/components/source-path-firewall.mjs:4` quote: "that DEFINE reward, selection, verification, or this firewall itself are operator-only" (incident note at :9)
- deep-loop: `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:994` quote: "throw new RefusalError('goal.md or loop.md changed since the loop was approved, run rebind to re-approve')" (source has a semicolon) | absence grep: `protected.?path|firewall|protectedPaths` -> 6 hits (all `legacy-projections/shadow-projection-store.ts`, unrelated)
- Change: give `checkPacket`/`record` a protected-path list that refuses a mutating item touching the runner, verify scripts or state writer.
- Benefit / Cost / Risk: a loop cannot edit its own grader / list upkeep and diff reporting / false positives need a rebind path.
- Check: HOLDS because loop.cjs pins only goal.md and loop.md digests, not the code a verify command runs.

### B-13 Fitness attribution keyed by branch with retry dedupe
- Area: rsi
- Lineage priority: P2 (iterations: 3,10. Was P1, ledger row 15 downgrades it)
- omega: `rsi/components/fitness-attribution.mjs:129` quote: "export function aggregateFitness(rows, { dedupe = true } = {}) {"
- deep-loop: `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1054` quote: "const row = {" | absence grep: `grep -Eic "fitness|attribution"` on loop.cjs -> 0 (hub-wide 93 hits are unrelated research attribution)
- Change: append an attribution row per executed verify keyed by item, branch and round, and aggregate a per-branch success rate.
- Benefit / Cost / Risk: promotions follow measured outcomes / must prevent double counting / store must stay append-only.
- Check: HOLDS because omega dedupes by (agentId, benchmark, task) and loop state has no outcome series.

### B-14 Worktree isolation for mutating candidates
- Area: rsi
- Lineage priority: P2 (iterations: 3,10. Was P1, ledger row 15 downgrades it)
- omega: `rsi/runtime/rsi-git-matrix.mjs:5` quote: "lineages, records evidence, and lets the matrix promote a complete runner manifest. It never hot-edits the live runner."
- deep-loop: `.skilled/commands/deep/assets/deep-loop.yaml:18` quote: "When it names a changed goal.md or loop.md, or a different packet or worktree, report Contract refused" | absence grep: `grep -Eic worktree` -> 7 in loop.cjs, 2 in deep-loop.yaml (all packet-binding identity checks, not isolation)
- Change: run mutating items in a disposable worktree, record the diff and apply it only after verify passes.
- Benefit / Cost / Risk: clean rollback with diff evidence / worktree lifecycle and disk / not every executor runs outside the main tree.
- Check: HOLDS because omega forks genomes as branches and deep-loop only binds to a worktree identity.

### B-15 Operator-signed governance ledger for self-modification
- Area: rsi
- Lineage priority: P2 (iterations: 3)
- omega: `rsi/README.md:76` quote: "- Only an operator clears a violation: a `genome-lineage-cleared` row (who, why, which violation rows) signed with an"
- deep-loop: none cited | absence grep: `Ed25519|governance ledger|operator-signed` -> 0 hits
- Change: record policy violations in graph-mode state and require operator clearance before a self-modifying item re-enters the ready set.
- Benefit / Cost / Risk: separation of powers / key management / most loops never self-modify, so opt-in.
- Check: HOLDS because the omega ledger and Ed25519 clearance exist and deep-loop has nothing comparable.

### B-16 Experiment policy, manifest and decision record
- Area: benchmarking
- Lineage priority: P2 (iterations: 4,10. Was P1, ledger row 10 downgrades it)
- omega: `experiments/POLICY.md:29` quote: "- Record `adopt`, `reject`, `iterate`, or `inconclusive` with date and reviewer."
- deep-loop: `.skilled/skills/system-deep-loop/benchmark/README.md:58` quote: "There is no re-run path. The harness that produced these reports was retired together with its improvement lane" | absence grep: `inconclusive` -> 41 hits (convergence vocabulary, no experiment policy)
- Change: add a policy and manifest template plus a required decision record to `benchmark/` for any comparison that justifies a runtime change.
- Benefit / Cost / Risk: frozen questions and reproducible trails / process overhead / must stay light for hotfixes.
- Check: HOLDS because omega freezes the experiment before a run and the deep-loop benchmark folder is frozen history with no policy.

### B-17 Benchmark receipts with hashes, grader class and incomplete state
- Area: benchmarking
- Lineage priority: P2 (iterations: 4,10. Was P1, merged into ledger row 10 at P2)
- omega: `bench/README.md:42` quote: "Each check/run creates a new private directory under ignored `bench/runs/` (override with `--output`). Its receipt binds the original corpus"
- deep-loop: `.skilled/skills/system-deep-loop/benchmark/README.md:14` quote: "> Archive status: the deep-improvement harness that scored these reports was retired together with its improvement lane" | absence grep: `graderClass|grader class|allow-partial|allowPartial` -> 0 hits
- Change: require corpus hashes, grader class, executed-versus-dry-run state and an incomplete bucket in the benchmark report schema.
- Benefit / Cost / Risk: claims cannot rest on dead or partial runs / more fields / some behavioral runs cannot rerun offline.
- Check: HOLDS because omega separates selected, dry-run and graded with OFFICIAL, PORT and OURS classes and deep-loop reports carry none of it.

### B-18 Paired held-out challenger and champion selection
- Area: benchmarking
- Lineage priority: P1 (iterations: 4. Not in the final ledger and never re-prioritized, possibly absorbed into row 15)
- omega: `rsi/components/population-selection.mjs:52` quote: "if (ch.trials < minTrials || inc.trials < minTrials) {" (paired discordant-solve rule at :89-93)
- deep-loop: `.skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md:211` quote: "Each run is assigned **exactly one** terminal bucket." | absence grep: `held-out|heldOut` -> 1 hit (stderr text inside an archived report JSON)
- Change: run the same held-out scenarios on both variants and promote a loop change only when the challenger's lower bound clears the incumbent.
- Benefit / Cost / Risk: noisy wins stop becoming runtime changes / two runs per variant / scenario set must stay disjoint from design.
- Check: HOLDS because omega decouples admission from paired selection and deep-loop benchmarks score one variant per run.

### B-19 Evidence-class taxonomy and private artifacts in benchmark reports
- Area: benchmarking
- Lineage priority: P2 (iterations: 4)
- omega: `experiments/README.md:44` quote: "- A plan, dry run, deterministic fixture, simulation, live-provider run, browser"
- deep-loop: `.skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md:346` quote: "scenario's checkpoint values plus **capture provenance**: the date, the host and" | absence grep: `evidenceClass|evidence class` -> 28 hits (path-coverage-termination `requiredEvidenceClasses`, a different concept)
- Change: add `evidenceClass` and a private-artifact note to the behavior-benchmark result schema.
- Benefit / Cost / Risk: fixture versus live run is visible / authors must classify honestly / not enforceable from the result alone.
- Check: PARTIAL because the evidence-class half holds but the "files mode 0600, directories 0700" claim is not in `bench/README.md` (grep `0600|0700` -> 0, the README only says "private directory").

### B-20 Fan-out overhead and scale benchmark
- Area: benchmarking
- Lineage priority: P2 (iterations: 4. Not in the final ledger)
- omega: `bench/fan-out-overhead/run.mjs:2` quote: "// Internal measurement tool: wall time, peak RSS (from a fresh child process per run) and event-loop delay of an N-node parallel workflow"
- deep-loop: none cited | absence grep: `fan-?out.?overhead` -> 0 hits
- Change: add an opt-in fan-out overhead scenario for 2, 4 and N lineages recording wall time, token spend and state-write contention.
- Benefit / Cost / Risk: concurrency advice becomes measured / consumes model budget / start with stub executors.
- Check: HOLDS because the omega tool and the 1,000-agent scale test (`distributed-society-scale.test.ts:38`) exist and deep-loop has no overhead benchmark.

### B-21 Priority, tenant fairness and age-up for fan-out scheduling
- Area: orchestration/fan-out
- Lineage priority: P2 (iterations: 5,10. Was P1, ledger row 11 downgrades it)
- omega: `packages/core/src/harness-os/process-queue/scheduler.ts:66` quote: "export function effectivePriorityRank(item: WorkQueueItem, now: number, ageUpMs: number): number {"
- deep-loop: `.skilled/skills/system-deep-loop/runtime/scripts/fanout-pool.cjs:550` quote: "const queue = items.map((_item, index) => index);" | absence grep: `ageUp|age-up|fairness|lineagePriority` -> 18 hits (voc-allocation aging credit and test fixtures, none in fanout-pool)
- Change: let `runCappedPool` accept a per-lineage priority and fairness key with age-up, keeping stable order as the default.
- Benefit / Cost / Risk: urgent short lineages are not starved / scheduling state and reproducibility / default must keep current ordering.
- Check: HOLDS because omega's scheduler applies priority, fairness then FIFO and the deep-loop pool is a plain index FIFO (voc-allocation fairness is a separate dark lib).

### B-22 Scheduled and event-triggered runs with idempotency keys
- Area: automation
- Lineage priority: P2 (iterations: 5,10)
- omega: `packages/agent-server/src/serve/crons.ts:103` quote: "export function firingKey(row: StudioCronRow, key: string): string {"
- deep-loop: `.skilled/commands/deep/assets/deep-research.yaml:1072` quote: "step_check_pause_sentinel:" | absence grep: `\bcron\b|crontab|--schedule` over commands and runtime/scripts -> 0 files
- Change: accept a schedule or event binding that starts a fresh run with a deterministic firing key, first via an external scheduler calling the command.
- Benefit / Cost / Risk: recurring sweeps without a typed command / duplicate-run protection and secrets / scheduler process to operate.
- Check: HOLDS because omega fires crons with per-firing idempotency keys and deep-loop has no schedule surface (the "scope re-check at fire time" detail at :168 was not confirmed).

### B-23 Cross-run index and status command
- Area: operator UX
- Lineage priority: P2 (iterations: 5,10)
- omega: none cited (the finding names omega's "run store and cron store" without a path)
- deep-loop: `.skilled/skills/system-deep-loop/runtime/scripts/fanout-pool.cjs:1036` quote: "function writeOrchestrationSummary(summaryPath, summary) {" | absence grep: `run-index|runIndex|cross-run` -> 5 hits (all `cross-runtime-parity` text)
- Change: append a run index row (spec folder, run id, label, status, stop reason, cost) that a status command can read.
- Benefit / Cost / Risk: "what ran last night" is answerable / index staleness on interruption / artifact dir stays truth.
- Check: PARTIAL because the deep-loop gap holds (per-run summaries only, status view at `fanout-run.cjs:813`) but the omega half carries no citation.

### B-24 Executable refutation artifact for P0 and P1 review findings
- Area: verification/evidence
- Lineage priority: P2 (iterations: 6,10. Was P1, ledger row 14 downgrades it)
- omega: `rsi/components/adversarial-refutation.mjs:184` quote: "// No executable check => can only ever be a prose 'minor', never an accept-blocking refutation."
- deep-loop: `.skilled/skills/system-deep-loop/deep-review/references/protocol/completion-criteria.md:63` quote: "- **Adversarial replay**: every P0 finding survived adversarial self-check." | absence grep: `refutationCheck|reproducer|checkScript` -> 0 hits
- Change: require a `refutationCheck` object in `step_post_iteration_claim_adjudication` (`deep-review.yaml:2024`) and execute it, downgrading P0s without one.
- Benefit / Cost / Risk: top-severity claims become falsifiable / doc and design findings have no command / needs an evidence-class-aware non-executable path.
- Check: HOLDS because omega admits only executed refutations and the deep-review claim packet is prose fields only (`deep-review.yaml:2029`).

### B-25 Reviewer independence guard across review dimensions
- Area: verification/evidence
- Lineage priority: P2 (iterations: 6,10. Was P1, ledger row 14 downgrades it)
- omega: `rsi/components/triangulate.mjs:91` quote: "const DEFAULT_MIN_INDEP = 0.5;   // below this, fail-closed and demand an orthogonal role"
- deep-loop: `.skilled/commands/deep/assets/deep-review.yaml:859` quote: "step_order_dimensions:" | absence grep: `reviewerFamily|independenceScore` -> 0 hits (`independence` alone -> 140 hits across conflict-graph, cycle-detection and the dark blinded-adjudication lib)
- Change: record reviewer family, method and evidence source per dimension and confirm a P0 only when two decorrelated lenses agree.
- Benefit / Cost / Risk: correlated blind spots stop looking independent / second executor cost / heuristic score.
- Check: HOLDS because omega gates on an independence score and deep-review records no reviewer identity per dimension.

### B-26 Security-sensitive fix-replay doc contradicts the workflow, plus a status-field check
- Area: verification/evidence
- Lineage priority: P2 (iterations: 6,9,10. Iteration 9 F4 generalizes it into a checked status field, iteration 10 F6 calls it the motivating unresolved case)
- omega: `scripts/check-public-docs.mjs:81` quote: "* include-tested, fence-lang, page-meta, no-internal-ids, visible-citations, model-ids, redirects,"
- deep-loop: `.skilled/skills/system-deep-loop/deep-review/references/convergence/convergence.md:76` quote: "> **STATUS: SPEC ONLY (future implementation).** The override matrix below describes the contract that a future release should apply" | contrasting live text at `deep-review.yaml:1216` ("security_sensitive_fix_scope") and `:1323` (fixCompletenessReplayGate among nine gates)
- Change: reconcile the banner in `convergence.md` with the workflow and add a status field that `check-documentation-drift.cjs` compares with the named gate.
- Benefit / Cost / Risk: status banners become trustworthy / small reconciliation / mapping must be explicit.
- Check: HOLDS because the SPEC ONLY banner coexists with a live `fixCompletenessReplayGate` and replay row counts in the workflow (a `check-documentation-drift.cjs` script already exists that the lineage never names).

### B-27 Calibrated per-dimension miss-rates
- Area: verification/evidence
- Lineage priority: P2 (iterations: 6. Not in the final ledger)
- omega: `rsi/components/triangulate.mjs:77` quote: "* @property {number} [e]        calibrated miss-rate P(pass|wrong) ∈ (0,1), from the ledger, NOT a prompt" (source has a semicolon)
- deep-loop: none cited | absence grep: `miss.?rate|missRate` -> 0 hits
- Change: track confirmed versus rejected findings per dimension in the review registry and weight coverage by the observed miss-rate.
- Benefit / Cost / Risk: effort goes where defects are found / small samples are noisy / advisory until enough trials.
- Check: HOLDS because omega derives miss-rate from a ledger and deep-review keeps no per-dimension rate (cited :74 is off by three).

### B-28 Refutation handoff to the fixer
- Area: verification/evidence
- Lineage priority: P2 (iterations: 6)
- omega: `rsi/components/adversarial-refutation.mjs:347` quote: "export function refutationHandoff(refutation, candidate) {"
- deep-loop: none cited | absence grep: `refutationCheck|reproducer|checkScript` -> 0 hits
- Change: add a `reproducer` field to the finding packet and reuse it as the fix-replay before and after check.
- Benefit / Cost / Risk: the fixer verifies the reviewer's failure / depends on B-24 / meaningless without a reproducer.
- Check: HOLDS because the omega handoff exists and deep-review packets carry no reproducer.

### B-29 Content-addressed citation binding for research claims
- Area: verification/evidence
- Lineage priority: P1 (iterations: 7,10. Iteration 10 F5 makes it the first step before trust tiers)
- omega: `packages/core/src/harness-os/work-agent/citation-binding.ts:56` quote: "* ArtifactFS content address (sha256) of the stored snapshot bytes, resolved against a real store."
- deep-loop: `.skilled/skills/system-deep-loop/deep-research/SKILL.md:205` quote: "7. **Cite sources** -- Every finding must cite `[SOURCE: url]` or `[SOURCE: file:line]`" | absence grep: `excerptHash|artifactHash|capturedSources` -> 0 hits
- Change: add `capturedSources` with artifact and excerpt hashes to the iteration and registry schema and make synthesis downgrade unbound load-bearing claims.
- Benefit / Cost / Risk: evidence survives link rot and file drift / snapshot storage and privacy / local code needs a revision hash.
- Check: HOLDS because omega refuses unsourced and dangling citations (`unsourced_claim` at :186) and deep-research only requires the tag.

### B-30 Salience-density prompt pruning with a prune report
- Area: loop logic
- Lineage priority: P2 (iterations: 7. Not in the final ledger)
- omega: `rsi/components/context-pruning.mjs:46` quote: "* Pinned items are ALWAYS kept (a hard constraint: e.g. the system prompt, the task spec, the current goal). Remaining"
- deep-loop: `.skilled/skills/system-deep-loop/deep-research/assets/prompt-pack-iteration.md.tmpl:18` quote: "Last 3 Iterations Summary: {last_3_summaries}" | absence grep: `salience|pruneContext|overBudget` -> 4 hits (one semantic-communities test variable)
- Change: mark pinned sections in the prompt renderer and prune the rest by salience density, printing what was cut.
- Benefit / Cost / Risk: focus stays visible / heuristic can drop needed lines / report keeps it reviewable.
- Check: HOLDS because omega prunes with an explicit kept and dropped report and the template has no budget (cited :30 is an import line, the function doc is :45-53).

### B-31 Layered research memory streams
- Area: state/resume
- Lineage priority: P2 (iterations: 7. Not in the final ledger)
- omega: `rsi/components/brain-memory.mjs:10` quote: "//   • EPISODIC  - time-stamped events (\"what happened on task T at turn k\"), fast-learning, context-bound, forgetful." (source punctuation normalized)
- deep-loop: `.skilled/skills/system-deep-loop/deep-research/SKILL.md:204` quote: "6. **Respect exhausted approaches** -- Never retry approaches in the \"Exhausted\" list" | absence grep: `episodic|procedural memory` -> 0 hits
- Change: keep append-only source-read, confirmed-claim and search-recipe streams keyed by iteration in the reducer.
- Benefit / Cost / Risk: fewer duplicate reads / more state to prune / claims need B-29 binding first.
- Check: PARTIAL because the omega half holds but deep-research already keeps an exhausted-approaches list and per-iteration dead ends, which cover part of the procedural stream the finding calls missing.

### B-32 Capture retention and redaction policy for archived sources
- Area: verification/evidence
- Lineage priority: P2 (iterations: 7)
- omega: `experiments/README.md:37` quote: "- Do not commit raw prompts, provider responses, browser captures, run databases,"
- deep-loop: none cited | absence grep: `excerptHash|artifactHash|capturedSources` -> 0 hits (nothing is captured today)
- Change: store snapshots under a gitignored root, redact on capture and keep only a hash plus retrieval hint in tracked records.
- Benefit / Cost / Risk: the B-29 upgrade does not leak secrets / retention rules / hashes alone cannot be re-read.
- Check: HOLDS as a dependent of B-29 because omega's policy forbids committing raw captures (`POLICY.md:8-9`, the lineage cited :6 which is the freeze rule).

### B-33 Refuse a sandbox widening unless explicitly allowed
- Area: integration
- Lineage priority: P0 (iterations: 8,10. Iteration 10 F1 upgrades it from P1)
- omega: none cited (the finding rests on deep-loop's own docs)
- deep-loop: `.skilled/skills/system-deep-loop/deep-review/references/protocol/loop-protocol.md:288` quote: "Devin and pi run a `workspace-write` request with the same unconfined command as `danger-full-access`" | absence grep: `allow-sandbox-widening|allowSandboxWidening` -> 0 hits
- Change: make `fanout-run.cjs` and `dispatch-iteration.cjs` refuse a widened mode unless `--allow-sandbox-widening` is given and record a capability failure.
- Benefit / Cost / Risk: the requested boundary is the one that runs / some executors lose write iterations / honest trade.
- Check: PARTIAL because the deep-loop gap is real (`requestedSandboxReport` at `fanout-run.cjs:3763` records `sandboxWidenedFrom` and proceeds) but the widening is recorded rather than silent and no omega evidence backs the finding.

### B-34 Executed sandbox conformance suite per executor kind
- Area: integration
- Lineage priority: P1 (iterations: 8,10)
- omega: `packages/core/src/harness-os/sandbox-conformance/cases.ts:211` quote: "assert(code === \"path_escape\", `expected a path_escape rejection, got ${code ?? \"no error\"}`);"
- deep-loop: `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/write-containment.ts:10` quote: "// ║          dispatch, diff the git working tree for changes outside the      ║" | absence grep: `path_escape|conformance probe|sandbox conformance` -> 0 hits
- Change: add an opt-in read-only, write and escape probe per executor kind that fails a dispatch whose capability differs from its claimed mode.
- Benefit / Cost / Risk: the capability table is proven / executors must be installed / slow, so CI opt-in.
- Check: HOLDS because omega runs timeout, path-escape and network cases and deep-loop only detects after dispatch.

### B-35 OS-level confinement or a Bash allowlist for write modes
- Area: integration
- Lineage priority: P1 (iterations: 8,10)
- omega: `rsi/components/landlock-exec.py:2` quote: "\"\"\"Run one command under a Linux Landlock allowlist sandbox (rsi/components/behaviour-sandbox.mjs starts this)."
- deep-loop: `.skilled/skills/system-deep-loop/deep-review/references/protocol/loop-protocol.md:286` quote: "Under `workspace-write` and `danger-full-access` Bash keeps full OS-level write access." | absence grep: `[Ll]andlock|seccomp|sandbox-exec|bwrap|bubblewrap` -> 0 hits
- Change: run write iterations on executors without preventive confinement under a container, Landlock profile or command allowlist and record the mode in the receipt.
- Benefit / Cost / Risk: prompt injection is contained by the OS / Linux-only Landlock and container cost / fallback must be an explicit recorded reduction.
- Check: HOLDS because omega ships a Landlock and seccomp helper with `--probe` and deep-loop's own protocol admits Bash is unconfined under cli-opencode.

### B-36 General secret-redaction boundary on stored narratives and receipts
- Area: integration
- Lineage priority: P2 (iterations: 8,10)
- omega: `packages/core/src/secret-redaction.ts:12` quote: "* transmitted value stays intact, and everything a human or a log ever sees is"
- deep-loop: `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:1673` quote: "function redactProviderText(text) {" | absence grep: `redact` -> 83 hits in 19 files (non-test code sites: fanout-run.cjs, `partial-failure-policy/failure.ts`, `deep-loop/executor-audit.ts`)
- Change: run one redaction rule set on the write path for iteration narratives, state records and receipts.
- Benefit / Cost / Risk: echoed tokens never reach git / over-redaction hides debugging detail / fingerprints keep correlation.
- Check: PARTIAL because the omega half holds and no general pass over iteration files exists, but deep-loop redacts in more places than the one function the finding cites (executor audit and failure records).

### B-37 Default-deny scoped expiring secret grants per iteration
- Area: integration
- Lineage priority: P2 (iterations: 8,10)
- omega: `packages/core/src/harness-os/sandbox-secrets/broker.ts:6` quote: "* unexpired, unrevoked grant exists AND the injected {@link SecretSource} yields a value,"
- deep-loop: none cited | absence grep: `secret grant|grantTtl|revok` -> 0 hits
- Change: derive the dispatch environment from per-run grants with TTL and revocation and log only grant ids.
- Benefit / Cost / Risk: least privilege and revocable blast radius / a broker to operate / in-memory grants are a safe first step.
- Check: HOLDS because the omega broker exists and deep-loop has no grant model (the "allowlisted executor environment" claim is uncited).

### B-38 verified-by docs gate for shell commands
- Area: operator UX
- Lineage priority: P1 (iterations: 9,10. Iteration 10 F6 keeps P1 for verified-by only but the final ledger row 16 lists it at P2, an internal conflict)
- omega: `scripts/check-public-docs.mjs:501` quote: "if (!marker.fence) report(marker.line, \"verified-by\", \"verified-by-dangling\", `verified-by marker for \\`${marker.path}\\` is not followed by a code fence`);" (README markers at :57 and :83)
- deep-loop: none cited | absence grep: `verified-by` -> 0 hits
- Change: add `verified-by` markers to shell fences in hub docs and a check that the named script exists.
- Benefit / Cost / Risk: a broken command fails a test / docs churn / the marker is only as good as the script.
- Check: PARTIAL because the gate exists but it validates markers that are present (malformed, dangling, missing script at :496-507) and does not require every shell fence to carry one as the finding claims.

### B-39 Citation lock that hashes the cited text
- Area: verification/evidence
- Lineage priority: P2 (iterations: 9,10)
- omega: `scripts/check-public-docs.mjs:31` quote: "*   citation-lock Every citation the citation check accepts must still show the text recorded for it"
- deep-loop: `.skilled/skills/system-deep-loop/runtime/scripts/verify-iteration.cjs:14` quote: "fields proving the leaf ran as itself (mode, target_agent, agent_definition_loaded," | absence grep: `citation.?lock|citations\.lock` -> 0 hits
- Change: store a short text hash for load-bearing citations in capability docs and report moved citations.
- Benefit / Cost / Risk: citations cannot silently point at unrelated code / lock refresh on edits / advisory for iteration files.
- Check: PARTIAL because the omega half holds and the gap is real, but the cited deep-loop line is about route-proof fields, not a validator that resolves `[SOURCE: path:line]` tags.

### B-40 Include-marker generated code fences
- Area: operator UX
- Lineage priority: P2 (iterations: 9,10)
- omega: `scripts/check-public-docs.mjs:20` quote: "*                non-empty line, by `<!-- include: <repo-relative path>[#L<start>-L<end>] -->`, and"
- deep-loop: none cited | absence grep: `<!-- include` -> 0 hits
- Change: author reference snippets from canonical example files through include markers with a fixer.
- Benefit / Cost / Risk: example drift fails a check / included file must be the real contract / some examples need redaction.
- Check: HOLDS because omega checks fence bodies against file ranges with `--fix` and deep-loop docs use none.

## Parity

### Q-01 Declarative loop contract, single-writer narrowing and runner-only verify
- Area: loop logic
- Lineage priority: Parity (iterations: 1,10)
- omega: none (lineage dead end: no declarative loop contract found in omega)
- deep-loop: `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:961` quote: "throw new RefusalError('verified is recorded only by --run, which executes the item verify itself" (`parseGoal` at :94, `firstWriter` at :835)
- Change: none, layer borrowed records under the runner.
- Benefit / Cost / Risk: keeps the contract authority / none / none.
- Check: HOLDS because each cited runner behavior is at or within two lines of the cited line.

### Q-02 Gateway-backed ledger verification and convergence quality guards
- Area: verification/evidence
- Lineage priority: Parity (iterations: 2,10)
- omega: `packages/core/src/harness-os/runtime/release-gate.ts:12` quote: "//   - Recorded execution/benchmark verdicts translate to `medium` at most: they"
- deep-loop: `.skilled/skills/system-deep-loop/runtime/scripts/verify-iteration.cjs:76` quote: "GATEWAY_BYPASS_DETECTED: 'gateway_bypass_detected'," (blockers at `convergence.cjs:477-493`)
- Change: none.
- Benefit / Cost / Risk: direct gateway check avoids a translation layer / none / none.
- Check: HOLDS because both deep-loop mechanisms exist (cited :66 drifted to :76).

### Q-03 Contract pinning and explicit no_progress and capped stops
- Area: rsi
- Lineage priority: Parity (iterations: 3)
- omega: none
- deep-loop: `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:994` quote: "if (approved && (approved.goal_sha256 !== digests.goal_sha256 || approved.loop_sha256 !== digests.loop_sha256)) {"
- Change: none, build RSI layers on top.
- Benefit / Cost / Risk: integrity foundation exists / none / none.
- Check: HOLDS because digest pinning and the `no_progress` stop (:729) are present.

### Q-04 Behavior-benchmark framework ahead for prompt-surface behavior
- Area: benchmarking
- Lineage priority: Parity (iterations: 4)
- omega: none (claims omega has no analogue, not grep-checked)
- deep-loop: `.skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md:230` quote: "| `env_error` | Provider quota/rate-limit rejection: the model never saw the prompt. Checked FIRST, dimensions are nulled, the runner exits `75` (retryable)" (source has a semicolon)
- Change: none, layer receipts (B-17) and paired selection (B-18) beneath it.
- Benefit / Cost / Risk: keeps the behavioral layer / none / none.
- Check: PARTIAL because the deep-loop half holds but the omega-has-no-analogue half was not tested (the cited `behavior-benchmark.md:15` is only a PURPOSE heading).

### Q-05 Fan-out retry accounting, orphan requeue and cost caps
- Area: orchestration/fan-out
- Lineage priority: Parity (iterations: 5,10)
- omega: none cited
- deep-loop: `.skilled/skills/system-deep-loop/runtime/scripts/fanout-pool.cjs:267` quote: "/** Counts the attempts each lineage label has already spent, from its `retry_scheduled` and `orphan_requeued` ledger rows. */"
- Change: none.
- Benefit / Cost / Risk: crash-resume cannot reset retry budgets / none / none.
- Check: HOLDS because retry counting, `markOrphanedLineages` (:409) and fan-out cost and token caps (`fanout-run.cjs:35-36`) all exist.

### Q-06 Conflict-safe fan-out merge with provenance
- Area: orchestration/fan-out
- Lineage priority: Parity (iterations: 5,10)
- omega: none cited
- deep-loop: `.skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs:480` quote: "function conflictSafeRecord(record, baseId, idKey) {"
- Change: none.
- Benefit / Cost / Risk: no same-id overwrite / none / none.
- Check: HOLDS because the digest suffix, `_conflictOf`, lineage labels (:444) and the hand-written-registry refusal (:711-715) are all present.

### Q-07 Deep-review legal-stop gates, claim packets and verdict lock
- Area: verification/evidence
- Lineage priority: Parity (iterations: 6,10)
- omega: none
- deep-loop: `.skilled/commands/deep/assets/deep-review.yaml:1323` quote: "5. the nine legal-stop gates run on a candidate: convergenceGate, dimensionCoverageGate, p0ResolutionGate, evidenceDensityGate"
- Change: none, layer B-24, B-25 and B-28 into it.
- Benefit / Cost / Risk: strong lifecycle kept / none / none.
- Check: HOLDS because the nine gates and the VERDICT_LOCK (`deep-review/SKILL.md:194`) exist as cited.

### Q-08 Fresh context per research iteration
- Area: loop logic
- Lineage priority: Parity (iterations: 7,10)
- omega: `rsi/components/context-pruning.mjs:2` (pruning is within one long context)
- deep-loop: `.skilled/skills/system-deep-loop/deep-research/SKILL.md:171` quote: "Each agent dispatch gets a fresh context window. State continuity comes from files, not memory."
- Change: none.
- Benefit / Cost / Risk: strongest answer to context rot / none / none.
- Check: HOLDS because the cited design text is present (cited :169 is the heading two lines above).

### Q-09 Post-dispatch write containment and honest capability table
- Area: integration
- Lineage priority: Parity (iterations: 8)
- omega: none
- deep-loop: `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts:285` quote: "* accepted, it does NOT mean the kind can actually confine the process. A" (source has a semicolon)
- Change: none, B-33 to B-35 add prevention.
- Benefit / Cost / Risk: preservation over destruction / none / none.
- Check: HOLDS because the preserve-and-quarantine guard (`write-containment.ts:6-21`) and the preventive-capability table exist.

### Q-10 Structural skill checks
- Area: operator UX
- Lineage priority: Parity (iterations: 9,10)
- omega: none
- deep-loop: `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:327` quote: "function checkPacket(packetDir) {"
- Change: none.
- Benefit / Cost / Risk: structure protected / none / none.
- Check: PARTIAL because `checkPacket` holds but the other cite (`SKILL.md:1`) is the frontmatter delimiter and does not show the registry, graph-metadata or playbook claim.

## Notes

- Dark primitives the lineage missed: `runtime/lib/hierarchical-budgets` (B-02), `runtime/lib/blinded-adjudication` with `producerId` and effective-independence-versus-quorum validation (B-07, B-08, B-25), `runtime/lib/voc-allocation` fairness aging (B-21) and `runtime/lib/receipts-and-effect-recovery` with `in_doubt` verdicts (B-01). For each, `grep -rlE "<lib-name>"` over `runtime/scripts`, `deep-loop/scripts`, `deep-research`, `deep-review` and `.skilled/commands/deep` (tests excluded) returned 0 files. The synthesis should frame these as "wire the existing lib" rather than "build new". The lineage folder itself holds a `deep-research-effect-ledger/` directory, so some effect-ledger writer runs, but no script or command file names it (grep `effect-ledger|effectLedger|effect_ledger` -> 3 non-test hits, none in scripts). Treat B-01 wiring as UNKNOWN until traced.
- Priority conflicts inside iteration 10: F6 keeps verified-by (B-38) at P1 while ledger row 16 says P2. Several P1 findings from iterations 3 to 6 (B-11 to B-14, B-16, B-17, B-21, B-24, B-25) silently land at P2 in the ledger with no stated reason except dependency ordering.
- Findings dropped from the final ledger without a withdrawal: B-05 preemption, B-09 hygiene, B-10 rollback rows, B-18 paired selection (still P1), B-20 fan-out overhead, B-27 miss-rates, B-30 pruning, B-31 layered memory.
- Line drift (cited -> actual): `verify-iteration.cjs` 66 -> 76, `deep-research.yaml` 1731 -> 1734, `session-checkpoints.ts` 57 -> 62 and 97 -> 101, `triangulate.mjs` 74 -> 77, `context-pruning.mjs` 30 -> 45-53, `experiments/POLICY.md` 6 -> 8-9, `check-public-docs.mjs` 23 -> 24-25, `independent-verify.mjs` 93/99 cite Jaccard and Yule's Q while the "below two effective votes" rule is at :32. None of these change a verdict.
- Overstated claims: B-19 file modes 0600/0700 not in the cited README, B-38 "every shell fence must be preceded" not what the gate enforces, B-33 "silently" widened when the receipt records `sandboxWidenedFrom`.
- Wrong-target cite: B-39 cites `verify-iteration.cjs:14` as a citation validator. It is the route-proof shape check. Iteration 7 F1 also claims `validate.sh` checks that cited paths and lines exist, without a citation.
- No fabricated paths: every omega and deep-loop file cited exists, and every cited omega symbol was found.
- Iteration quality: iterations 1 to 9 each add new ground. Iteration 10 is a reconciliation pass with no new omega reading, and its parity list adds "pointer snapshot" without a citation. Iterations 5 F3 (cross-run index) and 8 F1 (sandbox widening, later P0) carry no omega evidence at all.
- Drift risk: no cited line falls inside `deep-loop/manual-testing-playbook/` or the conversation runner, so the concurrent lane's edits did not affect these checks.
- The lineage's `research.md` mirrors the iteration 10 ledger row for row and adds no finding the iterations lack.
