---
title: Deep Review Strategy Template
description: Runtime template copied to review/ during initialization to track review progress, dimension coverage, findings, and outcomes across iterations.
trigger_phrases:
  - "deep review strategy template"
  - "review dimension tracking"
  - "exhausted review approaches"
  - "review session tracking"
importance_tier: normal
contextType: planning
version: 1.11.2.0
---

# Deep Review Strategy - Session Tracking Template

Runtime template copied into the resolved `{artifact_dir}/` during initialization. Tracks review progress across iterations.

## 1. OVERVIEW

### Purpose

Serves as the "persistent brain" for a deep review session. Records which dimensions remain, what was found (P0/P1/P2), what review approaches worked or failed, and where to focus next. Read by the orchestrator and agents at every iteration.

### Usage

- **Init:** Orchestrator copies this template to `{artifact_dir}/deep-review-strategy.md` and populates Topic, Review Dimensions, Known Context, and Review Boundaries from config and memory context.
- **Per iteration:** Agent reads Next Focus, reviews the assigned dimension/files, updates findings, marks dimensions complete, and sets new Next Focus.
- **Mutability:** Mutable, updated by both orchestrator and agents throughout the session.
- **Protection:** None (shared mutable state). Orchestrator validates consistency on resume.
- **Ownership:** Machine-managed metrics and coverage blocks are wrapped in explicit ownership markers. Human commentary and operator overrides live outside those markers.

---

## 2. TOPIC
The finished progress board: the design mode `sk-design-loop-artifact`, its generator, the loop runner connection, the speckit, goal and handoff command connections, the routing, the docs and the packet records.

---

<!-- ANCHOR:review-dimensions -->
## 3. REVIEW DIMENSIONS (remaining)
[All dimensions complete]

<!-- /ANCHOR:review-dimensions -->
## 4. NON-GOALS
- Work of other packets that came in with main
- The look of the page, which the operator approved as version Q
- Repairs: this review reports only

---

## 5. STOP CONDITIONS
- Exactly five iterations. Convergence is telemetry only.

---

<!-- ANCHOR:completed-dimensions -->
## 6. COMPLETED DIMENSIONS
- [x] correctness
- [x] security
- [x] traceability
- [x] maintainability

<!-- /ANCHOR:completed-dimensions -->
<!-- ANCHOR:running-findings -->
## 7. RUNNING FINDINGS
- P0 (Blockers): 0
- P1 (Required): 0
- P2 (Suggestions): 2
- Resolved: 0

<!-- /ANCHOR:running-findings -->
## 8. WHAT WORKED
- Direct read of every changed module plus a scratch $TMPDIR reproduction: found one prompt/refusal mismatch with exact lines (iteration 1)
- Targeted read of loop.cjs changed hunks (refreshBoard call sites, isBoardFile filters, removeBoardFiles) and scratch git rev-parse test: cleared upstream-fallback suspicion (iteration 1)
- Security pass over guard/page/check-page/board/store with the REQ-009 and privacy-scan contract: field-by-field scan coverage, JSON/DOM escaping, URL redaction and browser request blocking cleared every direction (iteration 2)
- Traceability pass across phase specs, AC rows, command presentations, feature catalog, playbook and the board CLI: question wording is identical in the rule file and all five presentations, every cited check.cjs subcommand exists, and catalog claims for page names, theme, todo, check and handover matched code (iteration 3)
- Maintainability pass over board.cjs, the five libraries, loop/driver hunks, page assets and mode docs: found the notes.schema.json `published` description naming an address that is never stored in board-notes.json, and cleared the remaining clarity/duplication directions (iteration 4)
- [Approach]: [Why it worked] (iteration N)

---

## 9. WHAT FAILED
- No failed approach; one suspicion (git upstream fallback) was disproven and recorded under ruled out (iteration 1)
- No failed approach in the security pass; all four checked directions were ruled out by direct read (iteration 2)
- No failed approach in the traceability pass; all checked directions were ruled out by direct read and exact match (iteration 3)
- No failed approach in the maintainability pass; board-file naming duplication, parseLoop coupling, refresh coverage and status hash comparison were ruled out by direct read (iteration 4)
- [Approach]: [Why it failed] (iteration N)

---

<!-- ANCHOR:exhausted-approaches -->
## 10. EXHAUSTED APPROACHES (do not retry)
### `cmdStatus` computing its live-data hash even for a `local` board: it returns early before `linkBase` when no published hash exists, and otherwise reuses the same `buildPageData` inputs as the live build, so `current`/`behind` stays consistent. -- RULED OUT (iteration 4, 1 attempt)
- What was tried: `cmdStatus` computing its live-data hash even for a `local` board: it returns early before `linkBase` when no published hash exists, and otherwise reuses the same `buildPageData` inputs as the live build, so `current`/`behind` stays consistent.
- Why ruled out: One pass of evidence did not support this direction.
- Reopen when: a later iteration carries evidence that contradicts that pass.

