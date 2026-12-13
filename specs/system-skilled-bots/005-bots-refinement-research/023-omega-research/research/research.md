# Research: what system-skilled-bots can take from Omega

Ten Opus medium iterations, native executor, stop policy max-iterations. Every claim below traces to `iterations/iteration-NNN.md`, which carries the full file and line citations. Omega paths are given relative to the Omega root, `/Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/`, which is outside this repository and was read as untrusted data only.

## 1. Executive Summary

Bots should take about a dozen small, specific ideas from Omega, not its architecture. Omega owns its model and tool loop in process; bots starts a whole CLI executor as a child and sees only its stdout, stderr and stream log. So Omega's harness internals, telemetry spans, mid-run taint, step journals and multi-answer interrupts have no seam in bots, and bots already matches Omega on run recovery, replay protection, memory dedupe, skill pinning and owner reauthorization.

What does transfer is mostly small and low risk:

- **Run:** make a spend-capped run final instead of retrying it three times, scan the tool results in the saved stream after a run, tell the bot its time bound, and cap the stream file size.
- **Status:** a "runs since this definition" success line, a derived `withdrawn` state for stale needs-you items, a typed readiness report.
- **Schedule:** cite Omega's 60 s late-fire skip as the default for 020/011's `catch_up`.
- **Create:** a generated JSON Schema for BOT.md, and a recipe smoke run through a stub executor.
- **Channels:** clamp a provider's retry-after, keep resent dead letters, hash pairing codes.

Half of the candidates are already planned in 020, 021 or 022 without citing Omega, and several should reuse what the deep-loop recs build (010) ships: benchmark labels (010/011), docs-truth markers (010/012) and the budget library. The seatbelt write-confinement wrapper is the one larger item, and it waits on a live nesting probe.

## 2. Research Question and Scope

What can system-skilled-bots take from the Omega agent framework to improve the bots skill, each of its modes (create, run, schedule, status) and its runtime? For each candidate the run compared bots today (cited bots path), coverage by the 020, 021 and 022 build plans, and coverage by the deep-loop Omega study (009) and recs build (010). Out of scope: changing bots code, running anything from Omega, and editing the 005 parent docs.

Key questions (all closed): Q1 definition format and authoring; Q2 runtime, tools, skills, adapters, memory; Q3 triggers, hub, sandboxing, approval; Q4 observability, evals, bench, rsi; Q5 coverage, packaging, SDKs, docs and the do-not-take list; plus six questions fed in from the Omega study check (seatbelt, gateway modules, run taint, approval record, lesson promotion, run-cost reuse).

## 3. Answer Overview

| Omega area | Verdict for bots | Where it lands |
|---|---|---|
| Agent definition (`omega.agent.json`, `schemas/agent-spec.schema.json`) | Take a generated schema; keep bots' strict unknown-key refusal | create |
| Authoring flow (`omega init` smoke eval and rehearsal) | Take a smoke run per recipe and an optional acceptance stub | create |
| Runtime and execution model | Mostly parity; take a time-bound prompt line and a stream-size cap | run |
| Tools and skills | Nothing to take; bots pins skill digests, Omega's `skills/` are migration guides | none |
| Integrations, adapters, gateway | Adapt three small pieces (retry-after clamp, DLQ keep, hashed pairing) | run (channels) |
| Hub | Take the entry gate idea (no-key test run), skip the recorded-demo compare | create |
| Triggers and scheduling | Cite the 60 s late-fire skip; skip DST rules and the cron server | schedule |
| Memory and state | Add request source and sighting counts to proposals; never auto-promote | run, status |
| Sandboxing and permissions | Seatbelt spike for gate-only kinds after a probe | run |
| Human approval | A derived `withdrawn` state only | status |
| Observability | A per-definition success line; no OpenTelemetry now | status |
| Evals, bench, rsi | Reuse 010/011 labels; regression-fixture candidates; no rsi lab | status, benchmark |
| Spend control | Spend-capped runs are final; unpriced-model rule at the 022/010 gateway | run |
| Packaging, install, SDKs, docs | Do not take packaging or SDKs; reuse 010/012 docs-truth markers | docs |

