---
title: "Feature Specification: Phase 11: eval-labels-and-doc-markers"
description: "The bots guides carry no doc-truth marker and the bots benchmark records no grader or evidence class, so a reader cannot tell a stub run from a live one or a checked command from a stale one. This phase reuses the deep-loop recorder labels and verified-by markers for the bots docs and benchmark, with no bots mode change."
trigger_phrases:
  - "eval labels and doc markers"
  - "phase 11 eval labels and doc markers"
  - "bots verified-by markers"
  - "bots benchmark evidence class"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 11: eval-labels-and-doc-markers

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P2 |
| **Status** | Implemented |
| **Created** | 2026-12-13 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | ../spec.md |
| **Phase** | 11 of 12 |
| **Predecessor** | 010-cross-run-spend-window |
| **Successor** | 012-regression-fixture-candidates |
| **Handoff Criteria** | The deep-loop 010/011 and 010/012 work is in this checkout, every acceptance row is `Met`, the new bots doc test and the bots typecheck pass and strict validation prints `RESULT: PASSED` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 11** of the Omega recommendations build. It plans Omega research rank 15 (`../../023-omega-research/research/research.md` section 2.15, effort S, risk Low). The research gates it in section 4, phase 4: "15 after 010/011 and 010/012 merge".

**Scope Boundary**: Docs, one bots test file and the bots benchmark only. No file under `runtime/lib`, no CLI verb, no mode and no recipe changes. The labels and the marker rule are the deep-loop track's. This phase uses them and copies neither.

**Dependencies**:
- Deep-loop 010/011 (`specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/011-benchmark-and-experiment-labels` in worktree `726-omega-recs-build`, Draft). It adds `--grader` and `--evidence-class` to the shared sk-doc recorder (its REQ-002).
- Deep-loop 010/012 (`.../010-omega-recs-build/012-doc-truth-and-run-scheduling` in the same worktree, Draft). It adds the `verified-by` marker rule to `check-documentation-drift.cjs` (its REQ-002).
- Both must be merged into this branch first. The gate in `plan.md` section 2 tests for the files their merge brings.

**Deliverables**:
- `<!-- verified-by: <path> -->` markers on ten shell fences in the three bots guides, each naming a test that already runs the fence's script.
- One bots test that runs the deep-loop `verified-by` rule over the three guides and runs the shared recorder with the bots label flags.
- A recording section in the bots benchmark README and the playbook completion line that pass `--grader` and `--evidence-class`.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The bots guides hold zero doc-truth markers. `README.md`, `USER-GUIDE.md` and `INSTALL-GUIDE.md` carry 77 shell fences between them and no `verified-by` or `<!-- n:` marker, so nothing fails when a documented command stops working. The bots benchmark records a run's executor and base only [SOURCE: .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/record-playbook-run.cjs:338-339], and the one recorded run says "Mistral Vibe deepseek-flash workers" [SOURCE: .skilled/skills/system-skilled-bots/benchmark/reports/2026-11-28--manual-testing-playbook--openbot-parity/source.md:16] while the playbook runs every runtime scenario on the shipped stub executor [SOURCE: .skilled/skills/system-skilled-bots/manual-testing-playbook/manual-testing-playbook.md:9]. A reader cannot tell that a PASS came from a stub, not a live model. Omega solves both with `<!-- verified-by: ... -->` markers (`README.md:55-57`, `:81-83`) and named grader classes that publish "no blended score" (`bench/README.md:40-52`), both REPORTED in the research.

### Purpose
A bots guide command that a test runs is marked and checked by the deep-loop rule, and every future bots benchmark run says who graded it and whether it ran on a stub or a live provider, with no bots copy of either mechanism.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ cd .skilled/skills/system-skilled-bots
$ for f in README.md USER-GUIDE.md INSTALL-GUIDE.md; do echo "$f verified=$(grep -c verified-by $f) n=$(grep -c '<!-- n:' $f) shell_fences=$(grep -cE '^```(bash|sh|shell)' $f)"; done
README.md verified=0 n=0 shell_fences=1
USER-GUIDE.md verified=0 n=0 shell_fences=60
INSTALL-GUIDE.md verified=0 n=0 shell_fences=16
$ grep -c -- "--grader\|evidence-class" ../sk-doc/sk-create-manual-testing-playbook/scripts/record-playbook-run.cjs
0
$ grep -c 'verified-by' ../system-deep-loop/runtime/scripts/check-documentation-drift.cjs
0
$ grep -n 'FACTS_SKILL_ROOT = ' ../system-deep-loop/runtime/scripts/check-documentation-drift.cjs
25:const FACTS_SKILL_ROOT = '.skilled/skills/system-deep-loop';
$ grep -rl 'record-playbook-run' . --include='*.md' | wc -l
       0
