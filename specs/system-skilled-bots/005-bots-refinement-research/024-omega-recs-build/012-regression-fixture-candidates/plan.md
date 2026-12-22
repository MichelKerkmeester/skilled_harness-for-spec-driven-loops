---
title: "Implementation Plan: Phase 12: regression-fixture-candidates"
description: "A state-root fixture store fed by operator-proposed finished runs, one needs-you review per candidate, and a stub-only check that pairs samples with the last baseline and reports any lost pass."
trigger_phrases:
  - "regression fixture candidates plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 12: regression-fixture-candidates

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript runtime, the CommonJS CLI `.skilled/bin/bots.cjs` |
| **Framework** | The needs-you review kinds, the state-root writer, 004's on-request acceptance run |
| **Storage** | `candidate.json`, `results/<stamp>.json` and `baseline.json` under the identity's state folder, in `fixtures/<bot-id>/` |
| **Testing** | vitest with a temp state root, the stub executor first on `PATH` and a fake fixture runner |

### Overview
One new module, `fixture-candidate.ts`, copies the skill proposal flow: read a finished run, write a candidate, raise one review item, and settle the answer. A pure function pairs baseline and current samples by fixture id and sample index and returns `b`, `c` and a verdict under ADR-003's regression cap of 0. The check runs each promoted fixture through an injected runner, writes the results and moves the baseline only on `no-lost-pass` or a first run.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] The dependencies the gate check in `goal.md` looks for are present: 004's acceptance run and deep-loop's `trial-stats.cjs` and `compare-variants.cjs` are on this branch. Evidence: the goal log row `Gate check`. The literal command still exits 1, because the acceptance run landed in another file, see T001.
- [x] The baseline passed count of `(cd $R && npx vitest run --no-coverage)` is written in `goal.md` section 4. Evidence: goal log row `Baseline`: whole suite recorded at `5c64308c0ec`, which lacks this phase: 3,294 passed, 1 skipped, 0 failed. It was not run by this phase's builder.
- [x] Every test in `acceptance-criteria.md` is written first and fails on the code before the change. Evidence: goal log row `Failing first`.

### Definition of Done
- [x] Every row of `acceptance-criteria.md` reads `Met`. Evidence: every row in `acceptance-criteria.md` reads Met.
- [x] `(cd $R && npx vitest run tests/fixture-candidate.vitest.ts tests/cli-golden-output.vitest.ts tests/needs-you.vitest.ts tests/cli-run.vitest.ts)` prints 0 failed, and `npm --prefix $R run typecheck` exits 0. Evidence: the four files passed in the 2026-12-21 whole suite, `npm run typecheck` exit 0.
- [x] The full suite stays the coordinator's merge gate and is not claimed here. Evidence: whole bots suite 2026-12-21, on `82630f56658` plus the open-ends closeout edits: 3,558 passed, 10 skipped, 0 failed, 148 files.
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Propose, review, compare.

### Key Components
- **`fixture-candidate.ts`**: `writeCandidate`, `candidateReviewItem`, `settleCandidateAnswer`, `pairSamples` (pure) and `checkFixtures` with an injected `runFixture(fixture, sampleIndex)` that returns `{ passed, runId }`.
- **`FIXTURE_CANDIDATE_REVIEW` in `answer.ts`**: claims `confirm` or a no word, and calls `settleCandidateAnswer`. Without it a `fixture-candidate` item would read as a plain decision and queue a resume.
- **The `fixture` verb in `bots.cjs`**: parses `propose <run-id>` and `check <bot-id>`, refuses inside a bot run, and wires `runFixture` to 004's acceptance run with the stub.

### Data Flow
Run record to `writeCandidate` (secret and hidden-character scan) to `candidate.json` plus one review item. `bots answer` to `FIXTURE_CANDIDATE_REVIEW` to `promoted` or `rejected`. `bots fixture check` to each promoted fixture times n through `runFixture` to `results/<stamp>.json` to `pairSamples` against `baseline.json` to the report, and on `no-lost-pass` to a new `baseline.json`.

### Seams in shared files and the siblings that touch them

