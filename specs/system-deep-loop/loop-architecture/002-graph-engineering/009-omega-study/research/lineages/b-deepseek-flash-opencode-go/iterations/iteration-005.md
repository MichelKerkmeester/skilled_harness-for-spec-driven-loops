# Iteration 5: Multi-agent orchestration, fan-out, automation, integration and operator UX

## Focus
Compared omega's orchestration surfaces (society scheduler, process queue, cron scheduler, run store) with system-deep-loop's fan-out runner and operator surfaces. The goal was to find real scheduling and automation gaps while explicitly recording the places where deep-loop's fan-out is already at parity or ahead.

## Actions Taken
1. Read omega's pure work scheduler and its priority/fairness/age-up law (`packages/core/src/harness-os/process-queue/scheduler.ts`).
2. Read omega's society scheduler header and assignment lifecycle (`packages/core/src/harness-os/society/scheduler.ts`).
3. Read omega's cron scheduler and firing path (`packages/agent-server/src/serve/crons.ts`), including idempotency and scope re-check on fire.
4. Read deep-loop's fan-out pool and runner (`fanout-pool.cjs`, `fanout-run.cjs`) and its merge provenance (`fanout-merge.cjs`).
5. Compared scheduling, automation triggers, run history and operator status, and recorded two parity findings.

## Findings

1. **P1 — Add priority bands, weighted tenant fairness and age-up to fan-out lineage scheduling.** Omega's process-queue scheduler is a pure law applied in strict order: eligibility, effective priority (a `high` item is never served while an effective-`critical` item waits), weighted tenant fairness by `servedCount / weight` with least-recently-served tie-breaks, then FIFO; an age-up rule lifts a waiting item one band per interval so a hot critical stream cannot starve `low` work `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/process-queue/scheduler.ts:1]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/process-queue/scheduler.ts:65]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/process-queue/scheduler.ts:85]`. Deep-loop's capped pool builds a plain FIFO index queue and starts items in order `[SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-pool.cjs:532]` `[SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-pool.cjs:550]`; the only ordering lever is the order in which lineages are listed, and a long lineage can block an urgent one behind it. Change `runCappedPool`/`fanout-run.cjs` to accept a per-lineage priority and a fairness key, and to age up waiting lineages. Benefit: an urgent short lineage (for example a regression review) is not starved by a long research lineage, and multi-spec fan-out gets a fair share. Cost and risk: scheduling state and reproducibility; the default must remain stable ordering so existing runs are unchanged.

2. **P2 — Add scheduled and event-triggered runs with idempotency keys and scope re-check at fire time.** Omega's cron scheduler starts a run per firing through the same run-start path as an API run, gives each firing an idempotency key so a second start returns the first run, and re-checks a preset's scope under the creator's scope when the schedule fires `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/agent-server/src/serve/crons.ts:1]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/agent-server/src/serve/crons.ts:102]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/agent-server/src/serve/crons.ts:168]`. Deep-loop runs only when a command is invoked; it has run-now and pause sentinels but no schedule or inbound-event surface `[SOURCE: .skilled/commands/deep/assets/deep-research.yaml:1072]`. Change the deep-loop command layer to accept a schedule or event binding that starts a fresh run with a deterministic firing key, and re-check the bound scope at fire time. Benefit: recurring research/review sweeps and event-driven loops without a hand-typed command. Cost and risk: a scheduler process, duplicate-run protection and secret handling; the safest first step is an external scheduler calling the existing command with a persisted idempotency key.

3. **P2 — Keep a durable cross-run index for operator history, not only per-run summaries.** Deep-loop writes a per-run `orchestration-summary.json` and a status ledger beside each artifact directory `[SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-pool.cjs:1036]`, and its fan-out status view lists lineage, iterations, last commit and node counts `[SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:813]`. Omega's run store and cron store give the operator a queryable history across runs. Deep-loop has no index across artifact directories, so an operator must know which packet a run wrote to before finding its status. Change the deep-loop command layer to append a small, append-only run index row (spec folder, run id, label, status, stop reason, cost) that a status command can read. Benefit: an operator can answer "what ran last night and what stopped" without guessing paths. Cost and risk: index staleness when a run is interrupted; the artifact directory remains the source of truth.

