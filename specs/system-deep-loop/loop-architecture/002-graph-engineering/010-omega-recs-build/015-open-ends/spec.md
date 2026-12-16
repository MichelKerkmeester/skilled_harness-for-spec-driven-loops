---
title: "Feature Specification: Phase 15: open-ends"
description: "The documentation drift gate exits 1 because four benchmark report folders have no row the report index parser reads, the operator decisions behind the 21-conflict main merge are unrecorded, two folders main left in the worktree root were never checked for content, and a proposed comment-hygiene exemption for merged-in main content is out of scope. This packet closes those four open ends."
trigger_phrases:
  - "open ends"
  - "phase 15 open ends"
  - "report index mismatch"
  - "main merge operator decision"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 15: open-ends

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-14 |
| **Branch** | `worktrees/726-omega-recs-build` |
| **Parent Spec** | ../spec.md |
| **Phase** | 15 of 16 |
| **Predecessor** | 014-remove-cost-tracking |
| **Successor** | 016-calibration-isolation-rerun |
| **Handoff Criteria** | `check-documentation-drift.cjs` exits 0 on the live tree, the four operator decisions and their verbatim answers are in `decision-record.md`, the root folder check is recorded, no comment-hygiene gate file changed, and strict validation prints `RESULT: PASSED` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 15** of the Omega follow-ups: DeepSeek Flash calibration legs, cost tracking removal and open ends specification.

**Scope Boundary**: Four open ends the earlier phases left. Clear the report index mismatch that keeps the full documentation drift run at exit 1. Record the operator decisions behind the main merge and this follow-up. Check the two folders main left in the worktree root and remove one only when it holds nothing. Record that the proposed comment-hygiene exemption for merged-in main content is out of scope for this repository.

**Dependencies**:
- Every phase that touched `benchmark/reports/` and the parent `decision-record.md` is built, so the four report rows and the operator table are read in their final shape.
- Phase 012's drift rules are on, because this phase reads the same full run that 012 left failing on the report index.
- The main merge `bb7e92c2b35`, which removed the Devin, Cursor and DeepSeek Harness executor kinds and left the two root folders behind.

**Deliverables**:
- Four report index rows whose Folder cell links each run folder in the shape the checker parses.
- Q007 to Q010 in `decision-record.md`, each with its verbatim appendix answer.
- A recorded root folder check that leaves `.cursor` and `.dsh` in place while either holds a file or symlink.
- A recorded out-of-scope decision for the comment-hygiene exemption, with the gate files untouched.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The full documentation drift run exits 1 on one `report index mismatch`: `benchmark/reports/` holds four 2026-12-13 loop-conversation folders, and `benchmark/reports/README.md` lists each one only through its inner `README.md`, a link target the index parser does not read. The main merge hit 21 conflicts, by the operator's count, because main removed the Devin, Cursor and DeepSeek Harness executors, and its operator answer is recorded only in the merge commit message, not in the parent decision record; the later answers for the follow-up are likewise unrecorded. Two folders main left in the worktree root were never checked for content, and a proposal to make the closure suite's comment-hygiene stage ignore merged-in main content sits unclassified.

### Purpose
Leave no open end: the drift gate exits 0, every decision that shaped this tree is written where the next reader looks, the root folder question has an answer backed by a count, and the gate exemption is recorded as out of scope instead of half-implemented.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior

```text
$ node .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs
{
  "counts": {
    "families": 3,
    "packets": [
      "deep-research",
      "deep-review",
      "deep-loop"
    ]
  },
  "errors": [
    "report index mismatch: folders=[\"2026-11-28--manual-testing-playbook--executor-audit\",\"2026-12-13--manual-testing-playbook--loop-conversations-final-runner\",\"2026-12-13--manual-testing-playbook--loop-conversations-round-1\",\"2026-12-13--manual-testing-playbook--loop-conversations-round-2\",\"2026-12-13--manual-testing-playbook--loop-conversations-round-3\",\"baseline\",\"compiled-routing/2026-07-21--playbook-verify--sonnet\",\"compiled-routing/2026-07-21--real--luna-high\",\"compiled-routing/2026-07-21--verify--luna-high\"] index=[\"2026-11-28--manual-testing-playbook--executor-audit\",\"baseline\",\"compiled-routing/2026-07-21--playbook-verify--sonnet\",\"compiled-routing/2026-07-21--real--luna-high\",\"compiled-routing/2026-07-21--verify--luna-high\"]"
  ]
}
exit=1
$ node .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs --facts
{
  "errors": []
}
exit=0
$ node -e "const fs=require('fs');const m=fs.readFileSync('.skilled/skills/system-deep-loop/benchmark/reports/README.md','utf8').match(/\]\((\.\/[^)]+\/)\)/gu)||[];console.log(m.length)"
5
$ find .cursor .dsh \( -type f -o -type l \) | sort
.cursor/commands/local-alignment.md
.cursor/commands/local-doc-alignment.md
.cursor/commands/local-skilled-alignment.md
.dsh/prompts/local-alignment.md
.dsh/prompts/local-doc-alignment.md
.dsh/prompts/local-skilled-alignment.md
$ git log -1 --format=%s bb7e92c2b35
merge(system-deep-loop): bring main into the omega recommendations build
```

