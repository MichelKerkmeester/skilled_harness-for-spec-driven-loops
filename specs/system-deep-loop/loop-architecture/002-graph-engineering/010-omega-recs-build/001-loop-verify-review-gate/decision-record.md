---
title: "Decision Record: Phase 1: loop-verify-review-gate"
description: "The five design choices behind the R5 verify review gate: blocking per mode, runner enforcement, the missing-reviewer stop, review-authorized swaps and how the reviewer and its verdict are chosen and recorded."
trigger_phrases:
  - "loop verify review gate decision record"
  - "verify review blocking or advisory"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/001-loop-verify-review-gate"
    last_updated_at: "2026-12-13T07:30:00Z"
    last_updated_by: "spec-worker"
    recent_action: "Recorded five proposed ADRs for the verify review gate"
    next_safe_action: "Accept or amend the ADRs, then build WP1 in tasks.md"
    blockers: []
    key_files:
      - "spec.md"
      - "plan.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-001-loop-verify-review-gate"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
# Decision Record: Phase 1: loop-verify-review-gate

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:adr-001 -->
## ADR-001: The review blocks in :auto and informs the operator in :confirm

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Phase planner, pending operator acceptance |

---

<!-- ANCHOR:adr-001-context -->
### Context

The omega study asks for a second executor to score each mutating verify before the `:auto` pin [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/research.md:193-197]. Today `:auto` pins after `check` alone [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:52-54]. The verdict has to do something, and what it does can differ by mode.

### Constraints

- In `:auto` no person reads the contract before round one.
- In `:confirm` the operator already approves the exact `loop.md` on screen [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:41-51].
<!-- /ANCHOR:adr-001-context -->

---

<!-- ANCHOR:adr-001-decision -->
### Decision

**We chose**: A failing or unavailable review stops an `:auto` run before round one, and in `:confirm` the verdict is shown at the approval gate and the operator decides.

**How it works**: `step_auto_ready` proceeds only on `verdict: pass`. `gate_confirm` shows the verdict and the reviewer's flaws beside `loop.md`, and the operator's approval pins with plain `rebind`.
<!-- /ANCHOR:adr-001-decision -->

---

<!-- ANCHOR:adr-001-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Blocking in :auto, advisory in :confirm** | Stops unattended runs on a bad verify and keeps the person in charge where one is present | An operator can pin a verify the reviewer failed | 9/10 |
| Blocking in both modes | One rule everywhere | Overrides the operator the `:confirm` mode exists for | 5/10 |
| Advisory in both modes | No new stop | In `:auto` a row nobody reads changes nothing, which leaves the gap open | 3/10 |

**Why this one**: The review only matters where no one else judges the verify, and that is `:auto`.
<!-- /ANCHOR:adr-001-alternatives -->

---

<!-- ANCHOR:adr-001-consequences -->
### Consequences

**What improves**:
- An `:auto` run cannot start on a verify the reviewer says would pass a wrong answer.
- `:confirm` gains information without losing operator authority.

**What it costs**:
- A strict reviewer can stop a valid `:auto` run. Mitigation: rerun in `:confirm` and approve.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| A reviewer misreads the evidence bar and fails a good verify | M | The stop prints each flaw, so the operator can see a misread and switch to `:confirm` |
<!-- /ANCHOR:adr-001-consequences -->

---

<!-- ANCHOR:adr-001-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | The study names this gap and no check covers it today |
| 2 | **Beyond Local Maxima?** | PASS | Three placements were compared |
| 3 | **Sufficient?** | PASS | One branch per mode in existing steps |
| 4 | **Fits Goal?** | PASS | It is the R5 requirement |
| 5 | **Open Horizons?** | PASS | Sibling 004 can reuse the same mode split for R6 |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-001-five-checks -->

---

<!-- ANCHOR:adr-001-impl -->
### Implementation

**What changes**:
- `deep-loop.yaml` `step_verify_review`, `step_auto_ready` and `gate_confirm`
- `deep-loop-presentation.txt` approval display and Verify Review Failed display

**How to roll back**: Revert the `deep-loop.yaml` and presentation edits. `step_auto_ready` then pins after `check` as it does at HEAD.
<!-- /ANCHOR:adr-001-impl -->
<!-- /ANCHOR:adr-001 -->

---

<!-- ANCHOR:adr-002 -->
## ADR-002: The runner enforces the gate through rebind --require-review

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Phase planner, pending operator acceptance |

---

<!-- ANCHOR:adr-002-context -->
### Context

A workflow step is prose the orchestrating agent follows. R5 exists because that agent is not an independent judge, so a gate the same agent may skip is weak. The runner cannot know the mode, so a rule in `next` or `record` would also fire in `:confirm`.

### Constraints

