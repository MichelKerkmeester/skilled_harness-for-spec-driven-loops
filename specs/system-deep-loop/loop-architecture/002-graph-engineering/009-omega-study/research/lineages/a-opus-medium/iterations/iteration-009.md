# Iteration 9: Adversarial re-check of the P1 findings, plus omega proof-gate provenance

## Focus
Try to refute the P1 findings from iterations 1, 2 and 4 against the deep-loop workflow YAML and the deep-review benchmark, since a gap in a script might be closed by workflow prose. Then read omega's proof-gate.ts, protected-subgoal-sanitizer.ts and pre-write-verify.ts for mechanisms not yet covered.

## Actions Taken
1. Read omega proof-gate.ts types (failure kinds, provenance fields) and the headers of protected-subgoal-sanitizer.ts and pre-write-verify.ts.
2. Grepped deep-loop.yaml for repair, attempt and cap rules, and read its recovery and repaired-record instructions.
3. Listed the deep-review behavior-benchmark scenarios to re-check the outcome-benchmark finding.
4. Grepped loop.cjs for any tree or HEAD fingerprint on verified rows.

## Findings
1. [P1 holds] Unbounded repair cycle (iteration 1 finding 1). The YAML's only attempt cap covers failed contract checks in :auto [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:30] [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:35]. Item recovery is a judgment call: fix and rerun while the latest row is failed or repaired, and close with Item failed "when the work cannot pass its bar in this run" [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:95]. No count binds it. The finding stands.
2. [Raised from P2 to P1] The agent may lower its own bar in :auto (iteration 1 finding 6). The YAML tells the executing agent "When the bar itself was wrong, record repaired with the new command and reason first, then record with --run" [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:94], and the repaired command shape carries any new verify [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:85]. Together with iteration 8 finding 1, the same agent writes, runs and may rewrite its acceptance bar with no second party in :auto. Change: in :auto, a `repaired` row that changes the verify needs the same independent verify-review as the first draft (iteration 8 finding 1), and loop.cjs refuses no-op commands outright. Benefit: closes the cheapest reward-hacking path in the runner. Cost and risk: low to medium.
3. [P1 holds] Process-only benchmarks (iteration 4 finding 1). Deep-review's scenarios RVB-001 to RVB-008 mirror the research set (specified run, bare command halt, vague ask, hand-off, missing inputs, route proof, absorption) [SOURCE: .skilled/skills/system-deep-loop/deep-review/behavior-benchmark/scenarios/RVB-001-auto-run-specified.md:1], so no scenario plants a defect and scores recall. The finding stands.
4. [P2] Verified rows carry no authorship or tree fingerprint. Omega's proof provenance records the command, exit code, duration, timeout, whether a non-vacuity mutation probe ran, and who authored the proof "for the separation-of-authorship firewall" [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/proof-gate.ts:21], and its failure kinds include `vacuous` beside `nonzero_exit` and `timeout` [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/proof-gate.ts:18]. loop.cjs rows hold exit, timed_out and output_tail [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:870], and a grep finds no HEAD or tree fingerprint. Change: add `duration_ms`, `verify_author` (operator, drafted, repaired) and a tree fingerprint (git HEAD plus a hash of the working diff) to each run row, and have `status` mark a verified item stale when the tree has since changed. Benefit: a cheaper alternative to iteration 1's final-verify gate, because staleness is visible per item; authorship makes the :auto findings auditable. Cost and risk: low; a git call per record.
5. [Ruled out] omega pre-write-verify.ts is a model-judged pre-action policy check that fails open on provider errors [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/pre-write-verify.ts:4] [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/pre-write-verify.ts:12], and protected-subgoal-sanitizer.ts renames test-like scratch files so an agent does not shadow grader files [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/protected-subgoal-sanitizer.ts:11]. Deep-loop's packet scope lock and observed verification already cover the first's purpose better; the second is a narrow version of the protected-paths finding. No new change.
6. [Parity] Structured outcome of a check. Omega makes callers read a failure field rather than parse evidence text [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/proof-gate.ts:37]; loop.cjs rows carry status, exit and timed_out as fields and the workflow reads the printed row's status [SOURCE: .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md:127]. No change.

## Questions Answered
None new; re-check pass.

## Questions Remaining
None of the initial five.

## Ruled Out
- omega pre-write-verify as a model: model-judged and fail-open, weaker than deep-loop's observed checks.

## Dead Ends
- Looking for a repair count cap in the deep-loop YAML: none exists.

## Edge Cases
- Ambiguous input: none.
- Contradictory evidence: none; every re-checked P1 held, and one P2 was raised.
- Missing dependencies: none.
- Partial success: none.

## Sources Consulted
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/proof-gate.ts:1
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/pre-write-verify.ts:1
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/protected-subgoal-sanitizer.ts:1
- .skilled/commands/deep/assets/deep-loop.yaml:30
- .skilled/commands/deep/assets/deep-loop.yaml:94
- .skilled/skills/system-deep-loop/deep-review/behavior-benchmark/scenarios/RVB-001-auto-run-specified.md:1
- .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:870

## Assessment
- New information ratio: 0.42
- Questions addressed: key question 1, key question 2, key question 4
- Questions answered: none

## Reflection
- What worked and why: searching the workflow YAML, not just the scripts, was the right refutation test, because deep-loop puts much of its policy in YAML prose.
- What did not work and why: the remaining omega core modules mostly restate principles already covered.
- What I would do differently: use the last iteration to rank and cost the findings rather than search for new ones.

## Recommended Next Focus
Final iteration: consolidate and rank all findings into a prioritised list with file, change, benefit, cost and risk, separating gaps from parity, and check for duplicates across iterations.
