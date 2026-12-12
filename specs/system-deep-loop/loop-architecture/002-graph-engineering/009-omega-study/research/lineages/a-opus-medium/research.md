# Omega study: improvements for the system-deep-loop hub (lineage a-opus-medium)

## 1. Summary

Omega (future-agi/omega at 00e2dc56) is a general agent framework, and most of its 3,700 core files serve its product. The parts that matter for deep-loop are its trust rules: no organ may edit its own success criterion, the thing that accepts an output must be independent of the thing that produced it, a verifier that shares the producer's model shares its blind spots, and evidence files carry a digest their readers check.

Deep-loop already matches or beats omega on stop determinism, observed verification, fan-out trust and budgets, locks and effect receipts. The real gaps cluster in the bounded loop runner (`deep-loop/scripts/loop.cjs`), where an improvement loop can edit its own scorer, an `:auto` agent writes and may rewrite its own verify, and repairs are unbounded. Two P1 gaps in deep-review and evidence integrity turned out to be wiring gaps: the runtime library already holds sealed-artifact and blinded-adjudication services that no script or command calls. Nothing in the hub measures whether the loops find true things, which is the benchmark every other change should be judged by.

## 2. Research question and scope

Find concrete improvements for the system-deep-loop hub and its three modes from omega's design, covering loop logic, state and resume, verification and evidence trust, recursive self-improvement, benchmarking, orchestration, automation, integration and operator UX, and say plainly where deep-loop is already at parity. Out of scope: omega's product surfaces (robotics, telephony, realtime UI) and implementing any change.

## 3. Method

Ten iterations in one fan-out lineage (executor claude-opus-5-5, medium effort), each reading omega source and the matching deep-loop file before writing a finding. Iterations 1 to 7 covered one area each, 8 widened to review specifics, 9 tried to refute the P1 findings against the workflow YAML, and 10 consolidated. Every finding cites an omega path and a deep-loop path with line numbers in its iteration file.

## 4. Ranked findings

| Rank | Priority | Cluster | Deep-loop file(s) to change | Omega source |
|---|---|---|---|---|
| A | P0 | Grader integrity in improvement graphs | `deep-loop/scripts/loop.cjs` (`contractDigests`), `deep-loop/references/loop-contract.md` | `rsi/components/source-path-firewall.mjs:3`, `rsi/README.md:55` |
| B | P1 | Who sets and moves the bar in `:auto` | `.skilled/commands/deep/assets/deep-loop.yaml`, `loop.cjs` | `packages/core/src/held-out-answer-verifier.ts:4`, `adversarial-verify.ts:443` |
| C | P1 | Bounded retries and crash-safe resume | `loop.cjs` (`getStatus`, `runRunner`, new `start`) | `runs-attempt-budget.ts:5`, `pid-budget-controller.ts:215`, `durable-task-claim.ts:5` |
| D | P1 | Independent, two-sided review checks | `deep-review.yaml` `step_adversarial_selfcheck`, `review-verdict.cjs` | `adversarial-verify.ts:3`, `run-verification-verdict.ts:11`, `contract-verifier.ts:13` |
| E | P1 | Evidence integrity wiring | `runtime/scripts/verify-iteration.cjs`, `fanout-merge.cjs` | `evidence-integrity.ts:1` |
| F | P1 | Outcome benchmarks | `shared/behavior-benchmark/`, each mode's `behavior-benchmark/` | `bench/README.md:50`, `rsi/components/honest-scoreboard.mjs:6` |
| G | P2 | Smaller gaps (see §11) | various | various |
| H | Parity | Deep-loop at parity or ahead (see §10) | none | none |

### A. Grader integrity (P0)
`contractDigests` hashes only goal.md and loop.md [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:387], so a mutating item in a self-improvement graph can edit the scorer or baseline its own verify reads. DLM-016 catches this only through a post-hoc `.pristine` check run by the test [SOURCE: .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/graph-loops/skill-self-improvement-graph-conversation.md:26]. Omega refuses any self-edit to files that define reward, selection or verification at every stage [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/source-path-firewall.mjs:3]. **Change:** a `protected` line in loop.md whose files join `contractDigests`, so the existing refusal and `rebind` repair cover them. **Benefit:** closes the reward-hacking path in loops offered for unattended runs. **Cost and risk:** small, since it reuses the existing digest path; one contract field and a hash pass per record. Opt-in pinned-copy grading (omega `rsi/README.md:113`) is a P2 follow-up.

