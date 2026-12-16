---
title: "Tasks: Phase 1: headless-profile-test"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "headless profile test tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 1: headless-profile-test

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

- [x] T001 Test a silent move of an agent window to another Desktop (local Peekaboo wrapper, outside the repository). Verify: `space move-window` reports success and the window really moves. Evidence: it returned `suspected_noop`, and `space switch` was accepted but ignored. Ctrl+Fn+Arrow did switch Desktops, but visibly, on the display under the pointer. The route was dropped.
- [x] T002 Open a signed-in page in a headless copy of the Aside profile (`~/Library/Application Support/Aside`). Verify: the page title shows the task, and a window probe finds no window on any screen. Evidence: ClickUp DEV-4976 opened as "FE - Creator - Sheets - Close Buttons, Drag Handle & Oversized Sheets | DEV-4976" in about 2 seconds over CDP and 4.9 seconds through `chrome-devtools-mcp@0.26.0`, which listed 29 tools. The window probe reported `activeSpace=false`.
- [x] T003 Count the cookies a copied Chrome profile exposes (`Storage.getCookies` over CDP). Verify: the copy shows the profile's session cookies. Evidence: it exposed 1 cookie, so a copied branded Chrome profile arrives signed out. Chrome uses a persistent agent profile instead.
- [x] T004 Run Bladebro's clone lane headless (`bladebro rb visible off`). Verify: no window opens and the clone keeps the profile's cookies. Evidence: no window opened, and the clone kept 13 ClickUp cookies from Chrome Profile 1. Aside's binary failed twice with `no page target available`. Bladebro's settings were restored afterwards.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation
<!-- FILL: Write one implementation task per file change. Add a `Verify:` line with the command and its expected output. GOOD: T002 Add the `--keep <n>` branch. Verify: `--keep 3` leaves 3 archives. WEAK: T002 Implement the feature. -->

- [x] T005 Write the helper with `start`, `status`, `stop`, `refresh`, `login` and `wipe` (`.skilled/skills/mcp-browser-use/shared/scripts/headless-profile.sh`). Verify: `bash HP --help` exits 0 and prints the usage block. Evidence: it printed the usage block and exited 0.
- [x] T006 Accept `--help` as the first argument (`.skilled/skills/mcp-browser-use/shared/scripts/headless-profile.sh`). Verify: `bash HP --help` and `bash HP status --help` both exit 0. Evidence: before the fix `--help` printed `ERROR: unknown command: --help`. After it, both exit 0.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification
<!-- FILL: Write one verification task per requirement. Each one runs a command. GOOD: T003 Run both invocations. Verify: `ls logs/archive | wc -l` prints 3 and 10. WEAK: T003 Test everything. -->

- [x] T007 Lint the script (`.skilled/skills/mcp-browser-use/shared/scripts/headless-profile.sh`). Verify: `shellcheck HP` exits 0. Evidence: it printed nothing and exited 0.
- [x] T008 Run the live cycle for Aside (`.skilled/skills/mcp-browser-use/shared/scripts/headless-profile.sh`). Verify: `status` exits 3, `start` prints running, a second start exits 1, `stop` keeps the folder and `wipe` deletes it. Evidence: the measured-behavior block in `spec.md` shows each line. `start` took 6 seconds and `/json/version` answered `Chrome/159.0.8154.59`.
- [x] T009 Check the state root mode (`~/.local/state/skilled/headless-browser`). Verify: `stat -f '%Lp'` prints 700. Evidence: it printed `700`.
- [x] T010 Check the usage errors (`.skilled/skills/mcp-browser-use/shared/scripts/headless-profile.sh`). Verify: an unknown command and no argument both exit 2. Evidence: `bogus` printed `ERROR: unknown command: bogus` and exited 2, and no argument exited 2.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria
<!-- FILL: Keep the three completion lines and add the one artifact that proves the phase is done. GOOD: `--keep 3` leaves 3 archives and the suite passes. WEAK: Work is complete. -->

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed: no headless browser is left running and both profile folders are wiped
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

- [x] CHK-001 [P0] Requirements documented in spec.md Evidence: `spec.md` holds six requirements.
- [x] CHK-002 [P0] Technical approach defined in plan.md Evidence: `plan.md` names the script, its two profile models and the checks.
- [x] CHK-003 [P1] Dependencies identified and available Evidence: Aside, Chrome and `chrome-devtools-mcp@0.26.0` all ran during T002 to T004.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality
<!-- FILL: Write one check per file rule. A command must answer it. GOOD: CHK-010 [P0] `bash -n scripts/rotate-logs.sh` exits 0. WEAK: Code is clean. -->

- [x] CHK-010 [P0] `shellcheck` exits 0 on the script Evidence: T007.
- [x] CHK-011 [P0] `--json` output parses as one object per call Evidence: each line in the measured-behavior block is one JSON object.
- [x] CHK-012 [P1] Usage errors exit 2 Evidence: T010.
- [x] CHK-013 [P1] The script follows the repository's shell header and numbered sections Evidence: it opens with the `COMPONENT` banner and numbered section rules.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist
<!-- FILL: Write one check per acceptance criterion. GOOD: CHK-020 [P0] `--keep 3` leaves 3 archives. WEAK: Tests pass. -->

- [x] CHK-020 [P0] All acceptance criteria met Evidence: every row in `acceptance-criteria.md` is Met.
- [x] CHK-021 [P0] The live cycle ran from start to wipe Evidence: T008.
- [x] CHK-022 [P1] A busy port is refused Evidence: the second start exited 1.
- [x] CHK-023 [P1] A stopped browser reports exit 3 Evidence: `status` exited 3 before start and after wipe.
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

- [x] CHK-030 [P0] No secret or cookie value is printed or stored in the repository Evidence: the JSON output carries paths and states only, and the profile folders sit under `~/.local/state`.
- [x] CHK-031 [P0] The debug port listens on loopback only Evidence: `browserUrl` is `http://127.0.0.1:9333`.
- [x] CHK-032 [P1] The real Aside profile is only read Evidence: `start` copies it with an APFS clone and launches the copy.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation
<!-- FILL: Write one check per document that must agree. GOOD: CHK-040 [P1] `spec.md` and `tasks.md` both name `--keep <n>`. WEAK: Docs are updated. -->

- [x] CHK-040 [P1] Spec/plan/tasks synchronized Evidence: all three name the same script and the same six commands.
- [x] CHK-041 [P1] Code comments carry the durable reason Evidence: the header explains the clone and agent models and why Chrome cannot use a copy.
- [x] CHK-042 [P2] The shared README lists the helper Evidence: done in phase 2.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization
<!-- FILL: Write one check per file location rule. GOOD: CHK-050 [P1] Test copies live under `scratch/test/`. WEAK: Files are organized. -->

- [x] CHK-050 [P1] Temp files in scratch/ only Evidence: the probe helpers lived in session scratchpads outside the repository.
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



