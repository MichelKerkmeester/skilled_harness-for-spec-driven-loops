---
title: Deep Review Dashboard
description: Auto-generated reducer view over the review packet.
---

# Deep Review Dashboard - Session Overview

Auto-generated from JSONL state log, iteration files, findings registry, and strategy state. Never manually edited.

<!-- ANCHOR:overview -->
## 1. OVERVIEW

Reducer-generated observability surface for the active review packet.

<!-- /ANCHOR:overview -->
<!-- ANCHOR:status -->
## 2. STATUS
- Review Target: progress board build (files)
- Started: 2026-12-31T04:53:54Z
- Status: COMPLETE
- Iteration: 4 of 5
- Provisional Verdict: FAIL
- Failed required gates at stop: coverage
- hasSearchDebt: false
- hasAdvisories: false
- Session ID: 2026-12-31T04:53:54Z
- Parent Session: none
- Lifecycle Mode: new
- Generation: 1
- continuedFromRun: none
- stopReason: manualStop

<!-- /ANCHOR:status -->
<!-- ANCHOR:dimension-expansion -->
## 2A. DIMENSION EXPANSION
- Completed pivots: 0
- Failed pivots: 0
- Audited overrides: 0
- Swept: none yet
- Pivot lineage: none yet
- Remaining frontier: none recorded

<!-- /ANCHOR:dimension-expansion -->
<!-- ANCHOR:findings-summary -->
## 3. FINDINGS SUMMARY

| Severity | Count |
|----------|------:|
| P0 (Blockers) | 0 |
| P1 (Required) | 0 |
| P2 (Suggestions) | 2 |
| Resolved | 0 |

<!-- /ANCHOR:findings-summary -->
<!-- ANCHOR:progress -->
## 4. PROGRESS

| # | Focus | Dimensions | Ratio | P0/P1/P2 | Status |
|---|-------|------------|-------|----------|--------|
| 1 | correctness | correctness | 1.00 | 0/0/1 | complete |
| 2 | security | security | 0.00 | 0/0/0 | complete |
| 3 | traceability | traceability | 0.00 | 0/0/0 | complete |
| 4 | maintainability | maintainability | 0.50 | 0/0/1 | complete |

<!-- /ANCHOR:progress -->
<!-- ANCHOR:dimension-coverage -->
## 5. DIMENSION COVERAGE

| Dimension | Status | Open findings |
|-----------|--------|--------------:|
| correctness | covered | 1 |
| security | covered | 0 |
| traceability | covered | 0 |
| maintainability | covered | 1 |

<!-- /ANCHOR:dimension-coverage -->
<!-- ANCHOR:blocked-stops -->
## 6. BLOCKED STOPS
No blocked-stop events recorded.

<!-- /ANCHOR:blocked-stops -->
<!-- ANCHOR:graph-convergence -->
## 7. GRAPH CONVERGENCE
- graphConvergenceScore: 1.00
- graphDecision: STOP_ALLOWED
- graphBlockers: none

<!-- /ANCHOR:graph-convergence -->
<!-- ANCHOR:trend -->
## 8. TREND
- Last 3 ratios: 0.00 -> 0.00 -> 0.50
- convergenceScore: 0.50
- openFindings: 2
- persistentSameSeverity: 0
- severityChanged: 0
- repeatedFindings (deprecated combined bucket): 0

<!-- /ANCHOR:trend -->
<!-- ANCHOR:corruption-warnings -->
## 9. CORRUPTION WARNINGS
No corrupt JSONL lines detected.

<!-- /ANCHOR:corruption-warnings -->
<!-- ANCHOR:search-debt -->
## 10. SEARCH DEBT
- graphCoverageMode: graphless_fallback
- candidateCoverage: covered=2, ruledOut=8, deferred=0, blocked=0

### Search Debt
[None yet]