The index array holds five of the nine report folders, because `indexedReportFolders()` reads only links shaped `](./<folder>/)` and the four loop-conversation rows link `](./<folder>/README.md)`. `--facts` passes, so the mismatch is the full run's only error. Both root folders hold content: `.cursor/commands` holds three symlinks that resolve, and `.dsh/prompts` holds three regular files. After the four rows were relinked, the same full run prints `"errors": []` at exit 0 and the README holds nine folder links.

The 21 conflicts are the operator's count of the merge, recorded from the merge session; no command reports a conflict count after the merge lands, and the merge commit `bb7e92c2b35` carries the resolution narrative instead.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Point the four 2026-12-13 loop-conversation rows in `benchmark/reports/README.md` at their run folders, re-reading each row's date, runtime, result and verdict from that folder's `source.md`, so `check-documentation-drift.cjs` exits 0.
- Record Q007 to Q010 in the parent `decision-record.md`, with one verbatim appendix answer per decision: the main merge answer "Resolve, then push", calibration on three DeepSeek Flash legs, removal of all cost tracking, and work on the current branch.
- Check `.cursor` and `.dsh` in the worktree root for files or symlinks, remove one only when it holds nothing, and record the count that decides it.
- Record the comment-hygiene exemption proposal as out of scope and leave the shipped gate unchanged.

### Out of Scope
- Editing `check-documentation-drift.cjs`. Its index parser already reads the folder-link shape every other row uses; the four rows are the drift.
- Making the closure suite's comment-hygiene stage ignore merged-in main content. The gate ships from the shared toolchain and checks the staged blobs of every commit, so a repository-local exemption would weaken a gate this packet does not own. The decision is recorded, not implemented.
- Rewriting history or the merge commit. The operator answer is recorded beside the build, and the merge stays as pushed.
- The calibration legs and the cost-tracking removal themselves. Phases 013 and 014 own that work; this phase records the decisions that direct it.
- Changing the report row shape the benchmark harness writes. Only the Folder link of the four existing rows changes.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| .skilled/skills/system-deep-loop/benchmark/reports/README.md | Modify | Folder links for the four 2026-12-13 loop-conversation rows, each row re-read from its run `source.md` |
| specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/decision-record.md | Modify | Q007 to Q010 in the operator table and the matching verbatim appendix answers |
| .cursor/ and .dsh/ (worktree root) | Delete (conditional) | Removed only when `find` returns no file or symlink; today both hold content and stay |
| .skilled/skills/sk-code/sk-code-quality/scripts/check-comment-hygiene.sh and .skilled/scripts/git-hooks/pre-commit | Check only | The checker runs over this packet's Markdown diff; neither file is edited, because the merged-content exemption is out of scope |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | The four 2026-12-13 loop-conversation folders under `benchmark/reports/` are indexed in `benchmark/reports/README.md` through a Folder cell shaped `](./<folder>/)`, and each row's executed date, runtime, result and verdict is read from that folder's `source.md` and `results.csv`. The other five rows are unchanged. `node .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs` exits 0 and prints `"errors": []`. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-002 | The parent `decision-record.md` records four operator decisions with ids Q007 to Q010, one row each in the operator table and one matching `### QNNN` appendix answer each. Q007 records the main merge that hit 21 conflicts because main removed the Devin, Cursor and DeepSeek Harness executors, answered "Resolve, then push". Q008 records calibration on three DeepSeek Flash legs, Q009 records removal of all cost tracking and Q010 records work on the current branch. |
| REQ-003 | The root `.cursor` and `.dsh` folders are removed only when a check finds no file or symlink under them. A folder that holds content stays, and the packet records the observed count and both paths. Today `find .cursor .dsh \( -type f -o -type l \)` returns six entries, so both stay. |
| REQ-004 | The proposal to make the closure suite's comment-hygiene stage ignore merged-in main content is recorded as out of scope. Neither `check-comment-hygiene.sh` nor `pre-commit` changes, and the checker raises no finding over the Markdown files this phase edits, reporting the all-inputs-skipped exit the pre-commit already treats as pass. |

