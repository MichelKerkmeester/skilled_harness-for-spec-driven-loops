---
title: "Tasks: Phase 2: hub-and-mode-rules"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "hub and mode rules tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 2: hub-and-mode-rules

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:notation -->
## Task Notation
<!-- FILL: Keep the prefix table and add the two shell variables this task list uses. GOOD: `R` is `scripts/rotate-logs.sh`. `A` is `logs/archive/`. WEAK: Variables are defined below. -->

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

`H` below is `.skilled/skills/mcp-browser-use`. `HP` is `H/shared/scripts/headless-profile.sh`.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup
<!-- FILL: Replace the sample tasks with the real setup steps. Each task names a file and a verify command. GOOD: T001 Confirm `logs/archive/` holds 10 archives. Verify: `ls logs/archive | wc -l` prints 10. WEAK: T001 Set up the project. -->

- [x] T001 Record the HEAD baseline of the hub (`.skilled/skills/mcp-browser-use/SKILL.md`). Verify: `git show HEAD:<file> | rg -c headless` prints nothing. Evidence: it exited 1 with no count.
- [x] T002 Record the HEAD baseline of the shared README (`.skilled/skills/mcp-browser-use/shared/README.md`). Verify: `rg -n 'No shared helper'` prints line 16. Evidence: line 16 said no shared helper exists yet.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation
<!-- FILL: Write one implementation task per file change. Add a `Verify:` line with the command and its expected output. GOOD: T002 Add the `--keep <n>` branch. Verify: `--keep 3` leaves 3 archives. WEAK: T002 Implement the feature. -->

- [x] T003 Add the subsection, capability row and two rules (`.skilled/skills/mcp-browser-use/SKILL.md`). Verify: `rg -c 'leaves the screens alone|Never switch the user'` prints 2. Evidence: both lines are present, and the file is at 1.2.2.0.
- [x] T004 Raise the hub metadata to 1.2.2.0 (`.skilled/skills/mcp-browser-use/mode-registry.json`). Verify: `rg -c '1.2.2.0'` on it, `hub-router.json` and `description.json` prints 1 each. Evidence: each printed 1.
- [x] T005 Add the HELPERS table and a divider above it (`.skilled/skills/mcp-browser-use/shared/README.md`). Verify: `validate_document.py --type readme --blocking-only` prints `Total issues: 0`. Evidence: it first asked for a `---` above the new H2. After the fix it printed `Total issues: 0`.
- [x] T006 Add "Headless Signed-In Runs" (`.skilled/skills/mcp-browser-use/mcp-aside-devtools/SKILL.md`). Verify: `rg -c 'Headless Signed-In Runs'` prints 1. Evidence: it printed 1, and the file is at 2.0.2.0.
- [x] T007 Add "No-Window Runs" (`.skilled/skills/mcp-browser-use/mcp-bladebro/SKILL.md`). Verify: `rg -c 'No-Window Runs'` prints 1. Evidence: it printed 1, and the file is at 1.2.3.0.
- [x] T008 Add "Headless Instance (Signed In, No Window)" and the manual entry (`.skilled/skills/mcp-browser-use/mcp-chrome-devtools/SKILL.md`). Verify: `rg -c chrome_devtools_headless` on the SKILL.md, INSTALL-GUIDE and manuals snapshot each prints 1 or more. Evidence: each printed 1 or more, and the snapshot says four manuals.
- [x] T009 Write the four changelog entries (`.skilled/skills/mcp-browser-use/changelog/v1.2.2.0.md`). Verify: `check_changelog_shape.py` prints PASS for each. Evidence: the first draft failed the sentence-length ceiling on all four. The rewrite printed PASS for each.
- [x] T010 Regenerate the activation manifest (`.skilled/bin/lib/compiled-routing/013-live-activation/activation/mcp-browser-use/manifest.json`). Verify: `compiled-route-manifest.cjs freshness --hub mcp-browser-use` prints `"fresh":true`. Evidence: before the refresh it printed `"causeCode":"stale-manifest"`. After `refresh` it printed `"fresh":true,"causeCode":"fresh"`.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification
<!-- FILL: Write one verification task per requirement. Each one runs a command. GOOD: T003 Run both invocations. Verify: `ls logs/archive | wc -l` prints 3 and 10. WEAK: T003 Test everything. -->

- [x] T011 Run the parent-skill check (`.skilled/skills/mcp-browser-use`). Verify: it prints `OK: parent-skill-check`. Evidence: `OK: parent-skill-check — all hard invariants passed, 0 warnings`.
- [x] T012 Run the admission and signal checks (`.skilled/skills/mcp-browser-use/hub-router.json`). Verify: admission prints pass and signals print RESULT: PASSED. Evidence: `8 pass, 0 drift, 0 stale, 0 n/a` and `missing=0, orphans=0`, `RESULT: PASSED`.
- [x] T013 Run the drift check (`.skilled/skills/mcp-browser-use`). Verify: it prints `Findings: 0`. Evidence: `Scanned files: 29`, `Findings: 0`.
- [x] T014 Validate the changed docs and count words (`.skilled/skills/mcp-browser-use/*/SKILL.md`). Verify: each prints `Total issues: 0` and each SKILL.md is under 5000 words. Evidence: all printed 0 issues. The largest SKILL.md, Aside, has 3216 words.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria
<!-- FILL: Keep the three completion lines and add the one artifact that proves the phase is done. GOOD: `--keep 3` leaves 3 archives and the suite passes. WEAK: Work is complete. -->

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed: a scan of the added lines found no em dash
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References
<!-- FILL: Name the spec and plan files. Add the decision record when the packet has one. GOOD: Specification: `spec.md`. Plan: `plan.md`. WEAK: See the other docs. -->

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance**: See `acceptance-criteria.md`
<!-- /ANCHOR:cross-refs -->