### B. Who sets and moves the bar (P1)
In `:auto` the AI drafts every verify and the workflow continues after `loop.cjs check` [SOURCE: .skilled/commands/deep/loop.md:71]; the YAML then tells the same agent it may record a `repaired` row with a new verify when "the bar itself was wrong" [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:94], and nothing refuses a no-op such as `true` [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:964]. Omega: the acceptor must be independent of the producer [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/held-out-answer-verifier.ts:4], and a self-written verifier is judged on whether it is independent, covers the full contract and would fail for a plausible wrong implementation [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/adversarial-verify.ts:443]; a behavioural no-op is refused [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/promotion-ladder.mjs:45]. **Change:** a verify-review step in `:auto` before `rebind` and before any verify swap, run by a second executor or the existing blinded-adjudication service with the three-question rubric; a vacuity baseline that runs each mutating verify before work and refuses one that already passes; `loop.cjs` refuses no-op commands. **Cost and risk:** one extra dispatch per draft or swap, one verify run per mutating item; verifies with side effects need an opt-out.

### C. Bounded retries and resume (P1)
A unit whose latest row is failed or repaired stays recordable forever [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:895]; the Loop cap binds only rotation rounds [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:735] and the YAML's only attempt cap covers contract checks [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:35]. The log has no dispatch row, so a crash mid-writer leaves no trace [SOURCE: .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md:131]. **Change:** a per-unit repair cap (default 3) that reports `no_progress`; a normalized `failure_signature` from `output_tail` that stops a repaired unit failing the same way (omega `pid-budget-controller.ts:215`); `loop.cjs start --item` writing a `started` row with owner and lease that `status` reports after a restart (omega `durable-task-claim.ts:5`). **Cost and risk:** low to medium; old logs keep today's behaviour.

### D. Independent, two-sided review checks (P1)
Deep-review's Hunter, Skeptic and Referee run in the orchestrator that raised the finding, and only on P0 and P1 [SOURCE: .skilled/commands/deep/assets/deep-review.yaml:2279]. Omega adds an independent skeptic because a same-model self-check shares the model's blind spots, and aims it at "declared DONE while wrong" [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/adversarial-verify.ts:3]. A reviewer-blind service already exists as "additive-dark" [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/blinded-adjudication/README.md:12]. **Change:** route the self-check through that service on a second executor with only the claim packet and cited files (omega `contract-verifier.ts:13`); add `checkStatus` with an `abstained` value (omega `run-verification-verdict.ts:11`); run one bounded refutation pass on a clean PASS. **Cost and risk:** one extra dispatch per P0/P1 and per clean run; falls back to today's path, recorded as abstained.

### E. Evidence integrity wiring (P1)
verify-iteration.cjs checks shape, route proof and the gateway watermark, not content [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/verify-iteration.cjs:9]. Sealed-artifact helpers exist in `runtime/lib/deep-research-sealed-artifacts` and `deep-review-sealed-artifacts` [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-research-sealed-artifacts/README.md:16] with no caller outside runtime/lib. Omega records a digest at production and classifies read-backs as verified, unverified or mismatch [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/evidence-integrity.ts:24]. **Change:** call the helpers from verify-iteration.cjs and fanout-merge.cjs and show mismatches in the dashboard and merge report. **Cost and risk:** small; research.md stays excluded as mutable.

### F. Outcome benchmarks (P1)
The behavior benchmarks score invocation, presentation, delegation, completion integrity and latency [SOURCE: .skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md:150]; the RSB and RVB scenarios test halting and routing, and the hub routing benchmark is frozen [SOURCE: .skilled/skills/system-deep-loop/benchmark/README.md:14]. No scenario plants a defect or holds a gold answer. **Change:** planted-defect review fixtures scored for recall and precision, gold-answer research fixtures, and an improvement graph with a known reachable score, run per release. **Benefit:** the only way to tell whether clusters B to E improve outcomes. **Cost and risk:** medium; fixture curation and live-model spend.