- The runner treats the last row carrying `contract` as the approved contract [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1325-1330].
- `rebind` is the only writer of a pin row [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1355-1366].
<!-- /ANCHOR:adr-002-context -->

---

<!-- ANCHOR:adr-002-decision -->
### Decision

**We chose**: `rebind --require-review` refuses unless the latest `verify_review` row passed and its `reviewed` digests equal the current contract digests, and `:auto` always pins with that flag unless the operator gave an explicit `--no-review`, which pins with `rebind --no-review` as ADR-003 records.

**How it works**: `latestPassingReview(rows, digests)` finds the latest review row and compares its digests. When an approved contract exists, the flag also refuses a changed goal.md or protected file, and refuses when the approved row's `loop_shape_sha256` is missing or differs from the sha256 of the current checkPacket result with every `verify` removed. So a review can authorize only a verify cell change. A contract with no mutating item needs no review row. A swap re-reviews every mutating item, so the digest covers the whole contract and one comparison suffices.
<!-- /ANCHOR:adr-002-decision -->

---

<!-- ANCHOR:adr-002-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Runner flag on rebind** | The `:auto` pin is provably preceded by a passing review of the same contract, and `:confirm` is unchanged | The workflow must still pass the flag | 9/10 |
| Workflow YAML only | No runner change | Relies on the agent R5 checks | 3/10 |
| Runner refuses next and record without a review | Hardest to skip | Breaks `:confirm` and every existing test, because the runner cannot tell the modes apart | 2/10 |

**Why this one**: It puts the check in code at the one point every pin passes through, without changing `:confirm`.
<!-- /ANCHOR:adr-002-alternatives -->

---

<!-- ANCHOR:adr-002-consequences -->
### Consequences

**What improves**:
- A stale review cannot pin an edited `loop.md`.
- The review row never approves anything by itself, because it stores `reviewed`, never `contract`.

**What it costs**:
- One new flag and one lookup in `loop.cjs`. Mitigation: two tests cover refusal and acceptance.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| The agent pins `:auto` with plain `rebind` | M | The workflow text test asserts the flag, and the review row's absence is visible in the log |
<!-- /ANCHOR:adr-002-consequences -->

---

<!-- ANCHOR:adr-002-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | Prose-only gating is the gap |
| 2 | **Beyond Local Maxima?** | PASS | Three enforcement points were compared |
| 3 | **Sufficient?** | PASS | One flag on an existing command |
| 4 | **Fits Goal?** | PASS | It enforces REQ-004 and REQ-005 |
| 5 | **Open Horizons?** | PASS | Later row kinds from sibling 002 do not interact with it |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-002-five-checks -->

---

<!-- ANCHOR:adr-002-impl -->
### Implementation

**What changes**:
- `loop.cjs` `parseRunnerArgs`, `runRunner` and the new `latestPassingReview`
- `loop.test.cjs` refusal and acceptance tests

**How to roll back**: Revert the flag in `loop.cjs`. `rebind` without it is unchanged, so no state log needs repair.
<!-- /ANCHOR:adr-002-impl -->
<!-- /ANCHOR:adr-002 -->

---

<!-- ANCHOR:adr-003 -->
## ADR-003: An :auto run needs a reviewer unless the operator opts out with --no-review

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Phase planner, pending operator acceptance |

---

<!-- ANCHOR:adr-003-context -->
### Context

The study leaves open how often an `:auto` run has a second executor and requires the design to say what happens without one [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/research.md:290]. Its R5 change says the step records `review: unavailable` and continues only in `:confirm` [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/research.md:197].

### Constraints

- Current `:auto` users may have only one CLI installed.
- `/deep:loop` has no executor flag today [SOURCE: .skilled/commands/deep/loop.md:3].
- Operator decision 2026-12-13: the reviewer is required for :auto by default, with an explicit --no-review opt-out written to the state log.
<!-- /ANCHOR:adr-003-context -->

---

<!-- ANCHOR:adr-003-decision -->
### Decision

**We chose**: The review is required in :auto by default. With a mutating item and neither --review-executor nor --no-review, the run records a verify_review row with verdict: unavailable and stops, naming --review-executor, --no-review and :confirm. An explicit --no-review on /deep:loop opts out, and the pin is then rebind --no-review, whose row carries review_opt_out: true in loop-state.jsonl.

**How it works**: The workflow runs review --unavailable --reason when the contract has a mutating item, no --no-review was given and the flag is missing or the dispatch fails or times out. rebind --require-review then refuses, so the stop holds in code. With --no-review, step_verify_review dispatches nothing and writes no review row. Every :auto pin and rebind uses rebind --no-review, and a verify-cell swap stops with verify change needs approval. rebind refuses --no-review together with --require-review, and the command refuses --no-review together with --review-executor, each with exit 2.
<!-- /ANCHOR:adr-003-decision -->

---

