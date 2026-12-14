---
title: "Feature Specification: Phase 1: loop-verify-review-gate"
description: "In :auto a loop is pinned as soon as its contract check passes, so the agent that drafted each verify is the only judge of whether it can fail. A verify swap mid-run always stops for a person. This phase adds a second-executor review of every mutating verify before the :auto pin and on every verify swap."
trigger_phrases:
  - "loop verify review gate"
  - "phase 1 loop verify review gate"
  - "verify review before auto pin"
  - "second executor verify review"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 1: loop-verify-review-gate

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-13 |
| **Branch** | `worktrees/726-omega-recs-build` |
| **Parent Spec** | ../spec.md |
| **Phase** | 1 of 12 |
| **Predecessor** | None |
| **Successor** | 002-loop-runner-record-rows |
| **Handoff Criteria** | Every criterion in `acceptance-criteria.md` is Met. The deep-loop node suite passes with no failures and at least 113 tests. Strict validation prints `RESULT: PASSED` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 1** of the omega recommendations build, the phase parent `specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build`. It builds the omega study's R5 and closes the open half of R2.

**Build order**: a phase starts once every phase it depends on is built. This phase depends on no other phase, so it can start at once, beside 004. Phases 002 and 010 start after this phase. Phase 012 starts after every other phase. The parent spec `../spec.md` holds the full build order.

**Scope Boundary**: The independent verify review for `/deep:loop` only. One new runner subcommand pair, one new row kind, two new `rebind` flags, one new workflow step and the docs that describe them. No executor confinement, no failure signature, no new deep-review behavior.

**Dependencies**:
- R1 to R4 already built in `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs`: protected digests, the always-true detector, baseline rows and the failure cap.
- The omega study at `specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/research.md`, rows R2 and R5 of section 11 and their detail sections.
- The `system-cli-orchestration` cli modes, which dispatch the reviewer.

**Deliverables**:
- `loop.cjs review-prompt` and `loop.cjs review`, which print the reviewer prompt and record the reviewer's verdict as a `kind: "verify_review"` row.
- `loop.cjs rebind --require-review`, which refuses a pin unless a passing review covers the current contract, and `loop.cjs rebind --no-review`, which records an explicit operator opt-out on the pin row.
- A `step_verify_review` step in `deep-loop.yaml`, run before the pin in both modes and on every verify swap.
- The base `isWorkRow` helper that sibling 002 extends.
- Matching updates to `loop-contract.md`, the mode docs, the command doc and assets, the feature catalog and the playbook.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
In `:auto`, `step_auto_ready` proceeds to the pin as soon as `step_check_contract` exits 0 [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:52-54] and the command doc says the same [SOURCE: .skilled/commands/deep/loop.md:74]. `check` judges only shape. Its one semantic verify test is the always-true detector [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:280-323], called at check [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:453-454], so a verify that passes whether or not the item's work was done is pinned and trusted. The baseline from R3 catches a verify that already passes on the untouched tree [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1395-1401] but not one that checks the wrong thing after the change. A verify swap must match an edited `loop.md` cell [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1300-1301], and the workflow then requires operator approval "in :auto and :confirm" [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:70], so an unattended run cannot repair a wrong bar at all.

### Purpose
Every mutating verify that a `:auto` run pins or swaps has been scored by an executor that did not draft it. That verdict sits in the state log beside the contract it covers.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/
ℹ tests 113
ℹ suites 0
ℹ pass 113
ℹ fail 0

