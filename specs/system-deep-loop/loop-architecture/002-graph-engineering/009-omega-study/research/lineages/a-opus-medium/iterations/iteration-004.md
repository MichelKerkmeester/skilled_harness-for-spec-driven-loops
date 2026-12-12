# Iteration 4: Benchmarking, experiments and promotion evidence

## Focus
Key question 4: what omega's bench and experiments folders teach about benchmarking, experiment policy and promotion gates for deep-loop. Read omega bench/README.md, experiments/POLICY.md, experiments/TEMPLATE.md and one archived experiment manifest; compared with the hub benchmark folder, the deep-research behavior benchmark, the shared behavior-benchmark framework and the runtime test fixtures.

## Actions Taken
1. Read omega experiments/POLICY.md and TEMPLATE.md in full.
2. Read omega bench/README.md (catalog, grader classes, run receipts, partial-run rules).
3. Read the hub benchmark README and reports index, the deep-research behavior-benchmark index and the framework's dimension list.
4. Grepped the behavior benchmarks for seeded or gold-answer scenarios and listed runtime/tests fixtures.

## Findings
1. [P1] Deep-loop measures command behavior, not outcome quality. The shared behavior-benchmark scores five process dimensions: invocation and setup, presentation fidelity, delegation correctness, completion integrity and latency [SOURCE: .skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md:150], and the deep-research scenarios test halting, setup questions and route proof [SOURCE: .skilled/skills/system-deep-loop/deep-research/behavior-benchmark/behavior-benchmark.md:28]. The hub's routing benchmark is frozen and cannot be regenerated because its harness was retired [SOURCE: .skilled/skills/system-deep-loop/benchmark/README.md:14]. A grep for seeded, planted, recall or gold finds no outcome scenario. Omega's bench measures task outcomes against graders [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/bench/README.md:48]. Change: add an outcome suite: deep-review recall and precision on fixtures with planted defects, deep-research accuracy on questions with gold answers in a fixture repo, and a deep-loop improvement graph with a known reachable score. Benefit: the first measure of whether the loops find true things, which every other change in this study should be judged by. Cost and risk: medium; fixtures need curation and live-model runs cost money, so run them per release, not per commit.
2. [P2] Benchmark results carry no grader provenance. Omega labels every suite's grader OFFICIAL, PORT, OURS or UNKNOWN and never silently upgrades UNKNOWN; PORT and OURS are never reported as official scores [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/bench/README.md:50]. Deep-loop's reports index records a verdict and a source note only [SOURCE: .skilled/skills/system-deep-loop/benchmark/reports/README.md:25]. Change: add a `graderClass` field to the behavior-bench result JSON written by behavior-bench-run.cjs and a column to the reports index. Benefit: a reader can tell a scripted check from a model-judged score. Cost and risk: low.
3. [P2] No pre-registered claim for a loop's result. Omega freezes the question, source commit, dirty-state hash, grader, budget and success threshold before a run [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/experiments/POLICY.md:5], and each experiment states an allowed claim and a non-claim [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/experiments/TEMPLATE.md:11]. Deep-research's synthesis has no section stating what the evidence does not support. Change: add "Supported claims" and "Non-claims" to the deep-research synthesis template, and recommend that improvement-graph goal.md files freeze the grader and threshold in the Decisions table (the contract digest then protects them). Benefit: synthesis cannot drift into claims its iterations never tested. Cost and risk: low; template change.
4. [P2] Completion, grade and decision are not kept apart in fan-out reporting. Omega treats process completion, grader result and product decision as separate facts [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/experiments/POLICY.md:16], and its bench never calls a partial run complete: a missing suite stays visible and the command returns incomplete [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/bench/README.md:30]. [INFERENCE: deep-loop has fanout-salvage.cjs and per-lineage status, but whether a merged synthesis states "N of M lineages contributed" was not checked here; verify in the orchestration iteration.]
5. [Parity] Append-only run records. Omega never revises a completed run record and adds a new run that supersedes the old decision [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/experiments/POLICY.md:28]; deep-loop's reports rule gives a changed result a new folder rather than overwriting [SOURCE: .skilled/skills/system-deep-loop/benchmark/reports/README.md:33]. No change.
6. [Parity] Unquotable environment failures. Deep-loop's framework marks a quota rejection `env_error`, nulls every dimension and forbids quoting it as behavior [SOURCE: .skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md:230], matching omega's "UNKNOWN remains unknown" and "selected and dry-run mean zero tasks executed" [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/bench/README.md:46]. No change.
7. [Parity] Offline replay of the stop logic. Omega's `pnpm test:bench` runs the real selector and reporter on synthetic records [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/bench/README.md:97]; deep-loop keeps golden research and review replay fixtures for its stop path [SOURCE: .skilled/skills/system-deep-loop/runtime/tests/fixtures/review-stop-path-replay.vitest.ts:1]. No change.

## Questions Answered
- What do omega's bench and experiments folders teach about benchmarking, experiment policy and promotion gates for deep-loop?

## Questions Remaining
Key questions 1 (durable resume part) and 5.

## Ruled Out
- Porting omega's twenty-suite external benchmark catalog: those suites measure a general agent, not a research or review loop.

## Dead Ends
None.

## Edge Cases
- Ambiguous input: none.
- Contradictory evidence: none.
- Missing dependencies: the hub's benchmark harness is retired, so no current benchmark could be run; findings rest on the documents.
- Partial success: finding 4 is left as an inference to verify.

## Sources Consulted
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/experiments/POLICY.md:1
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/experiments/TEMPLATE.md:1
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/bench/README.md:1
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/experiments/head-to-head-langgraph/README.md:1
- .skilled/skills/system-deep-loop/benchmark/README.md:14
- .skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md:146
- .skilled/skills/system-deep-loop/deep-research/behavior-benchmark/behavior-benchmark.md:1

## Assessment
- New information ratio: 0.64
- Questions addressed: key question 4
- Questions answered: key question 4

## Reflection
- What worked and why: omega's policy files are short and normative, so each rule could be matched against a deep-loop file directly.
- What did not work and why: omega's bench catalog targets external agent benchmarks and has little to say about loop outcome quality, so the outcome-suite proposal is my synthesis rather than a port.
- What I would do differently: look at omega's rsi-g1 and self-improvement experiment manifests for a loop-shaped benchmark.

## Recommended Next Focus
Multi-agent orchestration and fan-out: omega fan-out-limits.ts, judge-council.ts, society-debate.ts, bench/fan-out-overhead and durable-task-claim.ts against fanout-run.cjs, fanout-merge.cjs, fanout-pool.cjs and fanout-salvage.cjs.