```
At this HEAD neither dependency is present: the recorder has no label flag and the checker has no `verified-by` rule. The checker's facts docs are fixed to the deep-loop skill root (line 25), so the bots guides are never read by it. No bots doc names the recorder.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add a `verified-by` marker on the line before ten shell fences: `README.md:102` (names `.skilled/skills/system-skilled-bots/runtime/tests/doc-truth-markers.vitest.ts`, which replaced `parent-skill-check-invariants.test.cjs` in review remediation because that file never names the bots hub; the marker now sits at `README.md:104`), `INSTALL-GUIDE.md:91` (names `runtime/tests/cli-setup.vitest.ts`), `INSTALL-GUIDE.md:268` and `:605` (name `runtime/tests/bot-check.vitest.ts`), `USER-GUIDE.md:117`, `:236`, `:260` and `:2083` (name `runtime/tests/bot-check.vitest.ts`), `USER-GUIDE.md:595` and `:2443` (name `runtime/tests/recipe-gate.vitest.ts`). Each named file already mentions the basename of the script its fence runs.
- Add `runtime/tests/doc-truth-markers.vitest.ts`, which loads the merged deep-loop checker and runs its `verified-by` rule over the three guides, and runs the merged recorder with the bots label flags in a temp reports folder.
- Add a "Recording a run" section to `benchmark/README.md` with the recorder command, the two flags and the bots vocabulary for them.
- Amend the completion line at `manual-testing-playbook/manual-testing-playbook.md:12` to say a recording passes both flags.
- List the new test in `runtime/tests/README.md`.

### Out of Scope
- `<!-- n: key -->` count spans in the bots guides. The 010/012 registry maps only `executor-kinds`, `mode-packets` and `lib-domains` to deep-loop counters (its REQ-004 and ADR-006), so a bots count needs a bots key inside another skill's checker. That is a widening of 010/012, left to open question 1.
- Running the 010/012 named-path rule over the bots guides. It is a path rule, not a marker, and its first run over 3,889 guide lines would report drift this phase has not measured.
- Relabelling the 2026-11-28 run. A recorded run is never overwritten [SOURCE: .skilled/skills/system-skilled-bots/benchmark/README.md:13].
- Recording a new bots playbook run. Recording needs a full replay, and this phase runs no bots command.
- Any edit to `check-documentation-drift.cjs` or `record-playbook-run.cjs`. They belong to 010/012 and 010/011. If the rule is not callable from outside, the builder stops (plan.md, Blocked Task Protocol).
  Amended during the build: the conductor added the exported `verifiedByErrors(paths)` wrapper to the checker, a behavior-preserving split of the existing rule, because the rule was not callable over a file list.
- The stale "six shipped recipes" sentence at `runtime/tests/README.md:137`. It is a count fix outside rank 15, noted as a follow-up.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| .skilled/skills/system-skilled-bots/README.md | Modify | One `verified-by` marker before the fence at :102 |
| .skilled/skills/system-skilled-bots/INSTALL-GUIDE.md | Modify | Three `verified-by` markers before the fences at :91, :266 and :605 |
| .skilled/skills/system-skilled-bots/USER-GUIDE.md | Modify | Six `verified-by` markers before the fences at :117, :236, :260, :595, :2083 and :2443 |
| .skilled/skills/system-skilled-bots/benchmark/README.md | Modify | A "Recording a run" section with the recorder command and the label vocabulary |
| .skilled/skills/system-skilled-bots/manual-testing-playbook/manual-testing-playbook.md | Modify | The completion line at :12 names both recorder flags |
| .skilled/skills/system-skilled-bots/runtime/tests/doc-truth-markers.vitest.ts | Create | The marker rule over the three guides, a broken-marker case and a recorder label case |
| .skilled/skills/system-skilled-bots/runtime/tests/README.md | Modify | One row for the new test |
| .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs | Modify | The exported `verifiedByErrors(paths)` wrapper, added by the conductor because the rule was not callable over a file list |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | The ten fences listed in Scope each carry `<!-- verified-by: <repo-relative path> -->` on the line before the fence, naming the test file listed for it. `doc-truth-markers.vitest.ts` counts 1 marker in `README.md`, 3 in `INSTALL-GUIDE.md` and 6 in `USER-GUIDE.md`, and fails on any other count. |
| REQ-002 | `doc-truth-markers.vitest.ts` runs the deep-loop `verified-by` rule, loaded from `.skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs`, over the three guides and fails on any error it returns. The test holds no marker parser of its own. |
| REQ-003 | After the change, no file under `.skilled/skills/system-skilled-bots/runtime/lib`, `.skilled/skills/system-skilled-bots/scripts`, `.skilled/bin` or the bots `mode-registry.json` differs from the base, and `npm --prefix .skilled/skills/system-skilled-bots/runtime run typecheck` exits 0. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-004 | A broken marker fails. With a temp copy of one guide whose marker names a missing file, the rule returns an error naming the file and the marker's line, and with a marker naming a file that does not mention the fence's script basename it returns an error too. |
| REQ-005 | `benchmark/README.md` holds a "Recording a run" section with a fence that runs `record-playbook-run.cjs` with `--grader <who judged>` and `--evidence-class <class>`. It defines `fake-executor` for a run whose scenarios ran on `runtime/tests/fixtures/stub-executor` and `live-provider` for a run that called a model, the same values 010/011 uses, and says a replay that mixes the two is recorded as two run folders, never one blended row. The fence carries a `verified-by` marker naming `doc-truth-markers.vitest.ts`. |
| REQ-006 | `doc-truth-markers.vitest.ts` runs the recorder with `--grader operator --evidence-class fake-executor` against a temp copy of `benchmark/reports/README.md` and a two-row results fixture, and asserts that the run folder's `source.md` holds `Grader` and `Evidence class` rows with those values and that the new index row has the same six cells as the existing row. |
| REQ-007 | The completion line at `manual-testing-playbook/manual-testing-playbook.md:12` says a recording passes `--grader` and `--evidence-class` and points at the benchmark README section. `runtime/tests/README.md` lists `doc-truth-markers.vitest.ts`. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run tests/doc-truth-markers.vitest.ts)` prints 0 failed with ten markers checked, where it fails on the base.
- **SC-002**: A future bots playbook recording that follows the benchmark README writes a grader and an evidence class into its `source.md`.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | 010/011 and 010/012 merged into this branch | Without them there is no rule to call and no flag to pass | The gate in plan.md section 2 exits non-zero until both are present, and no task starts before it passes |
| Dependency | The 010/012 rule is exported in a callable form | If it lives only inside `runFacts`, a bots test cannot reach it without editing the checker | Setup task T002 reads the merged exports. If none fits, the builder marks the task `[B]` and asks the coordinator for a one-line export in the deep-loop checker |
| Risk | The 010/012 merge conflicts with bots files | 010/012 plans its bots edits against six recipes (its spec, Files to Change rows for `recipe-gate.vitest.ts` and `USER-GUIDE.md:574`, `:2860`), but this branch already ships seven, including `scheduled-deep-review` | The merge is the coordinator's. This phase starts only after it, and re-reads every line number in Scope against the merged HEAD |
| Risk | Line numbers move when 010/012 or a sibling edits a guide | A marker lands before the wrong fence | Each marker is placed by the fence's command text, not its line, and the REQ-002 rule fails on a marker whose test does not mention the fence's script |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: `doc-truth-markers.vitest.ts` finishes in under 10 s on a warm cache, measured by vitest's own duration line.

