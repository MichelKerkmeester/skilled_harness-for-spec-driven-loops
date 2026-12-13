---
title: "Decision Record: Phase 4: review-second-opinion"
description: "Six design choices for the deep-review second opinion: how the blinded-adjudication service is used and what its result does, where check status lives, the refutation shape and focus and who runs a reproduction."
trigger_phrases:
  - "review second opinion decision record"
  - "blinded adjudication wiring decision"
  - "refutation pass decision"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/004-review-second-opinion"
    last_updated_at: "2026-12-13T07:00:00Z"
    last_updated_by: "claude-opus-worker"
    recent_action: "Recorded six proposed design decisions"
    next_safe_action: "Accept or amend the ADRs, then build WP1 in tasks.md"
    blockers: []
    key_files:
      - "spec.md"
      - "plan.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-004-review-second-opinion"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
# Decision Record: Phase 4: review-second-opinion

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:adr-001 -->
## ADR-001: Run the full blinded-adjudication protocol with slot-batched dispatch

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Phase 004 planning worker, for operator acceptance |

---

<!-- ANCHOR:adr-001-context -->
### Context

R6 asks for a second-executor check of each P0 and P1 claim through the existing service. The study priced it at one dispatch per claim. The code says otherwise. The `deep-review` decision kind requires four counterfactual probes, order, identity label, declared confidence and policy specific [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/blinded-adjudication/contracts.ts:32-41], admission refuses a request without them and the stable fixture needs six raw judgments per adjudication [SOURCE: .skilled/skills/system-deep-loop/runtime/tests/unit/blinded-adjudication.vitest.ts:614-640].

### Constraints

- Sessions live in memory inside one service instance [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/blinded-adjudication/service.ts:158], so every step of one adjudication runs in one process.
- Each judge must see one assignment at a time, or the order and cue probes stop being blind.
<!-- /ANCHOR:adr-001-context -->

---

<!-- ANCHOR:adr-001-decision -->
### Decision

**We chose**: The full protocol, with one verifier dispatch per assignment slot that carries that slot's assignment for every claim.

**How it works**: `adjudicate-claims.cjs` accepts one request per claim, plans the two mirrored assignments and the four probes for each, then sends six prompts to the verifier. Prompt k holds assignment k of every claim. The answers are recorded per claim and each adjudication is finalized.
<!-- /ANCHOR:adr-001-decision -->

---

<!-- ANCHOR:adr-001-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Full protocol, slot-batched** | Uses the service as built, six dispatches per round of up to 20 claims | Larger prompts on runs with many claims | 8/10 |
| Full protocol, one dispatch per judgment | Smallest prompts | Six dispatches per claim | 5/10 |
| All six assignments of a claim in one prompt | One dispatch per claim | The judge sees both orders and every cue at once, which defeats the probes | 2/10 |
| Skip the service, one plain cross-executor call per claim | Cheapest | Leaves the library dark and drops the order and confidence controls | 4/10 |

**Why this one**: It is the only option that keeps the probes blind and still bounds the spend by run rather than by claim.
<!-- /ANCHOR:adr-001-alternatives -->

---

<!-- ANCHOR:adr-001-consequences -->
### Consequences

**What improves**:
- A dark library with passing tests gains its first production caller.
- Spend is `6 x ceil(claims / 20)` verifier dispatches per adjudication round, and at most two rounds per run, the self-check and the re-check of findings the refutation pass raised.

**What it costs**:
- The command doc must correct the study estimate. Mitigation: state the `6 x ceil(claims / 20)` cost per round beside the flag.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| A large batch overruns the verifier context | M | Split a slot into chunks of at most 20 claims and keep the one-assignment-per-claim rule inside each chunk |
| Deriving a verified replay fingerprint on a legacy run | M | Append the claim packet snapshot to a script-owned ledger, derive its fingerprint, record it with `recordReplayFingerprintAttestation`, pass the verified result of `verifyReplayFingerprint` to `acceptRequest` and fall back to same-model with `adjudication-unavailable` when the session throws |
<!-- /ANCHOR:adr-001-consequences -->

---

<!-- ANCHOR:adr-001-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | R6 is P1 in the study and the self-check today runs in the producing session |
| 2 | **Beyond Local Maxima?** | PASS | Four dispatch shapes were compared above |
| 3 | **Sufficient?** | PASS | Reuses the service unchanged and adds one script |
| 4 | **Fits Goal?** | PASS | It is the core of this phase |
| 5 | **Open Horizons?** | PASS | Sibling 005 reads the identities and status it records |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-001-five-checks -->

