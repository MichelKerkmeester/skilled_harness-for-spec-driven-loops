---
title: "Implementation Summary"
description: "Deep-review now checks its own P0 and P1 findings through a second executor, runs one refutation iteration on a clean verdict, records whether each check confirmed, refuted or abstained, may rerun a claim's reproduction in a scratch copy, reports a per-dimension yield and states the live security-override gate truthfully."
trigger_phrases:
  - "review second opinion implementation summary"
  - "cross-executor self-check summary"
  - "refutation pass summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/004-review-second-opinion"
    last_updated_at: "2026-12-14T08:55:00Z"
    last_updated_by: "code"
    recent_action: "Closed the packet with every criterion Met"
    next_safe_action: "None for this packet"
    blockers: []
    key_files:
      - "spec.md"
      - "plan.md"
      - "tasks.md"
      - "acceptance-criteria.md"
      - "implementation-summary.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-004-review-second-opinion"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 004-review-second-opinion |
| **Completed** | 2026-12-14, all eight acceptance criteria Met |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A deep-review run no longer grades its own homework in silence. A P0 or P1 finding is now checked by a second executor through the reviewer-blind service already in the tree, a clean verdict gets one adversarial iteration before it locks, and every row says who wrote the claim, who checked it and what the check concluded. When no second executor is configured the run says so on every row instead of pretending the check was independent.

### Phase 4: review-second-opinion

The self-check keeps its three roles for the plain path. With `--verifier-executor` set to a kind other than the producer's, `adjudicate-claims.cjs` takes over: it registers the claim and its refutation as two blinded candidates, admits the request only after a replay fingerprint attestation proves the claim packet snapshot, plans the mirrored and counterfactual assignments the decision kind requires, batches one verifier dispatch per assignment slot across all claims, and finalizes. The verdict maps to `confirmed`, `refuted` or `abstained`. A stable refutation retires the finding as a false positive; a confirmation or an abstention keeps the severity, because an unproven claim is still a claim. The Referee stays the writer: the service is shadow evidence, and nothing it returns can raise a severity or move the verdict rule.

A provisional PASS or CONDITIONAL then runs `step_refutation_pass`, one iteration in the dimension the yield block nominates. The iteration row carries `kind: refutation`, the step writes a `deep_review.refutation_pass` event with the dimension, outcome, finding ids and reason, and `convergence.cjs` leaves that row out of the ordered iteration list and out of the stuck and consecutive-failure counts. A provisional FAIL, a zero-iteration stop, `--no-refutation`, a fan-out root or a dry run all skip the step without dispatching, and each states its reason.

Correctness and security P0 packets may carry `reproduction: {command, expectedExit, observedExit}`. `run-reproduction.cjs` copies the review target into the run's artifact directory and runs the command there under a timeout, refusing any working directory outside that scratch root, so the live tree is never the working directory. The row records `reproductionStatus`, `reproductionObservedExit` and a short `reproductionTail`, and a re-review treats a reproduction that now exits differently as command evidence for the replay row.

The registry gains `dimensionYield`: per configured dimension, how many P0 and P1 claims it raised, how many were confirmed, refuted and abstained, how many were false positives, how many were refutation-raised, the `missRate` and the sample size. The block is advisory. It picks the refutation dimension, it appears in the dashboard and the report with its sample size beside every rate, and no weight, gate or verdict reads it.

