---
title: "Feature Specification: Verify Integrity"
description: "The loop runner cannot tell a verify that proves an item from one that proves nothing. A scorer its own verify calls sits outside the contract digest, a repaired row can swap the verify for a command that always passes, nothing runs the verify before the change and one item can fail without limit."
trigger_phrases:
  - "verify integrity"
  - "protected files contract digest"
  - "vacuity baseline"
  - "loop failure cap"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Verify Integrity

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P0 |
| **Status** | Complete |
| **Created** | 2026-12-12 |
| **Branch** | `worktrees/673-dynamic-loop-mode` |
| **Parent Spec** | ../spec.md |
| **Phase** | 13 of 13 |
| **Predecessor** | 012-loop-runner-hardening |
| **Successor** | None |
| **Handoff Criteria** | The five work packages meet their acceptance criteria, the deep-loop node suite passes with no failures and strict validation prints `RESULT: PASSED` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is phase 13 of the dynamic loop mode phase parent.

**Scope Boundary**: The four integrity rules the omega study names R1 to R4, plus the docs and command flow that describe them. Each rule closes a way for a loop to record a pass that its own work did not earn. No executor confinement, no independent verify review and no failure-signature rule come in this packet.

**Dependencies**:
- The verified-record guard from phase 012, which runs the declared verify itself and stores the exit code it observed.
- The omega study research, which cites the runner and omega lines behind each rule.
- The operator approval recorded in `decision-record.md`, which selects R1 to R4 as this build.

**Deliverables**:
- A `protected` declaration in `loop.md` whose files join the contract digest.
- A verify swap treated as a contract change, and a refusal of empty or always-true verify commands.
- A baseline run that refuses a verify which already passes on the untouched state.
- A per-item failure cap that stops list and graph loops with `no_progress`.
- Matching updates to `loop-contract.md`, the mode docs, the command assets, the feature catalog and the playbook scenarios.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
`contractDigests` hashes `goal.md` and `loop.md` only [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:387-391], so a self-improvement loop can edit the scorer its verify runs and no row records it. A repaired row may replace the verify with any command, including `true`, because only the presence of `--new-cmd` is checked [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:963] and that command becomes the one `record --run` executes [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:901]. A verify that already passes on the untouched tree still records `verified` when it exits zero [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1037], and a failed item stays recoverable with no count [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:897], so a list or graph loop can retry one item forever.

### Purpose
Make every recorded pass rest on a verify that could have failed, that the contract pinned, and that has a bounded number of attempts.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior

```text
$ node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/
ℹ tests 93
ℹ suites 0
ℹ pass 93
ℹ fail 0
```

The suite count of 93 in this packet comes from that block. The current contract covers two files and no protected file, the repaired row accepts any `new_cmd`, no baseline row exists and `getStatus` returns `no_progress` for rotation shapes only [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:699-760].
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add an optional `protected` line to `loop.md` and hash each listed file into `contractDigests`, so the existing changed-contract refusal and `rebind` cover a scorer, a baseline or a verify input.
- Treat a repaired row whose `new_cmd` differs from the declared verify as a contract change, and refuse an empty, whitespace-only or always-true verify at check and at repair.
- Run the verify of a mutating unit once against the untouched state, record the result as a baseline row and refuse a later `verified` when that baseline passed, unless `loop.md` opts the unit out with a reason.
- Count failed rows per unit and stop list and graph loops with `no_progress` once the cap is reached, naming the unit.
- Rewrite `loop-contract.md`, the deep-loop `SKILL.md` and `README.md`, the command doc and its workflow asset, the feature catalog entries and the affected playbook scenarios to describe the four rules.