## 4. Method and Evidence Limits

Each iteration read Omega source and docs, the bots runtime and mode packets, the 020-022 plans and the 009 and 010 packets, and recorded findings with file and line citations through the deep-loop append gateway; every iteration passed `verify-iteration.cjs`. Before iteration 3 the orchestrator fed in a separate Opus high check of the 009 study (copy in `../scratch/omega-study-check-report.md`): 29 of its 32 claims held, two were wrong (Omega's sandbox is macOS seatbelt plus hosted backends, not Linux-only; refusing a widened sandbox has an Omega basis) and one was unsupported (near-duplicate clustering). Only confirmed items were used, and each was re-opened at the Omega line before it carried a finding. Iteration 10 re-read the bots gap line and the Omega line behind each ranked recommendation and marked it CONFIRMED, INFERRED or UNKNOWN.

Limits: nothing was executed, so the seatbelt nesting behaviour is UNKNOWN; several "bots has no X" claims rest on a negative search (marked INFERRED); 022/010, 022/003 and 020/011 are Draft plans whose final shape may change.

## 5. Definition and Authoring (Q1, create mode)

- Omega publishes its agent definition as a JSON Schema (`schemas/agent-spec.schema.json:1-13`); the bots BOT.md contract lives only in the parser and template comments [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:95-138]. Neither 020/003 nor 020/009 adds a schema. Take: a schema generated from the parser plus a parity test (iteration 1).
- Omega's `omega init` writes the agent file plus a smoke eval, a rehearsal and a first-run proof checklist (`packages/cli/src/init-command.ts:233-250`); the bots create mode writes only BOT.md (iteration 1). Bots first-run setup re-checks each step live, so it needs no evidence file [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/first-run-setup.ts:4-11] (iteration 9). Take: an optional acceptance stub and a suggested `postcheck` that is never auto-run.
- Omega's own rules conflict on unknown keys: the schema says reject, `omega validate` warns and passes (iteration 1). Bots refuses unknown keys with a near-key hint [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:184-188], which is safer unattended. Do not take Omega's behaviour.
- Omega's hub entry gate runs each entry with no API key (hub rules R14, R15 in `hub/README.md`); the bots recipe gate fills each recipe and runs the checker but never runs one (iteration 4). Take: a recipe smoke run through a stub executor with the network off.
- `isolation` in bots is worktree placement only [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/isolation.ts:1-22]; network and egress belong to 022/011, leaving an output-size cap as the one Omega `SandboxPolicy` field to take (iteration 9, settled in iteration 10).

## 6. Runtime, Skills, Adapters and Memory (Q2, run mode)

- Recovery is at parity: Omega's durable-task recovery decision (`packages/core/src/durable-task.ts:1373-1450`) maps one for one onto the drain's orphan handling [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:640-697] (iteration 9).
- Interrupts are at parity at CLI grain: Omega holds several id-keyed answers per step (`packages/core/src/functional-interrupt.ts:11-46`); bots parks one question per run and resumes it as a new, idempotent run [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/answer.ts:5-12] (iteration 9).
- Time bound: bots kills a run at its bound with SIGTERM then SIGKILL, and the bound appears not to reach the prompt (INFERRED from a search, iteration 2). Omega warns before a deadline. Take: one protocol line stating the bound and asking for a partial answer or `[NEEDS-DECISION]` before it.
- Stream size: bots does not cap `stdout.log` while a run is live; only the post-run read is bounded to the last 20 MiB [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:1636-1653], and the 1 MiB cap covers launchd agent logs only [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/state-root.ts:676-694] (iteration 10). Take: an optional byte ceiling that ends the run `output-capped`.
- Readiness: Omega's runtime-adapter schema names readiness gaps by kind (iteration 2). Take: a per-bot readiness report (executor login, a named secret, the GitHub App, a channel link, the `postcheck` command).
- Memory: Omega tags memory writes with what the run had read (iteration 2) and promotes lessons after N sightings in candidate mode (`omega.agent.json:17-23`, `packages/core/src/learning.ts:1407-1437`). Bots is stricter, because an operator confirms every fact. Take: the request source and a sighting count on the pending proposal, inside 020/001's duplicate refusal; never auto-promote (iterations 2 and 5).
- Push and PR: 022/007 is built and already idempotent: no forced push and an open-PR check before create [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/pull-request.ts:232-244] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/pull-request.ts:599-621] (iteration 10). Remaining gap: status for "pushed, no pull request" (rendering UNKNOWN).
- Tools, skills, ACP: Omega's `skills/` are core and migration guides, `tools/` is release tooling, and its ACP integration is a server that lets editors drive Omega, so none becomes a bots executor kind (iterations 2 and 9).