---

<!-- ANCHOR:adr-001-impl -->
### Implementation

**What changes**:
- New `.skilled/skills/system-deep-loop/runtime/scripts/adjudicate-claims.cjs`.
- A verifier branch in `step_adversarial_selfcheck` of `.skilled/commands/deep/assets/deep-review.yaml`.

**How to roll back**: Revert the WP2 commit. Without a configured verifier the step already runs today's path, so a run can also opt out by omitting `--verifier-executor`.
<!-- /ANCHOR:adr-001-impl -->
<!-- /ANCHOR:adr-001 -->

---

<!-- ANCHOR:adr-002 -->
## ADR-002: A stable refutation retires the finding and a missing verifier means same-model

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Phase 004 planning worker, for operator acceptance |

---

<!-- ANCHOR:adr-002-context -->
### Context

The service verdict is shadow evidence: it carries `serviceAuthority: shadow-only` and the adapter output carries `transitionAuthority: mode-owned` [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/blinded-adjudication/contracts.ts:262-302]. The review workflow must decide what a result does to severity. The study targets correlated false confirmations and requires a recorded same-model fallback.

### Constraints

- No verifier result may raise a severity or change the verdict rule.
- A run with one executor must still complete.
<!-- /ANCHOR:adr-002-context -->

---

<!-- ANCHOR:adr-002-decision -->
### Decision

**We chose**: A stable result against the claim retires the finding as `finalSeverity: none`, a stable result for it and every unstable or inconclusive result keep the severity. Without a distinct verifier the Referee runs as today with `verifierRelation: same-model` on every row.

**How it works**: The Referee reads the script output. Refuted writes `none`, the existing false-positive path [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/reduce-state.cjs:1272-1277] retires the finding and the report lists it with both identities. A verifier equal to the producer is refused by the service, which already rejects producer-equivalent self-scoring, so the script falls back.
<!-- /ANCHOR:adr-002-decision -->

---

<!-- ANCHOR:adr-002-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Stable refutation retires, else keep** | Removes correlated false confirmations, only on order and cue invariant evidence | One model can retire a real finding | 8/10 |
| Shadow only, Referee unchanged | No new failure mode | Independence changes nothing a reader acts on | 4/10 |
| Stable refutation demotes one tier | Softer | A P0 refuted as false becomes a P1 nobody believes | 5/10 |
| Refuse the run without a second executor | Forces independence | Breaks every single-executor review | 2/10 |

**Why this one**: STABLE already demands agreement across mirrored order and four probes, and the false-positive path exists, so the change adds no new state.
<!-- /ANCHOR:adr-002-alternatives -->

---

<!-- ANCHOR:adr-002-consequences -->
### Consequences

**What improves**:
- A finding the producer alone believed can be withdrawn by an independent check.
- Every row says whether the check was independent.

**What it costs**:
- A wrong stable refutation hides a real finding. Mitigation: the report lists every retired finding with both identities so a reader can restore it.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| Verifier systematically lenient | M | The report lists producer and verifier for every retired finding and every abstained P0 |
<!-- /ANCHOR:adr-002-consequences -->

---

<!-- ANCHOR:adr-002-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | The service is shadow, so the mode has to own the transition |
| 2 | **Beyond Local Maxima?** | PASS | Four options above |
| 3 | **Sufficient?** | PASS | Reuses the existing false-positive path |
| 4 | **Fits Goal?** | PASS | Targets the error the study names |
| 5 | **Open Horizons?** | PASS | A later quorum rule can tighten it, since sibling 006 defers R14 |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-002-five-checks -->

---

<!-- ANCHOR:adr-002-impl -->
### Implementation

**What changes**:
- Referee instructions in `step_adversarial_selfcheck`.
- Report lines in `step_compile_review_report`.

**How to roll back**: Revert the WP2 commit. Rows already written with `none` stay valid history and a later row for the same finding restores its severity, because the last row wins.
<!-- /ANCHOR:adr-002-impl -->
<!-- /ANCHOR:adr-002 -->

---

<!-- ANCHOR:adr-003 -->
## ADR-003: Check status and identity as optional fields on the spoken claim adjudication stem

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Phase 004 planning worker, for operator acceptance |

---

<!-- ANCHOR:adr-003-context -->
### Context