### `records.readLoop` importing `loop.cjs` `parseLoop` at module load: `parseLoop` is pure and returns an errors array instead of throwing, and a missing runner degrades loops to `folderUnknown` as documented [SOURCE: .skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/records.cjs:10-18]. -- RULED OUT (iteration 4, 1 attempt)
- What was tried: `records.readLoop` importing `loop.cjs` `parseLoop` at module load: `parseLoop` is pure and returns an errors array instead of throwing, and a missing runner degrades loops to `folderUnknown` as documented [SOURCE: .skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/records.cjs:10-18].
- Why ruled out: One pass of evidence did not support this direction.
- Reopen when: a later iteration carries evidence that contradicts that pass.

### `refreshBoard` gaps for baseline/rebind/review rows: those rows are not work rows in `records.isWorkRow` [SOURCE: .skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/records.cjs:529-531], so board state is unaffected (consistent with iteration 1). -- RULED OUT (iteration 4, 1 attempt)
- What was tried: `refreshBoard` gaps for baseline/rebind/review rows: those rows are not work rows in `records.isWorkRow` [SOURCE: .skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/records.cjs:529-531], so board state is unaffected (consistent with iteration 1).
- Why ruled out: One pass of evidence did not support this direction.
- Reopen when: a later iteration carries evidence that contradicts that pass.

### `store.readNotes` shape validation: missing keys are filled and wrong kinds are refused by name before any write, so a hand-edited notes file cannot be silently overwritten. -- RULED OUT (iteration 4, 1 attempt)
- What was tried: `store.readNotes` shape validation: missing keys are filled and wrong kinds are refused by name before any write, so a hand-edited notes file cannot be silently overwritten.
- Why ruled out: One pass of evidence did not support this direction.
- Reopen when: a later iteration carries evidence that contradicts that pass.

### Board-file leakage into workspace copies/digests: `isBoardFile` excludes pages, answer, notes, temp files and lock from scope and workspace listings, and `removeBoardFiles` removes board files created in a copy before the index diff (`loop.cjs:1331-1368`). -- RULED OUT (iteration 1, 1 attempt)
- What was tried: Board-file leakage into workspace copies/digests: `isBoardFile` excludes pages, answer, notes, temp files and lock from scope and workspace listings, and `removeBoardFiles` removes board files created in a copy before the index diff (`loop.cjs:1331-1368`).
- Why ruled out: One pass of evidence did not support this direction.
- Reopen when: a later iteration carries evidence that contradicts that pass.

### Board-file naming rule repeated in `guard.pageNames`, `store.addIgnoreLines`, `board.removeStaleTemps` and `loop.isBoardFile`: patterns agree today (same `board--<key>--<tab>.html` reach directly under specs, same `<file>.tmp-<pid>` temp form, same notes/lock/state names), so no normal-use failure is reachable; recorded as a follow-up candidate, not an active finding. -- RULED OUT (iteration 4, 1 attempt)
- What was tried: Board-file naming rule repeated in `guard.pageNames`, `store.addIgnoreLines`, `board.removeStaleTemps` and `loop.isBoardFile`: patterns agree today (same `board--<key>--<tab>.html` reach directly under specs, same `<file>.tmp-<pid>` temp form, same notes/lock/state names), so no normal-use failure is reachable; recorded as a follow-up candidate, not an active finding.
- Why ruled out: One pass of evidence did not support this direction.
- Reopen when: a later iteration carries evidence that contradicts that pass.

### Credential/query exposure or non-https acceptance in published address handling: `publishable` rejects non-https and credentials, and `safeAddress` redacts userinfo, query and fragment in every printed address. -- RULED OUT (iteration 2, 1 attempt)
- What was tried: Credential/query exposure or non-https acceptance in published address handling: `publishable` rejects non-https and credentials, and `safeAddress` redacts userinfo, query and fragment in every printed address.
- Why ruled out: One pass of evidence did not support this direction.
- Reopen when: a later iteration carries evidence that contradicts that pass.

