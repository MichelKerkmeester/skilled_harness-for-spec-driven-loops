---
title: "Feature Specification: Phase 3: loop-scorer-isolation"
description: "The loop runner grades every item with one run of the live scorer in the live project root. A noisy scorer can pass by luck, an unlisted file the scorer imports can change under it, self-improvement loops diagnose and confirm on the same data and a failed edit stays in the working tree."
trigger_phrases:
  - "loop scorer isolation"
  - "phase 3 loop scorer isolation"
  - "noisy verify trials wilson"
  - "pinned scorer copy"
  - "isolated loop workspace"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 3: loop-scorer-isolation

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P2 |
| **Status** | Complete |
| **Created** | 2026-12-13 |
| **Branch** | `worktrees/726-omega-recs-build` |
| **Parent Spec** | ../spec.md |
| **Phase** | 3 of 12 |
| **Predecessor** | 002-loop-runner-record-rows |
| **Successor** | 004-review-second-opinion |
| **Handoff Criteria** | REQ-001 to REQ-006 meet their acceptance criteria, `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` prints `fail 0` with a count at or above the count phase 002 leaves and strict validation prints `RESULT: PASSED` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 3** of the Build the omega study recommendations for the system-deep-loop hub specification (`../spec.md`). It builds the omega study's R27, R28, R33 and R35. In the parent's build order 001 runs first and the three `loop.cjs` phases run one after another as 002, then this phase, then 007.

**Scope Boundary**: How the loop runner grades a mutating item and where that item's edits land. Four opt-in rules, each switched on by a new `loop.md` line or by guidance, so a packet without the new lines behaves exactly as today. No new row kind, no executor dispatch from the runner and no change to `/deep:research` or `/deep:review`.

**Dependencies**:
- R1 to R4 are built at HEAD a6bb5252db2: protected files in the contract digest, `verifyAlwaysSucceeds`, baseline rows and the failure cap [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:325] [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:280] [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1169] [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:380].
- Phase 001 adds the `isWorkRow(row)` predicate and phase 002 extends it with superseded lines. This phase uses it and adds no row kind it would have to learn.
- Phase 002 adds `start --item` (R12), `verify.duration_ms` and `treeFingerprint` (R32), rollback rows (R34) and `final verify:` (R13). REQ-005 creates its workspace on the `start` row and reuses `treeFingerprint`.
- The omega study rows for the four recommendations [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/research.md:136] [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/research.md:137] [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/research.md:142] [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/research.md:144].

**Deliverables**:
- A `trials: <id> <n>` line that grades a noisy mutating item over n runs with a Wilson bound comparison, in a new pure module `trial-stats.cjs`.
- Self-improvement guidance in the mode docs that splits diagnosis data from a held-out set, with a test that keeps its example loop valid.
- A `verify from: pinned` line that runs the verify against a copy of the protected files taken at approval.
- An `isolate: <id>, <id>` line that runs a mutating item in a throwaway copy and applies its diff to the live tree only after the verify passes.
- Matching updates to `loop-contract.md`, the mode `SKILL.md` and `README.md`, the command workflow, the feature catalog and the playbook.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The loop runner grades each item with one run of the live scorer in the live project root, so noise, an unlisted scorer import and a failed edit all reach the result unchecked. `record --run` runs the verify once and maps that one exit to `verified` or `failed` [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1384-1392], and the baseline is one run too [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1169-1200]. A noisy scorer that passes once by luck records a pass, and one that passed once on the untouched tree refuses an honest item forever [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1393-1401]. The verify always runs the live files in the project root [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1141-1143], the protected digest covers only listed files and only at the start of a command [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:605-622] [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1323-1335], and a protected path must be a file [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:566-568], so a helper the scorer imports can change unseen. The mode docs give no self-improvement guidance, and the playbook's prompt loop reviews and re-evaluates on the same five cases [SOURCE: .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/graph-loops/prompt-self-improvement-graph-conversation.md:31]. A mutating executor writes the live tree [SOURCE: .skilled/skills/system-deep-loop/deep-loop/SKILL.md:61], so a failed item leaves partial edits there and rollback is by hand.

### Purpose
A recorded improvement rests on enough runs to beat noise, on scorer bytes the operator approved, on data the diagnosis never saw and on edits that reach the live tree only after they passed.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior

```text
$ node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/
ℹ tests 113
ℹ suites 0
ℹ pass 113
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 52181.666542

$ rg -n -c "trials|LOOP_PINNED_DIR|isolate|verify from" .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs
(no output, exit 1)

$ rg -n "cwd: projectRoot" .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs
1143:    cwd: projectRoot,

$ rg -n -i "held.?out|self-improv" .skilled/skills/system-deep-loop/deep-loop/SKILL.md
(no output, exit 1)
```

