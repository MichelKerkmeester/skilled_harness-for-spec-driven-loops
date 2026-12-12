# Iteration 5: Multi-agent orchestration and fan-out

## Focus
The orchestration part of key question 5: omega's fan-out limits, judge council, debate and elastic circuit breaker against deep-loop's fanout-run.cjs, fanout-pool.cjs and fanout-merge.cjs. Also closes the inference left in iteration 4 finding 4 (whether fan-out keeps completion and trust apart).

## Actions Taken
1. Read omega fan-out-limits.ts header and judge-council.ts types and contract.
2. Read omega society-debate.ts header and grepped elastic-society.ts for its circuit breaker.
3. Read fanout-pool.cjs normalizeConcurrency, fanout-run.cjs aggregate budget guard, and fanout-merge.cjs lineage attribution and trust vouching.

## Findings
1. [P2] Fan-out concurrency is clamped silently. Omega resolves every surface's width through one function that treats an unparseable or out-of-range value as a loud configuration error, "never a silent clamp to a width nobody asked for" [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/fan-out-limits.ts:38]. Deep-loop's pool turns a non-finite or sub-1 value into 1 without a word [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-pool.cjs:45]. Change: validate `fanout.concurrency` when fanout-run.cjs loads its config, refusing a non-integer, a value below 1 or one above a stated ceiling with a named error. Benefit: an operator who typed `concurrency: "two"` learns it instead of getting a serial run. Cost and risk: low.
2. [P2] The configured width may not be the width that ran. Omega's fan-out contract exists so "a receipt can never describe a width the scheduler beneath it cannot physically run", a queue wearing a swarm's receipt [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/fan-out-limits.ts:6]. Deep-loop passes the configured concurrency to the pool [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:5641]. [INFERENCE: whether the run report states the observed peak of lineages in flight was not checked.] Change: record the pool's observed peak in-flight count in the fan-out status and attribution report beside the configured value. Benefit: honest wall-time and cost comparisons between fan-out runs. Cost and risk: low.
3. [P2] Merged research findings are not ranked by corroboration. Omega's judge council scores candidates with several independent judges and aggregates by mean, median or min; a failed judge contributes nothing and an all-failed council is an error [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/judge-council.ts:13] [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/judge-council.ts:34]. Deep-loop already records which lineages reported each merged finding in `_lineages` [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs:438]. Change: the merged research synthesis ranks findings by the number of independent lineages that reported them (counting different model families higher) and marks single-lineage findings "uncorroborated" so the synthesis or a follow-up pass verifies them. Benefit: uses data already collected. Cost and risk: low; dedupe quality bounds the signal, and score-fanout-pairs.cjs already measures that.
4. [P2] Cross-lineage disagreement is merged away. Omega's debate runs a critique round in which each member sees the others' answers and revises, then keeps a majority cluster and records a `dissent` naming the outvoted members when none has a majority [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/society-debate.ts:4] [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/society-debate.ts:13]. Deep-loop's review merge takes the strongest restriction (any lineage P0 makes the merge FAIL) [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs:12], so a P0 one lineage raised and others examined and rejected is not shown as contested. Change: when lineages disagree on a finding's severity, list it in the attribution report as contested with each lineage's call, and feed contested P0s to the adversarial self-check (iteration 2 finding 2). Benefit: the operator sees where the fleet split. Cost and risk: low for reporting; a full critique round is out of scope.
5. [Parity] Shared run-wide budget. Omega bounds runaway by a task-wide call budget shared by root and nested calls, so width changes when calls happen, never how many [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/fan-out-limits.ts:29]. Deep-loop enforces a per-lineage cap and a separate aggregate cost ceiling across all lineages [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:2533]. No change.
6. [Parity, deep-loop ahead] Trust per lineage. A lineage vouches for coverage only when its runner was accepted and no pass is flagged, and an untrusted lineage's answers are kept apart [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs:1119] [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs:872]. Omega's judge council only drops a failed judge's ballot [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/judge-council.ts:20]. This resolves iteration 4 finding 4: deep-loop already keeps completion and trusted coverage apart. No change.
7. [Parity] Failure circuit breaker. Omega's elastic society stops after a set number of consecutive rounds in which every member failed [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/elastic-society.ts:338]; deep-research and deep-review stop on `consecutiveFailures` through the convergence stop reasons [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs:12]. No change.

## Questions Answered
None fully; key question 5's orchestration part is covered, its automation, integration and UX parts remain.

## Questions Remaining
Key questions 1 (durable resume part) and 5.

## Ruled Out
- Adding a live multi-round debate between lineages: lineages are separate CLI processes with no shared channel, so a critique round would need a new orchestration layer; reporting contested findings gets most of the value.

## Dead Ends
None.

## Edge Cases
- Ambiguous input: none.
- Contradictory evidence: iteration 4 finding 4 suspected a gap; fanout-merge.cjs trust vouching shows deep-loop already covers it, so that finding is downgraded to parity here.
- Missing dependencies: none.
- Partial success: finding 2 rests on an unchecked report field.

## Sources Consulted
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/fan-out-limits.ts:1
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/judge-council.ts:1
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/society-debate.ts:1
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/elastic-society.ts:338
- .skilled/skills/system-deep-loop/runtime/scripts/fanout-pool.cjs:45
- .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:2533
- .skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs:430

## Assessment
- New information ratio: 0.57
- Questions addressed: key question 5 (orchestration part)
- Questions answered: none

## Reflection
- What worked and why: reading the merge's trust code before writing settled a suspected gap as parity.
- What did not work and why: fanout-run.cjs is 6,600 lines, so only targeted greps were feasible.
- What I would do differently: next, check resume and durable state, which iteration 1 deferred.

## Recommended Next Focus
State, durability and resume: omega durable-task-claim.ts, durable-task-journal-store.ts, runtime-tool-journal-checkpoint.ts and goal-stack-snapshot.ts against deep-loop's lifecycle branches (resume, restart, completed-continue), loop-lock.cjs and the append gateway's ledger.