### Security
- **NFR-S01**: The test reads only repository files and writes only under a temp directory from `runtime/tests/support.ts`. It sets no credential, calls no network and starts no executor or bots verb.
- **NFR-S02**: No secret, token or vault value is logged, written to a fixture or placed in a doc example. The recorder fixture carries scenario ids and PASS or FAIL words only.

### Reliability
- **NFR-R01**: The test resolves both deep-loop scripts from the repository root, so it gives the same result from any worktree of this branch.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a guide with no marker gives a marker count of 0, which fails REQ-001's expected count, so a removed marker is caught.
- Maximum input: `USER-GUIDE.md` at about 3,000 lines with 60 shell fences is read whole, and only the six marked fences are checked, because 010/012 makes markers opt-in (its ADR-004).
- Failure path: if the merged checker exports no `verified-by` rule function, the test fails at load with a message naming the missing export, never passes by skipping.
- Mixed evidence: a replay that runs stub scenarios and live routing scenarios is recorded as two run folders, one per evidence class.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 6/25 | Seven files, about 150 lines, docs plus one test |
| Risk | 5/25 | No runtime change, one cross-skill load in a test |
| Research | 6/20 | Depends on the exported shape of two unmerged deep-loop scripts |
| **Total** | **17/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Should the bots guides carry `<!-- n: key -->` spans? It needs a bots counter, for example the recipe count, inside the 010/012 registry. Operator decision: widen 010/012 or leave counts unchecked.
- Will 010/012 export its `verified-by` rule with a doc list argument? Its plan names `factsVerifiedByErrors` and `scanMarkers` but not their export. Asking its builder to export one now avoids a blocked task here. Answered during the build: it did not, so the conductor added the exported `verifiedByErrors(paths)` wrapper (decision D011 in the 024 decision record).
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