R26 and R6 need `checkStatus`, `producer`, `verifier`, `verifierRelation` and an evidence id on each self-check row. The workflow speaks `deep_review.claim_adjudication` today [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-review-ledger-schema/deep-review-ledger-schema.ts:489-503]. A reserved stem `deep_review.claim_adjudication_recorded` exists with `adjudicationOutcome` but has no writer [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-review-ledger-schema/deep-review-ledger-types.ts:790].

### Constraints

- Rows written before this phase must still validate and project.
- Phase 001 records `reviewer: {executor, model}`, so identity uses the same object shape.
<!-- /ANCHOR:adr-003-context -->

---

<!-- ANCHOR:adr-003-decision -->
### Decision

**We chose**: Five optional check fields on `deep_review.claim_adjudication`, with `producer` and `verifier` as `{executor, model}` objects, plus three optional reproduction fields, `reproductionStatus`, `reproductionObservedExit` and `reproductionTail`.

**How it works**: The schema adds them with `optionalFieldRule`, the pattern the stem already uses for `findingId` and `finalSeverity`. The gateway heredoc writes them and the reducer reads them.
<!-- /ANCHOR:adr-003-decision -->

---

<!-- ANCHOR:adr-003-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Optional fields on the spoken stem** | Old rows valid, one producer, one reader | The row grows | 8/10 |
| Speak the reserved stem | A richer typed record | Twelve mandatory fields such as `claimDigest` and `validatorFingerprint` that nothing produces today | 4/10 |
| A new stem for the check alone | Clean separation | A second row per finding that the reducer must join | 5/10 |

**Why this one**: It is the smallest change that keeps every existing row and reader working.
<!-- /ANCHOR:adr-003-alternatives -->

---

<!-- ANCHOR:adr-003-consequences -->
### Consequences

**What improves**:
- One row tells the severity, the status and who checked it.
- Siblings read one identity shape across deep-loop and deep-review.

**What it costs**:
- The reserved stem stays reserved. Mitigation: none needed, its census entry already says so.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| A field name clash with sibling 005 evidence fields | L | 005 adds fields to iteration evidence rows, not to this stem |
<!-- /ANCHOR:adr-003-consequences -->

---

<!-- ANCHOR:adr-003-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | No field carries the check outcome today |
| 2 | **Beyond Local Maxima?** | PASS | Three homes compared |
| 3 | **Sufficient?** | PASS | Five optional check fields and three optional reproduction fields |
| 4 | **Fits Goal?** | PASS | R26 and R6 both write here |
| 5 | **Open Horizons?** | PASS | The reserved stem can still be adopted later |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-003-five-checks -->

---

<!-- ANCHOR:adr-003-impl -->
### Implementation

**What changes**:
- `deep-review-ledger-schema.ts` and `deep-review-ledger-types.ts`.
- `buildClaimAdjudicationByFinding` in `reduce-state.cjs`.

**How to roll back**: Revert WP1. Optional fields left in old rows are ignored by the reverted reducer.
<!-- /ANCHOR:adr-003-impl -->
<!-- /ANCHOR:adr-003 -->

---

<!-- ANCHOR:adr-004 -->
## ADR-004: Refutation is one iteration before the verdict locks, recorded by its own stem

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Phase 004 planning worker, for operator acceptance |

---

<!-- ANCHOR:adr-004-context -->
### Context

The self-check only visits active P0 and P1 findings [SOURCE: .skilled/commands/deep/assets/deep-review.yaml:2283], so a clean run is never challenged. R7 asks for one bounded hunt on PASS or CONDITIONAL.

### Constraints

- The refutation must not reopen convergence or count as a loop iteration on resume.
- The verdict line and enum stay unchanged.
<!-- /ANCHOR:adr-004-context -->

---

<!-- ANCHOR:adr-004-decision -->
### Decision

**We chose**: A `step_refutation_pass` between `step_adversarial_selfcheck` and `step_derive_verdict` that dispatches one iteration and appends a `deep_review.refutation_pass` event.

**How it works**: The step reads a provisional verdict from `review-verdict.cjs`. On PASS or CONDITIONAL it dispatches one iteration marked `kind: refutation` through the existing executor branch. New P0 or P1 findings pass the packet gate and the self-check, then the verdict step runs as today. A FAIL, a zero-iteration stop or `--no-refutation` appends a `skipped` event with its reason and dispatches nothing. A fan-out root skips the step and states it in the report only, because the root has no state log before closeout. A dry run never reaches the step.
<!-- /ANCHOR:adr-004-decision -->

---