### Out of Scope
- Preventive executor confinement (R10) - the omega study leaves the macOS path an open design question.
- An independent verify review before the `:auto` pin (R5) - it needs a second executor and its own dispatch step.
- An earlier stop on a repeated failure signature (R11) - it depends on the cap this packet adds.
- Any change to `/deep:research` or `/deep:review` - neither reads the loop contract.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs | Modify | Protected digests, swap refusal, baseline rows, failure cap |
| .skilled/skills/system-deep-loop/deep-loop/scripts/loop-verify-command.cjs | Create | Hold the always-true and empty verify detector with its own tests |
| .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop-verify-command.test.cjs | Create | Prove the detector on every accepted and refused form |
| .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs | Modify | Cover the four rules, each with a happy path and a failure case |
| .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md | Modify | Document the protected line, the baseline row, the swap rule and the cap |
| .skilled/skills/system-deep-loop/deep-loop/SKILL.md | Modify | State the four rules in the build and run steps |
| .skilled/skills/system-deep-loop/deep-loop/README.md | Modify | State what a verify must prove and how the cap stops a loop |
| .skilled/commands/deep/loop.md | Modify | Route the new refusals and the baseline step |
| .skilled/commands/deep/assets/deep-loop.yaml | Modify | Record the baseline before dispatch and report the new refusals |
| .skilled/commands/deep/assets/deep-loop-presentation.txt | Modify | Present the swap refusal and the cap stop as their own lines |
| .skilled/skills/system-deep-loop/deep-loop/feature-catalog/feature-catalog.md | Modify | Index the two new safety-guard entries |
| .skilled/skills/system-deep-loop/deep-loop/feature-catalog/safety-guards/verified-record-guard.md | Modify | Describe the baseline, the swap rule and the cap |
| .skilled/skills/system-deep-loop/deep-loop/feature-catalog/safety-guards/protected-files.md | Create | Describe the protected list and its digest |
| .skilled/skills/system-deep-loop/deep-loop/feature-catalog/runner-commands/record-command.md | Modify | Document the refused swap and the baseline row |
| .skilled/skills/system-deep-loop/deep-loop/feature-catalog/runner-commands/check-command.md | Modify | Document the missing protected file and the always-true refusal |
| .skilled/skills/system-deep-loop/deep-loop/feature-catalog/runner-commands/stop-values.md | Modify | Document `no_progress` for the cap on list and graph shapes |
| .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/manual-testing-playbook.md | Modify | Register the new scenarios and their group |
| .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/contract-validation/check-protected-files.md | Create | Scenario for a missing protected file and a changed one |
| .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/dispatch-and-recording/record-swap-refusal.md | Create | Scenario for a refused verify swap and a refused always-true verify |
| .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/dispatch-and-recording/record-baseline-refusal.md | Create | Scenario for a baseline that passes and its opt-out |
| .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/stop-and-status/status-failure-cap.md | Create | Scenario for the cap stop on a list and on a graph |
| .claude/commands/deep/loop.md and the other runtime mirrors | Modify | Synced from the command source by `sync-runtime-mirrors.cjs` |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | `loop.md` may declare `protected: <path>, <path>` relative to the project root. `contractDigests` adds one sha256 per listed file to the row contract, a changed protected file triggers the existing changed-contract refusal and `rebind` re-approves it, and a listed file that is missing or unreadable is a `check` error. |
| REQ-002 | A repaired row whose `new_cmd` differs from the verify declared in `loop.md` is refused in every mode until the operator edits that cell and runs `rebind`. The refusal names the rule decision ADR-013-002 and the two-step repair. |
| REQ-003 | `check` and `record --status repaired` refuse an empty, whitespace-only or always-true verify command, where always-true covers `true`, `:`, `exit 0` and the other forms the detector lists. The refusal names the offending command. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-004 | Before a mutating unit's first run the runner executes its verify once against the untouched state and appends one `kind: "baseline"` row holding the command, the exit code and the output tail. A later `verified` for that unit is refused when the baseline exited zero, unless `loop.md` carries `baseline: skip <id> because <reason>`. |
| REQ-005 | After N failed rows for one unit the loop stops with `no_progress` and a reason that names the unit and the count, for list, graph and rotation shapes. N defaults to 3 and `loop.md` may set it with `failure cap: <n>`. |
| REQ-006 | `loop-contract.md`, the deep-loop `SKILL.md` and `README.md`, `.skilled/commands/deep/loop.md` with its workflow and presentation assets, the feature catalog and the affected single-prompt playbook scenarios describe the four rules and their refusals. |
| REQ-007 | The deep-loop node suite passes with no failures after every work package, so the count that `Measured Behavior` records never falls and no test is deleted to make a rule fit. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:decisions -->
## Rule Decisions