The suite count of 113 in this packet comes from that block, run at HEAD a6bb5252db2 before phase 002 lands. Phase 002 adds tests, so the build compares against the count phase 002 leaves, recorded at T002. The Wilson figures in this packet were computed with the omega formula [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega/rsi/components/genome-evolution.mjs:158-164] in node on 2026-12-13: at n of 4 the lower bound of 4 passes is 0.510 and the upper bound of 0 passes is 0.490, at n of 3 they are 0.438 and 0.562. The omega sources cited here sit under the git-ignored context folder and are read from the main checkout at /Users/michelkerkmeester/MEGA/Development/Skilled.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add a `trials: <id> <n>` line that runs a mutating item's verify n times at baseline and at record, and records `verified` only when the Wilson lower bound of the record runs clears the Wilson upper bound of the baseline runs (R27).
- Add self-improvement guidance to `SKILL.md` and `README.md` that keeps a held-out set out of the diagnosis and lists it under `protected:`, with a test that runs `check` on the documented example (R28).
- Add a `verify from: pinned` line that copies the protected files into `<packet>/.loop-pinned/` at approval, rehashes that copy before every run and hands its path to the verify as `LOOP_PINNED_DIR` (R33).
- Add an `isolate: <id>, <id>` line that creates a throwaway copy for the item at `start`, runs its verify in the copy and applies the copy's diff to the live tree only after a pass on an unchanged live tree (R35).
- Rewrite the contract doc, the mode docs, the command workflow, the feature catalog and the playbook to describe the four rules.

