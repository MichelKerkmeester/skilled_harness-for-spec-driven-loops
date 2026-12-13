---
title: Deep Research Dashboard
description: Auto-generated reducer view over the research packet.
---

# Deep Research Dashboard - Session Overview

Auto-generated from JSONL state log, iteration files, findings registry, and strategy state. Never manually edited.

<!-- ANCHOR:overview -->
## 1. OVERVIEW

Reducer-generated observability surface for the active research packet.

<!-- /ANCHOR:overview -->
<!-- ANCHOR:status -->
## 2. STATUS
- Topic: What can system-skilled-bots take from the Omega agent framework to improve the bots skill and each of its modes (create, run, schedule, status) and its runtime? Cover each part of Omega that bears on a file-defined headless bot system: the agent definition format (`omega.agent.json`) and authoring flow, runtime and execution model, tools and skills, integrations and adapters, the hub, triggers and scheduling, memory and state, sandboxing and permissions, human approval, observability, evals, benchmarks and self-improvement (`bench/`, `rsi/`), packaging and install, SDKs and docs. For each candidate, compare against what bots does today (cite the bots path), say whether the 020, 021 or 022 build plans already cover it, and whether the deep-loop track's Omega study (009) and its recs build (010) already found or build it, so bots can reuse rather than duplicate. Produce ranked, evidence-backed recommendations per bots mode, with effort, risk and a phased adoption order, and name what bots should NOT take and why.
- Started: 2026-12-13T07:13:50Z
- Status: COMPLETE
- Iteration: 10 of 10
- Session ID: 2026-12-13T07:13:50Z
- Parent Session: none
- Lifecycle Mode: new
- Generation: 1
- continuedFromRun: none
- stopReason: maxIterationsReached

<!-- /ANCHOR:status -->
<!-- ANCHOR:progress -->
## 3. PROGRESS

| # | Focus | Track | Ratio | Findings | Status |
|---|-------|-------|-------|----------|--------|
| 1 | Q1: Omega agent definition format and authoring flow vs bots BOT.md, checker and create mode | definition | 0.90 | 10 | complete |
| 2 | Q2: Omega's runtime and execution model (`packages/agent-harness`, `runtime-adapter.schema.json`, `packages/memory`, `skills/`, `tools/`, `integrations/`) compared with bots `runner.ts`, `dispatch.ts`, `run-context.ts` | runtime | 0.75 | 10 | complete |
| 3 | Q3: triggers and scheduling (`packages/agent-server/src/serve/crons.ts`), the hub, sandboxing (`agents/sandbox*.ts`, `write-guard.ts`) and human approval (`agents/approvals.ts`, `delegated-approval*`), against bots schedule and run modes | scheduling-approval-sandbox | 0.72 | 9 | complete |
| 4 | The Q3 remainder and the gateway inbox question: Omega `hub/README.md` (the entry gate) against bots create recipes and 020/007, then `packages/gateway/src/{send-retry,webhook-dlq,pairing,gate,session-key}.ts` against... | messaging-and-hub | 0.86 | 7 | complete |
| 5 | Q4: Omega observability (`core/otel-genai-*.ts`, `core/file-trace-sink.ts`), evals (`core/eval-repeats.ts`, `core/regression-packs.ts`), `bench/` and `rsi/` against the bots status mode, `status.ts`, `run-record.ts` and the bots `benchmark/`, with lesson promotion folded in | observability-evals | 0.69 | 8 | complete |
| 6 | Q5 together with the run-cost-budget inbox question: read 010/007 `run-cost-budget.ts` and Omega `core/spend-budget.ts:6-8,157,170` and `core/runs-attempt-budget.ts` against bots `BudgetRecord` and 022/003; then Omega... | cost-and-coverage | 0.86 | 7 | complete |
| 7 | The run injection taint question: what bots can see of the content a CLI executor reads (the stream file, injection-scan.ts, run-context.ts) against Omega core/run-injection-taint.ts and core/untrusted-tool-result-screen.ts | injection-taint | 0.79 | 7 | complete |
| 8 | The seatbelt question: can Omega core/sandbox-shell-confinement.ts wrap the bots cli-* executor children given seatbelt cannot nest, and does it belong in runtime/lib/deep-loop | security | 0.79 | 7 | complete |
| 9 | Check whether Q1 and Q2 can close against the iteration 1 and 2 evidence, then draft the ranked per-mode recommendations and the phased adoption order for synthesis. | - | 0.88 | 8 | complete |
| 10 | Verification and closing pass: re-check the load-bearing lines behind the ranked table, settle the stream-file cap and the 022/007 push idempotency, and finalize the ranked per-mode recommendations, phased order and do-not-take list. | - | 0.69 | 8 | complete |