## 5. Loop logic and stop rules
Gaps: clusters C and the P2 final-verify or staleness item. Parity: deep-research and deep-review compute stops from state with a frozen stopReason set and stop on stuck and failure thresholds [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs:7], where omega's stall logic only appends advisories [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/pid-budget-controller.ts:20].

## 6. Verification and evidence trust
Gaps: clusters B, D and E, plus the P2 observed-read source check. Parity or ahead: loop.cjs runs the verify itself and refuses caller-supplied exits [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:960]; the research diversity guard blocks STOP [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs:480] while omega's evidence ledger is advisory [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/evidence-ledger.ts:29]; deep-review's typed claim packets veto STOP when missing.

## 7. Recursive self-improvement
Gaps: cluster A, the vacuity part of B, and P2 Wilson-bound comparison and held-out rebenchmark. Parity: contract edits need an operator `rebind` [SOURCE: .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md:159], as omega rule edits need an operator amendment. Omega's genome population model does not fit one bounded loop.

## 8. Benchmarking and experiments
Gap: cluster F, plus P2 grader class and claims/non-claims. Parity: append-only run records, unquotable env errors [SOURCE: .skilled/skills/system-deep-loop/shared/behavior-benchmark/framework.md:230], golden stop-path replay.

## 9. Orchestration and fan-out
P2 gaps only: silent concurrency clamp [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-pool.cjs:45], unreported observed width, corroboration ranking from `_lineages` [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs:438], contested-severity reporting. Deep-loop is ahead on per-lineage trust vouching [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs:1119] and at parity on aggregate budgets [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:2533].

## 10. State, resume, automation, integration and operator UX (parity map)
At parity: lock leases [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/loop-lock.cjs:28], idempotent effect receipts [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/receipts-and-effect-recovery/effect-adapters.ts:45], steering through steer.md, inbox.jsonl and sentinels [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/run-now-sentinel.cjs:5], stop explanations, wait checkpoints and bots scheduling. P2 gaps: an iteration-boundary USD cap (omega `spend-budget.ts:4`), disabling question tools at lineage spawn, a generated claims registry for doc counts, and a wiring inventory of dark runtime services.

## 11. Recommendations
1. Build cluster F's outcome benchmark first, small: one planted-defect review fixture and the DLM-016 graph with a tampering probe. It gives a before number for everything below.
2. Ship cluster A (P0). It reuses `contractDigests` and is the smallest change with the largest safety gain.
3. Ship cluster B and the repair cap from cluster C together; they share the loop.cjs record path and the `:auto` YAML.
4. Wire the existing services for clusters D and E before writing new code.
5. Take cluster G items opportunistically: the P2 list is the iteration 1 final-verify or tree-fingerprint staleness, the Wilson-bound compare helper and held-out rebenchmark, grader class, supported claims and non-claims in synthesis, observed-read citation checks, fan-out concurrency validation, observed width, corroboration ranking, contested findings, a USD cap, question-tool deny-lists, generated doc claims, a wiring inventory and executed repros on P0 claims.

## Eliminated Alternatives

| Approach | Reason Eliminated | Evidence | Iteration(s) |
|---|---|---|---|
| omega build-loop.ts and discovery-loop.ts as stop-rule sources | Pure proposal composers with no stop logic | `specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/build-loop.ts:1` | 1 |
| Treating omega's evidence ledger as stronger than the diversity guard | It is advisory-then-label and never blocks | `specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/evidence-ledger.ts:29` | 2 |
| omega genome population and recombination | Deep-loop runs one bounded loop per packet | `specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/README.md:9` | 3 |
| Ed25519 operator-signed ledger clears | Too heavy locally; rebind already needs an operator | `specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/README.md:77` | 3 |
| Porting omega's twenty-suite benchmark catalog | Measures general agents, not research or review loops | `specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/bench/README.md:54` | 4 |
| Live multi-round debate between lineages | No shared channel between lineage processes; contested-finding reporting gets most of the value | `specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/society-debate.ts:4` | 5 |
| omega multi-tenant durable run store | Deep-loop runs are packet-local and single-owner | `specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/durable-task-claim.ts:5` | 6 |
| Porting omega TUI chat surfaces | Deep-loop runs are packet-based and mostly detached | `specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/cli/src/chat-steering.ts:1` | 7 |
| omega skills/ folder for loop control | Migration and integration-authoring skills only | `specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/skills` | 8 |
| omega pre-write-verify | Model-judged and fail-open, weaker than observed checks | `specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/pre-write-verify.ts:12` | 9 |
| A repair count cap hidden in deep-loop.yaml | None exists; only contract checks are capped | `.skilled/commands/deep/assets/deep-loop.yaml:35` | 9 |

