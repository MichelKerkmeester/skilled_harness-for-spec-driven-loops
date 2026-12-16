# Iteration 4: Benchmarking and experiments

## Focus
Read omega's benchmark catalog, experiment policy and selection primitives, then compared them with system-deep-loop's benchmark artifacts and behavior-benchmark framework. The goal was to separate a real gap (experiment governance and reproducible evidence for loop changes) from areas where deep-loop already has a stronger harness.

## Actions Taken
1. Read omega `bench/README.md`, `bench/suites.json` and the benchmark measurement rules in `docs/public-docs/production/benchmarking.md`.
2. Read omega `experiments/README.md`, `experiments/POLICY.md` and `experiments/TEMPLATE.md`.
3. Read omega's paired held-out selection primitive (`rsi/components/population-selection.mjs`).
4. Read deep-loop's benchmark archive (`benchmark/README.md`, `benchmark/reports/README.md`) and its behavior-benchmark package (`deep-research/behavior-benchmark/behavior-benchmark.md`, `shared/behavior-benchmark/framework.md`).
5. Compared the evidence contracts and recorded which side is ahead per area.

## Findings

1. **P1 — Add an experiment policy, manifest and decision record for changes to the deep-loop runtime.** Omega's experiment policy freezes the question, owner, source commit, dirty-state hash, command, immutable inputs, grader, budget and success threshold before a run; it separates deterministic fixtures, simulations, live providers, browser calls, external graders and microVM execution, and it records `adopt|reject|iterate|inconclusive` with a date and reviewer, never silently revising a completed run `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/experiments/POLICY.md:1]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/experiments/POLICY.md:10]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/experiments/POLICY.md:29]`. Its catalog separates definition, reusable source, local output and curated evidence, and keeps generated state outside the tracked tree `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/experiments/README.md:5]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/experiments/README.md:36]`. Deep-loop's benchmark index is explicitly frozen historical evidence whose harness was retired with its improvement lane, and it has no re-run path `[SOURCE: .skilled/skills/system-deep-loop/benchmark/README.md:14]` `[SOURCE: .skilled/skills/system-deep-loop/benchmark/README.md:58]`. Change the hub's benchmark folder to carry a policy + manifest template and require a decision record for every comparison used to justify a runtime change. Benefit: an improvement claim about convergence, cost or routing has a frozen question and a reproducible evidence trail. Cost and risk: process overhead; the policy must stay lightweight for a single hotfix.

2. **P1 — Make every new benchmark claim carry a receipt with hashes, grader class and an explicit incomplete state.** Omega's bench wrapper writes each run into a private directory whose receipt binds the corpus, the exact filtered corpus and selected spec hashes, the selected IDs, command, outcome, task results and report `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/bench/README.md:42]`. It distinguishes `selected`/`dry-run` (zero tasks executed) from `graded`, refuses to call a partial run complete without `--allow-partial`, distinguishes official, port, ours and unknown grader classes, and treats a missing/unevaluated result as incomplete rather than a pass `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/bench/README.md:36]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/bench/README.md:50]`. Deep-loop's archived report index records run labels and verdicts but the reports are not regenerable and carry no such receipt contract `[SOURCE: .skilled/skills/system-deep-loop/benchmark/reports/README.md:10]`. Change the benchmark report schema to require corpus/spec hashes, grader class, executed-vs-dry-run state and an incomplete bucket. Benefit: a future "routing improved" or "cost dropped" claim cannot rest on a dead or partial run. Cost and risk: more fields to produce; some behavioral runs legitimately cannot be re-run offline.

3. **P1 — Use paired held-out selection with a confidence lower bound for loop-variant promotion.** Omega's selection primitive deliberately separates admission from selection: a candidate enters if it compiles, is non-vacuous and passes a cheap smoke set, while promotion requires a Wilson lower bound on held-out fitness that clears the incumbent's expected rate, with a minimum number of trials and a paired-task rule `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/population-selection.mjs:1]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/population-selection.mjs:53]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/population-selection.mjs:91]`. Deep-loop's behavior benchmark scores each scenario on a fixed five-dimension rubric and classifies it into one terminal bucket `[SOURCE: .skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md:146]` `[SOURCE: .skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md:211]`, but promotion of a loop change is not expressed as a paired challenger/champion test. Change the benchmark comparison layer to run the same held-out scenarios on both variants and promote only when the challenger's lower bound clears the incumbent. Benefit: stops a noisy single-round win from becoming a runtime change. Cost and risk: at least two runs per variant; the scenario set must stay disjoint from the one used to design the change.

4. **P2 — Add an evidence-class taxonomy and private-artifact handling to benchmark reports.** Omega's experiment catalog labels each entry with an evidence class (deterministic fixture, simulation, live provider, browser E2E, external grader, microVM) and its benchmark wrapper makes run directories private (files mode 0600, directories 0700) because filtered corpora can contain hidden scoring material `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/experiments/README.md:44]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/bench/README.md:42]`. Deep-loop's behavior-benchmark framework already records capture provenance, the host and checkpoint values `[SOURCE: .skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md:346]`, but it has no explicit evidence-class field. Change the benchmark result schema to add `evidenceClass` and a private-artifact policy note. Benefit: a reader can tell a fixture from a live-model run at a glance. Cost and risk: authors must classify honestly; the classification is not enforceable from the result alone.