The security-override banner in `convergence.md` and the matching line in `deep-review/SKILL.md` now describe the live gate: `fixCompletenessReplayGate` vetoes STOP on a security-sensitive fix rerun and on every re-review generation after the first, the workflow derives the scope flag from the prior report, and `minStabilizationPasses=2` is not applied. `check-documentation-drift.cjs --facts` reads `doc-gate-status.json` and names any doc that calls a present gate spec-only or a missing gate live.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| .skilled/skills/system-deep-loop/runtime/scripts/adjudicate-claims.cjs | Created | Runs each claim through the blinded-adjudication protocol with the verifier as judge, batched per assignment slot, and prints one JSON line per finding |
| .skilled/skills/system-deep-loop/runtime/scripts/run-reproduction.cjs | Created | Runs a packet's reproduction in a scratch copy under a timeout and reports reproduced, not-reproduced or not-run with the exit and a short tail |
| .skilled/skills/system-deep-loop/runtime/scripts/doc-gate-status.json | Created | Maps each documented gate to its doc, marker text and expected live status |
| .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs | Modified | Reads the gate map under `--facts` and reports a doc that calls a present gate spec-only or a missing gate live, naming the doc and line |
| .skilled/skills/system-deep-loop/runtime/scripts/reduce-state.cjs | Modified | Carries check status and identities onto findings, counts abstained P0 and P1, builds `dimensionYield`, folds the refutation event and prints the yield section |
| .skilled/skills/system-deep-loop/runtime/scripts/review-verdict.cjs | Modified | Prints `abstained_p0` and `abstained_p1` in registry mode; `deriveReviewVerdict` is untouched |
| .skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs | Modified | Leaves `kind: refutation` rows out of the ordered iteration list and the stuck and consecutive-failure counts |
| .skilled/skills/system-deep-loop/runtime/lib/deep-review-ledger-schema/deep-review-ledger-schema.ts | Modified | Optional self-check and reproduction fields on the claim adjudication rules plus the `deep_review.refutation_pass` rule set |
| .skilled/skills/system-deep-loop/runtime/lib/deep-review-ledger-schema/deep-review-ledger-types.ts | Modified | Types and the stem census entry for the new stem |
| .skilled/skills/system-deep-loop/runtime/lib/deep-review-reducers/deep-review-reducer.ts | Modified | Routes the stem and adds its cases to the three stem switches and the status and projection folds |
| .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts | Modified | Parses the optional `selfCheck.verifierExecutor` block with `parseExecutorConfig` |
| .skilled/commands/deep/assets/deep-review.yaml | Modified | Verifier branch and identity fields in the self-check, the refutation step, reproduction validation and the abstained, retired and yield report lines |
| .skilled/commands/deep/review.md | Modified | Documents `--verifier-executor`, `--verifier-model` and `--no-refutation`, and the `6 x ceil(claims / 20)` dispatch cost |
| .skilled/commands/deep/assets/compiled/deep-review.contract.markdown | Modified | Regenerated from the review contract sources |
| .skilled/commands/deep/assets/compiled/deep-research.contract.markdown | Modified | Regenerated by the same compile pass |
| .skilled/skills/system-deep-loop/deep-review/assets/prompt-pack-iteration.md.tmpl | Modified | Refutation section and the optional `reproduction` packet field |
| .skilled/skills/system-deep-loop/deep-review/assets/deep-review-config.json | Modified | Optional `selfCheck` block with a null verifier as the same-model default |
| .skilled/skills/system-deep-loop/deep-review/references/convergence/convergence.md | Modified | Truthful security-override banner |
| .skilled/skills/system-deep-loop/deep-review/references/state/state-format.md | Modified | Packet `reproduction` field and the new row fields |
| .skilled/skills/system-deep-loop/deep-review/references/protocol/loop-protocol.md | Modified | Self-check, refutation and check-status steps |
| .skilled/skills/system-deep-loop/deep-review/SKILL.md | Modified | Speaks the second opinion and the live override |
| .skilled/skills/system-deep-loop/deep-review/feature-catalog/severity-system/adversarial-self-check.md | Modified | Cross-executor path and its fallback |
| .skilled/skills/system-deep-loop/deep-review/feature-catalog/severity-system/claim-adjudication.md | Modified | Check status and reproduction |
| .skilled/skills/system-deep-loop/deep-review/feature-catalog/feature-catalog.md | Modified | Indexes the two new entries |
| .skilled/skills/system-deep-loop/deep-review/feature-catalog/loop-lifecycle/refutation-pass.md | Created | The refutation step |
| .skilled/skills/system-deep-loop/deep-review/feature-catalog/state-management/dimension-yield.md | Created | The yield block and its advisory role |
| .skilled/skills/system-deep-loop/deep-review/manual-testing-playbook/manual-testing-playbook.md | Modified | Registers the reworked self-check scenario |
| .skilled/skills/system-deep-loop/deep-review/manual-testing-playbook/iteration-execution-and-state-discipline/adversarial-self-check-runs-on-p0-findings.md | Modified | Scenario now covers the cross-executor path and the fallback |
| .skilled/skills/system-deep-loop/deep-review/README.md | Modified | Names the second opinion and the yield block |
| .skilled/skills/system-deep-loop/runtime/lib/blinded-adjudication/README.md | Modified | Names the new script consumer and the shadow-evidence role |
| .skilled/skills/system-deep-loop/runtime/lib/README.md | Modified | Updates the service row with its consumer |
| .skilled/skills/system-deep-loop/runtime/scripts/README.md | Modified | Lists the two new scripts |
| .skilled/skills/system-deep-loop/runtime/tests/unit/README.md | Modified | Lists the new test files |
| .skilled/skills/system-deep-loop/runtime/tests/unit/adjudicate-claims.vitest.ts | Created | Cross-executor confirm, stable refute, order-sensitive abstain, same-model refusal, unavailable service and payload cases |
| .skilled/skills/system-deep-loop/runtime/tests/unit/run-reproduction.vitest.ts | Created | Reproduced, not-reproduced, timeout, out-of-scratch refusal and live-tree sentinel cases |
| .skilled/skills/system-deep-loop/runtime/tests/unit/refutation-pass-yaml-contract.vitest.ts | Created | Step placement, branches, the zero-iteration skip, the report-only fan-out skip and the dimension binding |
| .skilled/skills/system-deep-loop/runtime/tests/unit/self-check-adjudication.vitest.ts | Modified | Rows with the new optional fields through the gateway, including an abstained P0 that keeps its severity |
| .skilled/skills/system-deep-loop/runtime/tests/unit/deep-review-ledger-schema.vitest.ts | Modified | Accept and reject cases for the new fields and the new stem |
| .skilled/skills/system-deep-loop/runtime/tests/unit/deep-review-reducers.vitest.ts | Modified | Folds a `deep_review.refutation_pass` event without a throw |
| .skilled/skills/system-deep-loop/runtime/tests/unit/deep-review-state-reducer.vitest.ts | Modified | Dimension yield counts, the empty run and the refutation fold that moves PASS to CONDITIONAL |
| .skilled/skills/system-deep-loop/runtime/tests/unit/stop-decision.vitest.ts | Modified | A refutation row leaves the stuck count and the failure count unchanged |
| .skilled/skills/system-deep-loop/runtime/tests/unit/review-verdict.vitest.ts | Modified | Abstained counts with an unchanged verdict |
| .skilled/skills/system-deep-loop/runtime/tests/unit/check-documentation-drift.vitest.ts | Modified | Gate-status map cases under `--facts` |
| .skilled/skills/system-deep-loop/runtime/tests/unit/executor-config.vitest.ts | Modified | A valid verifier block and an absent block |
| .skilled/skills/system-deep-loop/runtime/tests/unit/check-ledger-stem-producers.vitest.ts | Modified | Counts the new stem's producer |
| .skilled/skills/system-deep-loop/runtime/tests/fixtures/golden-review-default/registry.json | Modified | Hand-edited for `dimensionYield` |
| .skilled/skills/system-deep-loop/runtime/tests/fixtures/golden-review-default/dashboard.md | Modified | Hand-edited for the yield section |
| .skilled/skills/system-deep-loop/runtime/tests/fixtures/golden-review-default/prompt-pack.md | Modified | Hand-edited for the refutation and reproduction sections |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The work landed in three commits on this branch. `ce3e53b1af1` built the two scripts, the schema and reducer fields, the refutation step, the yield block, the banner, the gate map and their tests. `180c0a03f4c` closed the review gaps: the payload and fallback paths, the working-directory guard, the abstained and retired rows and the drift fixtures. `02a47bb5171` brought the deep-review docs, config and catalog in line with what the code does.