<!-- ANCHOR:adr-004-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **One iteration before the verdict, own stem** | Bounded, reuses dispatch, auditable | One extra iteration per clean run | 8/10 |
| Reopen the loop with a refutation dimension | Full convergence machinery | Unbounded and changes stop math | 3/10 |
| A judge-only pass by the verifier executor | Cheap | A judge without the tree cannot find a missed defect | 4/10 |
| Optional fields on an existing row | No new stem | Mixes a run-level outcome into per-finding rows | 4/10 |

**Why this one**: It matches the study's bounded shape and keeps the stop math untouched.
<!-- /ANCHOR:adr-004-alternatives -->

---

<!-- ANCHOR:adr-004-consequences -->
### Consequences

**What improves**:
- A false PASS gets one targeted challenge.
- The report says whether the challenge found anything.

**What it costs**:
- One iteration per clean run. Mitigation: `--no-refutation` opts out.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| Weak P1s from a hunting prompt | M | The packet gate and the cross-executor check run on every new finding |
| The refutation iteration read as normal on resume | M | `convergence.cjs` skips `kind: refutation` rows in `orderedIterationRecords` and the stuck and failure counts, and `step_compile_review_report` leaves them out of the zero-iteration check |
<!-- /ANCHOR:adr-004-consequences -->

---

<!-- ANCHOR:adr-004-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | Nothing challenges a clean verdict today |
| 2 | **Beyond Local Maxima?** | PASS | Four shapes compared |
| 3 | **Sufficient?** | PASS | One step and one stem |
| 4 | **Fits Goal?** | PASS | R7 is P1 |
| 5 | **Open Horizons?** | PASS | Sibling 010 fixtures can size it later |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-004-five-checks -->

---

<!-- ANCHOR:adr-004-impl -->
### Implementation

**What changes**:
- `step_refutation_pass` in `deep-review.yaml`.
- The `deep_review.refutation_pass` stem and its reducer fold.
- The `kind: refutation` skip in `convergence.cjs`.

**How to roll back**: Revert the WP3 commit, or pass `--no-refutation` per run.
<!-- /ANCHOR:adr-004-impl -->
<!-- /ANCHOR:adr-004 -->

---

<!-- ANCHOR:adr-005 -->
## ADR-005: Refutation focus comes from the dimension yield, a miss is a refutation-raised finding

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Phase 004 planning worker, for operator acceptance |

---

<!-- ANCHOR:adr-005-context -->
### Context

R7 targets the highest-risk dimension and R49 asks for per-dimension confirmed and rejected counts that steer effort. The canonical order is fixed today [SOURCE: .skilled/commands/deep/assets/deep-review.yaml:858-872] and the registry only tracks coverage booleans [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/reduce-state.cjs:1353-1384].

### Constraints

- One run has few findings, so any rate is noisy.
- Cross-run history belongs to sibling 012.
<!-- /ANCHOR:adr-005-context -->

---

<!-- ANCHOR:adr-005-decision -->
### Decision

**We chose**: Pick the dimension with the highest share of refuted plus abstained checks among its P0 and P1 claims, `(refuted + abstained) / max(1, raised)`, ties and an empty yield broken by the canonical order. `missRate` stays a reported field that becomes informative only once 012 accumulates refutation outcomes across runs.

**How it works**: `buildDimensionYield` counts per dimension and computes the pick share, which exists before the refutation pass runs, and `missRate = refutationRaised / max(1, confirmed + refutationRaised)`, which counts a miss only when the refutation pass raised the finding. Inside one run `missRate` is 0 in every dimension when the pick is made, so it cannot steer the pick. False positives are reported as a separate noise count. The yield is advisory and no gate reads it. The study's coverage weighting by the observed miss rate is limited to the refutation focus in this phase, because a per-run miss rate is noise until runs accumulate.
<!-- /ANCHOR:adr-005-decision -->

---

<!-- ANCHOR:adr-005-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Yield signal, canonical tie break** | Reproducible and data driven | Thin data in one run | 7/10 |
| Fixed canonical order | Simplest | Ignores where defects were found | 5/10 |
| Model chooses | Flexible | Not reproducible | 3/10 |
| Count re-review findings as misses too | More data | Needs joins across generations | 4/10 |

**Why this one**: It ties R49 to a real consumer without letting a noisy rate touch the verdict.
<!-- /ANCHOR:adr-005-alternatives -->

---

<!-- ANCHOR:adr-005-consequences -->
### Consequences

**What improves**:
- The refutation goes to the dimension whose checks most often refuted or could not confirm a claim in this run.
- Readers see per-dimension yield with its sample size.