## Divergence Map
- Saturated directions: none recorded; the run used default convergence mode and stopped at the iteration cap.
- Pivots taken: none. Iteration 6 re-angled from scripts to runtime/lib and found existing services, which corrected iteration 2.
- Pivot failures and audited overrides: none.
- Remaining frontier: omega's `rsi/runtime` gate-grading internals beyond the README, `evidence-ledger.ts` beyond its header, and `fanout-run.cjs` reporting of observed width.

## 12. Open Questions
- Does the fan-out run report already state the observed peak of lineages in flight? (iteration 5 finding 2, unchecked)
- Which CLI executors expose a tool log good enough to check cited-but-never-read sources? (iteration 2 finding 5)
- Can the blinded-adjudication service run against an external executor today, or does it assume an in-process judge? Its README calls it additive-dark; the integration cost is unmeasured.

## 13. Limitations
- Omega's core has about 3,700 files; this lineage read headers and targeted sections, not whole modules.
- No deep-loop code was run; every gap rests on reading code and YAML. The cluster A and C gaps were re-checked against current code in iterations 8 and 9.
- Benchmarks could not be run because the hub's benchmark harness is retired.

## 14. Corrections made during the run
- Iteration 2 findings 1 and 2 claimed deep-loop lacked artifact digests and an independent checker. Iteration 6 found both in runtime/lib, unwired. They are wiring gaps (clusters D and E).
- Iteration 4 finding 4 suspected fan-out did not separate completion from trusted coverage. Iteration 5 found per-lineage trust vouching. It is parity.
- Line-number corrections found while writing this synthesis: iteration files cite `rsi/README.md:46` for "the gate never weakens" (actual line 55), `bench/README.md:50` for grader classes (actual 52), `README.md:80` for the vendor tag (actual 81) and `adversarial-verify.ts:452` for the verdict legend (actual 449). The claims hold; only the line numbers were off, and this document uses the corrected ones.
- Iteration 1 finding 6 (weak repaired verify) was raised from P2 to P1 in iteration 9 after reading `deep-loop.yaml:94`.

## 15. Supported claims and non-claims
- Supported: each listed gap exists in the cited deep-loop file at this worktree's state, and each omega mechanism exists at the cited omega path.
- Not supported: that omega's mechanisms work as described in practice, that any recommended change improves outcomes (cluster F would measure that), or that the cost estimates are more than judgment.
- Observation: at this omega commit the README tags 33 vendors [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/README.md:81] while its generated claims registry says 34 [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/scripts/docs/claims.json:10], so omega's own doc gate is not enforced on every edit.

## 16. References
- Iteration narratives: `iterations/iteration-001.md` to `iteration-010.md` in this lineage.
- Omega: `ARCHITECTURE.md`, `README.md`, `rsi/README.md`, `rsi/components/`, `bench/README.md`, `experiments/POLICY.md`, `experiments/TEMPLATE.md`, `packages/core/src/`, `packages/cli/src/`, `scripts/docs/claims.json` under `specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega`.
- Deep-loop: `.skilled/skills/system-deep-loop/` (deep-loop, deep-research, deep-review, runtime, shared, benchmark) and `.skilled/commands/deep/`.
- resource-map.md was not present at init, so no map is cited.

## 17. Convergence Report
- Stop reason: maxIterationsReached (stopPolicy max-iterations)
- Total iterations: 10
- Questions answered: 5 / 5
- Remaining questions: none of the initial five; three open questions in §12
- Last 3 iteration summaries: 8 found the :auto producer-authored-verify gap and confirmed the P0 (ratio 0.50); 9 re-checked the P1s, all held, one raised (0.42); 10 consolidated 59 findings into 8 clusters (0.10)
- Convergence threshold: 0.05
- Divergence summary: no pivots; one re-angle (iteration 6) corrected two earlier findings
