# Iteration 2: Verification and evidence trust

## Focus
Compared omega's ground-truth contract, receipt and promotion kernel (trust tiers, verifier independence, quorum, evidence hygiene, promotion/rollback records) with deep-loop's verification surfaces: the mechanical iteration verifier, the ledger-backing check, the convergence quality guards and the deep-loop contract runner's verify execution. The goal was to name what deep-research and deep-review should adopt and what is already at parity.

## Actions Taken
1. Read omega's ground-truth contract surface and trust-tier definitions (`packages/core/src/harness-os/contracts/ground-truth.ts`, `packages/memory/src/contracts.ts`).
2. Read the promotion kernel decision and rollback paths (`packages/core/src/harness-os/promotion/engine.ts`) and the anti-theater rules (`packages/core/src/harness-os/promotion/rules.ts`), including the self-authored-grader and quorum rules.
3. Read the release promotion gate's honest trust-tier translation (`packages/core/src/harness-os/runtime/release-gate.ts`).
4. Read omega's execution-grounded verifier organs (`rsi/components/verify-by-execution.mjs`, `rsi/components/independent-verify.mjs`, `rsi/components/verifier-fabric.mjs`).
5. Read deep-loop's iteration verifier and convergence guards (`runtime/scripts/verify-iteration.cjs`, `runtime/scripts/convergence.cjs`) and compared them mechanism by mechanism.

## Findings

1. **P1 — Give every verification claim an explicit oracle kind and trust tier, and only promote claims at the required tier.** Omega's shared success contract separates a `GroundTruthContract` (what oracle strength a subject demands) from a `GroundTruthReceipt` (what a verifier actually found), with `weak < medium < strong` tiers `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/contracts/ground-truth.ts:1]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/memory/src/contracts.ts:291]`. Its release gate is explicit about the honesty boundary: recorded execution or benchmark verdicts translate to `medium` at most, and `strong` is reserved for fresh direct execution by a command oracle `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/runtime/release-gate.ts:9]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/runtime/release-gate.ts:181]`. Deep-loop's iteration verifier checks shape, route proof, delta enumeration and ledger backing but records no oracle kind or trust tier `[SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/verify-iteration.cjs:14]`; deep-review's severity counts likewise carry no evidence tier. Change `verify-iteration.cjs` and the iteration schema to emit `oracleKind`, `trustTier` and `verifierId`; make synthesis and deep-review's confirmed-finding promotion refuse a claim below the tier its contract requires. Benefit: a citation-only research claim can never masquerade as executed evidence, and review severity gains an explicit proof strength. Cost and risk: tier assignment must be policy, not model self-report; schema migration and downstream reducer/registry changes.

2. **P1 — Enforce producer/verifier independence so no agent grades its own output.** Omega's promotion kernel requires a declared producer identity and rejects any passing receipt whose verifier id equals the producer id unless an explicit discouraged escape hatch is enabled `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/promotion/rules.ts:329]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/promotion/rules.ts:350]`. Its independent-verify organ goes further, measuring input overlap and error correlation and abstaining when the effective independent votes fall below two `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/independent-verify.mjs:93]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/independent-verify.mjs:99]`. Deep-loop's research leaf writes its own findings and its verifier only proves the artifacts exist and were enumerated, not that an independent party checked the claims `[SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/verify-iteration.cjs:22]`. Change the research iteration record to carry a `producerId` and an optional `verifiedBy` identity, and make the synthesis/quality guard treat self-graded findings as unconfirmed evidence; for deep-review, require a verifier identity distinct from the executor that produced the fix. Benefit: a P0 or an answered key question no longer rests on the same model that asserted it. Cost and risk: an extra verification pass costs time and tokens; the default must not block a normal research run, so an unverified status should be visible rather than silently accepted.

3. **P1 — Replace source-count diversity with effective verifier quorum for high-severity conclusions.** Omega's contract can demand a quorum with a minimum number of decisive oracles and an optional decisive-refutation requirement `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/memory/src/contracts.ts:320]`, and its quorum rule fails closed when no quorum-mode receipt satisfies the census `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/promotion/rules.ts:288]`. Deep-loop's convergence guard currently blocks a stop when source diversity is under 1.5 or evidence depth under 1.5 `[SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs:469]` `[SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs:480]`, but source diversity counts sources, not independent verifiers: one executor can cite many files from one perspective. Change the research quality guard to count distinct verifier identities per answered question and require a policy-driven quorum (for example two independent lenses) before a P0 claim or a key-question answer is marked resolved. Benefit: closing a hard question requires independent confirmation rather than a single prolific iteration. Cost and risk: slower convergence and more token spend; the quorum should apply to high-severity/high-impact claims only, with a telemetry mode first.

4. **P2 — Add declared evidence-hygiene flags and a freshness budget to iteration and synthesis records.** Omega's promotion policy carries explicit hygiene flags for benchmark-gold and private-data usage, defaults both to reject, and applies a receipt freshness budget `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/promotion/types.ts:35]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/promotion/types.ts:57]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/promotion/rules.ts:197]` `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/promotion/rules.ts:365]`. Deep-loop iteration records have no hygiene declaration, so a research run can cite benchmark gold or private fixtures without recording the contamination. Change the iteration record and synthesis acceptance check to carry `evidenceHygiene` (`benchmarkGoldUsed`, `privateDataUsed`, `freshnessMs`) and to surface a warning or refusal when a claim relies on declared gold without policy allowance. Benefit: contaminated evidence cannot silently become a key finding. Cost and risk: operators must declare usage; the default must be explicit rather than inferred.