**What it costs**:
- Early runs fall back to canonical order. Mitigation: that is today's behavior.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| A misleading rate on a tiny sample | L | Print the sample size and keep the block advisory |
<!-- /ANCHOR:adr-005-consequences -->

---

<!-- ANCHOR:adr-005-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | R7 needs a rule for which dimension |
| 2 | **Beyond Local Maxima?** | PASS | Four rules compared |
| 3 | **Sufficient?** | PASS | One reducer function |
| 4 | **Fits Goal?** | PASS | Feeds R7 and satisfies R49 |
| 5 | **Open Horizons?** | PASS | Sibling 012 can accumulate it across runs |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-005-five-checks -->

---

<!-- ANCHOR:adr-005-impl -->
### Implementation

**What changes**:
- `buildDimensionYield` in `reduce-state.cjs`.
- The focus binding in `step_refutation_pass`.

**How to roll back**: Revert WP4. The refutation step then uses the canonical order.
<!-- /ANCHOR:adr-005-impl -->
<!-- /ANCHOR:adr-005 -->

---

<!-- ANCHOR:adr-006 -->
## ADR-006: The orchestrator runs an optional reproduction in a scratch copy

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Phase 004 planning worker, for operator acceptance |

---

<!-- ANCHOR:adr-006-context -->
### Context

Claim packets carry argued evidence only [SOURCE: .skilled/commands/deep/assets/deep-review.yaml:2029]. R15 adds an optional runnable reproduction for correctness and security P0s. The study rejected requiring one for every finding class [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/research.md:257].

### Constraints

- A model-written command must never run in the live tree.
- Docs and design findings have no command to run.
<!-- /ANCHOR:adr-006-context -->

---

<!-- ANCHOR:adr-006-decision -->
### Decision

**We chose**: `run-reproduction.cjs`, called by the workflow, runs the command in a copy under `{artifact_dir}/repro/<findingId>` with a timeout, only for correctness and security P0 packets that carry one.

**How it works**: The helper refuses a working directory outside the scratch root, compares the exit with `observedExit` and prints `reproduced`, `not-reproduced` or `not-run`. A not-reproduced P0 reaches the Referee as counterevidence. On a re-review the rerun counts as command evidence for that finding's replay row.
<!-- /ANCHOR:adr-006-decision -->

---

<!-- ANCHOR:adr-006-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Orchestrator in a scratch copy, optional** | Checks the claim and protects the tree | Copy cost on large targets | 7/10 |
| Recorded only, never run | No execution risk | Argued blockers stay unchecked | 4/10 |
| The verifier executor runs it | Independent | Ties R15 to R6 availability | 5/10 |
| Required for every finding | Uniform | Docs and design findings have no command | 2/10 |

**Why this one**: It is the only option that checks the claim without risking the tree or depending on a second executor.
<!-- /ANCHOR:adr-006-alternatives -->

---

<!-- ANCHOR:adr-006-consequences -->
### Consequences

**What improves**:
- A blocker that does not reproduce reaches the Referee as counterevidence.
- Fixers get a ready before and after check.

**What it costs**:
- One copy and one run per reproduced P0. Mitigation: timeout and scope to correctness and security P0s.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| A command reaches outside the copy through an absolute path | M | Run with the copy as working directory, refuse an outside path and test it with a sentinel hash |
| A secret in the output tail | L | Store a short tail through the gateway in the declared `reproductionTail` field, which sibling 009 redacts |
<!-- /ANCHOR:adr-006-consequences -->

---

<!-- ANCHOR:adr-006-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | No packet carries an executable check today |
| 2 | **Beyond Local Maxima?** | PASS | Four options compared |
| 3 | **Sufficient?** | PASS | One helper and one optional field |
| 4 | **Fits Goal?** | PASS | R15 in scope |
| 5 | **Open Horizons?** | PASS | 009 guards can wrap the helper later |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-006-five-checks -->

---

<!-- ANCHOR:adr-006-impl -->
### Implementation

**What changes**:
- New `.skilled/skills/system-deep-loop/runtime/scripts/run-reproduction.cjs`.
- Validation in `step_post_iteration_claim_adjudication`.

**How to roll back**: Revert WP5. Packets with a `reproduction` field still validate because the field stays optional.
<!-- /ANCHOR:adr-006-impl -->
<!-- /ANCHOR:adr-006 -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision. The options are included so the record preserves the full offered choice set.
<!-- /ANCHOR:operator-answers-verbatim -->
