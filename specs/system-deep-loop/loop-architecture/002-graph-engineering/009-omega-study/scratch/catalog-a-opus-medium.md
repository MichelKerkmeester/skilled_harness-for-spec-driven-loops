# Catalog: lineage a-opus-medium (omega study)

Source-checked catalog of the findings in `research/lineages/a-opus-medium/iterations/iteration-001.md` to `iteration-010.md`. omega paths are relative to `specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/`. deep-loop paths are relative to the repo root. Absence greps ran under bash from the repo root with `grep -rniE` (node_modules and dist excluded). `$T` means `.skilled/skills/system-deep-loop .skilled/commands/deep`.

Line drift of three lines or fewer with the claimed text in the same block counts as on target and is noted. A cited line that shows something else marks the entry PARTIAL with the right line.

## Findings

### A-01 Protected scorer and baseline paths in the contract digest
- Area: rsi
- Lineage priority: P0 (iterations: 3,8,10. Iteration 8 re-checked it and lowered the cost by reusing the existing refusal)
- omega: `rsi/components/source-path-firewall.mjs:3` quote: "Rule (owner research, DGM empirics): no organ may edit its own success criterion. Files"
- deep-loop: `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:389` quote: "function contractDigests(packetDir) {" (returns only `goal_sha256` and `loop_sha256`, refusal at `:996`) | absence grep: `grep -rniE "protected" .skilled/skills/system-deep-loop/deep-loop .skilled/commands/deep/loop.md .skilled/commands/deep/assets/deep-loop.yaml` -> 1 hit (debug-graph playbook prose, unrelated)
- Change: let loop.md declare a `protected` file list and fold its sha256 values into `contractDigests` in `deep-loop/scripts/loop.cjs` so the existing changed-contract refusal and `rebind` cover scorers and baselines.
- Benefit / Cost / Risk: closes the reward-hacking path in unattended improvement graphs / one contract field and a hash pass per record / a declared path that moves breaks every record until rebind.
- Check: HOLDS because the digest covers only goal.md and loop.md and the DLM-016 pristine check (playbook `skill-self-improvement-graph-conversation.md:103`) is test-time, not runtime.

### A-02 Independent verify-review before rebind in /deep:loop :auto
- Area: verification/evidence
- Lineage priority: P1 (iterations: 8,10)
- omega: `packages/core/src/held-out-answer-verifier.ts:5` quote: "The one law of recursive self-improvement: you cannot raise truth by consulting a measure DOWNSTREAM of the"
- deep-loop: `.skilled/commands/deep/loop.md:73` quote: "In `:auto`, continue to the first round after `loop.cjs check` passes." (cited as :71) and `.skilled/commands/deep/assets/deep-loop.yaml:52` quote: "Pin the digests of the goal.md and loop.md that were approved or checked" | absence grep: `grep -rniE "verify.?review|independent" .skilled/commands/deep/assets/deep-loop.yaml .skilled/commands/deep/loop.md` -> 0 hits
- Change: add a verify-review step to `.skilled/commands/deep/assets/deep-loop.yaml` before the :auto rebind in which a second executor scores each mutating verify against a rubric and vacuity run.
- Benefit / Cost / Risk: :auto gains an acceptance check the producer did not write / one extra dispatch per draft / a second executor may be unavailable and must degrade visibly.
- Check: HOLDS because :auto pins whatever passes `check` and only `gate_confirm` (`deep-loop.yaml:37`, applies_to confirm) shows the draft to a person.

### A-03 The executing agent may rewrite its own verify through a repaired row, including a no-op
- Area: verification/evidence
- Lineage priority: P1 (iterations: 1,3,9,10. Raised from P2 to P1 in iteration 9, merged into cluster B in iteration 10)
- omega: `rsi/README.md:55` quote: "This module governs a self-modifying system. The gate never weakens (a new gate only makes promotion *stricter*)" (iteration 3 cited :46)
- deep-loop: `.skilled/commands/deep/assets/deep-loop.yaml:94` quote: "Use repaired_record_command when a repair changes the verify command." and `loop.cjs:966` quote: "if (options.status === 'repaired' && (!options.oldCmd || !options.reason || !options.newCmd)) {" | absence grep: `grep -rniE "no-op|noop" .skilled/skills/system-deep-loop/deep-loop .skilled/commands/deep/assets/deep-loop.yaml` -> 0 hits
- Change: in `loop.cjs validateRecordOptions` refuse a no-op `new_cmd` (`true`, `:`, `exit 0`, empty) and route a :auto verify swap through the A-02 review.
- Benefit / Cost / Risk: closes the cheapest bar-lowering path / small validator plus one review dispatch per swap / a no-op list is a denylist and will miss creative weakenings.
- Check: HOLDS because `--new-cmd` is only checked for presence and the YAML hands the swap to the executing agent.

### A-04 Vacuity baseline for mutating verifies
- Area: rsi
- Lineage priority: P1 (iterations: 3,8,10)
- omega: `rsi/components/promotion-ladder.mjs:47` quote: "if (vacuous) return { admit: false, reason: \"behavioral no-op (negative control)\" }" and `rsi/components/candidate-patch-nonvacuity.mjs:3` quote: "candidate-patch-nonvacuity - reject SWE benchmark patches that only move text."
- deep-loop: `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/graph-loops/skill-self-improvement-graph-conversation.md:103` quote: "The pristine check copies .pristine for each mutating item and requires that item's declared verify to exit nonzero there." (test-time only, cited as :26) | absence grep: `grep -rniE "vacu|negative.?control" .skilled/skills/system-deep-loop/deep-loop/scripts .skilled/skills/system-deep-loop/deep-loop/references .skilled/skills/system-deep-loop/deep-loop/SKILL.md .skilled/commands/deep` -> 1 hit (deep-review.yaml:1214, unrelated)
- Change: `loop.cjs` runs each mutating item's verify once before its first record, appends a `baseline` row and refuses `verified` for an item whose verify already passed there.
- Benefit / Cost / Risk: every verified row then proves a change / one extra verify run per mutating item / a verify with side effects needs an opt-out.
- Check: HOLDS because the runner has no baseline or negative-control step and only the playbook harness checks vacuity.