5. **P2 — Model deep-loop repairs as promotion decisions with first-class rollback linkage.** Omega records a promotion decision (`promote|reject|needs_human`) with the receipts and policy metadata attached `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/promotion/engine.ts:155]`, and a rollback is a `reject` decision linked by `rollbackRef` to the promote it supersedes, never a fresh promotion attempt `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/promotion/engine.ts:205]`. Deep-loop's contract runner records a `repaired` row with the old command, reason and new command `[SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:964]` `[SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1068]`, but there is no promotion record that can be superseded or rolled back as a unit; a later rebind replaces the effective verify command without a linked decision. Change `loop-state.jsonl` to record a `promotion` row when an item moves to verified and a `rollback` row when a repair is reverted, with `supersedes` linkage. Benefit: auditable, reversible transitions for loop repairs and future RSI promotions. Cost and risk: more state surface; the runner must keep accepting historic rows.

6. **Parity — deep-loop is already ahead on ledger-backed evidence and convergence quality gating; keep both.** The iteration verifier explicitly cross-checks the state log against the append gateway watermark, refuses a receipt-less projection and has a dedicated `gateway_bypass_detected` reason `[SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/verify-iteration.cjs:28]` `[SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/verify-iteration.cjs:66]`; omega's release gate reads recorded verdicts and needs a translation layer to stay honest, which deep-loop's direct gateway check avoids. The convergence script additionally blocks a stop on source diversity, evidence depth, uncovered questions, contradiction density and unverified claims `[SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs:477]` `[SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs:493]`, and the contract runner only lets the runner record `verified` after executing the verify command `[SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:960]`. Do not replace these with omega's generic release gate; adopt the receipt vocabulary (Findings 1-4) underneath them.

## Ruled Out
- Porting the promotion kernel wholesale into deep-research. Research has no release/receipt subject model and the kernel's decision semantics assume a subject plus verifier receipts; the transferable part is the receipt vocabulary and independence rules, not the ledger engine.
- Treating model confidence or a second LLM opinion as "strong" evidence. Omega reserves `strong` for fresh direct execution `[SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/runtime/release-gate.ts:9]`; a model-judge pass is at best `weak`.

## Dead Ends
- Searching omega for a research-mode analogue of deep-review's severity convergence found none; omega's evaluators are execution benchmarks and promotion gates, not a review-dimension model. The comparison is therefore mechanism-level, not workflow-level.

## Edge Cases
- Ambiguous input: "verification and evidence trust" spans research citations and review findings; this iteration selected the shared evidence-receipt mechanism and treated mode-specific severity as an application of it.
- Contradictory evidence: omega's README claims self-improvement on verified outcomes, while the promotion code deliberately caps recorded evidence at medium. The code was treated as authoritative; the claim is reputational context.
- Missing dependencies: none.
- Partial success: none.

## Questions Answered
- How does omega establish verification and evidence trust, and which mechanisms should deep-research and deep-review adopt?

## Questions Remaining
- What can deep-loop take from omega's rsi/ recursive self-improvement design for its improvement graphs?
- What do omega's bench and experiments folders teach about benchmarking, experiment policy and promotion gates for deep-loop?
- How do omega's multi-agent orchestration, fan-out, automation, framework integration and operator UX compare, and where is deep-loop already at parity or ahead?

## Sources Consulted
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/contracts/ground-truth.ts:1
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/memory/src/contracts.ts:291
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/memory/src/contracts.ts:320
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/promotion/rules.ts:197
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/promotion/rules.ts:288
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/promotion/rules.ts:329
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/promotion/rules.ts:365
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/promotion/engine.ts:155
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/promotion/engine.ts:205
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/promotion/types.ts:35
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/packages/core/src/harness-os/runtime/release-gate.ts:9
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/independent-verify.mjs:93
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/verify-by-execution.mjs:1
- specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/verifier-fabric.mjs:1
- .skilled/skills/system-deep-loop/runtime/scripts/verify-iteration.cjs:14
- .skilled/skills/system-deep-loop/runtime/scripts/verify-iteration.cjs:28
- .skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs:469
- .skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs:477
- .skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs:493
- .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:960
- .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:964
- .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1068

## Assessment
- New information ratio: 0.85 (four fully new mechanisms, one partially new extension of the existing convergence guard, one parity finding)
- Questions addressed: verification and evidence trust
- Questions answered: 1 of 5 key questions (second overall)

## Reflection
- What worked and why: starting from omega's contract and promotion types made the property space (tier, producer, verifier, quorum, hygiene, rollback) explicit, and reading deep-loop's verifier afterward showed exactly which properties it already has and which it lacks.
- What did not work and why: trying to find a research-specific omega evaluator produced a clean no-hit; omega's evaluators are benchmark-shaped, so the transfer had to be at the mechanism level.
- What I would do differently: read `verify-iteration.cjs` before the rsi organs, because the ledger-backing check immediately establishes a parity boundary that the organs do not cross.

## Recommended Next Focus
Recursive self-improvement: omega's rsi/ population, genome, promotion-ladder, firewall and governance design versus deep-loop's graph-mode improvement loops, so the synthesis can name which RSI mechanisms are safe and valuable to borrow and which are already covered.