### Out of Scope
- Population, genome or promotion-ladder machinery from omega - deep-loop runs one bounded loop per packet (research.md Eliminated Alternatives).
- Paired challenger and incumbent selection for hub changes (R29) - phase 011 owns it and requires `wilsonInterval` from this phase's `trial-stats.cjs`.
- An outcome fixture that scores what an improvement loop found (R9) - phase 010 owns `ofx-loop-001`, and phase 010's `framework.md` names it as the runnable proof of this guidance.
- A runner check of what an executor reads - the runner cannot observe reads, so R28 stays guidance plus `protected:`.
- Copying ignored dependency trees such as `node_modules` into an isolated copy - it is the cost that makes isolation opt-in.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs | Modify | `parseTrials`, `parseVerifyFrom`, `parseIsolate`, trial runs in baseline and record, pinned store, workspace create, verify and apply, `runVerify` options |
| .skilled/skills/system-deep-loop/deep-loop/scripts/trial-stats.cjs | Create | Pure `wilsonInterval` and `compareTrials` |
| .skilled/skills/system-deep-loop/deep-loop/scripts/tests/trial-stats.test.cjs | Create | Known Wilson values and the compare rule |
| .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs | Modify | Trials, pinned, isolate and the doc example check, each with a happy path and a failure case |
| .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md | Modify | Three new lines, refusal messages, row fields, cwd and project root text |
| .skilled/skills/system-deep-loop/deep-loop/SKILL.md | Modify | Verification Integrity text and a Self-Improvement Loops subsection with an example loop |
| .skilled/skills/system-deep-loop/deep-loop/README.md | Modify | Optional lines list and the held-out guidance |
| .skilled/commands/deep/assets/deep-loop.yaml | Modify | Gate offers for the new lines, workspace path as the executor's working directory, run rule text |
| .skilled/skills/system-deep-loop/deep-loop/feature-catalog/safety-guards/protected-files.md | Modify | Pinned mode |
| .skilled/skills/system-deep-loop/deep-loop/feature-catalog/safety-guards/noisy-verify-trials.md | Create | The trials rule |
| .skilled/skills/system-deep-loop/deep-loop/feature-catalog/safety-guards/isolated-workspace.md | Create | The isolate rule |
| .skilled/skills/system-deep-loop/deep-loop/feature-catalog/feature-catalog.md | Modify | Index the two new entries |
| .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/dispatch-and-recording/noisy-verify-trials.md | Create | Scenario for a flaky verify that cannot pass and a real change that can |
| .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/contract-validation/pinned-verify-copy.md | Create | Scenario for an unlisted scorer import and a tampered store |
| .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/dispatch-and-recording/isolated-workspace-apply.md | Create | Scenario for an applied pass, a discarded failure and live drift |
| .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/manual-testing-playbook.md | Modify | Register the three scenarios |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | Every rule in this phase is opt-in. A `loop.md` without a `trials:`, `verify from:` or `isolate:` line runs each verify once in the project root with no `LOOP_PINNED_DIR`, writes the same row fields phase 002 leaves and keeps every existing refusal message and exit code. The deep-loop node suite passes with no test deleted or weakened. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-002 | R27. `loop.md` may carry `trials: <id> <n>` once per item, for a mutating item with no baseline skip and n from 4 to 20, else `check` names the error. For that item the baseline row and each `record --run` row run the verify n times and store `verify.trials` with `runs`, `passes` and `exits`, a timed-out run counting as a failure. The record is `verified` only when `compareTrials` finds the Wilson lower bound at z 1.96 of the record runs strictly above the Wilson upper bound of the baseline runs, and the single-run baseline refusal does not apply to that item. Files: `loop.cjs`, new `trial-stats.cjs`. |
| REQ-003 | R28. `SKILL.md` gains a Self-Improvement Loops subsection and `README.md` a matching paragraph: split the scored inputs into a diagnosis set and a held-out set, let the diagnose item read only the diagnosis set, score the result on the held-out set and list the held-out files and the scorer under `protected:`. The subsection carries one example `loop.md` and a node test runs `check` on it. The docs state that the runner cannot see reads and name no outcome fixture, `outcome-fixtures/` or `outcome-keys/` path, because `/deep:loop` loads `SKILL.md` into the subject of the behavior benchmark's loop outcome scenario; the `outcome-keys/` tree is staged out of the checkout for a run, so the subject cannot reach it from the loaded docs. Files: `SKILL.md`, `README.md`, `loop.test.cjs`. |
| REQ-004 | R33. `loop.md` may carry `verify from: pinned`, which needs a `protected:` line and a `$LOOP_PINNED_DIR` or `${LOOP_PINNED_DIR}` reference in every mutating verify, else `check` names the error. After the contract check passes the runner copies each protected file to the same relative path under `<packet>/.loop-pinned/`, rehashes every stored copy against `contract.protected_sha256` before each verify run and refuses with the path named when one differs, and runs the verify with `LOOP_PINNED_DIR` set to the store and `verify.scorer` set to `pinned` on the row (absent in live mode, and distinct from phase 002's `verify.source.from`). Files: `loop.cjs`. |
| REQ-005 | R35. `loop.md` may carry `isolate: <id>, <id>` naming mutating items. `start` for such an item copies the live tree's tracked and untracked files into a throwaway directory, records the copy path and a live fingerprint on the `started` row and prints the path. `record --run` runs the verify in the copy. On a pass with an unchanged live fingerprint it applies the copy's binary diff to the live tree and stores `workspace` with `path`, `diff_sha256`, `files` and `applied: true`, then deletes the copy. On a failure the live tree is untouched and the row stores `applied: false`. A changed live tree refuses the pass and names the item. No branch and no git worktree is created. The copy and the live fingerprint leave out the runner-owned `loop-state.jsonl` and `.loop-pinned/` of the packet. The copy is created with `fs.mkdtempSync(path.join(os.tmpdir(), "loop-workspace-"))`. A failed verify removes the copy after the row is written. A refused apply keeps the copy and prints its path for inspection. The next `start` for the unit removes any earlier copy still on disk. `record --run` for an isolated item whose latest `started` row is already closed by a work row, or whose workspace path no longer exists, refuses with `isolated item <id> has no open workspace; run start first`. Files: `loop.cjs`, `deep-loop.yaml`. |
| REQ-006 | `loop-contract.md`, `SKILL.md`, `README.md`, `deep-loop.yaml`, the feature catalog and the playbook describe the three new lines, their refusals and row fields. The playbook package validator run with `--package` reports no violations. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:decisions -->
## Rule Decisions

The choices the four rules leave open are fixed here and argued in `decision-record.md`.

| ADR | Rule | Choice and reason |
|-----|------|-------------------|
| ADR-001 | Where the noisy-scorer rule lives | A runner-owned `trials:` line with runner-observed counts on the existing baseline and work rows. A helper the verify cell calls is invisible to the runner and the agent can drop it, and a per-run row kind would reach every reader. |
| ADR-002 | Statistic and trial bounds | Wilson lower of the record runs strictly above Wilson upper of the baseline runs at z 1.96, n from 4 to 20. Four is the smallest n at which a clean flip from 0 passes to n passes clears the bound, so a deterministic verify listed by mistake still passes. Twenty bounds the cost at 20 runs under the 120-second ceiling. |
| ADR-003 | How R28 is enforced and proved | Guidance plus `protected:` for tamper and a `check` test on the doc example. The runnable proof is phase 010's `ofx-loop-001`, not a second fixture. |
| ADR-004 | How the verify reaches pinned bytes | A packet-local store and a `LOOP_PINNED_DIR` variable the verify must name, with the import closure listed file by file so an unlisted relative import fails closed. |
| ADR-005 | The throwaway copy | A plain directory copy of tracked and untracked files with a private git repository for the diff. A detached worktree and sk-git `create-detached` both start from a commit and miss the uncommitted edits earlier items left. |
| ADR-006 | Where the copy is made and when it is applied | Made by phase 002's `start`, applied by `record --run` only after a pass on an unchanged live fingerprint. |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: A trials item whose verify passes on alternate runs records `failed`, and the same item with a verify that fails before the change and passes after records `verified` with `verify.trials.runs` equal to n.
- **SC-002**: The SKILL.md example loop passes `loop.cjs check`, and the held-out files it names sit on its `protected:` line.
- **SC-003**: With `verify from: pinned`, a scorer whose unlisted helper was edited in the live tree fails its verify, while the same edit passes in live mode.
- **SC-004**: An isolated item that fails leaves the live tree byte-identical, and one that passes lands its diff in the live tree with `applied: true` on the row.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Phase 002 edits `runVerify`, the row fields and adds `start`, `treeFingerprint` and `isWorkRow` extensions before this phase | Every line cited here moves and REQ-005 has no creation point without `start` | Rebase on 002, re-cite lines at T003 and fall back to `next` creating the copy if 002 ships without `start` |
| Dependency | Phase 001 owns `isWorkRow` | A new row kind here would need it | This phase adds fields only, no row kind |
| Dependency | Phase 010 owns the held-out outcome fixture | REQ-003 has no runnable proof until 010 lands | The `check` test on the doc example lands here, and 010's packet names the shared fixture |
| Dependency | Phase 011 requires `wilsonInterval` from `trial-stats.cjs` for R29 | A signature change breaks `compare-variants.cjs` | `trial-stats.cjs` is the one owner of `wilsonInterval(successes, runs, z)`. It exports it with z as a parameter, returns `{ lower, upper }` with the interval 0 to 1 at 0 runs and lands before phase 011 builds its comparison |
| Risk | Trial cost is n runs per record and per baseline | A 20-run item can take 40 minutes per record at the ceiling | Opt-in per item, cap n at 20 and state the cost in the contract doc |
| Risk | An isolated copy has no ignored dependency trees | A verify that needs `node_modules` fails in the copy | Gate offer says isolate only items whose verify runs from tracked and untracked files |
| Risk | An executor cannot run outside the live tree | It writes the live tree while the copy stays empty | The live fingerprint check refuses the pass and names the item |
| Risk | `.loop-pinned/` sits inside a committed packet | It shows in `git status` | Document it in the contract doc, leave the repository ignore file out of scope |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: A trials item runs at most 20 verifies per baseline and per record, each under the existing 120-second ceiling. Every other item keeps one run.
- **NFR-P02**: Pinned mode adds one copy per approval and one sha256 pass over the stored files per verify run. Live mode adds nothing.

### Security
- **NFR-S01**: In pinned mode the bytes the verify executes from `LOOP_PINNED_DIR` match the approved digests at the moment the run starts.
- **NFR-S02**: An isolated item's edits reach the live tree only through the runner's apply step after a pass.

### Reliability
- **NFR-R01**: A log written before this phase reads the same, because every new field is optional and no row kind is added.
- **NFR-R02**: Every refusal from the new rules writes no row and names the item or path it refused.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: `trials:` with no n, `verify from:` with no value and `isolate:` with no id are each a `check` error.
- Maximum input: `trials: <id> 20` is the largest n accepted and 21 is refused. `isolate:` may list every mutating item.
- Failure path: a tampered pinned copy, a changed live tree during isolation and a failed `git apply --check` each refuse with exit 1 and leave the state file unchanged.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 12/25 | One runner, one new module, two test files, three new contract lines and their docs |
| Risk | 11/25 | Each rule changes where or how often a verify runs, and isolation writes the live tree |
| Research | 6/20 | The omega study, the runner at HEAD and the notes of phases 001, 002, 010 and 011 were read |
| **Total** | **29/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None block planning. The line spelling `verify from:` follows `failure cap:` rather than the study's `verify_from:`. Decision: the spaced form, recorded here.
- If phase 002 ships without `start`, REQ-005 creates the copy in `next` for the one ready mutating item. Decision: fallback recorded in ADR-006.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- Parent packet: ../spec.md
- Research: ../../009-omega-study/research/research.md, table rows R27, R28, R33 and R35
- Contract: .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md
- Runner: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs
- Decisions: decision-record.md