### Feature catalog / playbook / checklist drift from code: claims matched code and evidence; AC-018 is the sole Unmet row and known open [SOURCE: specs/system-speckit/spec-folder-tooling/008-progress-board/007-proof/acceptance-criteria.md:60]. -- RULED OUT (iteration 3, 1 attempt)
- What was tried: Feature catalog / playbook / checklist drift from code: claims matched code and evidence; AC-018 is the sole Unmet row and known open [SOURCE: specs/system-speckit/spec-folder-tooling/008-progress-board/007-proof/acceptance-criteria.md:60].
- Why ruled out: One pass of evidence did not support this direction.
- Reopen when: a later iteration carries evidence that contradicts that pass.

### git upstream fallback: scratch repo test showed stdout still carries the branch name when `@{upstream}` fails (exit 128), so `guard.cjs:254-291` falls back to `origin/<branch>` as intended. -- RULED OUT (iteration 1, 1 attempt)
- What was tried: git upstream fallback: scratch repo test showed stdout still carries the branch name when `@{upstream}` fails (exit 128), so `guard.cjs:254-291` falls back to `origin/<branch>` as intended.
- Why ruled out: One pass of evidence did not support this direction.
- Reopen when: a later iteration carries evidence that contradicts that pass.

### Headless page check loading external resources: `check-page.cjs` aborts every non-`file/data/blob/about` request before it leaves the browser and generated pages contain only local assets and text-rendered data. -- RULED OUT (iteration 2, 1 attempt)
- What was tried: Headless page check loading external resources: `check-page.cjs` aborts every non-`file/data/blob/about` request before it leaves the browser and generated pages contain only local assets and text-rendered data.
- Why ruled out: One pass of evidence did not support this direction.
- Reopen when: a later iteration carries evidence that contradicts that pass.

### Inline script or markup injection from note/title text: JSON `<`, U+2028 and U+2029 are escaped and the page renders text nodes and `setAttribute` values; the script-tag test covers the case. -- RULED OUT (iteration 2, 1 attempt)
- What was tried: Inline script or markup injection from note/title text: JSON `<`, U+2028 and U+2029 are escaped and the page renders text nodes and `setAttribute` values; the script-tag test covers the case.
- Why ruled out: One pass of evidence did not support this direction.
- Reopen when: a later iteration carries evidence that contradicts that pass.

### Missing `check.cjs` evidence subcommands: every cited subcommand exists [SOURCE: specs/system-speckit/spec-folder-tooling/008-progress-board/008-loop-board-build/check.cjs:7-19]. -- RULED OUT (iteration 3, 1 attempt)
- What was tried: Missing `check.cjs` evidence subcommands: every cited subcommand exists [SOURCE: specs/system-speckit/spec-folder-tooling/008-progress-board/008-loop-board-build/check.cjs:7-19].
- Why ruled out: One pass of evidence did not support this direction.
- Reopen when: a later iteration carries evidence that contradicts that pass.

### Page ownership and atomicity: the writeTemp/checkTarget/renameTemp sequence in `board.cjs` keeps old pages on refusal and refuses non-board targets before rename. -- RULED OUT (iteration 1, 1 attempt)
- What was tried: Page ownership and atomicity: the writeTemp/checkTarget/renameTemp sequence in `board.cjs` keeps old pages on refusal and refuses non-board targets before rename.
- Why ruled out: One pass of evidence did not support this direction.
- Reopen when: a later iteration carries evidence that contradicts that pass.

### Question wording or command-flag drift across the rule file and five command presentations: identical wording and flags; `ask` accepts an omitted `--starting` [SOURCE: .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs:235-243]. -- RULED OUT (iteration 3, 1 attempt)
- What was tried: Question wording or command-flag drift across the rule file and five command presentations: identical wording and flags; `ask` accepts an omitted `--starting` [SOURCE: .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs:235-243].
- Why ruled out: One pass of evidence did not support this direction.
- Reopen when: a later iteration carries evidence that contradicts that pass.

### Refresh gaps for baseline/rebind/review rows: those fields are not work rows in `records.cjs:529-531,594-597`, so board item state is unaffected. -- RULED OUT (iteration 1, 1 attempt)
- What was tried: Refresh gaps for baseline/rebind/review rows: those fields are not work rows in `records.cjs:529-531,594-597`, so board item state is unaffected.
- Why ruled out: One pass of evidence did not support this direction.
- Reopen when: a later iteration carries evidence that contradicts that pass.

### Theme CSS injection or unknown token acceptance: `guard.checkTheme` (`guard.cjs:333-348`) rejects unknown tokens and non-plain-colour values before `page.joinPage` renders. -- RULED OUT (iteration 1, 1 attempt)
- What was tried: Theme CSS injection or unknown token acceptance: `guard.checkTheme` (`guard.cjs:333-348`) rejects unknown tokens and non-plain-colour values before `page.joinPage` renders.
- Why ruled out: One pass of evidence did not support this direction.
- Reopen when: a later iteration carries evidence that contradicts that pass.