**Finding classes**: REQ-001 is `instance-only`, four links that drifted from the shape their neighbors use. REQ-002 is `cross-consumer`, because later phase authors and reviewers read the operator table. REQ-003 is `matrix/evidence`, because a presence count decides the action. REQ-004 is `instance-only`, a one-off scope decision with no code surface.

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `node .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs` exits 0 and prints `"errors": []`, and the README holds nine report folder links.
- **SC-002**: `rg -c '^\| Q0(07|08|09|10) \|'` on `decision-record.md` prints 4, with four matching appendix headings.
- **SC-003**: The root folder check prints six entries, both folders stay, and the count is written in the packet.
- **SC-004**: `git status --porcelain` on the comment-hygiene checker and `pre-commit` prints nothing, and the checker exits 2 with no finding line over the packet's Markdown diff.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | `benchmark/reports/README.md` is also read by the benchmark harness that writes rows | A hand edit can disagree with the next generated row | Only the four Folder links change; every other cell and the row grammar stay as the harness writes them, and the drift check proves the index parses all nine folders. |
| Dependency | The parent `decision-record.md` is edited by other follow-up workers | Conflicting operator tables | The four rows append after Q006 and each appendix entry follows the same `### QNNN` shape, so a later edit rebases on the tail. |
| Risk | A row is re-linked to a folder whose `source.md` disagrees with the row | The index passes while the row misstates the run | Each of the four rows is re-read from that folder's `source.md` and `results.csv` before the link changes; all four report `15 PASS`. |
| Risk | `.cursor` or `.dsh` is deleted while another runtime still reads the symlinks | A local tool loses its command mirror | Removal runs only when `find` returns no entry; the observed count is six, so both folders stay. |
| Risk | A repository-local exemption weakens the comment-hygiene gate | A gate nobody owns stops enforcing | No gate file changes; the decision is recorded in the spec and the checker is only run, never edited. |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: The drift check keeps its current wall time, because no checker rule changes; only four Markdown links change.
- **NFR-P02**: The four-row edit and the four decision rows are one write each, with no generated artifact to regenerate.

### Security
- **NFR-S01**: The decision record carries no credential, token or private path; it records answers and reasons only.
- **NFR-S02**: No command writes outside the files this packet lists, and no gate or hook file is edited.

### Reliability
- **NFR-R01**: The drift check is run before and after the link edit, so a passing run is attributable to this change.
- **NFR-R02**: The folder check is idempotent: running it again returns the same count and removes nothing while content is present.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a root folder with no file or symlink is removed, and the packet records the empty result; today no folder is empty.
- Maximum input: all nine report folders are indexed, and the sorted folder list and sorted index list match exactly; a future tenth folder fails the check until its row lands.
- Failure path: a report row whose Folder cell links `README.md` again makes `check-documentation-drift.cjs` exit 1 with one `report index mismatch`; an operator table row without its appendix entry leaves the decision half-recorded, which the appendix check catches.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 8/25 | Four README links, four decision rows with appendix answers, one folder count and one recorded exclusion |
| Risk | 4/25 | Markdown and an untracked root folder; no checker, hook or runtime code changes |
| Research | 3/20 | The drift parser, the merge commit and the four run sources were read before authoring |
| **Total** | **15/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None. The operator answered every decision this phase records, and each answer is written beside the build in `decision-record.md`.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- Parent packet: ../spec.md
- Parent decisions: ../decision-record.md
- Drift check: .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs
- Report index: .skilled/skills/system-deep-loop/benchmark/reports/README.md
- Merge under record: commit `bb7e92c2b35`
- Follow-up phases: 013-deepseek-calibration-legs, 014-remove-cost-tracking