### Ruled-Out Candidates
- iteration 1 state_transition (ruled_out): Direct read of changed loop.cjs hunks and scratch git test found no reachable state or link-base failure.; evidence=.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1331, .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1594, .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:3142, .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:3248, .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:3305, .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:3492, .skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/records.cjs:594-597, .skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/guard.cjs:258-273
- iteration 1 filesystem_io (ruled_out): Direct read of atomic-write, ownership-check, git-ignore and status-hash paths found no ordinary-use failure.; evidence=.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs:560-700, .skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/store.cjs:134-151, .skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/store.cjs:374-407, .skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/guard.cjs:296-319
- iteration 1 input_validation (ruled_out): Direct read of argument, stored-file, scan and theme validation found no reachable crash or validation bypass in normal use.; evidence=.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs:290-560, .skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/store.cjs:164-249, .skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/guard.cjs:143-185, .skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/guard.cjs:333-348
- iteration 2 input_validation (ruled_out): Direct read of scan field lists and build gate found no unscanned rendered field and no write before scan.; evidence=.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/guard.cjs:143-185, .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs:596-629, .skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/records.cjs:760-772, specs/system-speckit/spec-folder-tooling/008-progress-board/003-generator/spec.md:113
- iteration 2 input_validation (ruled_out): Direct read of joinPage escaping, the DOM helper and the script-tag test found no injection path.; evidence=.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/page.cjs:43-57, .skilled/skills/sk-design/sk-design-loop-artifact/assets/system/parts/frame.html:47, .skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/board.test.cjs:867-881
- iteration 2 filesystem_io (ruled_out): Direct read of the route guard, link builder and URL base validation found no external-load or scheme-injection reach.; evidence=.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/check-page.cjs:249-254, .skilled/skills/sk-design/sk-design-loop-artifact/assets/system/parts/panel.html:36-44, .skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/guard.cjs:227-247
- iteration 2 contract_mismatch (ruled_out): Direct read of publishable, safeAddress and their call sites found no non-https acceptance or secret leak.; evidence=.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs:97-121, .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs:672-716, .skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/guard.test.cjs:284-326
- iteration 3 contract_mismatch (ruled_out): Direct read of board.cjs and libs matched the phase requirement set.; evidence=specs/system-speckit/spec-folder-tooling/008-progress-board/spec.md:106-116, .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs:235-243, .skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/guard.cjs:205-222, .skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/guard.cjs:333-348
- iteration 3 contract_mismatch (ruled_out): No mismatch in documented commands, outputs or page names.; evidence=.skilled/skills/sk-design/sk-design-loop-artifact/feature-catalog/pages/page-names-and-ignored-files.md:20, .skilled/skills/sk-design/sk-design-loop-artifact/feature-catalog/board-basics/notes-and-todo.md:20, .skilled/skills/sk-design/sk-design-loop-artifact/manual-testing-playbook/asking/new-loop.md:24
- iteration 3 contract_mismatch (ruled_out): Exact wording and routing entries matched.; evidence=.skilled/skills/sk-design/sk-design-loop-artifact/references/progress-board.md:20, .skilled/commands/create/assets/create-goal-presentation.txt:65, .skilled/commands/deep/assets/deep-loop-presentation.txt:38, .skilled/commands/speckit/assets/speckit-plan-presentation.txt:86, .skilled/commands/speckit/assets/speckit-implement-presentation.txt:56, .skilled/commands/speckit/assets/speckit-complete-presentation.txt:84, .skilled/skills/sk-design/mode-registry.json:167
- iteration 3 contract_mismatch (ruled_out): All checked Met rows rest on existing artifacts and matching sizes; AC-018 open is known.; evidence=specs/system-speckit/spec-folder-tooling/008-progress-board/007-proof/acceptance-criteria.md:60, specs/system-speckit/spec-folder-tooling/008-progress-board/008-loop-board-build/check.cjs:7-19, specs/system-speckit/spec-folder-tooling/008-progress-board/002-mode-and-design-system/acceptance-criteria.md:54
- iteration 4 naming_rule_duplication (ruled_out): Patterns agree today; no reachable drift or failure in normal use, so no active finding is raised.; evidence=.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/guard.cjs:205-222, .skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/store.cjs:391-399, .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1040-1053
- iteration 4 import_coupling (ruled_out): parseLoop does not throw on malformed input; broken records still read as unknown.; evidence=.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/records.cjs:679-690, .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:647-700
- iteration 4 refresh_coverage (ruled_out): Every work-state-changing command refreshes; non-refreshed rows are not work rows.; evidence=.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:3142, .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:3248, .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:3305, .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:3492, .skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/records.cjs:529-531
- iteration 4 status_hash_drift (ruled_out): For a published board the hash inputs match the live build; local boards with no published hash return early.; evidence=.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs:748-772, .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs:603-616