The two decisions the work packages left open are fixed here and repeated in `decision-record.md`. Their ADR ids are the ones the refusals name.

| ADR | Rule | Choice and reason |
|-----|------|-------------------|
| ADR-013-002 | A verify swap differs from the declared verify | Refuse until `rebind`, in `:auto` and in `:confirm`. A recorded approval token would be a second approval mechanism beside the contract digest, and the digest already exists. The operator sees the edited `loop.md` at the rebind and approves it there. |
| ADR-013-003 | When the baseline is captured | At `next` for the first ready mutating unit, so the command runs before any writer touches the tree. `record --run` captures it lazily when no baseline row exists, because a command run after a writer changed the tree proves nothing and the lazy run still refuses the pass. |
| ADR-013-004 | Which rows the cap counts | `failed` rows only, and the cap is read before the `blocked` check, because a failed row still accepts records and the cap has to stop the loop instead. |
| ADR-013-005 | Where a protected path resolves from | The project root, the same directory `record --run` runs the verify in, so one path means one file in both places. |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: A packet that lists a scorer in `protected` refuses every runner command after that scorer changes, and `rebind` restores the loop with the new digest.
- **SC-002**: A repaired row that swaps the verify for `true` is refused, and the same refusal fires on a `loop.md` whose verify cell is `true` or empty.
- **SC-003**: A mutating unit whose verify passes before any writer runs cannot reach `verified`.
- **SC-004**: A list or graph item with three failed rows stops the loop with `no_progress` and a reason that names the item.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The phase 012 runner, which owns `record --run` and the refusal paths | A changed guard shape would move every new refusal | Read `runRunner` and `validateRecordOptions` before editing and keep their exit codes and messages |
| Dependency | The node test suite of 93 tests | A rule that changes an accepted row breaks an existing test | Update the test that the rule changes and record why in `implementation-summary.md` |
| Risk | A legitimate verify passes on the untouched tree, such as a suite that already had the tested behavior | The packet refuses real work | Offer `baseline: skip <id> because <reason>` and require the reason to name what the seed already satisfies |
| Risk | The baseline run has a side effect, such as writing evidence | A baseline run could change the tree it measures | Keep baseline runs to the declared verify, state the risk in `loop-contract.md`, and capture the row before the first write |
| Risk | A protected path is a directory or a generated file | Every record refuses after a routine build | Refuse a directory at check time and document that only files belong in the list |
| Risk | The cap counts a failure the operator already accepted | A loop stops earlier than the operator expected | Record the cap in `loop.md` when a unit needs more attempts, and name the count in the stop reason |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: The baseline adds at most one verify run per mutating unit, under the same 120-second ceiling as a record run.
- **NFR-P02**: The cap check reads rows the state file already holds, so `status` gains no subprocess.

### Security
- **NFR-S01**: A file the verify calls cannot change inside the approved contract without a refusal that stops every runner command.
- **NFR-S02**: No caller-supplied command can become the verify without a new contract digest.

### Reliability
- **NFR-R01**: A baseline row is distinguishable from a record row by its `kind`.
- **NFR-R02**: A stopped loop names the unit and the count that reached the cap.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a `protected` line with no path, a `baseline: skip` line with no id and a `failure cap` with no number are each a `check` error.
- Maximum input: the failure cap accepts any positive integer and defaults to 3 when `loop.md` names none.
- Failure path: a missing protected file, a changed protected file, a swapped verify and a passed baseline each refuse the write and leave the state file unchanged.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 8/25 | One runner script and one new helper, with docs, command assets and four playbook scenarios |
| Risk | 9/25 | Every rule changes a refusal path that a live loop depends on |
| Research | 5/20 | The omega study and the runner were read before authoring |
| **Total** | **22/70** | Level 2 |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None. The two open rule choices are decided in `## Rule Decisions` above and repeated in `decision-record.md`.

<!-- /ANCHOR:questions -->

## RELATED DOCUMENTS

- Parent packet: ../spec.md
- Research: ../009-omega-study/research/research.md, sections R1 to R4
- Contract: .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md
- Runner: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs
- Operator approval: decision-record.md