### Token drift between `DESIGN.md` and `tokens.css`: all 43 CSS tokens match; extra regex hits are prose. -- RULED OUT (iteration 3, 1 attempt)
- What was tried: Token drift between `DESIGN.md` and `tokens.css`: all 43 CSS tokens match; extra regex hits are prose.
- Why ruled out: One pass of evidence did not support this direction.
- Reopen when: a later iteration carries evidence that contradicts that pass.

### Unscanned rendered field or skipped privacy scan: every rendered data field is scanned, and the build scans local data, live data and every finished page before any write. -- RULED OUT (iteration 2, 1 attempt)
- What was tried: Unscanned rendered field or skipped privacy scan: every rendered data field is scanned, and the build scans local data, live data and every finished page before any write.
- Why ruled out: One pass of evidence did not support this direction.
- Reopen when: a later iteration carries evidence that contradicts that pass.

<!-- /ANCHOR:exhausted-approaches -->
## 10A. SATURATED / SWEPT DIMENSIONS AND EXPANSION FRONTIER
- Completed pivots: 0
- Failed pivots: 0
- Audited overrides: 0
- Swept: none yet
- Pivot lineage: none yet
- Remaining frontier: none recorded

## 11. RULED OUT DIRECTIONS
[Review angles that were investigated and definitively eliminated -- consolidated from iteration dead-end data]
- git upstream fallback in guard.linkBase: scratch repo test printed main on stdout while exiting 128, so origin/<branch> fallback works (iteration 1, evidence: guard.cjs:254-291)
- Refresh gaps for baseline/rebind/review rows: those rows are not work rows in records.readLog, so board state is unaffected (iteration 1, evidence: records.cjs:529-531,594-597; loop.cjs:3142,3248,3305,3492)
- Board-file leakage into workspace copies/digests: isBoardFile filters all board files and removeBoardFiles cleans files created in a copy (iteration 1, evidence: loop.cjs:1331-1368)
- Build overwriting foreign pages or leaving stale temps: writeTemp/checkTarget/removeStaleTemps/renameTemp sequence reviewed (iteration 1, evidence: board.cjs build command)
- Theme CSS injection: guard.checkTheme rejects unknown tokens and non-plain colours before page.joinPage (iteration 1, evidence: guard.cjs:333-348)
- Unscanned rendered field: guard.scan covers every rendered data field and build scans both data objects and finished pages before writing (iteration 2, evidence: guard.cjs:143-192; board.cjs:596-629)
- Script or markup injection from note text: JSON `<`, U+2028 and U+2029 escaped and DOM built from text nodes and setAttribute values (iteration 2, evidence: page.cjs:43-57; frame.html:47)
- Headless check external loads: route handler aborts non file/data/blob/about requests and folder links accept only https or relative base (iteration 2, evidence: check-page.cjs:249-254; panel.html:36-44)
- Published address leak or non-https acceptance: publishable enforces https without credentials and safeAddress redacts userinfo/query/fragment (iteration 2, evidence: board.cjs:97-121,672-716)
- Question wording and --board flags across the rule file and five command presentations are identical (iteration 3, evidence: progress-board.md:20; create-goal-presentation.txt:65; deep-loop-presentation.txt:38; speckit-plan-presentation.txt:86; speckit-implement-presentation.txt:56; speckit-complete-presentation.txt:84)
- Feature catalog, playbook and checklist claims match code and evidence: pageNames, theme, todo, check and handover documented as implemented; cited check.cjs subcommands exist; AC-018 is the sole Unmet row and is known open (iteration 3, evidence: guard.cjs:205-222,333-348; board.cjs:719-746; 008-loop-board-build/check.cjs:7-19; 007-proof/acceptance-criteria.md:60)
- notes.schema.json `published` description says it holds the live address, but board.cjs:708 writes only version and hash and board.cjs:711 stores the URL in board.json; recorded as active P2 R4-P2-001 (iteration 4)
- Board-file naming rule duplication across guard.pageNames, store.addIgnoreLines, board.removeStaleTemps and loop.isBoardFile: patterns agree today, no reachable drift (iteration 4, evidence: guard.cjs:205-222; store.cjs:391-399; board.cjs:555-565; loop.cjs:1040-1053)
- records.readLoop calling loop.cjs parseLoop without try/catch: parseLoop returns an errors array instead of throwing (iteration 4, evidence: records.cjs:679-690; loop.cjs:647-700)

---