5. **P2 — Measure fan-out overhead and scale before recommending more concurrency.** Omega carries a dedicated `bench/fan-out-overhead/run.mjs` and a 1,000-agent distributed-society scale test that asserts zero budget overshoot and zero leaks `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/bench/fan-out-overhead/run.mjs:1]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/society/distributed-society-scale.test.ts:38]`. Deep-loop's fan-out is supported through `fanout-run.cjs` and per-lineage state, but there is no published overhead or cost benchmark for a lineage count, so a recommendation to raise concurrency has no measured basis. Change the benchmark package to add a small fan-out overhead scenario (2, 4, N lineages) that records wall time, token spend and state-write contention. Benefit: concurrency advice becomes measured rather than asserted. Cost and risk: the benchmark itself consumes model budget; it should be opt-in and scripted with stand-in executors first.

6. **Parity — deep-loop's behavior-benchmark framework is ahead of omega for prompt-surface behavior; keep and extend it.** Deep-loop already has scenario contracts with entry/clarity axes, budgets, a five-dimension rubric, terminal buckets including `env_error` with a retryable exit code, a no-progress watchdog, checkpoint extraction and capture provenance `[SOURCE: .skilled/skills/system-deep-loop/deep-research/behavior-benchmark/behavior-benchmark.md:15]` `[SOURCE: .skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md:230]` `[SOURCE: .skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md:346]`. Omega has no direct analogue for measuring how a command surface behaves under realistic prompting. Keep this harness as the behavioral layer and layer the receipt policy (Finding 2) and paired selection (Finding 3) beneath it rather than replacing it.

## Ruled Out
- Importing omega's benchmark catalog or harnesses. They target coding, browsing, terminal and multi-suite agent tasks; deep-loop's improvement question is about its own loop behavior and evidence quality, so the transferable parts are the policy, receipt and selection rules.
- Reviving the retired deep-improvement harness as the primary evidence path. It cannot be regenerated, and its improvement lane is retired; a new benchmark must be authored against the current tree.

## Dead Ends
- Searching for an existing deep-loop experiment policy found only frozen report indexes and the behavior-benchmark framework; no manifest or decision-record layer exists to compare one-to-one.

## Edge Cases
- Ambiguous input: "benchmarking and experiments" can mean public benchmarks or internal loop-quality experiments; this iteration covers the internal loop-quality question and treats public benchmarks as out of scope except for their evidence discipline.
- Contradictory evidence: the hub carries a benchmark baseline with a 71/100 verdict, but its own README says the harness cannot regenerate it. The frozen status was treated as the truth; the score is historical context, not current evidence.
- Missing dependencies: none.
- Partial success: none.

## Questions Answered
- What do omega's bench and experiments folders teach about benchmarking, experiment policy and promotion gates for deep-loop?

## Questions Remaining
- How do omega's multi-agent orchestration, fan-out, automation, framework integration and operator UX compare, and where is deep-loop already at parity or ahead?

## Sources Consulted
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/experiments/POLICY.md:1
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/experiments/POLICY.md:10
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/experiments/POLICY.md:29
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/experiments/README.md:5
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/experiments/README.md:44
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/bench/README.md:36
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/bench/README.md:42
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/bench/README.md:50
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/bench/suites.json:1
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/bench/fan-out-overhead/run.mjs:1
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/society/distributed-society-scale.test.ts:38
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/population-selection.mjs:1
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/population-selection.mjs:53
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/population-selection.mjs:91
- .skilled/skills/system-deep-loop/benchmark/README.md:14
- .skilled/skills/system-deep-loop/benchmark/README.md:58
- .skilled/skills/system-deep-loop/benchmark/reports/README.md:10
- .skilled/skills/system-deep-loop/deep-research/behavior-benchmark/behavior-benchmark.md:15
- .skilled/skills/system-deep-loop/deep-research/behavior-benchmark/behavior-benchmark.md:25
- .skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md:146
- .skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md:211
- .skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md:218
- .skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md:346

## Assessment
- New information ratio: 0.83 (three fully new experiment-governance mechanisms, two partially new benchmark/scale mechanisms, one parity finding)
- Questions addressed: benchmarking and experiments
- Questions answered: 1 of 5 key questions (fourth overall)

## Reflection
- What worked and why: reading the policy before the benchmark catalog made the gaps about evidence governance rather than about missing tools, which is the actionable layer for deep-loop.
- What did not work and why: an attempt to compare public benchmark suites one-to-one was a category error; deep-loop's subject is loop behavior, so only the evidence discipline transfers.
- What I would do differently: read the hub benchmark archive before omega's bench README, because the frozen status of the archive is a decisive constraint on what can be claimed.

## Recommended Next Focus
Multi-agent orchestration, fan-out, automation, framework integration and operator UX: compare omega's hub/runtime, society and trigger surfaces with deep-loop's fan-out runner, command UX and integration points, and name where deep-loop is already at parity or ahead.