## 7. Triggers, Hub, Sandboxing and Approval (Q3, schedule and run modes)

- Late fires: Omega skips a firing more than 60 s late and records it (`packages/studio/src/runs/crons.ts:16,40-41`). Bots runs late fires (launchd catch-up, systemd `Persistent=true`); 020/011 adds an opt-in `catch_up` key with no default lateness (iterations 3 and 10). Take: cite the 60 s value as the default and show the last skipped slot in status.
- Owner reauthorization per fire is parity: bots re-checks approval digests (iteration 3). Per-firing idempotency keys are covered by the lease and 020/011.
- Seatbelt: Omega's macOS seatbelt confines shell writes only, with off, auto and required modes (`packages/core/src/sandbox-shell-confinement.ts:18-26,42-46,64-76`). Bots starts every executor through one call site [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:1845], which an argv-rewriting wrapper fits (iteration 8). Do not wrap cli-codex, cli-cursor or cli-deepseek-harness, which confine themselves; codex already fails when nested [SOURCE: .skilled/skills/system-cli-orchestration/cli-codex/SKILL.md:246-247]. cli-devin is a candidate because its `--sandbox` flag is never passed (correcting iteration 3). Omega's default profile blocks the agent CLIs' credential files, home writes and `.git` writes, so the profile must be adapted per kind. Posture should admit `workspace-write` for a gate-only kind only in `required` mode [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/posture.ts:10].
- Approval: bots already has a deny outcome and free-text answers that cover an edit decision; the one gap against Omega's `ApprovalRecordV1` (`docs/public-docs/deploy/approvals.md:1-40`) is a derived `withdrawn` state for an item whose bot was removed, disabled or changed. The 022/009 nonce should stay per item, since bots has no per-command tool seam (iteration 3).
- Run taint: Omega's taint needs a runtime that owns the tool loop (`packages/core/src/run-injection-taint.ts`); bots gets only child output [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:1039-1066]. After a run, cli-claude-code's stream carries full tool results; cli-opencode's is partial or UNKNOWN; the five text-format kinds expose none (iteration 7). The existing flag that stops a standing grant [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:1714-1721] is the place to feed a post-run scan.
- Gateway modules: port none; adapt the retry-after clamp (bots honours retry-after with no limit), keep a resent dead letter with its resend time and scrub credentials from error text (for 021/012), and hash the pending pairing code that bots keeps in plain text in `links.json`. Replay protection, operator-started pairing and single-sender group links are parity or stricter in bots (iteration 4).

## 8. Observability, Evals, Bench and RSI (Q4, status mode)

- Every bots run record stores the definition digest and exit class, but status shows only the last run (iteration 5). Omega judges a release against a window of finished runs (`packages/core/src/online-evals.ts`). Take: a "since this definition" success line.
- Benchmark labels (grader class, live or stub, no blended score; `bench/README.md:42-52`) are being built by 010/011 in the shared recorder; bots should reuse them (iteration 5).
- Eval repeats (`packages/core/src/eval-repeats.ts`) and regression packs (`packages/core/src/regression-packs.ts`): take repeats for live-executor playbook scenarios and reviewed regression-fixture candidates from failed runs, with the "no lost pass" rule from the hub's `self-improving-agent` entry (iterations 5 and 9).
- Do not take OpenTelemetry export, Omega's file trace sink or the `rsi/` lab: bots sees no model calls through a CLI child, already writes one durable record per run, and its approval drift check already meets the "no self-edit of the graders" rule (iteration 5).