<!-- ANCHOR:next-focus -->
## 12. NEXT FOCUS
- Dimension: cross-reference (all four configured dimensions are covered)
- Focus area: cross-check the carried P2 findings (`R1-P2-001`, `R4-P2-001`) and prior iteration rulings across `board.cjs`, the five libraries and `loop.cjs` hunks before the final verdict
- Reason: maintainability completed in iteration 4; remaining iteration is the closing cross-reference/convergence pass
- Rotation status: 4 of 4 dimensions completed, none remaining
- Blocked/productive carry-forward: none blocked; two advisory P2 findings active
- Required evidence: file:line confirmation that no P0/P1 remains active and that the advisory findings are accurately described

<!-- /ANCHOR:next-focus -->
## 13. KNOWN CONTEXT
- The contract of the generator stands in `.skilled/skills/sk-design/sk-design-loop-artifact/SKILL.md` and its `references/`. The packet requirements stand in the eight phase folders.
- Rule of the build: any doubt in a record means not Done. A failing board never stops the loop.
- resource-map.md not present; skipping coverage gate

### Bounded Context Snapshot

Populate during initialization before the first review dimension runs. Keep this pointer-based and scoped to the declared review target:

- Target pointers: files, specs, symbols, or resource-map entries under review.
- Behavior claims: acceptance criteria, public contracts, or docs to verify.
- Reuse and conventions: existing patterns that define expected implementation shape.
- Review risks and gaps: stale graph or memory caveats, missing files, and out-of-scope areas.

Do not inline full source bodies. Do not dispatch the retired standalone context loop. Use this snapshot only to seed review dimensions and final traceability.

---

## 14. CROSS-REFERENCE STATUS
<!-- MACHINE-OWNED: START -->
[Alignment checks completed across core and overlay protocols]

| Protocol | Level | Status | Iteration | Notes |
|----------|-------|--------|-----------|-------|
| `spec_code` | core | pending | 0 | not run yet |
| `checklist_evidence` | core | pending | 0 | not run yet |
| `skill_agent` | overlay | pending | 0 | not run yet |
| `agent_cross_runtime` | overlay | pending | 0 | not run yet |
| `feature_catalog_code` | overlay | pending | 0 | not run yet |
| `playbook_capability` | overlay | pending | 0 | not run yet |
<!-- MACHINE-OWNED: END -->

---

## 15. FILES UNDER REVIEW
<!-- MACHINE-OWNED: START -->
[Per-file coverage state table -- populated during initialization from scope discovery]