- iterationsCompleted: 10
- keyFindings: 84
- openQuestions: 0
- resolvedQuestions: 11

<!-- /ANCHOR:progress -->
<!-- ANCHOR:questions -->
## 4. QUESTIONS
- Answered: 11/11
- [x] Q1: What do Omega's agent definition format (omega.agent.json, its schemas) and authoring flow offer that the bots BOT.md definition, its checker and the create mode lack?
- [x] Q2: What do Omega's runtime and execution model, tools and skills, integrations and adapters, and memory and state offer the bots run mode and runtime?
- [x] Q3: What do Omega's triggers and scheduling, hub, sandboxing and permissions, and human approval offer the bots schedule and run modes?
- [x] Q4: What do Omega's observability, evals, benchmarks (bench/) and self-improvement (rsi/) offer the bots status mode and bot self-improvement?
- [x] Q5: Which candidates do the 020, 021 and 022 build plans or the deep-loop Omega study (009) and recs build (010) already cover, what do Omega's packaging, install, SDKs and docs add, and what should bots NOT take and why?
- [x] Can macOS seatbelt confinement (Omega sandbox-shell-confinement.ts) wrap the bots cli-* executor children, given seatbelt cannot nest, and should it live in runtime/lib/deep-loop so deep-loop and bots share it?
- [x] Should bots port, adapt or only cite Omega's gateway modules (send retry, replay guard and dead-letter queue, pairing gate, per-user group sessions) for 021/001, 021/003, 021/012 and 020/012?
- [x] Can bots see content a CLI executor reads during a run, so Omega-style run injection taint is possible, or is tainting by request source the ceiling?
- [x] Should bots needs-you items gain a withdrawn state, a deny outcome and an approve-with-edits decision like Omega's ApprovalRecordV1, and should 022/009's nonce follow Omega's per-command call id?
- [x] Should bots promote a memory lesson after repeated sightings (Omega learning.ts) instead of skipping duplicate proposals as 020 rank 8 plans?
- [x] Can bots reuse the deep-loop 010/007 run-cost-budget.ts for a per-run spend cap, and should an unpriced model block or warn?

<!-- /ANCHOR:questions -->
<!-- ANCHOR:uncovered-questions -->
## Uncovered Questions
- Count: 0
- None

<!-- /ANCHOR:uncovered-questions -->
<!-- ANCHOR:trend -->
## 5. TREND
- newInfoRatio sparkline: █▆▃▃▂▄▆▅▂▂▅▆▅▄▄▅▆▇▄▁
- score sparkline: █▆▃▃▂▄▆▅▂▂▅▆▅▄▄▅▆▇▄▁
- Last 3 ratios: 0.79 -> 0.88 -> 0.69
- Stuck count: 0
- Guard violations: none recorded by the reducer pass
- convergenceScore: 0.69
- coverageBySources: {"code":97,"other":53}
- Advisory events: none