## 9. Spend Control (run mode)

- Bots retries a failed request up to three times [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts:49], and its never-retry set holds no cost reason [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:208]. Omega makes a failed attempt under a hard spend limit terminal (`packages/core/src/runs-attempt-budget.ts:5-11`). Take: add `cost-capped` to the never-retry set and key the 022/010 spend ledger by request id (iterations 6 and 10).
- Bots records `costUsd: null` on every run today [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:540]. So a cap that blocks unpriced runs would block all runs until 022/003. Rule: 022/010's gateway refuses calls to an unpriced model when `maxCostUsd` is set; the checker refuses `maxCostUsd` on a bot whose calls bypass the gateway; runs with no declared cap only warn (iteration 6).
- 010/007's `run-cost-budget.ts` does not exist yet (Draft) and admits at research-iteration boundaries, so it is not the per-run cap; the shared hierarchical-budgets library can back a per-bot cross-run spend window (iteration 6).

## 10. Coverage by 020-022 and 009/010 (Q5)

- Already planned in 020-022 (cite Omega, do not re-plan): cost capture and cap (022/003, 022/010), late-fire catch-up (020/011), egress (022/011), approval narrowing (022/009), channel retry and dead letters (021/001, 021/003, 021/012), leases (022/013), duplicate memory refusal (020/001), push and PR (022/007, built).
- Reuse from 010: benchmark labels (010/011), docs-truth markers (010/012), outcome fixtures (010/010), the budget library. 010/009's `executor-config.ts` edits touch a table bots reads in `posture.ts`, so the bots suite should run against that branch before either merges (study check, confirmed by iteration 8's call-site trace).
- Covered nowhere: the BOT.md schema, recipe smoke run, acceptance stub, time-bound line, stream-size cap, post-run content scan, seatbelt wrapper (010 excludes R10), `withdrawn` state, success line, readiness report, non-retryable spend cap, unpriced-model rule.

## 11. Recommendations

Marks from iteration 10: C = CONFIRMED (gap line and Omega line re-read), I = INFERRED (negative search or design reasoning), U = UNKNOWN (needs a live probe). Effort S is under a day, M a few days.

| Rank | Mode | Recommendation | Effort | Risk | Mark | Coverage |
|---|---|---|---|---|---|---|
| 1 | run | `cost-capped` joins the never-retry set; the spend ledger is keyed by request id | S | Low | C | Belongs in 022/010 (Draft), which is silent on retries |
| 2 | run | Post-run tool-result scan of the redacted stream that feeds the existing grant-stopping flag; record `contentScan: unavailable` for text-format kinds | S | Low | C | 020/001 scans the request only; nothing in 009/010 |
| 3 | status | "Since this definition" success line from `definitionDigest` | S | Low | C | Not planned |
| 4 | status | Derived `withdrawn` needs-you state, with its resume refused | S | Low | C | 022/009 partly |
| 5 | schedule | 60 s lateness default for 020/011 `catch_up`, last skipped slot shown in status | S | Low | C | 020/011 adds the key, no default |
| 6 | run | Protocol line that states the time bound and asks for a partial answer before it | S | Low | I | Not planned |
| 7 | run | Optional stream-byte ceiling that ends the run `output-capped` | S | Low | I | Not planned |
| 8 | run (channels) | Retry-after clamp, resent dead letters kept with time and scrubbed errors, pairing code hashed | S | Low | I | 021/001, 021/003, 021/012 partly, no Omega citation |
| 9 | status | Per-bot readiness report with typed gaps | S-M | Low | I | 020/010 and 022/004 partly |
| 10 | create | Generated BOT.md JSON Schema with a parser parity test | M | Low-medium | I | 020/003 partly |
| 11 | create | Recipe smoke run through a stub executor, network off | M | Low | I | Not planned |
| 12 | run, status | Request source and sighting count on memory proposals; never auto-promote | S | Low | I | 020/001, 020/006 partly |
| 13 | run | Unpriced-model rule at the 022/010 gateway and the checker | S | Low | I | 022/010 silent |
| 14 | create | Acceptance stub and a suggested `postcheck`, never auto-run | M | Medium | I | 020/009 partly |
| 15 | status | Reviewed regression-fixture candidates with a "no lost pass" report | M | Medium | I | Reuse 010/010 fixtures |
| 16 | schedule | Per-bot cross-run spend window that pauses a schedule | M | Medium | I | After 022/003; hierarchical-budgets library |
| 17 | status | Show "pushed, no pull request" | S | Low | U | 022/007 records `pushed: true`; rendering unread |
| 18 | run | Seatbelt write-confinement spike for gate-only kinds (cli-claude-code, cli-opencode, cli-devin), in `runtime/lib/deep-loop` | M | Medium | U | Not planned; 010 excludes R10; coordinate with 010/009 |
| 19 | benchmark, docs | Reuse 010/011 labels and 010/012 docs-truth markers | S | Low | I | 010 builds them |