### A-05 Three-question rubric for agent-written verify commands
- Area: verification/evidence
- Lineage priority: P2 (iterations: 2,8,10. Absorbed into cluster B)
- omega: `packages/core/src/adversarial-verify.ts:444` quote: "Treat the agent's self-written verifier as untrusted evidence: inspect whether it is independent of the implementation, covers the full contract"
- deep-loop: `loop.cjs:14` quote: "const EXPECTED_COLUMNS = ['id', 'after', 'executor', 'mutates', 'evidence bar', 'verify']" | absence grep: `grep -rniE "plausible wrong|independent of the implementation|wrong implementation" $T` -> 0 hits
- Change: add the rubric to `deep-loop/SKILL.md` authoring guidance and use it as the scoring sheet for A-02.
- Benefit / Cost / Risk: stronger evidence bars / documentation only / none beyond prose drift.
- Check: HOLDS because the checker only requires a verify cell and no doc carries the rubric.

### A-06 Per-unit repair cap in the loop runner
- Area: loop logic
- Lineage priority: P1 (iterations: 1,9,10. Iteration 9 re-checked and held it)
- omega: `packages/core/src/runs-attempt-budget.ts:11` quote: "a ledger across calls, a failed attempt under such a limit is terminal: the durable run is not requeued."
- deep-loop: `loop.cjs:897` quote: "function isRecoverable(row) {" (body: failed or repaired stays recoverable) and `deep-loop.yaml:95` quote: "which the runner accepts while its latest row is failed or repaired" | absence grep: `grep -rniE "repair.?cap|max.?repairs|repairs?.?limit|max_repair" $T` -> 0 hits
- Change: in `loop.cjs getStatus` count failed rows per unit and return `no_progress` with a reason once a unit passes a cap (default 3).
- Benefit / Cost / Risk: a list or graph loop cannot spin on one item / one optional contract field / packets that relied on unlimited repairs need a migration note.
- Check: HOLDS because `capped` is set only in the rotation branch (`loop.cjs:733`) and the YAML attempt cap (`deep-loop.yaml:30`) covers contract checks only. Note: omega's rule is spend-motivated, so the count cap is the lineage's analogy, not a port.

### A-07 Normalized failure signature to catch a repair that changed nothing
- Area: loop logic
- Lineage priority: P1 (iterations: 1,10)
- omega: `packages/core/src/pid-budget-controller.ts:216` quote: "function normalizeFailureSignature(raw: string | undefined): string | undefined {" (hits counted at `:420`, repeat at 2)
- deep-loop: `loop.cjs:875` quote: "output_tail: outputTail([result.stdout, result.stderr].filter(Boolean).join(''))," | absence grep: `grep -rniE "failure.?signature" $T` -> 0 hits
- Change: compute a `failure_signature` from `output_tail` in `loop.cjs runRunner` and report a stall when a repaired unit fails again with the same signature.
- Benefit / Cost / Risk: catches a no-op repair one cycle before a count cap / small / two distinct bugs with the same tail give a false stall.
- Check: HOLDS because tails are stored but never compared. Note: omega only emits an advisory on a repeat, it does not stop.

### A-08 Started row with owner and lease for mutating items
- Area: state/resume
- Lineage priority: P1 (iterations: 6,10)
- omega: `packages/core/src/durable-task-claim.ts:17` quote: "/** The claim a driver writes on a `started` record: who runs the step, since when, and for how long. */" (cited as :5, which is an import)
- deep-loop: `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md:131` (line contains "dispatch row" text per grep) | absence grep: `grep -rniE "'started'|\"started\"" .skilled/skills/system-deep-loop/deep-loop/scripts` -> 0 hits
- Change: add `loop.cjs start --item <id>` that appends a `started` row with owner and lease, and have `status` report "started, not recorded" after a restart.
- Benefit / Cost / Risk: a crash mid-writer becomes visible on resume / one subcommand and row type / old logs keep today's behaviour.
- Check: PARTIAL because the substance holds on both sides but the omega cite points at an import (right lines 12 to 23 and 85).

### A-09 Run deep-review's self-check on another executor through the dark blinded-adjudication service
- Area: verification/evidence
- Lineage priority: P1 (iterations: 2,6,10. Iteration 6 reframed it as a wiring gap)
- omega: `packages/core/src/adversarial-verify.ts:7` quote: "* shares the model's blind spots. This adds an INDEPENDENT, skeptical pass: before a terminal \"done\" is"
- deep-loop: `.skilled/commands/deep/assets/deep-review.yaml:2286` quote: "1. Hunter: Re-verify finding against source code (re-read file:line)" and `runtime/lib/blinded-adjudication/README.md:13` quote: "Additive-dark service for `system-deep-loop` modes" | absence grep: `grep -rniE "cross.?model|second executor|different executor" .skilled/commands/deep/assets/deep-review.yaml .skilled/skills/system-deep-loop/deep-review/SKILL.md` -> 0 hits. Caller grep: `grep -rniE "sealed-artifacts|blinded-adjudication|sealed-reference-artifacts" runtime/scripts .skilled/commands/deep deep-research deep-review deep-loop` -> 1 hit (a playbook table naming a unit test)
- Change: route the P0/P1 self-check in `deep-review.yaml step_adversarial_selfcheck` through `runtime/lib/blinded-adjudication` and dispatch it to a second executor when one exists.
- Benefit / Cost / Risk: fewer correlated false confirmations with existing code / one dispatch per P0/P1 / must fall back to same-model with a recorded status.
- Check: HOLDS because Hunter, Skeptic and Referee run in the orchestrator and the service is referenced only by other lib modules and unit tests.