<!-- /ANCHOR:trend -->
<!-- ANCHOR:dead-ends -->
## 6. DEAD ENDS
- `product-boundary.json` (Finding 9): an open-core packaging fence, irrelevant to bots. (iteration 1)
- Copying Omega's warn-only unknown-field behaviour (Finding 2): bots' hard refusal is safer for unattended runs. (iteration 1)
- Per-tool reliability disposition (Finding 8): no per-tool seam in a CLI-executor bot. (iteration 1)
- The deep-loop 009/010 artifacts as a reuse source for the definition format: zero coverage (Finding 10). Candidate for "Exhausted Approaches" for Q1 only. (iteration 1)
- `harbor` and `vscode` integrations, judged irrelevant to headless bots from their names alone (inferred). (iteration 2)
- Automatic memory writes, because bots' confirm-each-fact rule is safer (Finding 6). (iteration 2)
- Omega's `skills/` content, which consists of framework-migration skills (Finding 7). (iteration 2)
- Porting harness internals (society, compaction, python sessions, defer-tools, provider retry), because they have no seam in CLI-executor bots (Finding 1). (iteration 2)
- The invocation-status vocabulary, because bots' exits already cover it (Finding 9). (iteration 2)
- A per-bot IANA time zone and Omega's DST rules (finding 2): launchd works in local wall-clock time, and 020/011 has already ruled DST out. (iteration 3)
- A per-command approval nonce (finding 6): bots has no tool-call seam. (iteration 3)
- An `edit` decision and an `onDeny` field on needs-you items (finding 5): bots' free-text answer and its fixed declined instruction already cover them. (iteration 3)
- Porting Omega's cron store, routes and scheduler loop (`packages/studio/src/runs/crons.ts`). They are a server API over a SQLite run store, and bots' schedules are launchd and systemd jobs rendered from BOT.md [INFERENCE: crons.ts:160 SQL insert vs plist-render.ts:418]. (iteration 3)
- Omega's stranger-initiated pairing flow, and the R15 recorded-demo compare (agent output is not deterministic). (iteration 4)
- Porting `sendWithRetry` as an in-process loop: bots' durable queue with `nextAttemptAt` already covers it and survives a drain exit. (iteration 4)
- Porting Omega's in-memory replay guard: bots' durable seen records are stronger. (iteration 4)
- Searching `runtime/lib` for a dry-run or stub-executor seam found nothing. Only the runner tests use stubs (`runtime/tests/runner*.vitest.ts`). (iteration 4)
- `rsi/` genome, population and fleet machinery: already eliminated by 009, and bots has one bot per definition. (iteration 5)
- Automatic lesson promotion after N sightings: memory writes stay operator-confirmed. (iteration 5)
- Omega's `bench/` harness itself (twenty external suites, Python wrapper, pinned datasets): bots has no model benchmark to run, only its playbook. Only the result-label rules transfer, and 010/011 owns them. (iteration 5)
- OpenTelemetry GenAI span export for bots now: no model-call seam in a CLI-executor bot (finding 5). (iteration 5)
- Porting `FileTraceSink`: parity with the run record and stream file. (iteration 5)
- Omega's package and SDK distribution (finding 6). (iteration 6)
- Reusing `run-cost-budget.ts` itself for a per-run cap: it is unbuilt, and it admits at iteration boundaries that a bot run does not have (finding 1). (iteration 6)
- The 726 worktree as a source of built 010/007 code: the phase is Draft. Candidate for Exhausted Approaches until 010/007 ships. (iteration 6)
- `run-context.ts` as a content-visibility seam: it holds exit codes, refusal causes and the bot context only [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/run-context.ts:38-110]. (iteration 7)
- Looking for taint reuse in the 009 study and 010 recs build: none exists. (iteration 7)
- Mid-run taint escalation of the child's tool calls: the child owns its tool loop (finding 2). (iteration 7)
- None new. (iteration 8)
- Porting Omega's default profile unchanged: it denies the agent CLIs' own credentials and home writes (finding 4). (iteration 8)
- Wrapping cli-codex, cli-cursor or cli-deepseek-harness: expected to fail through nesting (finding 2). (iteration 8)
- `integrations/acp` for bots executors: definitively eliminated by the README's direction (F5). (iteration 9)
- An evidence-ref file for first-run setup: live re-check is stronger (F1). (iteration 9)
- Functional-interrupt multi-answer resume: one question per parked run fits a CLI child (F4). (iteration 9)
- Omega `tools/` (release tooling for Omega's own repo, inferred). (iteration 9)
- Omega `tools/` release tooling (F6). (iteration 9)
- Omega ACP as a bots executor kind: it is server-side, so Omega acts as the agent (F5). (iteration 9)
- Porting durable-task step journaling and compensation: the bots drain's orphan handling is at parity, and bots has no rollback refs (F3). (iteration 9)
- A separate idempotency layer for the push and PR step: 022/007 already lists before it creates and refuses a forced push (F2). (iteration 10)
- None new. The `stdout.log` cap search is closed (F1). (iteration 10)
- Re-checking the seatbelt nesting from files: nesting needs a live probe, which is outside a read-only iteration. (iteration 10)

<!-- /ANCHOR:dead-ends -->
<!-- ANCHOR:divergent-pivots -->
## 6A. DIVERGENT PIVOTS
- Completed pivots: 0
- Failed pivots: 0
- Audited overrides: 0
- Saturated: none yet
- Pivot lineage: none yet
- Remaining frontier: none recorded

<!-- /ANCHOR:divergent-pivots -->
<!-- ANCHOR:next-focus -->
## 7. NEXT FOCUS
[All tracked questions are resolved]

<!-- /ANCHOR:next-focus -->
<!-- ANCHOR:active-risks -->
## 8. ACTIVE RISKS
- None active beyond normal research uncertainty.

<!-- /ANCHOR:active-risks -->
<!-- ANCHOR:blocked-stops -->
## 9. BLOCKED STOPS
No blocked-stop events recorded.

<!-- /ANCHOR:blocked-stops -->
<!-- ANCHOR:graph-convergence -->
## 10. GRAPH CONVERGENCE
- graphConvergenceScore: 0.00
- graphDecision: [Not recorded]
- graphBlockers: none recorded

<!-- /ANCHOR:graph-convergence -->