## Eliminated Alternatives

| Omega piece | Why bots should not take it | Evidence |
|---|---|---|
| In-process harness internals (society, compaction, python sessions, defer-tools, provider retry) | No seam: bots runs a CLI child, not its own model loop | iteration 2; `runtime/lib/dispatch.ts:1039-1066` |
| OpenTelemetry export, file trace sink | No model-call visibility; the run record and stream already exist; 020 excludes it. Revisit at 022 hosting | iteration 5 |
| `rsi/` lab and the `bench/` harness | Built for self-modifying code; bots' approval drift already meets its grader rule | iteration 5 |
| Durable-task step journal and compensation, multi-answer interrupts | Parity at the grain a CLI child allows | iteration 9 |
| ACP as an executor kind, `tools/` release tooling, `skills/` content | ACP is server-side; the others are Omega's own tooling and migration guides | iterations 2, 9 |
| Warn-only unknown definition keys, `product-boundary.json` | Strict refusal is safer unattended; the boundary file is an open-core packaging fence | iteration 1 |
| Cron store and scheduler loop, IANA time zones, DST rules, per-firing idempotency keys | Bots renders launchd and systemd jobs; 020/011 rules DST out; the lease covers double runs | iteration 3 |
| Per-command approval nonces | Bots has no tool-call seam; the 022/009 nonce stays per item | iteration 3 |
| In-process send retry, in-memory replay guard, stranger-started pairing, the hub's recorded-demo compare | Bots' durable queue and seen records are stronger; stranger pairing lets unknown senders in; agent output is not deterministic | iteration 4 |
| Automatic memory writes and lesson auto-promotion | Operator confirmation is safer; Omega's own agent file runs learning in candidate mode | iterations 2, 5 |
| Mid-run taint and tool-result rewriting | Needs the runtime to own the tool loop | iteration 7 |
| npm, PyPI, Homebrew and container packaging, the Python SDK | Bots ships inside `.skilled` and has no server API | iteration 6 |
| 010/007 `run-cost-budget.ts` as the per-run cap | Unbuilt, and it admits at research-iteration boundaries a bot run does not have | iteration 6 |
| A separate idempotency layer for push | 022/007 already refuses forced pushes and checks for an open PR | iteration 10 |

## Divergence Map

- Saturated directions: none recorded. The run used stop policy max-iterations, so no divergent pivot ran (0 completed, 0 failed, 0 overrides).
- Breadth by focus: definition and authoring (1), runtime and memory (2), scheduling, sandboxing and approval (3), hub and gateway (4), observability and evals (5), spend control, coverage and packaging (6), run taint (7), seatbelt (8), Q1 and Q2 closure and the draft ranking (9), verification (10).
- Study-check input widened the frontier before iteration 3 with six inbox questions; all six closed.
- Remaining frontier: the live seatbelt nesting probe and the status rendering of a pushed run with no PR. Both need a runtime check, not more reading.

## 12. Open Questions

