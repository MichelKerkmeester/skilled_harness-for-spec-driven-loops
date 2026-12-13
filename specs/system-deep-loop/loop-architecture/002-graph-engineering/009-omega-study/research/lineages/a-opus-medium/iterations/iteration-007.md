# Iteration 7: Automation, framework integration and operator UX

## Focus
The remaining parts of key question 5: automation, integration with the rest of the framework, and operator UX. Compared omega's CLI steering and /why surfaces, spend budget and generated doc claims with deep-loop's status, sentinels, steer channel, bots integration, fan-out cost reporting and documentation drift check.

## Actions Taken
1. Listed omega packages/cli/src and read chat-steering.ts and chat-why-command.ts headers.
2. Read omega spend-budget.ts header and grepped fanout-run.cjs for cost handling.
3. Read run-now-sentinel.cjs and status.cjs headers, the research YAML wait-checkpoint fields, and grepped system-skilled-bots for deep-loop references.
4. Read omega scripts/docs/claims.json and deep-loop check-documentation-drift.cjs header; grepped dispatch code for tool deny-lists.

## Findings
1. [P2] Spend is summed after the run, not capped during it. Omega estimates and accrues spend and refuses the next model call once a run's USD cap would be crossed, fail-closed [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/spend-budget.ts:4]. Deep-loop's fan-out guards are abstract cost units checked before the run [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:2448] [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:2533], and real provider USD is only summarized at the end [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:6499]. Change: an optional `maxCostUsd` in the research and review config, checked at each iteration boundary against the executor-reported cost, stopping with a `reasonDetail` of budget exhaustion under the existing frozen stopReason set. Benefit: an overnight fan-out cannot overrun a money budget by more than one iteration. Cost and risk: medium; CLI executors report cost differently, so an executor with no report keeps today's behaviour and says so.
2. [P2] Interactive tools are suppressed by prose, not by the spawn. Omega's headless policy removes interactive confirmation and planning tools from the model-visible schemas of a non-interactive run [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/pid-budget-controller.ts:7]. Deep-loop's fan-out lineage prompt tells the executor never to end a turn with a question, and a grep of fanout-run.cjs and dispatch-iteration.cjs finds no tool deny-list. Change: when spawning a CLI that supports a deny-list (for example Claude Code's disallowed-tools flag), fan-out disables the question tool for lineages. Benefit: a mechanical guard behind the prose rule; the behavior benchmark's question-halt scenarios measure the failure it prevents [SOURCE: .skilled/skills/system-deep-loop/deep-research/behavior-benchmark/behavior-benchmark.md:31]. Cost and risk: low; per-CLI flag mapping.
3. [P2] Counts in docs are not bound to their source. Omega keeps a generated claims registry where each doc number names its source, and pages state it as `<!-- n: key -->value<!-- /n -->` checked by a docs gate [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/scripts/docs/claims.json:2]. Deep-loop's drift checker covers sample paths [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs:4], while its docs state counts such as the eight-value stopReason set [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs:10]. Change: a small claims registry for the hub's countable facts (stop reasons, modes, scenario counts) checked by check-documentation-drift.cjs. Benefit: removes a common drift class. Cost and risk: low. Note: at this omega commit the README tags 33 vendors [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/README.md:80] while claims.json says 34 [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/scripts/docs/claims.json:10], so the mechanism only helps when its gate runs on every edit.
4. [Parity] Operator steering. Omega folds a barge-in into the next turn as a course correction over preserved partial work [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/cli/src/chat-steering.ts:1]. Deep-loop offers a lead's steer.md channel for fan-out lineages, an inbox.jsonl question injection surface with conflict events [SOURCE: .skilled/skills/system-deep-loop/deep-research/assets/deep-research-strategy.md:31], and pause and run-now sentinels [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/run-now-sentinel.cjs:5]. File channels fit detached runs better than a chat barge-in. No change.
5. [Parity] Explaining a stop. Omega's /why ranks what caused an output and proposes a rollback without applying it [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/cli/src/chat-why-command.ts:4]. Deep-loop's stop decision carries signals, gates, blockedBy and a reasonDetail [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs:7], and each finding carries its sources. No change; per-claim causal attribution has no consumer in a research packet.
6. [Parity] Scheduled and resumable automation. Omega submits goals to durable storage drained by workers [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/README.md:206]. Deep-loop keeps wait checkpoints (nextRunAt, remainingDelayMs) in the run config [SOURCE: .skilled/commands/deep/assets/deep-research.yaml:1022] and system-skilled-bots documents running deep-loop work on schedules [SOURCE: .skilled/skills/system-skilled-bots/feature-catalog/runs/run-control-and-recovery.md:1]. No change.

## Questions Answered
- How do omega's multi-agent orchestration, fan-out, automation, framework integration and operator UX compare, and where is deep-loop already at parity or ahead?

## Questions Remaining
None of the five initial questions; remaining iterations widen coverage (omega skills/, hub, schemas; deep-loop review-specific logic) and stress-test earlier findings.

## Ruled Out
- Porting omega's TUI chat surfaces: deep-loop runs are packet-based and mostly detached.

## Dead Ends
None.

## Edge Cases
- Ambiguous input: none.
- Contradictory evidence: omega's own README and claims registry disagree on the vendor count (33 vs 34); recorded as evidence about the mechanism, not about deep-loop.
- Missing dependencies: none.
- Partial success: the bots integration was confirmed by file references only, not by reading the run-control doc in full.

## Sources Consulted
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/cli/src/chat-steering.ts:1
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/cli/src/chat-why-command.ts:1
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/spend-budget.ts:1
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/scripts/docs/claims.json:1
- .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:2448
- .skilled/skills/system-deep-loop/runtime/scripts/run-now-sentinel.cjs:1
- .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs:1

## Assessment
- New information ratio: 0.52
- Questions addressed: key question 5
- Questions answered: key question 5

## Reflection
- What worked and why: checking for an existing deep-loop mechanism before writing each finding kept parity notes honest.
- What did not work and why: omega's CLI folder has over 1,400 files and most concern its chat product, so only steering and /why were relevant.
- What I would do differently: spend the remaining iterations on review-mode specifics and on adversarially re-checking the P0 and P1 findings.

## Recommended Next Focus
Deep-review specifics: omega's code-review and audit surfaces (packages/core judge and contract verifiers, skills/ folder) against deep-review dimensions, severity rules and search-debt obligations; then re-check the P0 and P1 findings against current code.