The close-out on 2026-12-14 reran every proof instead of trusting the build log. The seven files named by the acceptance criteria printed 165 passing tests across 7 files: 18 for the verdict, 8 for the adjudication script, 14 for the refutation contract, 3 for the gateway rows, 6 for the reproduction runner, 50 for the drift map and 66 for the state reducer. The ledger schema and reducer pair printed 21 and 97, the stop decision printed 148, the executor config printed 124 and the service printed 38. `npm run typecheck` exited 0. The contract drift check printed `[CONTRACT DRIFT] OK commands=2`, the documentation drift check printed `{ "errors": [] }`, the mirror check printed `PASS: 279 mirrors across 10 trees are in sync.`, and the deep-review script tests printed 5 passes and 0 failures. Strict validation of this packet printed `RESULT: PASSED`.

The whole runtime suite carries one failure this packet does not own and does not clear. Both `npm test` runs at this close-out printed `Test Files 1 failed | 250 passed | 1 skipped (252)` and `Tests 1 failed | 4632 passed | 15 skipped (4648)`, and each failed the same case, `tests/unit/run-cost-budget.vitest.ts > finishes every admit and settle of a 50-iteration run under two seconds`, at 2,585 ms on the admit and 2,112 ms on the settle against a 2,000 ms bound. The runs recorded before the first edit printed the same file and case at 4,628 passed, so the baseline already held it. T002 therefore records the totals and T028 compares the close-out against them: the suite shows no failure beyond the baseline, and nothing in this packet's seven files failed. The file arrived with the run-budgets phase, which owns the fix, and `check-completion.sh` prints `RESULT: READY FOR COMPLETION` on 26 of 26 items.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Run the full service protocol rather than one judge call | Admission refuses a request without the four probes, so a cheaper single-call form cannot use the service at all. The mirrored pair plus the probes is the only shape that yields a stable verdict. |
| Batch one verifier dispatch per assignment slot across every claim | Per-claim dispatch would cost six calls per finding. Slot batching makes a round `6 x ceil(claims / 20)` calls, which is the difference between a usable and an unusable price. |
| Keep the Referee as the writer and the service as shadow evidence | The verdict rule must not change. A stable refutation retires a finding, and no service result can raise a severity, so the review contract stays where it was. |
| Put the new fields on the spoken claim adjudication stem | The reserved `claim_adjudication_recorded` stem has mandatory fields no producer writes, so optional fields on the spoken stem keep old rows valid while the new ones carry identity and status. |
| Make every new field optional | Rows written before this phase still validate and project, and a same-model run writes the same shape with `verifierRelation: same-model`. |
| Mark the refutation row `kind: refutation` and skip it in convergence | A finished run that resumes must not read its one adversarial iteration as a new low-novelty attempt or as a coverage claim. |
| Run a reproduction only in a scratch copy under the artifact directory | A packet's command is arbitrary. Copying the target and refusing any other working directory is the only shape where the live tree cannot be the thing that gets written. |
| Keep `dimensionYield` advisory | A per-run miss rate is noise until runs accumulate, so the block picks the refutation dimension and nothing else reads it. |
| Read the gate map as data instead of parsing prose | The drift check needs one place to learn which gates exist and how each doc should describe them, and a JSON map keeps that answer reviewable. |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `npx vitest run tests/unit/review-verdict.vitest.ts tests/unit/adjudicate-claims.vitest.ts tests/unit/refutation-pass-yaml-contract.vitest.ts tests/unit/self-check-adjudication.vitest.ts tests/unit/run-reproduction.vitest.ts tests/unit/check-documentation-drift.vitest.ts tests/unit/deep-review-state-reducer.vitest.ts --no-coverage` | PASS: `Test Files 7 passed (7)`, `Tests 165 passed (165)` |
| `npx vitest run tests/unit/deep-review-ledger-schema.vitest.ts` and `tests/unit/deep-review-reducers.vitest.ts` with `--no-coverage` | PASS: `Test Files 1 passed (1)` each, `Tests 21 passed (21)` and `Tests 97 passed (97)` |
| `npx vitest run tests/unit/stop-decision.vitest.ts --no-coverage` | PASS: `Test Files 1 passed (1)`, `Tests 148 passed (148)` |
| `npx vitest run tests/unit/blinded-adjudication.vitest.ts --no-coverage` | PASS: `Test Files 1 passed (1)`, `Tests 38 passed (38)` |
| `npx vitest run tests/unit/executor-config.vitest.ts --no-coverage` | PASS: `Tests 124 passed (124)` |
| `npm run typecheck` from the runtime | PASS: exit 0, no diagnostics |
| `node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs` | PASS: `[CONTRACT DRIFT] OK commands=2` |
| `node .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs --facts` | PASS: `{ "errors": [] }`, exit 0 |
| `node .skilled/skills/system-spec-kit/runtime/cli/runtime-mirrors/sync-runtime-mirrors.cjs --check` | PASS: `PASS: 279 mirrors across 10 trees are in sync.` |
| `node --test .skilled/skills/system-deep-loop/deep-review/scripts/tests/` | PASS: `tests 5`, `pass 5`, `fail 0` |
| `node --check` on `adjudicate-claims.cjs` and `run-reproduction.cjs` | PASS: exit 0 with no output |
| `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh ... --strict` | PASS: `RESULT: PASSED` |
| `npm test` from the runtime, twice | PASS against the baseline: `Test Files 1 failed, 250 passed, 1 skipped (252)` and `Tests 1 failed, 4632 passed, 15 skipped (4648)`, above the 4,628 passed baseline, with the only failure being the `tests/unit/run-cost-budget.vitest.ts` two-second wall-clock case the baseline already held |
| `bash .skilled/skills/system-spec-kit/runtime/cli/spec/check-completion.sh ...` | PASS: `Summary: 26/26 items (100%)` and `RESULT: READY FOR COMPLETION` |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The second opinion only exists when someone configures it.** A run without `--verifier-executor` or `selfCheck.verifierExecutor` keeps today's same-model self-check and says `same-model` on every row. That is honest, but it is not independence.
2. **The self-check costs six dispatches per twenty claims per round, and a run may pay twice.** The re-check of findings the refutation pass raised is the second round. A large run on a configured verifier is meaningfully more expensive than the same run without one.
3. **A refutation iteration in a custom dimension falls back to `correctness`.** The focus comes from the yield block, and a registry that carries no yield or an empty focus uses the canonical order, so a workspace with only custom dimensions still hunts correctness first.
4. **A reproduction tail is stored unredacted until the secret-redaction library gains a caller here.** This phase declared `reproductionTail` and left redaction to the packet that owns the rule, so a command that prints a secret can put it in the row.
5. **A reproduction is best-effort.** A timeout records `not-run` rather than a failure, so a slow command never blocks a review, and never proves anything either.
6. **The whole runtime suite is not green for one file outside this phase.** `tests/unit/run-cost-budget.vitest.ts` fails a two-second wall-clock assertion in the 50-iteration case when the suite runs on this machine; the file arrived with the run-budgets phase, is not edited here, and fails the same way before and after this packet's build. T002 records it as the baseline, T028 compares the close-out against it, and the owning phase holds the fix: either raise the bound or move the case into the serial file list the runtime config keeps for tests that measure elapsed time.
<!-- /ANCHOR:limitations -->

---