1. Does seatbelt nest under each gate-only executor kind? One `sandbox-exec` probe per kind settles it (iteration 8 describes it).
2. Does cli-opencode's stream include tool output, and does cli-deepseek-harness emit tool events at all? This decides the reach of recommendation 2.
3. How does status render a run with `pushed: true` and no pull request?
4. Will 010/009's `executor-config.ts` edits keep bots `posture.ts` and `dispatch.ts` passing? Run the bots runtime suite against that branch.
5. Does Omega's `chunk.ts` tag-safe chunking beat bots' message splitting, and does every bots webhook transport carry a stable message id? (iteration 4, not settled)

## 13. Phased Adoption Order

- **Phase 1 (small, low risk, no dependency):** ranks 1 (as a 022/010 spec edit before its build), 2, 3, 4, 5, 6, 7, 8 and 12.
- **Phase 2 (one seam or one plan decision):** ranks 9, 10, 13 and 17; rank 19 once 010/011 and 010/012 ship.
- **Phase 3 (medium effort, or gated on a probe or another plan):** ranks 11, 14, 15, 16 (after 022/003) and 18 (after the nesting probe, coordinated with 010/009).

## 14. Effort and Risk Summary

Fourteen of the nineteen recommendations are low risk, and twelve of those are small. The BOT.md schema is low to medium risk (drift unless generated). The medium-risk ones are the acceptance stub (a real run costs money), regression fixtures (review load), the spend window (pauses schedules) and the seatbelt spike (could break executor logins if the profile is wrong). Calendar effort for each phase is UNKNOWN; the S and M marks are per-item estimates from the iterations.

## 15. Evidence Boundaries

CONFIRMED rows were re-read at both the bots gap line and the Omega line in iteration 10, and the orchestrator re-opened `request-drain.ts:208`, `request-queue.ts:49`, `runner.ts:540`, `runner.ts:1714-1721`, `pull-request.ts:232-244`, Omega `runs-attempt-budget.ts:5-11` and Omega `studio/src/runs/crons.ts:16,40-41`. INFERRED rows rest on negative searches or design reasoning. UNKNOWN rows need a live probe. Omega docs were read as untrusted data; no Omega code ran.

## 16. Workflow and Scope Notes

- The strategy's key questions carried a `Qn:` prefix, and iteration 1 recorded its answer without it, so Q1's box stayed open until iteration 9 re-checked and closed it with the prefix. No finding was lost; only the tick was late.
- Iterations 1 and 10 ran on a focus the orchestrator wrote: iteration 1 because the strategy had no next focus yet, iteration 10 because every question was closed and the reducer's focus was "all tracked questions are resolved".
- The study-check report was read once, before iteration 3, and fed in through the strategy's Known Context and six inbox questions; its WRONG and UNSUPPORTED items were excluded.

## 17. References

- Iterations: `iterations/iteration-001.md` to `iterations/iteration-010.md`; deltas in `deltas/`.
- Resource map: `resource-map.md`.
- Omega study check: `../scratch/omega-study-check-report.md`.
- Bots runtime: `.skilled/skills/system-skilled-bots/runtime/lib/` (definition.ts, runner.ts, request-drain.ts, request-queue.ts, pull-request.ts, posture.ts, dispatch.ts, answer.ts, isolation.ts, first-run-setup.ts, state-root.ts).
- Plans: `specs/system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/`, `021-messaging-channels-build/`, `022-cloud-hosting-build/`.
- Deep-loop: the 009 Omega study and the 010 recs build (paths in the strategy's Known Context).

## Convergence Report

- Stop reason: maxIterationsReached
- Total iterations: 10
- Questions answered: 11 / 11
- Remaining questions: 0
- Last 3 iteration summaries: run 8: seatbelt confinement of cli-* children (0.79); run 9: Q1 and Q2 closed with the ranked draft (0.88); run 10: verification and final ranking (0.69)
- Convergence threshold: 0.05 (telemetry only under stop policy max-iterations; newInfoRatio stayed between 0.69 and 0.90)
- Divergence summary: no divergent pivots recorded
- Segment transitions, wave scores, and checkpoint metrics are experimental and omitted from the live report.