| Shared file | This phase's edit | In-flight siblings that edit the same file | Merge rule |
|-------------|-------------------|--------------------------------------------|------------|
| `lib/needs-you.ts` | One entry appended to `ITEM_KINDS` at `:60` | 003-memory-proposal-sightings (sighting count on the open item), 007-withdrawn-and-success-line (derived `withdrawn` state) | Append only, keep the list order, rebase after both merge |
| `lib/answer.ts` | One review object and one entry in `REVIEW_KINDS` at `:265` | 007-withdrawn-and-success-line (resume of a withdrawn item refused), 003 if its count changes the confirm path | Add the object after `SKILL_PROPOSAL_REVIEW`, never reorder the array |
| `lib/label.ts` | One constant and one entry in `RESERVED_BOT_IDS` at `:60` | None known | Append only |
| `.skilled/bin/bots.cjs` | Help lines near `:107`, `CHILD_REFUSED_VERBS` at `:434`, a parse branch near `:945`, a verb function near `:1384`, the module load near `:1084`, a dispatch line near `:4896` | 004-recipe-smoke-and-acceptance (its on-request run), 009-bot-readiness-report (a status verb), 001-pr-pushed-status-line if it touches help | Build after 004 merges and rebase on it, regenerate the golden last |
| `tests/fixtures/golden/cli-plain-output.txt` | Regenerated for the help lines | Any sibling that changes help output | Regenerate after the final rebase, never hand-merge |
| `USER-GUIDE.md` | One new section | 011-eval-labels-and-doc-markers (doc-truth markers) | A new section only, no edit to marked spans |
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This phase fixes no reported finding, so the table lists the surfaces that read what it changes.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `needs-you.ts` item validation at `:266` | Refuses an unknown `kind` | update through `ITEM_KINDS` | The needs-you suite prints 0 failed |
| `answer.ts` `reviewFor` at `:268-271` | Picks the review handler by kind | update through `REVIEW_KINDS` | The review case in `fixture-candidate.vitest.ts` prints 0 failed |
| `bots-tui` item rendering, `app.rs:113` | Special-cases `failure-notice` only | not a consumer of the new kind beyond showing its question | `rg -n 'fixture-candidate' runtime/bots-tui/src` prints nothing, and the crate is not edited |
| `status.ts` | Lists open items | unchanged | The status suite is not touched by this phase |
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup runs the gate check, records the baseline and writes the failing tests. Implementation adds the pairing rule, the candidate writer, the review kind, the check and the CLI verb. Verification runs the targeted suites, typecheck, the secret grep and the diff hygiene checks.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.

### Sibling seams from the completeness check

Every file below is also changed by the 024 siblings named in its row, per each sibling's spec.md Files to Change. Whichever child merges second rebases onto the first and keeps both changes. Doc files take appended rows or sections only.

| File | Also changed by |
|------|-----------------|
| `USER-GUIDE.md` | 024/001, 024/003, 024/004, 024/006, 024/007, 024/008, 024/009, 024/010, 024/011 |
| `answer.ts` | 024/007 |
| `bots.cjs` | 024/003, 024/004, 024/007, 024/009, 024/010 |
| `cli-plain-output.txt` | 024/004, 024/009 |
| `needs-you.ts` | 024/003, 024/007 |

<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | `pairSamples`: lost pass, regained pass, new fixture, missing sample, no baseline, the 50 by 10 timing case | vitest |
| Unit | `writeCandidate` refusals, the secret refusal, the limit, `review-already-exists` | vitest with a temp state root and hand-written run records |
| Integration | `bots fixture propose`, `bots answer confirm` and `reject`, `bots fixture check` with a fake runner and with the stub executor first on `PATH` | vitest spawning the CLI, as `cli-run.vitest.ts` does for `skill propose` |
| Golden | The help output | `tests/cli-golden-output.vitest.ts`, regenerated with `BOTS_GOLDEN_UPDATE=1` |

Each test in `acceptance-criteria.md` is written before the code and must fail on the code before the change, since the verb, the kind and the module do not exist at HEAD.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| 024/004 recipe-smoke-and-acceptance merged | Internal | Red: scaffold only at HEAD | The CLI check has no runner, while the rule, propose and review still build on a fake runner |
| Deep-loop 010/003 `trial-stats.cjs` and 010/011 `compare-variants.cjs` on this branch | Internal, cross-skill | Red: both files absent at HEAD | No `wilsonInterval`, so the build waits on the gate check |
| No new package | None | Green | None |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A suite outside this phase's files fails after the merge, or a written file holds a secret value.
- **Procedure**: `git revert <merge-sha>`. Fixture folders left in a state root are inert, since nothing else reads them, and an open `fixture-candidate` item reads as an unknown kind, which the operator dismisses.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | 004 merged, deep-loop 010/003 and 010/011 on this branch | Implementation |
| Implementation | The failing tests from Setup | Verification |
| Verification | Implementation | The coordinator's merge gate |
<!-- /ANCHOR:phase-deps -->

---

## L2: AI EXECUTION PROTOCOL

### Pre-Task Checklist
1. Confirm the build runs in this phase's own numbered worktree off this branch, never in the coordinator's checkout.
2. Run the gate check in `goal.md` and stop if it exits non-zero.
3. Confirm no task needs a paid API, a real credential, a real message or a real host.

### Execution Rules

| Rule | Description |
|------|-------------|
| TASK-SEQ | Run tasks in the order `tasks.md` lists them |
| TASK-SCOPE | Change only the files in spec.md's Files to Change, and note anything else as a follow-up |
| TASK-VERIFY | Mark a task `[x]` only after its Verify command printed the stated result |
| TASK-SAFE | Never add a bypass or skip-permission flag to any executor command |
