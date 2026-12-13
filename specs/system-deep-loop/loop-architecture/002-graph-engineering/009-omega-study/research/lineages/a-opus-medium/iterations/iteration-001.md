# Iteration 1: Loop logic, stop rules and retry bounds (omega core vs deep-loop runtime)

## Focus
Key question 1: how omega's loop logic, stop rules, state and resume compare with the deep-loop runtime. Read omega's ARCHITECTURE.md and README.md first, then the loop and budget modules in `packages/core/src`, and compared them with `runtime/scripts/convergence.cjs` and `deep-loop/scripts/loop.cjs`. Selected interpretation: "loop" means the per-run control loop and its stop/retry rules; durable multi-process run claiming is deferred to iteration 6 (orchestration).

## Actions Taken
1. Read omega ARCHITECTURE.md and README.md sections on durable runs and verified-by doc tags.
2. Listed omega core loop, budget, verify and evidence modules; read the headers of build-loop.ts, discovery-loop.ts, runs-attempt-budget.ts and pid-budget-controller.ts.
3. Read pid-budget-controller.ts failure-signature normalization and stall-streak logic.
4. Read convergence.cjs stop-reason contract and stuck counters, and loop.cjs goal parsing, getStatus, runVerify, isRecoverable and record guards.

## Findings
1. [P1] Unbounded repair cycle in the bounded loop runner. Omega treats a failed attempt as terminal when a retry would reopen a fresh budget, because N retries could spend N times the run limit [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/runs-attempt-budget.ts:5]. In deep-loop, `isRecoverable` keeps any unit whose latest row is `failed` or `repaired` recoverable forever [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:895], and the goal's Loop cap only bounds rotation rounds (`capped` is set only in the rotation branch) [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:735]. Change: in `loop.cjs getStatus`, count `failed` rows per unit and return `stop: 'no_progress'` with a reason once a unit passes a repair cap (default 3, matching the framework's three-failed-fixes rule). Benefit: a list or graph loop can no longer spin on one item. Cost and risk: small; a new optional contract column or flag for the cap, plus a migration note for packets that rely on unlimited repairs.
2. [P1] No repeated-failure-signature detection. Omega normalizes a failure string (lowercase, hex and digits masked, whitespace collapsed, 140 chars) [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/pid-budget-controller.ts:215] and treats a second hit of the same signature as a stall, with a cooldown and a per-run cap on recovery advisories [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/pid-budget-controller.ts:408]. Deep-loop stores `output_tail` on every observed verify [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:873] but never compares tails. Change: add a `failure_signature` field computed from `output_tail` in `runRunner`, and have `getStatus` report `no_progress` (or a `stall` reason) when a repaired unit fails again with the same signature. Benefit: catches "repair changed nothing" one cycle earlier than a count cap. Cost and risk: low; false positives when two different bugs print the same tail, mitigated by only triggering after a `repaired` row.
3. [P2] No whole-loop final verification before `done`. Omega requires at most one bounded end-to-end verification against acceptance criteria before a run that made unverified edits may stop [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/pid-budget-controller.ts:23]. Deep-loop's list shape returns `done` as soon as every item's own verify passed [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:740], so an item verified early can be broken by a later mutating item. Change: an optional `final_verify` line in loop.md that `getStatus` requires to pass (recorded through `record --run --item final`) before it reports `done`. Benefit: closes the "each step green, whole red" gap. Cost and risk: medium; one more contract field and checker rule. [INFERENCE: later-item regressions are possible because items re-verify only on their own record, per loop.cjs:740 and SKILL.md:62]
4. [Parity, deep-loop ahead] Deterministic stop decisions. Deep-research and deep-review compute the stop from state with a frozen stopReason set and finer `reasonDetail` values including `stuckThresholdReached` and `consecutiveFailures` [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs:7] and stop on the stuck threshold [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs:1208]. Omega's stall logic only appends an advisory to the model's context and never stops the run [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/pid-budget-controller.ts:20]. No change recommended.
5. [Parity, deep-loop ahead] Observed verification. `loop.cjs` refuses a caller-supplied exit code as proof and runs the declared verify itself, storing exit, timeout and output tail [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:960] [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:859]. Omega's PID controller trusts a model-reported `madeProgress` flag [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/pid-budget-controller.ts:96]. No change recommended.
6. [P2] Verify-command weakening through repair. A `repaired` row replaces the unit's verify with `new_cmd` and needs only `--old-cmd`, `--reason` and `--new-cmd` [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:901] [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:964]. Nothing stops `new_cmd` from being `true`. Omega's posture is that a loop never trusts what it proposes (every build outcome stays `verified:false`) [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/build-loop.ts:37]. Change: in `validateRecordOptions`, refuse a `new_cmd` that is a no-op (`true`, `:`, `exit 0`, empty after trim) and surface every verify swap in `status` output so the operator sees it. Benefit: protects the evidence bar. Cost and risk: low. Follow-up in iteration 2 (evidence trust).

## Questions Answered
None fully; key question 1 is partly answered (per-run stop and retry rules). Durable resume and claiming remain open.

## Questions Remaining
All five key questions remain open.

## Ruled Out
- omega `build-loop.ts` and `discovery-loop.ts` as stop-rule sources: they are pure proposal composers with no stop logic [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/build-loop.ts:1].

## Dead Ends
None.

## Edge Cases
- Ambiguous input: "loop logic" covers per-run control and durable run claiming; took per-run control, deferred claiming.
- Contradictory evidence: none.
- Missing dependencies: none.
- Partial success: none.

## Sources Consulted
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/ARCHITECTURE.md:37
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/README.md:206
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/runs-attempt-budget.ts:5
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/pid-budget-controller.ts:215
- .skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs:7
- .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:699

## Assessment
- New information ratio: 0.83
- Questions addressed: key question 1, key question 2 (partly, finding 6)
- Questions answered: none

## Reflection
- What worked and why: reading omega's budget and stall modules against loop.cjs's state model exposed concrete retry gaps, because both files express their rules as code rather than prose.
- What did not work and why: omega's core folder has about 3,700 files, so name filtering was needed; the build and discovery loops looked relevant by name but carry no stop logic.
- What I would do differently: go straight to modules whose headers mention verification, evidence or receipts.

## Recommended Next Focus
Evidence trust: omega's evidence-ledger.ts, evidence-integrity.ts, acceptance-verifier.ts, adversarial-verify.ts and proof-receipts.ts against deep-review's verdict and deep-research's citation checks (verify-iteration.cjs, review-verdict.cjs).
