# Iteration 6: Q5 coverage, packaging and docs, and the run-cost-budget question

## Focus

Q5 together with the inbox question on reusing the deep-loop 010/007 `run-cost-budget.ts`. I read Omega's spend budget and attempt budget, the 010/007 spec and ADRs, bots' `BudgetRecord`, the 022/003 and 022/010 specs, and bots' request retry path. I then read Omega's packaging, install, SDK and docs-truth surface and compiled the do-not-take list. Interpretation: Q5's "which candidates are already covered" is answered from the coverage columns iterations 1-5 built in `research.md` plus this iteration's checks. Q1 and Q2 stay open in the strategy and are not reworked here.

## Actions Taken

1. Read Omega `packages/core/src/spend-budget.ts` (header and policy) and `packages/core/src/runs-attempt-budget.ts` (header).
2. Looked for `run-cost-budget.ts` in the 726 worktree and read the 010/007 spec and decision record.
3. Read bots `BudgetRecord`, `Budget`, the runner's cost write and the request retry path, then the 022/003 and 022/010 specs.
4. Read Omega `README.md:55-81`, listed `packaging/`, `sdks/` and the docs check scripts, and read 010/012's doc-truth scope.
5. Searched the 020, 021 and 022 specs for cost caps and doc-truth checks (no hits).

## Findings

1. **010/007 `run-cost-budget.ts` is not built, and its design does not fit a bot run.** No `run-cost-budget*` file exists anywhere in the 726 worktree (find returned nothing), and the 010/007 spec's status is Draft [SOURCE: /Users/michelkerkmeester/worktrees/public/726-omega-recs-build/specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/007-run-budgets-and-recovery/spec.md:27]. It plans a wrapper over `HierarchicalBudgetAuthority` that admits and settles at each research iteration boundary [SOURCE: same spec.md:111] [SOURCE: same decision-record.md:163-165]. A bot run is one executor dispatch with no inner boundary where an admit could run, so the per-run cap cannot reuse it. What bots can reuse is the underlying library (`.skilled/skills/system-deep-loop/runtime/lib/hierarchical-budgets/`, present in this repo) for a per-bot ledger across runs, such as a daily or monthly spend window that pauses a schedule [INFERENCE: based on spec.md:111 and the one-dispatch run shape in `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts:530-545`].
2. **The in-run cap belongs at a call-level seam, which bots plans only in 022/010.** Omega checks spend before each model call and fails closed, so a blocked call never fires [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/spend-budget.ts:4-12]. Bots' declared `Budget` has iterations, duration and timeout only, with no cost field [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:62-66], and the runner writes `costUsd: null` on every run [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:539-541]. 022/010 adds `maxCostUsd` and enforces it at the loopback gateway, which sees each call [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/010-credential-gateway/spec.md:96] [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/010-credential-gateway/spec.md:111]. 022/003 only captures cost after the run and leaves caps to 010 [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/003-run-cost-capture/spec.md:85]. Neither 020 nor 021 plans a cost cap (spec search, no hits).
3. **Unpriced model: block at the gateway, refuse the field where no gateway can see the calls, and never block after-the-fact capture.** Omega's `block` mode, its default, refuses the call for a model with no price entry [SOURCE: .../omega/packages/core/src/spend-budget.ts:157-170]. 010/007 also blocks on unknown cost, and it refuses the cap at init for an executor that can never settle [SOURCE: /Users/michelkerkmeester/worktrees/public/726-omega-recs-build/specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/007-run-budgets-and-recovery/decision-record.md:65-67]. The 022/010 spec names no unpriced-model behavior: its edge cases cover a missing cap, streaming and a down upstream only [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/010-credential-gateway/spec.md:183-186]. 022/003 already marks such a run `unpriced:<model>` [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/003-run-cost-capture/spec.md:82]. Recommendation: (a) at the gateway, with `maxCostUsd` set, refuse the call for an unpriced model and end the run `cost-capped` with reason `unpriced:<model>`; (b) the checker refuses `maxCostUsd` on a bot whose executor path does not go through the gateway, such as a subscription login, the way 010/007 refuses it for `native`; (c) post-run capture never blocks and only reports `unpriced`. This refines iteration 5's "warn on unknown": warn holds only for runs with no declared cap [INFERENCE: based on the three sources above].
4. **New gap: bots' request retries would multiply a per-run cap.** Omega makes a failed attempt under a hard spend budget terminal, because each attempt opens a fresh ledger and N attempts could spend N times the cap [SOURCE: .../omega/packages/core/src/runs-attempt-budget.ts:5-11]. Bots retries a failed request up to `RETRY_BOUND = 3` attempts [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts:48-49] through `retryRequest` on the drain's `retry` route [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:822-827]. 022/010 keys spend per run, written per call [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/010-credential-gateway/spec.md:178], and says nothing about retries (inferred from the spec search). Recommendation for 022/010: a `cost-capped` exit is never routed to `retry`, and the gateway ledger is keyed by request id so a retried request continues the same spend total. Effort S, risk low.
5. **Docs truth: Omega pins README claims to tests and countable facts to spans; 010/012 builds the checker for deep-loop only.** Omega's README carries `<!-- verified-by: scripts/release/install-remote.test.mjs -->` on an install fence and `<!-- n: key -->value<!-- /n -->` spans on counts [SOURCE: .../omega/README.md:55-57] [SOURCE: .../omega/README.md:81], backed by `scripts/check-public-docs.mjs` and `scripts/check-doc-outputs.mjs` (directory listing). 010/012 R54 and R56 add both to `check-documentation-drift.cjs`, scoped to deep-loop docs, with "no change to the bots runtime" [SOURCE: /Users/michelkerkmeester/worktrees/public/726-omega-recs-build/specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/012-doc-truth-and-run-scheduling/spec.md:43] [SOURCE: same spec.md:114-116]. Bots has no such markers (grep over the skill, no hits), and no 020-022 spec plans a docs-truth check. Recommendation: once 010/012 lands, add bots' `README.md`, `USER-GUIDE.md`, `INSTALL-GUIDE.md` and the mode `SKILL.md` files to the same checker's inputs instead of writing a second one. Effort S, risk low.
6. **Packaging, install and SDKs: do not take.** Omega publishes 25 npm packages, a PyPI client, a Homebrew tap, GHCR images and a SHA-256 checked self-updating installer [SOURCE: .../omega/README.md:59-75], with `packaging/homebrew` and `sdks/python` (listing). Bots ships inside the `.skilled` tree. Its installer writes launchd jobs through a lint-and-read-back transaction and keeps an install record with the vendored tree's pin, which a read-only check compares against the tree [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/installer.ts:7-27]. Bots has no server API for an SDK to wrap, because its CLI is the interface. A Python client, a package split or a self-updating installer would add release surface with no user. The one future lead: container images could matter for 022/004's Linux host, which is not planned (inferred).
7. **Q5 coverage map (consolidated across iterations 1-6).** Already planned in 020-022: the cost cap (022/010), cost capture (022/003), the late-fire policy (020/011), egress (022/011), approval narrowing (022/009), retry and DLQ (021/001, 021/003, 021/012) and leases (022/013). Reuse from deep-loop 009/010: benchmark labels (010/011), Wilson-bounded repeats (009 R27), effect replay (`effect-adapters.ts`, rated parity by 009), the docs-truth checker (010/012) and the budget library (finding 1). Not covered anywhere: the BOT.md schema, the recipe smoke run, the seatbelt wrapper, the derived withdrawn state, the definition-window success line, the time-bound protocol line, the readiness report, the retry-cap rule (finding 4) and the unpriced-model rule (finding 3) [INFERENCE: compiled from `research/research.md` tables for Q1-Q4 and findings 1-6].