<!-- ANCHOR:adr-003-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Required by default with a recorded --no-review opt-out** | No silent unreviewed pin, and single-CLI users keep :auto by saying so | The opt-out can become a habit | 9/10 |
| Stop with a named reason | No unreviewed `:auto` pin and the log shows why | Breaks `:auto` for single-CLI users | 8/10 |
| Continue and record unavailable | No behavior change for current users | A silent pass by another route, the exact gap R5 closes | 2/10 |
| Pick a default CLI automatically | No new flag to learn | Guesses at installed and authenticated CLIs and fails in confusing ways | 3/10 |

**Why this one**: Degrading visibly means the run says it was not reviewed, and in `:auto` nobody is there to read that unless the run stops. An explicit --no-review keeps the opt-out visible on the pin row.
<!-- /ANCHOR:adr-003-alternatives -->

---

<!-- ANCHOR:adr-003-consequences -->
### Consequences

**What improves**:
- Answers the study's open question with one rule.

**What it costs**:
- Every :auto run with a mutating item needs --review-executor or an explicit --no-review. Mitigation: the stop message names both flags and :confirm, and an opt-out stays visible in loop-state.jsonl.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| Users drop `:auto` instead of adding a reviewer | M | The execution-modes catalog entry explains the flag and its cost of one dispatch per contract |
<!-- /ANCHOR:adr-003-consequences -->

---

<!-- ANCHOR:adr-003-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | The study requires an answer |
| 2 | **Beyond Local Maxima?** | PASS | Three behaviors were compared |
| 3 | **Sufficient?** | PASS | Reuses the same row kind with one more verdict |
| 4 | **Fits Goal?** | PASS | It is the R5 degrade rule |
| 5 | **Open Horizons?** | PASS | A later default reviewer can be added without changing the row |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-003-five-checks -->

---

<!-- ANCHOR:adr-003-impl -->
### Implementation

**What changes**:
- `loop.cjs` `review --unavailable --reason`
- `deep-loop.yaml` and the Verify Review Unavailable display
- loop.cjs rebind --no-review and the review_opt_out field
- the --no-review branch in deep-loop.yaml and the argument hint in .skilled/commands/deep/loop.md

**How to roll back**: Revert the workflow branch. The `unavailable` verdict stays a valid row value with no consumer.
<!-- /ANCHOR:adr-003-impl -->
<!-- /ANCHOR:adr-003 -->

---

<!-- ANCHOR:adr-004 -->
## ADR-004: A passing review may authorize a verify swap in :auto

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Phase planner, pending operator acceptance |

---

<!-- ANCHOR:adr-004-context -->
### Context

R2 wanted an `:auto` swap to pass through the R5 review or stop [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/research.md:178]. The built half refuses a `new_cmd` that differs from `loop.md` [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1300-1301], and the rebind gate requires operator approval in `:auto` and `:confirm` [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:70]. An unattended run therefore cannot fix a wrong bar.

### Constraints

- Only a verify cell in `loop.md` may change under a review-authorized rebind.
- The always-true refusal, the baseline and the failure cap must stay in force after a swap.
<!-- /ANCHOR:adr-004-context -->

---

<!-- ANCHOR:adr-004-decision -->
### Decision

**We chose**: For a verify-cell change only, a passing review of the edited contract replaces the operator in `:auto`, and every other contract change stays operator-only in both modes.

**How it works**: `gate_rebind_approval` gains a verify-change branch that runs `check`, then `step_verify_review`. In `:auto` a pass leads to `rebind --require-review`, the repaired record and `record --run`. A fail or unavailable verdict stops with `verify change needs approval`. In `:confirm` the verdict is shown and the operator approves as today.
<!-- /ANCHOR:adr-004-decision -->

---

<!-- ANCHOR:adr-004-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Review authorizes a verify swap in :auto** | Unattended runs can repair a wrong bar with an independent check | A lax reviewer can approve a weaker verify | 8/10 |
| Review is advisory and every swap waits for a person | Keeps today's guarantee | An `:auto` run cannot repair a wrong bar, which the study wanted to fix | 4/10 |

**Why this one**: It closes the open half of R2 as the study framed it, bounded to the one edit the review is built to judge.
<!-- /ANCHOR:adr-004-alternatives -->

---

<!-- ANCHOR:adr-004-consequences -->
### Consequences

**What improves**:
- An `:auto` run no longer stalls on every swap.
- Each swap leaves a review row naming the reviewer and its answer hash.

**What it costs**:
- A weaker verify can pass a lax reviewer. Mitigation: the R2 to R4 checks still apply to the new command.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| The agent edits a baseline skip or failure cap in the same `loop.md` change | M | `rebind --require-review` compares `loop_shape_sha256`, the checkPacket result with every `verify` removed, against the approved row and refuses any difference, so those edits need the operator |
<!-- /ANCHOR:adr-004-consequences -->