### Clean Search Proof
- iteration 1 state_transition (ruled_out): Direct read of changed loop.cjs hunks and scratch git test found no reachable state or link-base failure.; evidence=.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1331, .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1594, .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:3142, .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:3248, .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:3305, .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:3492, .skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/records.cjs:594-597, .skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/guard.cjs:258-273
- iteration 1 filesystem_io (ruled_out): Direct read of atomic-write, ownership-check, git-ignore and status-hash paths found no ordinary-use failure.; evidence=.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs:560-700, .skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/store.cjs:134-151, .skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/store.cjs:374-407, .skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/guard.cjs:296-319
- iteration 1 input_validation (ruled_out): Direct read of argument, stored-file, scan and theme validation found no reachable crash or validation bypass in normal use.; evidence=.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs:290-560, .skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/store.cjs:164-249, .skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/guard.cjs:143-185, .skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/guard.cjs:333-348
- iteration 2 input_validation (ruled_out): Direct read of scan field lists and build gate found no unscanned rendered field and no write before scan.; evidence=.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/guard.cjs:143-185, .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs:596-629, .skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/records.cjs:760-772, specs/system-speckit/spec-folder-tooling/008-progress-board/003-generator/spec.md:113
- iteration 2 input_validation (ruled_out): Direct read of joinPage escaping, the DOM helper and the script-tag test found no injection path.; evidence=.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/page.cjs:43-57, .skilled/skills/sk-design/sk-design-loop-artifact/assets/system/parts/frame.html:47, .skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/board.test.cjs:867-881
- iteration 2 filesystem_io (ruled_out): Direct read of the route guard, link builder and URL base validation found no external-load or scheme-injection reach.; evidence=.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/check-page.cjs:249-254, .skilled/skills/sk-design/sk-design-loop-artifact/assets/system/parts/panel.html:36-44, .skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/guard.cjs:227-247
- iteration 2 contract_mismatch (ruled_out): Direct read of publishable, safeAddress and their call sites found no non-https acceptance or secret leak.; evidence=.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs:97-121, .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs:672-716, .skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/guard.test.cjs:284-326
- iteration 3 contract_mismatch (ruled_out): Direct read of board.cjs and libs matched the phase requirement set.; evidence=specs/system-speckit/spec-folder-tooling/008-progress-board/spec.md:106-116, .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs:235-243, .skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/guard.cjs:205-222, .skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/guard.cjs:333-348
- iteration 3 contract_mismatch (ruled_out): No mismatch in documented commands, outputs or page names.; evidence=.skilled/skills/sk-design/sk-design-loop-artifact/feature-catalog/pages/page-names-and-ignored-files.md:20, .skilled/skills/sk-design/sk-design-loop-artifact/feature-catalog/board-basics/notes-and-todo.md:20, .skilled/skills/sk-design/sk-design-loop-artifact/manual-testing-playbook/asking/new-loop.md:24
- iteration 3 contract_mismatch (ruled_out): Exact wording and routing entries matched.; evidence=.skilled/skills/sk-design/sk-design-loop-artifact/references/progress-board.md:20, .skilled/commands/create/assets/create-goal-presentation.txt:65, .skilled/commands/deep/assets/deep-loop-presentation.txt:38, .skilled/commands/speckit/assets/speckit-plan-presentation.txt:86, .skilled/commands/speckit/assets/speckit-implement-presentation.txt:56, .skilled/commands/speckit/assets/speckit-complete-presentation.txt:84, .skilled/skills/sk-design/mode-registry.json:167
- iteration 3 contract_mismatch (ruled_out): All checked Met rows rest on existing artifacts and matching sizes; AC-018 open is known.; evidence=specs/system-speckit/spec-folder-tooling/008-progress-board/007-proof/acceptance-criteria.md:60, specs/system-speckit/spec-folder-tooling/008-progress-board/008-loop-board-build/check.cjs:7-19, specs/system-speckit/spec-folder-tooling/008-progress-board/002-mode-and-design-system/acceptance-criteria.md:54
- iteration 4 naming_rule_duplication (ruled_out): Patterns agree today; no reachable drift or failure in normal use, so no active finding is raised.; evidence=.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/guard.cjs:205-222, .skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/store.cjs:391-399, .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1040-1053
- iteration 4 import_coupling (ruled_out): parseLoop does not throw on malformed input; broken records still read as unknown.; evidence=.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/records.cjs:679-690, .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:647-700
- iteration 4 refresh_coverage (ruled_out): Every work-state-changing command refreshes; non-refreshed rows are not work rows.; evidence=.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:3142, .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:3248, .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:3305, .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:3492, .skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/records.cjs:529-531
- iteration 4 status_hash_drift (ruled_out): For a published board the hash inputs match the live build; local boards with no published hash return early.; evidence=.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs:748-772, .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs:603-616

<!-- /ANCHOR:search-debt -->
<!-- ANCHOR:next-focus -->
## 11. NEXT FOCUS
- Dimension: cross-reference (all four configured dimensions are covered)
- Focus area: cross-check the carried P2 findings (`R1-P2-001`, `R4-P2-001`) and prior iteration rulings across `board.cjs`, the five libraries and `loop.cjs` hunks before the final verdict
- Reason: maintainability completed in iteration 4; remaining iteration is the closing cross-reference/convergence pass
- Rotation status: 4 of 4 dimensions completed, none remaining
- Blocked/productive carry-forward: none blocked; two advisory P2 findings active
- Required evidence: file:line confirmation that no P0/P1 remains active and that the advisory findings are accurately described

<!-- /ANCHOR:next-focus -->
<!-- ANCHOR:active-risks -->
## 12. ACTIVE RISKS
- 2 active P2 finding(s) — advisory only; release is not blocked by P2 alone, but the debt is tracked here so it does not disappear.

<!-- /ANCHOR:active-risks -->

<!-- ANCHOR:dimension-yield -->
## 13. DIMENSION YIELD
- Refutation focus: correctness
- Advisory only: no convergence weight, gate or verdict reads this block.

| Dimension | Raised | Confirmed | Refuted | Abstained | False positives | Refutation-raised | Miss rate | Sample size |
|-----------|-------:|----------:|--------:|----------:|----------------:|------------------:|----------:|------------:|
| correctness | 0 | 0 | 0 | 0 | 0 | 0 | 0.00 | 0 |
| security | 0 | 0 | 0 | 0 | 0 | 0 | 0.00 | 0 |
| traceability | 0 | 0 | 0 | 0 | 0 | 0 | 0.00 | 0 |
| maintainability | 0 | 0 | 0 | 0 | 0 | 0 | 0.00 | 0 |

<!-- /ANCHOR:dimension-yield -->