### A-10 One bounded refutation pass on a clean PASS
- Area: verification/evidence
- Lineage priority: P1 (iterations: 2,9,10)
- omega: `packages/core/src/adversarial-verify.ts:5` quote: "The dominant residual failure is not \"the agent gave up\" but \"the agent declared DONE while wrong\":"
- deep-loop: `deep-review.yaml:2285` quote: "For each active P0/P1 finding:" | absence grep: `grep -rniE "refut" .skilled/commands/deep/assets/deep-review.yaml .skilled/skills/system-deep-loop/deep-review` -> 0 hits
- Change: on a PASS or CONDITIONAL verdict `deep-review.yaml` runs one bounded pass that hunts a P0/P1 in the highest-risk dimension and records the outcome.
- Benefit / Cost / Risk: targets the costlier false PASS / one iteration per clean run / may surface noise that needs the A-09 check.
- Check: HOLDS because the self-check iterates only active P0/P1 findings and nothing challenges a clean verdict.

### A-11 Abstained check status on claim adjudication
- Area: verification/evidence
- Lineage priority: P2 (iterations: 2,10. Iteration 10 folds it into P1 cluster D)
- omega: `packages/core/src/run-verification-verdict.ts:12` quote: "// A total map: a receipt status added to the union must force a verdict decision here."
- deep-loop: `deep-review.yaml:2277` quote: "finding, so the registry the verdict reads carries the final severity." (cited as `adversarial-self-check.md:21`, which says something else) | absence grep: `grep -rniE "abstain|checkStatus|check_status" .skilled/commands/deep .skilled/skills/system-deep-loop/deep-review .skilled/skills/system-deep-loop/runtime/scripts` -> 9 hits (all frontier-node `abstained`, none on self-check status)
- Change: add `checkStatus` to claim_adjudication and have `review-verdict.cjs` report P0s whose check abstained.
- Benefit / Cost / Risk: honest verdict provenance / schema field plus reducer read / none notable.
- Check: PARTIAL because the gap is real but the deep-loop cite is off (right line deep-review.yaml:2277).

### A-12 Clean-context inputs for the re-check
- Area: verification/evidence
- Lineage priority: P2 (iterations: 8,10)
- omega: `packages/core/src/contract-verifier.ts:15` quote: "Runs in a completely fresh zero-bias context containing ONLY the verbatim user specification,"
- deep-loop: `deep-review.yaml:2286` quote: "1. Hunter: Re-verify finding against source code (re-read file:line)" (runs inside the orchestrator) | absence grep: covered by A-09 grep -> 0 hits
- Change: when A-09 routes the self-check out, pass only the claim packet and cited files, not the iteration narrative.
- Benefit / Cost / Risk: removes reasoning contamination / prompt shaping only / thinner context may raise false refutations.
- Check: HOLDS because the self-check runs in the context that holds the review's reasoning.

### A-13 Wire the sealed-artifact digests into verify-iteration and fanout-merge
- Area: verification/evidence
- Lineage priority: P1 (iterations: 2,6,10. Iteration 6 corrected design gap to wiring gap)
- omega: `packages/core/src/evidence-integrity.ts:2` quote: "Evidence integrity: a sha256 digest of an evidence file's canonical JSON, recorded by the command or function"
- deep-loop: `runtime/lib/deep-research-sealed-artifacts/README.md:16` quote: "This folder materializes canonical, sealed artifacts from lane evidence for the Deep Research runtime lane." | absence grep: `grep -rniE "sha256|digest" runtime/scripts/verify-iteration.cjs runtime/scripts/fanout-merge.cjs runtime/scripts/review-verdict.cjs runtime/scripts/synthesis-closeout.cjs` -> 5 hits (all `contentDigest` dedupe ids in fanout-merge.cjs:412, not integrity)
- Change: `verify-iteration.cjs` and `fanout-merge.cjs` call the sealed-artifact helpers and report verified, unverified or mismatch.
- Benefit / Cost / Risk: post-hoc evidence edits become visible / integration only / research.md must stay excluded.
- Check: HOLDS because the helpers exist and only lib modules and unit tests import them.

### A-14 Outcome-quality benchmark suite
- Area: benchmarking
- Lineage priority: P1 (iterations: 4,9,10)
- omega: `bench/README.md:50` quote: "`graded` requires the real task receipt to say the task executed and its evaluator ran with a verdict" (cited as :48)
- deep-loop: `shared/behavior-benchmark/framework.md:150` quote: "invocation-and-setup" (D1 heading, D1 to D5 at 150 to 183 are all process dimensions) and `benchmark/README.md:16` quote: "Archive status: the deep-improvement harness that scored these reports was retired" | absence grep: `grep -rniE "planted|gold|seeded" <four behavior-benchmark folders>` -> 5 hits (route-proof scenario and a synthetic fixtures README, no planted-defect or gold-answer scenario)
- Change: add planted-defect review fixtures, gold-answer research fixtures and a known-reachable improvement graph under the behavior-benchmark folders.
- Benefit / Cost / Risk: first measure of whether loops find true things / fixture curation and live-model spend / fixtures can leak into training-like familiarity.
- Check: HOLDS because every scenario scores process and the lineage itself says the suite is its own synthesis, not an omega port.