## Do NOT take (consolidated)

Omega's in-process harness internals, OpenTelemetry export now, `FileTraceSink`, the `rsi/` lab, the `bench/` harness, the cron store and scheduler loop, per-bot IANA time zones and DST rules, per-command approval nonces, the in-process send retry loop and in-memory replay guard, stranger-initiated pairing, the recorded-demo compare, automatic memory writes and lesson auto-promotion, warn-only unknown fields, `product-boundary.json`, the npm/PyPI/Homebrew/GHCR packaging, the Python SDK, and 010/007's iteration-boundary `run-cost-budget.ts` as the per-run cap (findings 1 and 6; earlier items from iterations 1-5).

## Ruled Out

- Reusing `run-cost-budget.ts` itself for a per-run cap: it is unbuilt, and it admits at iteration boundaries that a bot run does not have (finding 1).
- Omega's package and SDK distribution (finding 6).

## Dead Ends

- The 726 worktree as a source of built 010/007 code: the phase is Draft. Candidate for Exhausted Approaches until 010/007 ships.

## Edge Cases

- Ambiguous input: Q5 "already covered" read as a consolidation of the earlier coverage columns plus this iteration's checks.
- Contradictory evidence: iteration 5 said "warn on unknown". Finding 3 narrows that: warn only without a declared cap, block at the gateway with one. Both rest on the same evidence; the refinement comes from 022/010's call-level seam.
- Missing dependencies: `run-cost-budget.ts` does not exist; I used the 010/007 spec and ADRs instead.
- Partial success: none.

## Sources Consulted

- .../omega/packages/core/src/spend-budget.ts:1-40,150-180; runs-attempt-budget.ts:1-40; README.md:55-81; packaging/, sdks/, scripts/ listings
- 726 010/007 spec.md and decision-record.md; 010/012 spec.md
- .skilled/skills/system-skilled-bots/runtime/lib/{run-record.ts:185-194, definition.ts:62-66, runner.ts:530-545, request-queue.ts:48-58,675-692, request-drain.ts:805-830, installer.ts:1-30}
- specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/{003-run-cost-capture,010-credential-gateway}/spec.md

## Assessment

- New information ratio: 0.86
- Questions addressed: Q5; run-cost-budget reuse
- Questions answered: Q5; run-cost-budget reuse

## Questions Answered

- Q5: coverage map in finding 7, packaging and SDKs not taken (finding 6), docs truth reused from 010/012 (finding 5), and the consolidated do-not-take list.
- Run-cost-budget: do not reuse the file for a per-run cap. Reuse the hierarchical-budgets library for a cross-run per-bot window. Block unpriced models at the 022/010 gateway, refuse `maxCostUsd` where no gateway sees the calls, and make cost-capped exits non-retryable.

## Questions Remaining

Q1 and Q2 (sections exist in `research.md`, the boxes are unticked), seatbelt nesting (needs a one-command test, which cannot be settled by reading), and run injection taint visibility.

## Reflection

- What worked and why: reading the bots retry path next to Omega's attempt budget exposed a cap-multiplying gap that neither plan names.
- What did not work and why: the 010/007 file did not exist yet, so the reuse question had to be judged from its spec.
- What I would do differently: check a sibling worktree's build status (Draft or built) before planning reads of its code.

## Recommended Next Focus

The run injection taint question: what bots can see of the content a CLI executor reads (the stream file, `injection-scan.ts`, `run-context.ts`) against Omega `core/run-injection-taint.ts` and `core/untrusted-tool-result-screen.ts`. Then close Q1 and Q2 against their existing `research.md` sections, and fold everything into the per-mode ranked list and phased adoption order.