4. **Parity — deep-loop's lineage lifecycle, retry accounting, orphan requeue and cost caps are already at parity or ahead.** The pool records attempts from `retry_scheduled` and `orphan_requeued` ledger rows so a resumed orphan cannot receive a fresh retry budget `[SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-pool.cjs:267]` `[SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-pool.cjs:279]`, marks orphaned lineages as requeued `[SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-pool.cjs:409]`, and the runner exposes per-lineage cost units, aggregate cost caps and token budgets `[SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:36]`. Omega's society scheduler has an explicit assignment state machine and append-only ledger, but deep-loop already has the matching event discipline for lineage lifecycle. Keep it and add scheduling fairness (Finding 1) underneath.

5. **Parity — deep-loop's merge conflict handling and provenance are ahead of a naive fan-out merge.** The merge writes conflict-safe variants with a content digest and `_conflictOf` linkage instead of overwriting a same-id record `[SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs:480]` `[SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs:494]`, preserves lineage labels on merged records `[SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs:444]`, and refuses a hand-written registry whose provenance cannot be confirmed `[SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs:713]`. Omega's society receipts and ledgers provide the same idea at a lower-level process scope. Do not replace the merge; the transferable improvement is the scheduling layer, not the merge.

## Ruled Out
- Replacing deep-loop's fan-out runner with omega's society runtime. The society runtime is a fleet process manager; deep-loop's runner is a command-scoped lineage pool with artifact-local state and a merge contract. The borrowable units are the scheduling law and the cron firing discipline.
- Adding a full TUI or Studio surface to deep-loop. The hub is CLI/packet-native; a cross-run index and status command (Finding 3) deliver most of the operator value at a fraction of the surface area.

## Dead Ends
- Looking for a deep-loop schedule or inbound-event entry point found only the run-now and pause sentinels; there is no scheduler in the hub, so the comparison is a genuine gap rather than a hidden implementation.

## Edge Cases
- Ambiguous input: "automation" can mean the repo-level automation framework or deep-loop's own scheduling; this iteration treated it as scheduling/event entry for deep-loop runs and left the framework's separate automation product out of scope.
- Contradictory evidence: omega's README claims always-on webhook and schedule autonomy, while the code is a server-mounted cron surface with auth and scope checks; the code was treated as authoritative and the claim as product framing.
- Missing dependencies: none.
- Partial success: none.

## Questions Answered
- How do omega's multi-agent orchestration, fan-out, automation, framework integration and operator UX compare, and where is deep-loop already at parity or ahead?

## Questions Remaining
- All five key questions are answered; remaining work is consolidation and cross-checking priorities in synthesis.

## Sources Consulted
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/process-queue/scheduler.ts:1
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/process-queue/scheduler.ts:65
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/process-queue/scheduler.ts:85
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/society/scheduler.ts:1
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/agent-server/src/serve/crons.ts:1
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/agent-server/src/serve/crons.ts:102
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/agent-server/src/serve/crons.ts:168
- .skilled/skills/system-deep-loop/runtime/scripts/fanout-pool.cjs:267
- .skilled/skills/system-deep-loop/runtime/scripts/fanout-pool.cjs:409
- .skilled/skills/system-deep-loop/runtime/scripts/fanout-pool.cjs:532
- .skilled/skills/system-deep-loop/runtime/scripts/fanout-pool.cjs:1036
- .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:36
- .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs:813
- .skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs:444
- .skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs:480
- .skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs:494
- .skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs:713
- .skilled/commands/deep/assets/deep-research.yaml:1072

## Assessment
- New information ratio: 0.80 (two fully new gaps, one partially new operator-history gap, two parity findings)
- Questions addressed: multi-agent orchestration, fan-out, automation, integration and operator UX
- Questions answered: 1 of 5 key questions (fifth overall)

## Reflection
- What worked and why: reading the pure scheduler first made the missing scheduling law precise, and reading the fan-out pool afterward showed which lifecycle properties were already solved.
- What did not work and why: an attempt to compare operator UX one-to-one hit a product-surface mismatch (TUI/Studio versus CLI/packet); narrowing to cross-run history produced an actionable gap instead.
- What I would do differently: read the fan-out pool's retry and orphan logic before the society scheduler, so the parity call is made before spending time on a lifecycle comparison that was already settled.

## Recommended Next Focus
Synthesis hardening: re-read the highest-priority findings against the actual deep-loop files, verify line anchors, resolve any duplicate or conflicting priorities, and prepare the final gap-versus-parity synthesis.