---

## Verification Checklist
<!-- FILL: Fill each checklist section below. GOOD: Each CHK line names the command that answers it. WEAK: The checklist is done. -->

<!-- ANCHOR:protocol -->
## Verification Protocol
<!-- FILL: Keep the three rows and add the rule this packet uses for a blocked task. GOOD: P0 blocks close. P1 needs a recorded reason. WEAK: Follow the priorities. -->

| Priority | Handling | Completion Impact |
|----------|----------|-------------------|
| **[P0]** | HARD BLOCKER | Cannot claim done until complete |
| **[P1]** | Required | Must complete OR get user approval |
| **[P2]** | Optional | Can defer with documented reason |

A `[B]` task blocks close until the operator answers the question it names.
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation
<!-- FILL: Write one check per setup fact, each with a command. GOOD: CHK-001 [P0] The start commit is in `goal.md` section 4. WEAK: Setup is ready. -->

- [x] CHK-001 [P0] Requirements documented in spec.md Evidence: `spec.md` holds seven requirements.
- [x] CHK-002 [P0] Technical approach defined in plan.md Evidence: `plan.md` names each file and check.
- [x] CHK-003 [P1] Phase 1 is Complete Evidence: its acceptance rows are all Met.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality
<!-- FILL: Write one check per file rule. A command must answer it. GOOD: CHK-010 [P0] `bash -n scripts/rotate-logs.sh` exits 0. WEAK: Code is clean. -->

- [x] CHK-010 [P0] The parent-skill check passes Evidence: T011.
- [x] CHK-011 [P0] The admission check reports no drift Evidence: T012.
- [x] CHK-012 [P1] The activation manifest is fresh Evidence: T010.
- [x] CHK-013 [P1] The drift check reports 0 findings Evidence: T013.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist
<!-- FILL: Write one check per acceptance criterion. GOOD: CHK-020 [P0] `--keep 3` leaves 3 archives. WEAK: Tests pass. -->

- [x] CHK-020 [P0] All acceptance criteria met Evidence: every row in `acceptance-criteria.md` is Met.
- [x] CHK-021 [P0] Each changed doc validates Evidence: T014.
- [x] CHK-022 [P1] Each changelog passes its shape check Evidence: T009.
- [x] CHK-023 [P1] Routing is unchanged Evidence: no alias or signal changed, and the signal check passed.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS
<!-- FILL: Write this section when the packet fixes a reported finding. Delete it otherwise. GOOD: CHK-FIX-001 [P0] Every finding names one class. WEAK: All findings handled. -->

N/A: this phase fixes no reported finding, so no fix class applies.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security
<!-- FILL: Write one check per security surface. Write `N/A` with a reason when none applies. GOOD: CHK-030 [P0] `scripts/rotate-logs.sh` reads no credential. WEAK: Security is fine. -->

- [x] CHK-030 [P0] No doc names a cookie value, an account address or a home path Evidence: the added lines use `~/.local/state` and `127.0.0.1` only.
- [x] CHK-031 [P0] Bladebro's R-SEC-1 still governs its lane Evidence: the Bladebro section says the lane runs only on an explicit operator request.
- [x] CHK-032 [P1] `login` is named as the one step that shows a window, run by the user Evidence: hub `SKILL.md` and the Chrome DevTools section both say so.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation
<!-- FILL: Write one check per document that must agree. GOOD: CHK-040 [P1] `spec.md` and `tasks.md` both name `--keep <n>`. WEAK: Docs are updated. -->

- [x] CHK-040 [P1] Spec/plan/tasks synchronized Evidence: all three name the same eleven files.
- [x] CHK-041 [P1] The hub and the three modes describe the same ports and commands Evidence: each names port 9333 and the same script path.
- [x] CHK-042 [P2] The shared README lists the helper Evidence: T005.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization
<!-- FILL: Write one check per file location rule. GOOD: CHK-050 [P1] Test copies live under `scratch/test/`. WEAK: Files are organized. -->

- [x] CHK-050 [P1] Temp files in scratch/ only Evidence: no temp file was written for this phase.
- [x] CHK-051 [P1] scratch/ cleaned before completion Evidence: this phase's `scratch/` holds nothing.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary
<!-- FILL: Count the boxes by priority and write the three totals. GOOD: P0 12, P1 13, P2 1. WEAK: Most items done. -->

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 8 | 8/8 |
| P1 Items | 10 | 10/10 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-16
<!-- /ANCHOR:summary -->

---