$ node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs review --packet specs
{"ok":false,"errors":["unknown subcommand. usage: next, record, status, rebind or check --packet <dir>"]}
exit=2
```

The suite floor of 113 in this packet comes from that block. The runner has no review command, and `rg -n "review" .skilled/commands/deep/assets/deep-loop.yaml` finds no review step. Its four hits are the verb "review" in the rebind routing and finding-count prose [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:18] [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:68] [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:88] [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:101].
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add `loop.cjs review-prompt --packet <dir>`, which prints the reviewer prompt with the three questions and the answer format the parser reads.
- Add `loop.cjs review --packet <dir>`, which parses the reviewer's raw answer from a file and appends one `kind: "verify_review"` row with the reviewer identity, the per-item scores and a verdict.
- Add `rebind --require-review`, which refuses the pin unless the latest review passed and covers the current contract digests, and which refuses any change beyond a verify cell once a contract is approved.
- Add `rebind --no-review`, which appends the pin row with `review_opt_out: true`, and the `/deep:loop --no-review` opt-out for :auto.
- Add `step_verify_review` to `deep-loop.yaml`, before the pin in both modes and inside `gate_rebind_approval` for a verify change. It blocks in `:auto` and is shown to the operator in `:confirm`.
- Add the `--review-executor` and `--review-model` flags to `/deep:loop`, and update the contract doc, mode docs, command assets, feature catalog and playbook.

### Out of Scope
- The deep-review cross-executor self-check (R6) - sibling 004 owns it.
- Proof that the reviewer really ran read-only (R19) - sibling 009 owns the capability probe.
- Redaction of the stored reviewer output tail (R42) - sibling 009 owns redaction of state rows.
- Review of non-mutating items - the study scopes R5 to mutating verifies, and a read-only item cannot change the tree its verify reads.
- A reviewer chosen automatically from installed CLIs - ADR-003 rejects it.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs | Modify | `review-prompt` and `review` subcommands, `rebind --require-review`, `rebind --no-review`, `isWorkRow` at the six row-kind filters |
| .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs | Modify | Verdict parsing, native refusal, the rebind gate, status isolation, prompt round trip, workflow text |
| .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md | Modify | The new row kind, the two subcommands, the rebind flag and the refusal messages |
| .skilled/skills/system-deep-loop/deep-loop/SKILL.md | Modify | Name the review step and the two subcommands |
| .skilled/skills/system-deep-loop/deep-loop/README.md | Modify | State what the review asks and when it blocks |
| .skilled/commands/deep/loop.md | Modify | Argument hint with `--no-review`, the `:auto` start rule and the workflow summary |
| .skilled/commands/deep/assets/deep-loop.yaml | Modify | `step_verify_review`, the `:auto` pin rule, the `step_resume_check` condition that counts a resume only when the state file holds a row carrying `contract`, and the verify-change branch of `gate_rebind_approval` |
| .skilled/commands/deep/assets/deep-loop-presentation.txt | Modify | Review verdict in the approval displays and the two new stop displays |
| .skilled/skills/system-deep-loop/deep-loop/feature-catalog/feature-catalog.md | Modify | Index the two new entries |
| .skilled/skills/system-deep-loop/deep-loop/feature-catalog/runner-commands/review-command.md | Create | Describe `review-prompt`, `review` and the row |
| .skilled/skills/system-deep-loop/deep-loop/feature-catalog/safety-guards/verify-review-gate.md | Create | Describe the gate and what it cannot prove |
| .skilled/skills/system-deep-loop/deep-loop/feature-catalog/runner-commands/rebind-command.md | Modify | Document `--require-review` |
| .skilled/skills/system-deep-loop/deep-loop/feature-catalog/command-surface/execution-modes.md | Modify | Document the `:auto` review requirement |
| .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/manual-testing-playbook.md | Modify | Register the new scenarios |
| .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/state-binding/verify-swap-needs-rebind.md | Modify | Add the review-authorized swap path |
| .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/command-flow/auto-verify-review-gate.md | Create | Scenario for a failing and an unavailable review in `:auto` |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files. Every requirement here builds R5. REQ-005 also closes the open half of R2.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | (R5) `loop.cjs review --packet <dir> --executor <kind> [--model <name>] --output <file>` reads the reviewer's answer, parses it fail-closed and appends one `kind: "verify_review"` row carrying `ts` (ISO time, as on every row), `reviewer: {executor, model}`, `reviewed` (the current goal, loop and protected digests), `items` with `independent`, `covers`, `fails_on_wrong` and `flaw` per mutating item, `verdict`, `output_sha256`, `output_tail`, `packet_path` and `worktree`. The verdict is `pass` only when every mutating item appears once with three yes answers. `--unavailable --reason <text>` appends `verdict: unavailable`. `--executor native` and an unknown kind are refused. The row never carries a `contract` field. When --model is absent the row stores `reviewer.model: null`. |
| REQ-002 | (R5) `loop.cjs review-prompt --packet <dir>` prints the goal.md Loop row, each mutating item's id, evidence bar and verify, the protected paths, the three questions and the exact answer lines `review` parses. It launches nothing. |
| REQ-003 | (R5) `rebind --require-review` refuses unless the latest `verify_review` row has `verdict: pass` and its `reviewed` digests equal the current contract digests. When an approved contract exists, it also refuses a changed goal.md or protected file. `rebind` stores `loop_shape_sha256`, the sha256 of the JSON checkPacket result with every item's `verify` removed. When an approved contract exists, `rebind --require-review` refuses with `verify review authorizes only a verify cell change; run rebind after operator approval` if the approved row's `loop_shape_sha256` is missing or differs from the current one. With no approved contract (the first pin) this check does not apply. So a review can authorize only a verify cell change. `rebind` without the flag is unchanged apart from storing the new field. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-004 | (R5) `deep-loop.yaml` runs `step_verify_review` after `step_check_contract` exits 0 in both modes. In `:auto` the pin is `rebind --require-review`, and a `fail` or `unavailable` verdict stops the run before round one with the reviewer's flaws named, or with `--review-executor`, `--no-review` and `:confirm` named when no reviewer was given. In `:confirm` the verdict is shown at `gate_confirm` and the operator decides. A resume skips the review only when `loop-state.jsonl` holds a row carrying `contract`. `step_resume_check` gains that fourth condition, so a state file that holds only `verify_review` rows from a failed or unavailable review routes to `step_check_contract` on the existing `loop.md`, and the review and the pin run again before round one. |
| REQ-005 | (R5, R2) For a verify-cell change, `gate_rebind_approval` runs `step_verify_review` on the edited contract. In `:auto` a passing review authorizes `rebind --require-review` without a person, and a `fail` or `unavailable` verdict stops with `verify change needs approval`. In `:confirm` the verdict is shown and the operator approves. Protected-file, goal.md, baseline-skip, failure-cap and binding changes, and every other `loop.md` change beyond a verify cell, stay operator-only in both modes. The runner enforces the `loop.md`, goal.md and protected-file parts through the REQ-003 refusals. |
| REQ-006 | (R5) The six row-kind filters in `loop.cjs` read one `isWorkRow(row)` helper that accepts only a row with no `kind`, so a `verify_review` row never changes `status`, readiness, findings or the failure count. |
| REQ-007 | (R5) `loop-contract.md`, the deep-loop `SKILL.md` and `README.md`, `.skilled/commands/deep/loop.md` with its workflow and presentation assets, the feature catalog and the playbook describe the review, its row, its refusals and what it cannot prove. |
| REQ-008 | (R5) The deep-loop node suite passes with no failures after every work package and never reports fewer than 113 tests. No test is deleted to make a rule fit. |
| REQ-009 | (R5, operator decision OD-001) `rebind --no-review` appends the pin row with `review_opt_out: true` and otherwise behaves like plain `rebind`. `rebind --no-review --require-review` exits 2. `/deep:loop --no-review` in `:auto` skips `step_verify_review`, writes no `verify_review` row and pins and rebinds with `rebind --no-review`. A verify-cell swap under it stops with `verify change needs approval`. `--no-review` with `--review-executor` is a usage error. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:decisions -->
## Rule Decisions

The choices the plan rests on are fixed here and argued in `decision-record.md`. All are Proposed until the build starts.

| ADR | Rule | Choice and reason |
|-----|------|-------------------|
| ADR-001 | Blocking or advisory | Blocking in `:auto`, shown to the operator in `:confirm`. An advisory row nobody reads changes nothing unattended, and in `:confirm` the operator is already the independent judge. |
| ADR-002 | Where the gate is enforced | In the runner through `rebind --require-review`, which compares the review's digests with the current contract. A prose-only gate relies on the agent R5 exists to check. |
| ADR-003 | No second executor in `:auto` | Required by default. Stop before round one and name `--review-executor`, `--no-review` and `:confirm`. An explicit `--no-review` opt-out is recorded as `review_opt_out: true` on the pin row. |
| ADR-004 | A swap in `:auto` | A passing review of the edited contract authorizes a verify-cell change without a person. Every other contract change stays operator-only. |
| ADR-005 | Reviewer choice and verdict channel | A `/deep:loop` flag picks the reviewer, never `loop.md` and never `native`. The runner parses the reviewer's own output file instead of trusting a caller-supplied verdict. |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: An `:auto` run whose mutating verify the reviewer marks `fails_on_wrong=no` never reaches round one, and its stop names the flaw.
- **SC-002**: `rebind --require-review` refuses with no review row, refuses a review of an older `loop.md` and accepts a passing review of the current one.
- **SC-003**: An `:auto` run with a mutating item and no `--review-executor` stops before round one with a message that names `--review-executor`, `--no-review` and `:confirm`, and the same run with `--no-review` pins a row carrying `review_opt_out: true`.
- **SC-004**: An `:auto` verify swap with a passing review continues without an operator, and one with a failing review stops with `verify change needs approval`.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | R1 to R4 in `loop.cjs`, which the gate sits on | A changed digest or refusal shape moves the new checks | Read `contractDigests`, `runRunner` and `validateRecordOptions` before editing and keep their messages and exit codes |
| Dependency | The `system-cli-orchestration` cli modes | No dispatch path for the reviewer | The step records `unavailable` and `:auto` stops, so a broken CLI never becomes a pass |
| Blocks | Sibling 002-loop-runner-record-rows | 002 adds `started`, `final` and `rollback` rows to the same file | This phase owns the base `isWorkRow(row)`. 002 adds a not-superseded check inside it and keeps the isWorkRow(row) signature and its call sites. 002 rebases its `deep-loop.yaml` edits on this phase |
| Coordinates | Sibling 004-review-second-opinion | Two phases record a second executor's identity | Both use `{executor, model}`, the shape this phase introduces on the review row |
| Risk | The orchestrator writes the reviewer answer file itself | A forged pass | The row stores `output_sha256`, executor and model so the claim is auditable. Protected and goal changes stay operator-only and the contract doc states this limit plainly |
| Risk | Every existing `:auto` user without a second CLI now stops | High for those users | The stop names `--review-executor`, `--no-review` and `:confirm`, and ADR-003 records the operator decision |
| Risk | A strict reviewer blocks real work | Med | `:confirm` lets the operator override at the gate |
| Risk | A lax reviewer authorizes a weak swap in `:auto` | Med | The always-true refusal, the baseline and the failure cap stay in force after the swap |
| Risk | A review row read as a work row | Med, a later kind that carries `item` and `status` would count as work | `isWorkRow` at all six filters, proven by a status isolation test |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: The review adds one reviewer dispatch per new contract and one per verify swap, never one per item run.
- **NFR-P02**: `review` and `rebind --require-review` run no verify command and launch no executor. They read goal.md, loop.md, the protected files, the state file and, for `review`, the `--output` file. Their only subprocess is the existing `git rev-parse` in `resolveBinding`.

### Security
- **NFR-S01**: No :auto run with a mutating item reaches round one without a passing review row whose digests match the pinned contract, unless its pin row carries `review_opt_out: true` from an explicit `--no-review`. A rerun after a failed or unavailable review is not a resume, because its state file holds no row carrying `contract`.
- **NFR-S02**: The reviewer prompt names protected paths but does not embed file contents, so the reviewer reads them read-only itself.

### Reliability
- **NFR-R01**: An unparseable reviewer answer yields `verdict: fail`, never `pass`.
- **NFR-R02**: A state log with no `verify_review` row reads exactly as it does today.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: an empty answer file, or one with no `ITEM` line, records `verdict: fail` with a flaw naming each missing item.
- Maximum input: a loop with every item mutating gets one `ITEM` line per item, and the stored `output_tail` keeps the last 2000 characters like a run row.
- No mutating item: `step_verify_review` dispatches no reviewer and writes no row, and `rebind --require-review` accepts a contract whose checkPacket result has no item with `mutates` true without a review row. An :auto run with no mutating item does not need --review-executor.
- Rerun after a failed review: the state file holds only `verify_review` rows and no row carrying `contract`, so `step_resume_check` does not count it as a resume and the run goes back through `step_check_contract`, the review and the pin.
- Failure path: `review --executor native` exits 1 with no row. `rebind --require-review` with no passing current review exits 1 with no row. A usage error exits 2.
- Opt-out: `:auto` with `--no-review` writes no review row, and its pin row carries `review_opt_out: true`. `--no-review` with `--review-executor` exits 2.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 10/25 | One runner script, its tests, the workflow asset and about a dozen docs |
| Risk | 11/25 | Changes when `:auto` may start and adds a path that replaces an operator approval |
| Research | 5/20 | The study, the runner, the workflow and both omega sources were read before authoring |
| **Total** | **26/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None blocks the build. The study's open question on second-executor availability is answered by ADR-003.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- Parent packet: ../spec.md
- Research: ../../009-omega-study/research/research.md, rows R2 and R5
- Contract: .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md
- Runner: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs
- Decisions: decision-record.md