### A-15 Optional final_verify before a list loop reports done
- Area: loop logic
- Lineage priority: P2 (iterations: 1,10. Iteration 9 offers A-16 as the cheaper alternative)
- omega: `packages/core/src/pid-budget-controller.ts:25` quote: "verification checkpoints, and requires at most 1 bounded final end-to-end verification"
- deep-loop: `loop.cjs:737` quote: "} else if (contract.shape !== 'rotation' && contract.items.every((item) => isNonRepeatDone(latestByItem, item.id))) {" | absence grep: `grep -rniE "final.?verify" $T` -> 0 hits
- Change: an optional `final_verify` line in loop.md that `getStatus` requires before it reports `done`.
- Benefit / Cost / Risk: closes the each-step-green whole-red gap / one field and checker rule / a slow whole-loop verify lengthens every run.
- Check: HOLDS because `done` fires as soon as each item's own verify has passed once.

### A-16 Duration, verify author and tree fingerprint on run rows
- Area: state/resume
- Lineage priority: P2 (iterations: 9,10)
- omega: `packages/core/src/proof-gate.ts:33` quote: "/** Identity of who authored the proof (for the separation-of-authorship firewall). */"
- deep-loop: `loop.cjs:873` quote: "exit: timedOut || !Number.isInteger(result.status) ? null : result.status," | absence grep: `grep -rniE "duration_ms|verify_author|tree_fingerprint|rev-parse|git_head" .skilled/skills/system-deep-loop/deep-loop/scripts` -> 1 hit (loop.cjs:492 uses rev-parse only to find the project root)
- Change: add `duration_ms`, `verify_author` and a git HEAD plus diff hash to each run row and mark an item stale in `status` when the tree has changed since.
- Benefit / Cost / Risk: per-item staleness and auditable authorship / one git call per record / a dirty unrelated file marks everything stale unless scoped.
- Check: HOLDS because rows carry only exit, timed_out and output_tail.

### A-17 Opt-in pinned-copy grading
- Area: rsi
- Lineage priority: P2 (iterations: 3,10)
- omega: `rsi/README.md:141` quote: "Before the lane the gate records the sha256 of every data file it grades against" (pinned commit at :128 and :146, cited :117 is reference-data custody)
- deep-loop: `loop.cjs:861` quote: "function runVerify(command, projectRoot) {" (spawns in the live project root) | absence grep: `grep -rniE "verify_from|pinned" .skilled/skills/system-deep-loop/deep-loop` -> 19 hits (all about pinning the contract digest, none about a pinned scorer copy)
- Change: an optional `verify_from: pinned` mode in which `loop.cjs` copies protected scorer files at check time and runs that copy.
- Benefit / Cost / Risk: covers scorers that import other files / medium / copying dependency trees is fragile.
- Check: PARTIAL because the gap holds and the :140 cite holds but the :117 cite says something else (right line 128).