| File | Dimensions Reviewed | Last Iteration | Findings | Status |
|------|-------------------|----------------|----------|--------|
| .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs | none | 0 | none | pending |
| .skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/check-page.cjs | none | 0 | none | pending |
| .skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/guard.cjs | none | 0 | none | pending |
| .skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/page.cjs | none | 0 | none | pending |
| .skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/records.cjs | none | 0 | none | pending |
| .skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/store.cjs | none | 0 | none | pending |
| .skilled/skills/system-deep-loop/deep-loop/scripts/detached-driver.cjs | none | 0 | none | pending |
| .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs | none | 0 | none | pending |
| .skilled/skills/sk-design/sk-design-loop-artifact/DESIGN.md | none | 0 | none | pending |
| .skilled/skills/sk-design/sk-design-loop-artifact/README.md | none | 0 | none | pending |
| .skilled/skills/sk-design/sk-design-loop-artifact/ROUTER.md | none | 0 | none | pending |
| .skilled/skills/sk-design/sk-design-loop-artifact/SKILL.md | none | 0 | none | pending |
| .skilled/skills/sk-design/sk-design-loop-artifact/assets/notes.schema.json | none | 0 | none | pending |
| .skilled/skills/sk-design/sk-design-loop-artifact/assets/system/parts/decisions.html | none | 0 | none | pending |
| .skilled/skills/sk-design/sk-design-loop-artifact/assets/system/parts/frame.html | none | 0 | none | pending |
| .skilled/skills/sk-design/sk-design-loop-artifact/assets/system/parts/kanban.html | none | 0 | none | pending |
| .skilled/skills/sk-design/sk-design-loop-artifact/assets/system/parts/lists.html | none | 0 | none | pending |
| .skilled/skills/sk-design/sk-design-loop-artifact/assets/system/parts/overview.html | none | 0 | none | pending |
| .skilled/skills/sk-design/sk-design-loop-artifact/assets/system/parts/panel.html | none | 0 | none | pending |
| .skilled/skills/sk-design/sk-design-loop-artifact/assets/system/parts/roadmap.html | none | 0 | none | pending |
| .skilled/skills/sk-design/sk-design-loop-artifact/assets/system/shell.html | none | 0 | none | pending |
| .skilled/skills/sk-design/sk-design-loop-artifact/assets/system/tokens.css | none | 0 | none | pending |
| .skilled/skills/sk-design/sk-design-loop-artifact/feature-catalog/board-basics/ask-and-store-the-answer.md | none | 0 | none | pending |
| .skilled/skills/sk-design/sk-design-loop-artifact/feature-catalog/board-basics/loop-states.md | none | 0 | none | pending |
| .skilled/skills/sk-design/sk-design-loop-artifact/feature-catalog/board-basics/notes-and-todo.md | none | 0 | none | pending |
| .skilled/skills/sk-design/sk-design-loop-artifact/feature-catalog/board-basics/phase-states.md | none | 0 | none | pending |
| .skilled/skills/sk-design/sk-design-loop-artifact/feature-catalog/feature-catalog.md | none | 0 | none | pending |
| .skilled/skills/sk-design/sk-design-loop-artifact/feature-catalog/integrations/handover-board-line.md | none | 0 | none | pending |
| .skilled/skills/sk-design/sk-design-loop-artifact/feature-catalog/integrations/loop-runner-refresh.md | none | 0 | none | pending |
| .skilled/skills/sk-design/sk-design-loop-artifact/feature-catalog/integrations/question-in-commands.md | none | 0 | none | pending |
| .skilled/skills/sk-design/sk-design-loop-artifact/feature-catalog/pages/build-and-four-tabs.md | none | 0 | none | pending |
| .skilled/skills/sk-design/sk-design-loop-artifact/feature-catalog/pages/folder-links.md | none | 0 | none | pending |
| .skilled/skills/sk-design/sk-design-loop-artifact/feature-catalog/pages/live-page-and-address.md | none | 0 | none | pending |
| .skilled/skills/sk-design/sk-design-loop-artifact/feature-catalog/pages/page-checks.md | none | 0 | none | pending |
| .skilled/skills/sk-design/sk-design-loop-artifact/feature-catalog/pages/page-names-and-ignored-files.md | none | 0 | none | pending |
| .skilled/skills/sk-design/sk-design-loop-artifact/feature-catalog/pages/privacy-scan.md | none | 0 | none | pending |
| .skilled/skills/sk-design/sk-design-loop-artifact/feature-catalog/pages/theme.md | none | 0 | none | pending |
| .skilled/skills/sk-design/sk-design-loop-artifact/manual-testing-playbook/asking/new-loop.md | none | 0 | none | pending |
| .skilled/skills/sk-design/sk-design-loop-artifact/manual-testing-playbook/asking/no-artifact-tool.md | none | 0 | none | pending |
| .skilled/skills/sk-design/sk-design-loop-artifact/manual-testing-playbook/asking/no-board.md | none | 0 | none | pending |
| .skilled/skills/sk-design/sk-design-loop-artifact/manual-testing-playbook/asking/normal-words.md | none | 0 | none | pending |
| .skilled/skills/sk-design/sk-design-loop-artifact/manual-testing-playbook/asking/parent-goal.md | none | 0 | none | pending |
| .skilled/skills/sk-design/sk-design-loop-artifact/manual-testing-playbook/command-surfaces/auto-with-flag.md | none | 0 | none | pending |
| .skilled/skills/sk-design/sk-design-loop-artifact/manual-testing-playbook/command-surfaces/auto-without-flag.md | none | 0 | none | pending |
| .skilled/skills/sk-design/sk-design-loop-artifact/manual-testing-playbook/command-surfaces/resume.md | none | 0 | none | pending |
| .skilled/skills/sk-design/sk-design-loop-artifact/manual-testing-playbook/command-surfaces/spec-command.md | none | 0 | none | pending |
| .skilled/skills/sk-design/sk-design-loop-artifact/manual-testing-playbook/manual-testing-playbook.md | none | 0 | none | pending |
| .skilled/skills/sk-design/sk-design-loop-artifact/manual-testing-playbook/updates/handover.md | none | 0 | none | pending |
| .skilled/skills/sk-design/sk-design-loop-artifact/manual-testing-playbook/updates/small-model.md | none | 0 | none | pending |
| .skilled/skills/sk-design/sk-design-loop-artifact/references/progress-board.md | none | 0 | none | pending |
| .skilled/commands/create/assets/create-goal-presentation.txt | none | 0 | none | pending |
| .skilled/commands/create/assets/create-goal.yaml | none | 0 | none | pending |
| .skilled/commands/create/goal.md | none | 0 | none | pending |
| .skilled/commands/deep/assets/deep-loop-presentation.txt | none | 0 | none | pending |
| .skilled/commands/deep/assets/deep-loop.yaml | none | 0 | none | pending |
| .skilled/commands/deep/loop.md | none | 0 | none | pending |
| .skilled/commands/speckit/assets/speckit-complete-presentation.txt | none | 0 | none | pending |
| .skilled/commands/speckit/assets/speckit-complete.yaml | none | 0 | none | pending |
| .skilled/commands/speckit/assets/speckit-implement-presentation.txt | none | 0 | none | pending |
| .skilled/commands/speckit/assets/speckit-implement.yaml | none | 0 | none | pending |
| .skilled/commands/speckit/assets/speckit-lifecycle-shared.yaml | none | 0 | none | pending |
| .skilled/commands/speckit/assets/speckit-plan-presentation.txt | none | 0 | none | pending |
| .skilled/commands/speckit/assets/speckit-plan.yaml | none | 0 | none | pending |
| .skilled/commands/speckit/complete.md | none | 0 | none | pending |
| .skilled/commands/speckit/handoff.md | none | 0 | none | pending |
| .skilled/commands/speckit/implement.md | none | 0 | none | pending |
| .skilled/commands/speckit/plan.md | none | 0 | none | pending |
| .skilled/skills/sk-design/README.md | none | 0 | none | pending |
| .skilled/skills/sk-design/ROUTER.md | none | 0 | none | pending |
| .skilled/skills/sk-design/SKILL.md | none | 0 | none | pending |
| .skilled/skills/sk-design/manual-testing-playbook/manual-testing-playbook.md | none | 0 | none | pending |
| .skilled/skills/sk-design/manual-testing-playbook/progress-board/gantt-goes-to-diagram.md | none | 0 | none | pending |
| .skilled/skills/sk-design/manual-testing-playbook/progress-board/goal-and-packet-requests.md | none | 0 | none | pending |
| .skilled/skills/sk-design/manual-testing-playbook/progress-board/loop-request.md | none | 0 | none | pending |
| .skilled/skills/sk-doc/sk-create-goal/SKILL.md | none | 0 | none | pending |
| .skilled/skills/system-deep-loop/SKILL.md | none | 0 | none | pending |
| .skilled/skills/system-deep-loop/deep-loop/SKILL.md | none | 0 | none | pending |
| .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md | none | 0 | none | pending |
| .skilled/skills/system-spec-kit/SKILL.md | none | 0 | none | pending |
| .skilled/bin/lib/compiled-routing/009-parent-hub-rollout/009-sk-design/fixtures/canary-cases.v1.json | none | 0 | none | pending |
| .skilled/bin/lib/compiled-routing/009-parent-hub-rollout/009-sk-design/lib/registry-compiler.cjs | none | 0 | none | pending |
| .skilled/bin/lib/compiled-routing/013-live-activation/activation/sk-design/manifest.json | none | 0 | none | pending |
| .skilled/bin/lib/compiled-routing/013-live-activation/activation/sk-doc/manifest.json | none | 0 | none | pending |
| .skilled/bin/lib/compiled-routing/013-live-activation/activation/system-deep-loop/manifest.json | none | 0 | none | pending |
| .skilled/bin/tests/compiled-route-admission.test.cjs | none | 0 | none | pending |
| .skilled/skills/sk-design/description.json | none | 0 | none | pending |
| .skilled/skills/sk-design/graph-metadata.json | none | 0 | none | pending |
| .skilled/skills/sk-design/hub-router.json | none | 0 | none | pending |
| .skilled/skills/sk-design/leaf-manifest.json | none | 0 | none | pending |
| .skilled/skills/sk-design/mode-registry.json | none | 0 | none | pending |
| .skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/board.test.cjs | none | 0 | none | pending |
| .skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/guard.test.cjs | none | 0 | none | pending |
| .skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/records.test.cjs | none | 0 | none | pending |
| .skilled/skills/sk-doc/command-metadata.json | none | 0 | none | pending |
| .skilled/skills/sk-doc/scripts/tests/code-folder/durable-directory-manifest.json | none | 0 | none | pending |
| .skilled/skills/system-deep-loop/command-metadata.json | none | 0 | none | pending |
| .skilled/skills/system-deep-loop/deep-loop/scripts/tests/detached.test.cjs | none | 0 | none | pending |
| .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs | none | 0 | none | pending |
| .skilled/skills/system-deep-loop/description.json | none | 0 | none | pending |
| .skilled/skills/system-deep-loop/hub-router.json | none | 0 | none | pending |
| .skilled/skills/system-deep-loop/mode-registry.json | none | 0 | none | pending |
| .skilled/skills/system-skilled-advisor/runtime/scripts/skill-graph.json | none | 0 | none | pending |
| .skilled/skills/system-spec-kit/command-metadata.json | none | 0 | none | pending |
| specs/system-speckit/spec-folder-tooling/008-progress-board/spec.md | none | 0 | none | pending |
| specs/system-speckit/spec-folder-tooling/008-progress-board/goal.md | none | 0 | none | pending |
| specs/system-speckit/spec-folder-tooling/008-progress-board/001-plan-and-page-design/spec.md | none | 0 | none | pending |
| specs/system-speckit/spec-folder-tooling/008-progress-board/001-plan-and-page-design/acceptance-criteria.md | none | 0 | none | pending |
| specs/system-speckit/spec-folder-tooling/008-progress-board/001-plan-and-page-design/implementation-summary.md | none | 0 | none | pending |
| specs/system-speckit/spec-folder-tooling/008-progress-board/002-mode-and-design-system/spec.md | none | 0 | none | pending |
| specs/system-speckit/spec-folder-tooling/008-progress-board/002-mode-and-design-system/acceptance-criteria.md | none | 0 | none | pending |
| specs/system-speckit/spec-folder-tooling/008-progress-board/002-mode-and-design-system/implementation-summary.md | none | 0 | none | pending |
| specs/system-speckit/spec-folder-tooling/008-progress-board/003-generator/spec.md | none | 0 | none | pending |
| specs/system-speckit/spec-folder-tooling/008-progress-board/003-generator/acceptance-criteria.md | none | 0 | none | pending |
| specs/system-speckit/spec-folder-tooling/008-progress-board/003-generator/implementation-summary.md | none | 0 | none | pending |
| specs/system-speckit/spec-folder-tooling/008-progress-board/004-loop-connection/spec.md | none | 0 | none | pending |
| specs/system-speckit/spec-folder-tooling/008-progress-board/004-loop-connection/acceptance-criteria.md | none | 0 | none | pending |
| specs/system-speckit/spec-folder-tooling/008-progress-board/004-loop-connection/implementation-summary.md | none | 0 | none | pending |
| specs/system-speckit/spec-folder-tooling/008-progress-board/005-commands-and-skills/spec.md | none | 0 | none | pending |
| specs/system-speckit/spec-folder-tooling/008-progress-board/005-commands-and-skills/acceptance-criteria.md | none | 0 | none | pending |
| specs/system-speckit/spec-folder-tooling/008-progress-board/005-commands-and-skills/implementation-summary.md | none | 0 | none | pending |
| specs/system-speckit/spec-folder-tooling/008-progress-board/006-catalog-playbook-routing/spec.md | none | 0 | none | pending |
| specs/system-speckit/spec-folder-tooling/008-progress-board/006-catalog-playbook-routing/acceptance-criteria.md | none | 0 | none | pending |
| specs/system-speckit/spec-folder-tooling/008-progress-board/006-catalog-playbook-routing/implementation-summary.md | none | 0 | none | pending |
| specs/system-speckit/spec-folder-tooling/008-progress-board/007-proof/spec.md | none | 0 | none | pending |
| specs/system-speckit/spec-folder-tooling/008-progress-board/007-proof/acceptance-criteria.md | none | 0 | none | pending |
| specs/system-speckit/spec-folder-tooling/008-progress-board/007-proof/implementation-summary.md | none | 0 | none | pending |
| specs/system-speckit/spec-folder-tooling/008-progress-board/008-loop-board-build/spec.md | none | 0 | none | pending |
| specs/system-speckit/spec-folder-tooling/008-progress-board/008-loop-board-build/acceptance-criteria.md | none | 0 | none | pending |
| specs/system-speckit/spec-folder-tooling/008-progress-board/008-loop-board-build/implementation-summary.md | none | 0 | none | pending |
<!-- MACHINE-OWNED: END -->

---

## 16. REVIEW BOUNDARIES
<!-- MACHINE-OWNED: START -->
- Max iterations: 5
- Convergence threshold: 0.10
- Rolling STOP threshold: 0.08
- No-progress threshold: 0.05
- Coverage stabilization passes required: 1
- Session lineage: sessionId=2026-12-31T04:53:54Z, parentSessionId=null, generation=1, lineageMode=new
- Findings registry: `deep-review-findings-registry.json`
- Release-readiness states: in-progress | converged | release-blocking
- Per-iteration budget: 24 tool calls, 1800 seconds
- Severity threshold: P2
- Review target type: files
- Cross-reference checks: core=spec_code, checklist_evidence, overlay=skill_agent, agent_cross_runtime, feature_catalog_code, playbook_capability
- Started: 2026-12-31T04:53:54Z
<!-- MACHINE-OWNED: END -->