---

<!-- ANCHOR:adr-004-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | An `:auto` swap cannot proceed at all today |
| 2 | **Beyond Local Maxima?** | PASS | Two options were compared |
| 3 | **Sufficient?** | PASS | One new branch in an existing gate |
| 4 | **Fits Goal?** | PASS | It is R2's stated `:auto` path |
| 5 | **Open Horizons?** | PASS | It reuses the same review row and flag |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-004-five-checks -->

---

<!-- ANCHOR:adr-004-impl -->
### Implementation

**What changes**:
- `deep-loop.yaml` `gate_rebind_approval` and its `wait_for` text
- `deep-loop-presentation.txt` Rebind Approval Display

**How to roll back**: Revert the gate branch. Swaps then wait for an operator in both modes, as at HEAD.
<!-- /ANCHOR:adr-004-impl -->
<!-- /ANCHOR:adr-004 -->

---

<!-- ANCHOR:adr-005 -->
## ADR-005: A command flag picks the reviewer and the runner parses its own answer

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Phase planner, pending operator acceptance |

---

<!-- ANCHOR:adr-005-context -->
### Context

Two choices decide how far the review is independent of the drafting agent: who chooses the reviewer and how its verdict reaches the log. The drafting agent writes `loop.md`, and the runner already refuses caller-supplied exit codes [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1285-1288].

### Constraints

- The loop never launches an executor itself [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:98].
- Executor kinds are fixed in `EXECUTOR_KINDS` [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts:11-21].
<!-- /ANCHOR:adr-005-context -->

---

<!-- ANCHOR:adr-005-decision -->
### Decision

**We chose**: `/deep:loop --review-executor=TYPE [--review-model=X]` picks the reviewer and refuses `native`. `review` parses the reviewer's raw output file fail-closed and stores its sha256, executor and model as `reviewer: {executor, model}`.

**How it works**: The workflow saves the reviewer's full answer under the packet's `scratch/` folder and passes its path with `--output`. The parser accepts only the `ITEM` and `FLAW` lines `review-prompt` printed, so an echoed template or prose yields `fail`. Sibling 004 records its verifier identity with the same `{executor, model}` shape.
<!-- /ANCHOR:adr-005-decision -->

---

<!-- ANCHOR:adr-005-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Command flag and runner-parsed output** | The drafter does not choose its judge, and the verdict comes from the reviewer's text | The runner cannot prove who wrote the file | 8/10 |
| A `review executor:` line in loop.md | Pinned with the contract | The producer picks its own reviewer | 3/10 |
| Caller passes `--verdict pass` | Simplest | A self-reported verdict, the hole the runner already refuses for exit codes | 1/10 |

**Why this one**: It keeps both the choice and the verdict as far from the drafting agent as a runner that launches nothing can.
<!-- /ANCHOR:adr-005-alternatives -->

---

<!-- ANCHOR:adr-005-consequences -->
### Consequences

**What improves**:
- A reviewer answer can be audited by its hash.
- The flag matches `/deep:review --executor` [SOURCE: .skilled/commands/deep/review.md:116].

**What it costs**:
- The orchestrator could still forge the answer file. Mitigation: `loop-contract.md` states the limit and the row keeps the hash and identity for audit.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| Forged answer file | M | Protected and goal changes stay operator-only, and sibling 009 may later prove the reviewer's read-only run |
<!-- /ANCHOR:adr-005-consequences -->

---

<!-- ANCHOR:adr-005-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | The verdict channel decides whether the review is real |
| 2 | **Beyond Local Maxima?** | PASS | Three channels were compared |
| 3 | **Sufficient?** | PASS | String parsing in one file |
| 4 | **Fits Goal?** | PASS | It is how REQ-001 records the verdict |
| 5 | **Open Horizons?** | PASS | Shared identity shape with sibling 004 |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-005-five-checks -->

---

<!-- ANCHOR:adr-005-impl -->
### Implementation

**What changes**:
- `loop.cjs` `review`, `review-prompt` and `parseVerifyReview`
- `.skilled/commands/deep/loop.md` argument hint

**How to roll back**: Revert the subcommands and the flag. No other row reads `verify_review`.
<!-- /ANCHOR:adr-005-impl -->
<!-- /ANCHOR:adr-005 -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| OD-001 | 2026-12-13 | The reviewer stays required for :auto by default, and an operator with no second executor must say so explicitly, so the log shows it | ADR-003 Proposed decision with no opt-out | ADR-003, REQ-009, AC-009 |
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision. The options are included so the record preserves the full offered choice set.

OD-001: the verify reviewer is required for :auto by default, with an explicit --no-review opt-out that is written to the loop state log.
<!-- /ANCHOR:operator-answers-verbatim -->

---