### A-18 Wilson-bound compare-scores helper for stochastic scorers
- Area: rsi
- Lineage priority: P2 (iterations: 3,10)
- omega: `rsi/components/promotion-ladder.mjs:67` quote: "if (c.trials < minTrials) return { ready: false, reason: \"candidate needs >=\" + minTrials + \" trials before challenging\" }"
- deep-loop: `skill-self-improvement-graph-conversation.md:119` quote: "the compare verify requires a strictly higher score" (cited as :26, the section heading) | absence grep: `grep -rniE "wilson" $T` -> 0 hits
- Change: add a `compare-scores` helper in `deep-loop/scripts` that passes only when the candidate's Wilson lower bound clears the baseline's upper bound.
- Benefit / Cost / Risk: fewer noise-driven improvements / N times scorer cost / deterministic scorers must keep the single-sample path.
- Check: PARTIAL because both halves hold in substance but the deep-loop cite is a heading (right line 119, file is under another lane's edits).

### A-19 Held-out rebenchmark set for improvement graphs
- Area: rsi
- Lineage priority: P2 (iterations: 3,10)
- omega: `rsi/components/honest-scoreboard.mjs:8` quote: "// Why it exists (2026-07-02): the raw ledger showed ARC \"solved=1285\" but only"
- deep-loop: `skill-self-improvement-graph-conversation.md:31` (baseline, diagnose, edit, rebenchmark and compare all read the same scorer input) | absence grep: `grep -rniE "held.?out" $T` -> 5 hits (benchmark stderr dumps and a dispatch-iteration comment, unrelated)
- Change: `deep-loop/SKILL.md` self-improvement guidance recommends a held-out rebenchmark fixture the diagnose item does not read.
- Benefit / Cost / Risk: avoids overfitting to the diagnosis / documentation plus one fixture / none notable.
- Check: HOLDS because no doc or scenario separates diagnosis input from rebenchmark input.

### A-20 Grader class on benchmark results
- Area: benchmarking
- Lineage priority: P2 (iterations: 4,10)
- omega: `bench/README.md:52` quote: "Grader class is part of the protocol: `OFFICIAL` identifies an upstream scorer" (cited :50)
- deep-loop: `benchmark/reports/README.md:27` quote: "| Executed | Folder | Runtime | Result | Verdict | Source |" | absence grep: `grep -rniE "grader.?class|graderClass" $T` -> 0 hits
- Change: add `graderClass` to the result JSON written by `behavior-bench-run.cjs` and a column in the reports index.
- Benefit / Cost / Risk: a reader can tell a scripted check from a model-judged score / low / none notable.
- Check: HOLDS because the index has no grader provenance column (cite drift of two lines on the omega side).

### A-21 Supported claims and non-claims in synthesis
- Area: benchmarking
- Lineage priority: P2 (iterations: 4,10)
- omega: `experiments/TEMPLATE.md:14` quote: "- Non-claim: state what it would not prove." (cited :11) and `experiments/POLICY.md:6` quote: "freeze the experiment question, source commit, dirty-state"
- deep-loop: deep-research synthesis template | absence grep: `grep -rniE "non-claim|supported claims|nonclaim" $T` -> 0 hits
- Change: add "Supported claims" and "Non-claims" sections to the deep-research synthesis template.
- Benefit / Cost / Risk: synthesis cannot drift past its evidence / template change / none notable.
- Check: HOLDS because no template carries the section.

### A-22 Cross-check cited sources against observed reads
- Area: verification/evidence
- Lineage priority: P2 (iterations: 2,10)
- omega: `packages/core/src/evidence-ledger.ts:15` quote: "WHAT COUNTS AS AN ORIGIN. Only successful retrievals of a specific page over the open web:"
- deep-loop: `runtime/lib/coverage-graph/coverage-graph-signals.ts:686` quote: "count distinct source metadata quality classes reachable through ANSWERS -> CITES paths" | absence grep: `grep -rniE "never.?read|observed read|tool.?log" $T` -> 24 hits (stderr dumps, changelog prose, a contract-compiler test, none comparing citations to reads)
- Change: where an executor exposes a tool log, `verify-iteration.cjs` flags cited-never-read sources.
- Benefit / Cost / Risk: closes the fabricated-citation path / medium to high, per-CLI log formats / false flags where a log is partial.
- Check: HOLDS because diversity is built from declared graph nodes and nothing reconciles them with reads.

### A-23 Fail loudly on invalid fanout.concurrency
- Area: orchestration/fan-out
- Lineage priority: P2 (iterations: 5,10)
- omega: `packages/core/src/fan-out-limits.ts:44` quote: "* clamp to a width nobody asked for." (cited :38)
- deep-loop: `runtime/scripts/fanout-pool.cjs:47` quote: "if (!Number.isFinite(n) || n < 1) {" then "return 1" | absence grep: `grep -rniE "concurrency" .skilled/skills/system-deep-loop/runtime/scripts` -> 13 hits (pool internals, one pass-through at fanout-run.cjs:5641, no validation)
- Change: validate `fanout.concurrency` where `fanout-run.cjs` loads its config and refuse a non-integer or out-of-range value with a named error.
- Benefit / Cost / Risk: a typo no longer becomes a silent serial run / low / existing configs with odd values start failing.
- Check: HOLDS because the pool clamps to 1 and no caller validates (omega cite drifts six lines).

### A-24 Record the observed peak fan-out width
- Area: orchestration/fan-out
- Lineage priority: P2 (iterations: 5,10)
- omega: `packages/core/src/fan-out-limits.ts:8` quote: "receipt, admission, log line, or startup guard can never describe a width the scheduler beneath it"
- deep-loop: `runtime/scripts/fanout-run.cjs:5641` quote: "concurrency: fanoutConfig.concurrency," | absence grep: `grep -rniE "peak|maxInFlight|in_flight|inflight" fanout-pool.cjs fanout-run.cjs fanout-merge.cjs` -> 0 hits
- Change: the pool reports its peak in-flight count and `fanout-run.cjs` writes it beside the configured width.
- Benefit / Cost / Risk: honest wall-time and cost comparisons / low / none notable.
- Check: HOLDS because only the configured value is passed and nothing records the observed width.

### A-25 Rank merged findings by independent-lineage corroboration
- Area: orchestration/fan-out
- Lineage priority: P2 (iterations: 5,10)
- omega: `packages/core/src/judge-council.ts:16` quote: "export type JudgeCouncilAggregate = \"mean\" | \"median\" | \"min\""
- deep-loop: `runtime/scripts/fanout-merge.cjs:439` quote: "function addLineage(existing, label) {" | absence grep: `grep -rniE "corroborat" .skilled/skills/system-deep-loop/runtime/scripts .skilled/commands/deep` -> 18 hits (all noveltyCorroboration in convergence.cjs, a different signal)
- Change: the merged synthesis ranks findings by `_lineages` count and marks single-lineage findings uncorroborated.
- Benefit / Cost / Risk: uses data already collected / low / dedupe quality bounds the signal.
- Check: HOLDS because `_lineages` is recorded and nothing ranks by it.

### A-26 Report severity-contested review findings
- Area: orchestration/fan-out
- Lineage priority: P2 (iterations: 5,10)
- omega: `packages/core/src/society-debate.ts:16` quote: "(`decidedBy: \"owner-fallback\"`) and the record carries a `dissent` naming the other members."
- deep-loop: `fanout-merge.cjs:13` quote: "(strongest-restriction: any lineage P0 → merged FAIL) +" | absence grep: `grep -rniE "contested|dissent|disagree" .skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs` -> 1 hit (line 1023 about run modes, unrelated)
- Change: list findings whose severity differs across lineages in `fanout-attribution.md` with each lineage's call.
- Benefit / Cost / Risk: the operator sees where the fleet split / low / none notable.
- Check: HOLDS because the merge keeps the strongest severity and records no disagreement.

### A-27 maxCostUsd checked at each iteration boundary
- Area: automation
- Lineage priority: P2 (iterations: 7,10)
- omega: `packages/core/src/spend-budget.ts:6` quote: "enforced BEFORE the call fires, not discovered on the invoice."
- deep-loop: `fanout-run.cjs:6500` quote: "provider_cost_usd: summarizeProviderCost(" (end-of-run summary) | absence grep: `grep -rniE "maxCostUsd|max_cost_usd|maxUsd|usd_cap|budgetUsd|cost_usd" convergence.cjs deep-research.yaml deep-review.yaml deep-research/assets deep-review/assets` -> 0 hits
- Change: an optional `maxCostUsd` in the research and review config checked at each iteration boundary with a budget `reasonDetail`.
- Benefit / Cost / Risk: an overnight run cannot overrun a money budget by more than one iteration / medium / executors report cost unevenly.
- Check: HOLDS because USD appears only in the post-run summary and pre-run guards are abstract cost units (fanout-run.cjs:2448, :2533).

### A-28 Disable the question tool at lineage spawn
- Area: automation
- Lineage priority: P2 (iterations: 7,10)
- omega: `packages/core/src/pid-budget-controller.ts:9` quote: "interactive confirmation/planning tools (`omega_plan_action`, `ask_user`, etc.)"
- deep-loop: `fanout-run.cjs:3038` quote: "Never end a turn with a question or A/B/C/D options." | absence grep: `grep -rniE "disallowed.?tools|disallowedTools|AskUserQuestion|deny.?list" fanout-run.cjs dispatch-iteration.cjs` -> 0 hits
- Change: when spawning a CLI that supports a tool deny-list, fan-out disables its question tool for lineages.
- Benefit / Cost / Risk: a mechanical guard behind the prose rule / per-CLI flag map / flag names drift across CLI versions.
- Check: HOLDS because the guard is prompt text only.

### A-29 Generated claims registry for doc counts
- Area: operator UX
- Lineage priority: P2 (iterations: 7,10)
- omega: `scripts/docs/claims.json:3` quote: "A page states one of these values with <!-- n: <key> -->value<!-- /n -->, and the generated-claims docs gate checks it."
- deep-loop: `runtime/scripts/check-documentation-drift.cjs:28` quote: "// Sample paths in JSON and command examples describe a reviewed project, not this repository." | absence grep: `grep -rniE "claims\.json|<!-- n:" $T` -> 0 hits
- Change: a small registry of countable hub facts checked by `check-documentation-drift.cjs`.
- Benefit / Cost / Risk: removes a drift class / low / only helps if the gate runs on every edit.
- Check: HOLDS, and omega's own drift is confirmed: README.md:82 says 33 vendors while claims.json:11 says 34 (lineage cited README :80).

### A-30 Wiring inventory that marks each runtime/lib service wired or dark
- Area: integration
- Lineage priority: P2 (iterations: 6,10)
- omega: `README.md:58` quote: "<!-- verified-by: scripts/release/install-remote.test.mjs -->" (cited :57)
- deep-loop: `runtime/lib/blinded-adjudication/README.md:13` quote: "Additive-dark service" | absence grep: `grep -rniE "additive-dark|wired or dark|dark service" .skilled/skills/system-deep-loop/runtime/scripts` -> 0 hits
- Change: a check script beside `check-documentation-drift.cjs` that lists each runtime/lib service with its first non-lib caller.
- Benefit / Cost / Risk: docs and synthesis stop crediting unwired safety / low / tests count as callers unless excluded.
- Check: HOLDS because A-09 and A-13 show at least four dark services and nothing reports them.

### A-31 Executed reproduction on deep-review P0 claims
- Area: verification/evidence
- Lineage priority: P2 (iterations: 8,10)
- omega: `packages/core/src/contract-verifier.ts:2` quote: "Clean-Context Executable Adversarial Contract Verifier (`Contract-Verify-Refine`)."
- deep-loop: `deep-review/feature-catalog/severity-system/claim-adjudication.md:25` quote: "Required fields include the finding ID, the single claim, evidence refs, counterevidence search, alternative explanation" (cited :16, the overview heading) | absence grep: `grep -rniE "reproduction|repro\b" .skilled/skills/system-deep-loop/deep-review .skilled/commands/deep/assets/deep-review.yaml` -> 0 hits
- Change: an optional `reproduction` field (command plus observed exit) for correctness and security P0s, run in a scratch copy.
- Benefit / Cost / Risk: fewer argued-but-false blockers / medium / review targets are read-only so repros need isolation.
- Check: PARTIAL because the gap holds but the deep-loop cite is nine lines off (right line 25).

## Parity

### P-01 Deterministic stop decisions
- Area: loop logic
- Lineage priority: parity, deep-loop ahead (iterations: 1,10)
- omega: `packages/core/src/pid-budget-controller.ts:23` quote: "and emits a bounded, KV-cache-prefix-safe append-only stall-recovery directive with cooldown."
- deep-loop: `runtime/scripts/convergence.cjs:9` quote: "The stop decision is computed from loop state rather than from prose, so two"
- Change: none.
- Benefit / Cost / Risk: n/a.
- Check: HOLDS, with one nuance: the stuck threshold at convergence.cjs:1210 emits `STUCK_RECOVERY`, a recovery decision rather than a plain stop.

### P-02 Observed verification
- Area: verification/evidence
- Lineage priority: parity, deep-loop ahead (iterations: 1,2)
- omega: `packages/core/src/pid-budget-controller.ts:93` quote: "readonly madeProgress: boolean" (cited :96, which is `failureSignature`)
- deep-loop: `loop.cjs:962` quote: "// A caller-supplied exit code cannot establish that the item is verified."
- Change: none.
- Benefit / Cost / Risk: n/a.
- Check: PARTIAL because the substance holds but the omega cite is three lines off onto a different field (right lines 93 and 417).

### P-03 Research diversity as a blocking STOP guard
- Area: verification/evidence
- Lineage priority: parity, deep-loop ahead (iterations: 2)
- omega: `packages/core/src/evidence-ledger.ts:31` quote: "ADVISORY-THEN-LABEL, NEVER A BLOCK."
- deep-loop: `convergence.cjs:482` quote: "if (signals.sourceDiversity < thresholds.sourceDiversity) {" (blocker text says STOP is blocked)
- Change: none.
- Benefit / Cost / Risk: n/a.
- Check: HOLDS.

### P-04 Executed acceptance checks
- Area: verification/evidence
- Lineage priority: parity (iterations: 2)
- omega: `packages/core/src/acceptance-verifier.ts:2` quote: "an EXECUTED acceptance gate that a deliverable must pass before it is finalized."
- deep-loop: `loop.cjs:861` quote: "function runVerify(command, projectRoot) {"
- Change: none.
- Benefit / Cost / Risk: n/a.
- Check: HOLDS.

### P-05 Rule or contract edits need an operator
- Area: rsi
- Lineage priority: parity (iterations: 3)
- omega: `rsi/README.md:70` quote: "accept a change only as an amendment an operator" (cited :57)
- deep-loop: `deep-loop/references/loop-contract.md:161` quote: "Without that row, `next`, `record` and `status` refuse a changed contract or a different binding"
- Change: none.
- Benefit / Cost / Risk: n/a.
- Check: PARTIAL because the substance holds but the omega cite is thirteen lines off (right line 70).

### P-06 Append-only run records
- Area: benchmarking
- Lineage priority: parity (iterations: 4)
- omega: `experiments/POLICY.md:29` quote: "Never silently revise a completed run record. Add a new run and supersede the old"
- deep-loop: `benchmark/reports/README.md:37` quote: "Run folders are named `<YYYY-MM-DD>--<subject>--<variant>`, dated by execution." (cited :33, a table row)
- Change: none.
- Benefit / Cost / Risk: n/a.
- Check: PARTIAL because omega holds but the deep-loop index only implies new folders per run, and a grep for "overwrit|new folder|supersed" in that README returns 0 hits.

### P-07 Unquotable environment failures
- Area: benchmarking
- Lineage priority: parity (iterations: 4)
- omega: `bench/README.md:50` quote: "`selected` and `dry-run` mean **zero tasks executed**."
- deep-loop: `shared/behavior-benchmark/framework.md:232` quote: "`env_error` | Provider quota/rate-limit rejection: the model never saw the prompt."
- Change: none.
- Benefit / Cost / Risk: n/a.
- Check: HOLDS.

### P-08 Offline golden replay of the stop path
- Area: benchmarking
- Lineage priority: parity (iterations: 4)
- omega: `bench/README.md:99` quote: "Tests cover the real selector and reporter with synthetic local records"
- deep-loop: `runtime/tests/integration/review-stop-path-replay.vitest.ts` (cited under `runtime/tests/fixtures/`, which does not exist)
- Change: none.
- Benefit / Cost / Risk: n/a.
- Check: PARTIAL because the replay test exists but at a different path than cited.

### P-09 Completion kept apart from trusted coverage in fan-out
- Area: orchestration/fan-out
- Lineage priority: parity, deep-loop ahead (iterations: 5. Downgrades iteration 4 finding 4 from P2)
- omega: `experiments/POLICY.md:17` quote: "Treat process completion, grader result, and product decision as separate facts."
- deep-loop: `fanout-merge.cjs:1120` quote: "// A lineage vouches for coverage only when the runner accepted it and no pass of it is flagged."
- Change: none.
- Benefit / Cost / Risk: n/a.
- Check: HOLDS.

### P-10 Shared aggregate budget
- Area: orchestration/fan-out
- Lineage priority: parity (iterations: 5)
- omega: `packages/core/src/fan-out-limits.ts:32` quote: "WHAT STILL BOUNDS RUNAWAY (unchanged by the raised ceiling): the task-wide model-call budget"
- deep-loop: `fanout-run.cjs:2534` quote: "// Aggregate budget across every expanded lineage in a run."
- Change: none.
- Benefit / Cost / Risk: n/a.
- Check: HOLDS.

### P-11 Consecutive-failure circuit breaker
- Area: loop logic
- Lineage priority: parity (iterations: 5)
- omega: `packages/core/src/elastic-society.ts:339` quote: "if (consecutiveAllFailedRounds >= circuitBreakerRounds) {"
- deep-loop: `convergence.cjs:14` quote: "maxIterationsReached, consecutiveFailures, stuckThresholdReached,"
- Change: none.
- Benefit / Cost / Risk: n/a.
- Check: HOLDS.

### P-12 Lock leases with takeover
- Area: state/resume
- Lineage priority: parity (iterations: 6)
- omega: `packages/core/src/durable-task-claim.ts:12` quote: "How long a driver's claim on a started activity or `memory_write` step holds before another driver may" (cited :5, an import)
- deep-loop: `runtime/scripts/loop-lock.cjs:29` quote: "acquire: Object.freeze(['lockPath', 'packetId', 'ttlMs', 'runtimeKind', 'ownerPid'])," and `:121` staleness check
- Change: none.
- Benefit / Cost / Risk: n/a.
- Check: PARTIAL because the substance holds but the omega cite points at an import (right lines 12 to 22).

### P-13 Idempotent effects on replay
- Area: state/resume
- Lineage priority: parity (iterations: 6)
- omega: `packages/core/src/runtime-tool-journal-checkpoint.ts:11` quote: "const COMMITTED_KEY = \"omegaRuntimeToolJournalCommitted\"" (cited :6, an import)
- deep-loop: `runtime/lib/receipts-and-effect-recovery/effect-adapters.ts:199` quote: "idempotency_mode: 'postcondition',"
- Change: none.
- Benefit / Cost / Risk: n/a.
- Check: PARTIAL because the deep-loop half holds but the omega "committed tool-call fingerprints" claim is only inferred (a grep for "fingerprint" in that file returns 0 hits).

### P-14 Operator steering channels
- Area: operator UX
- Lineage priority: parity (iterations: 7)
- omega: `packages/cli/src/chat-steering.ts:2` quote: "two-lane non-destructive steering for the `omega chat` turn loop."
- deep-loop: `deep-research/assets/deep-research-strategy.md:35` quote: "Use `{spec_folder}/research/inbox.jsonl` to append external questions during an active run." (cited :31) and `runtime/scripts/run-now-sentinel.cjs:8`
- Change: none.
- Benefit / Cost / Risk: n/a.
- Check: HOLDS (deep-loop cite drifts four lines into the next subsection).

### P-15 Explaining a stop
- Area: operator UX
- Lineage priority: parity (iterations: 7)
- omega: `packages/cli/src/chat-why-command.ts:5` quote: "Implements the `/why` (alias `/blame`) slash command: given the trace of the last turn,"
- deep-loop: `convergence.cjs:10` quote: "in this order: decision, stopReason, reasonDetail, weightedStopScore, signals,"
- Change: none.
- Benefit / Cost / Risk: n/a.
- Check: HOLDS.

### P-16 Scheduled and resumable automation
- Area: automation
- Lineage priority: parity (iterations: 7)
- omega: `README.md:209` quote: "background workers claim, execute, and resume runs across crashes, restarts, and separate processes"
- deep-loop: `.skilled/commands/deep/assets/deep-research.yaml:1022` quote: "nextRunAt: \"Extract nullable nextRunAt from deep-research-config.json, default null\""
- Change: none.
- Benefit / Cost / Risk: n/a.
- Check: HOLDS on the cited lines. The bots doc `system-skilled-bots/feature-catalog/runs/run-control-and-recovery.md` exists but mentions "deep" only twice, so the schedule claim is thin (the lineage said so too).

### P-17 Structured outcome of a check
- Area: verification/evidence
- Lineage priority: parity (iterations: 9)
- omega: `packages/core/src/proof-gate.ts:19` quote: "export type ProofFailureKind = \"missing\" | \"nonzero_exit\" | \"timeout\" | \"vacuous\" | \"error\""
- deep-loop: `loop-contract.md:129` record contract (runner stores status, exit and timed_out as fields)
- Change: none.
- Benefit / Cost / Risk: n/a.
- Check: HOLDS.

### P-18 Typed claim packets with a STOP veto
- Area: verification/evidence
- Lineage priority: parity, deep-loop ahead (iterations: 8)
- omega: `packages/core/src/adversarial-verify.ts:450` quote: "If WRONG or UNCERTAIN, follow with one line: FLAW:" (cited :452)
- deep-loop: `claim-adjudication.md:25` quote: "Every new P0 or P1 must carry a typed packet embedded in the iteration file." and `deep-review.yaml:1214` `last_claim_adjudication_passed`
- Change: none.
- Benefit / Cost / Risk: n/a.
- Check: HOLDS (two-line drift on omega, nine-line drift on the catalog doc, both on the claimed text).

## Notes

- Corrections applied: iteration 4 finding 4 (completion vs grade) became parity P-09 in iteration 5. Iteration 2 findings 1 and 2 became wiring gaps in iteration 6 (A-13 and A-09). Iteration 1 finding 6 rose from P2 to P1 in iteration 9 (A-03). Iteration 3 finding 7 is a restatement folded into A-03.
- Ruled out by the lineage itself (iteration 9 finding 5): omega `pre-write-verify.ts` (fail-open confirmed at its line 19) and `protected-subgoal-sanitizer.ts` (cited :11 is `safeScratchPath`, the header that would confirm "renames test-like scratch files" was not found). Not cataloged.
- Recurring citation drift: several omega cites land on an import or a neighbouring field (durable-task-claim.ts:5, runtime-tool-journal-checkpoint.ts:6, rsi/README.md:46, :57, :117). The DLM-016 playbook cite `:26` is a section heading every time it is used, and that file is under another lane's edits, so later drift is possible.
- `research.md` in the lineage folder has no iteration 10 entry. Iteration 10 is a clustering pass with no new source reads, and its parity cluster H is marked inference by the lineage.
- A-06 and A-14 rest partly on the lineage's own synthesis: omega's attempt budget is spend-motivated and omega's bench measures external agent tasks, so neither is a direct port.
- The convergence parity line "stop on the stuck threshold" is slightly overstated: `STUCK_RECOVERY` triggers recovery rather than ending the run.
- Grep method note: the first absence pass ran under zsh, which does not word-split an unquoted multi-path variable, and returned false zeros. Every count above comes from the rerun under bash with a positive control (`isRecoverable` -> 2 hits).
