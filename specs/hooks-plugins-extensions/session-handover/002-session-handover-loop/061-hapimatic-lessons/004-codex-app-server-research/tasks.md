---
title: "Tasks: Phase 4: codex-app-server-research"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "codex app server research tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 4: codex-app-server-research

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`

`P` is `specs/hooks-plugins-extensions/session-handover/002-session-handover-loop/061-hapimatic-lessons/004-codex-app-server-research`. `R` is `$P/research.md`. `V` is `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh $P --strict`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Confirm the question names session continuity, structured events and approvals (`$P/spec.md`). Verify: `rg -n "session continuity|structured events|approvals" $P/spec.md` prints matching lines. Evidence: spec.md lines 3, 57, 77 and 104 name the three axes.
- [x] T002 Read the cited Codex CLI reference for `codex exec resume` (`$P/research.md`). Verify: `sed -n '498,507p' .skilled/skills/system-cli-orchestration/cli-codex/references/cli-reference.md` prints the `codex exec resume` lines. Evidence: the range printed "Scripted Session Resume" and the `codex exec resume abc123 "Continue implementing the rate limiter"` example at line 502.
- [x] T003 Confirm the local Codex CLI version and subcommand list (`$P/research.md`). Verify: `codex --version` prints `codex-cli 0.177.4` and `codex --help` lists `app-server [experimental]`. Evidence: both printed as expected on 2026-12-17; `codex app-server --help` printed `[experimental] Run the app server or related tooling`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T004 Record findings for session continuity in `$R`. Verify: `rg -n "session continuity" $R` prints the findings line. Evidence: research.md lines 16 and 32 carry the need, and the comparison table has its Session continuity row at line 38.
- [x] T005 Record findings for structured events in `$R`. Verify: `rg -n "structured events" $R` prints the findings line. Evidence: research.md lines 16 and 32 carry the need, and the comparison table has its Structured events row at line 39.
- [x] T006 Record findings for approvals in `$R`. Verify: `rg -n "approvals" $R` prints the findings line. Evidence: research.md lines 16, 32 and 40 carry the need, and the comparison table has its Approvals row at line 40.
- [x] T007 Record one build or drop verdict in `$R`. Verify: `rg -n "Verdict: (Build|Drop)" $R` prints one line. Evidence: the command printed one line, research.md line 48, `Verdict: Drop`.
- [x] T008 Confirm no code file changed (`$P`). Verify: `git status --short` lists only files inside the packet. Evidence: `git status --short` showed the untracked `061-hapimatic-lessons` parent that holds this packet plus two pre-existing unrelated entries, and no `.skilled/` runtime, skill, hook or test path. The files written this session are the five packet documents plus the refreshed graph-metadata.json.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T009 Run strict validation (`$P`). Verify: `V` prints `RESULT: PASSED`. Evidence: the final strict run printed `Summary: Errors: 0  Warnings: 0` and `RESULT: PASSED`.
- [x] T010 Check no template placeholder remains (`$P`). Verify: strict validation prints `PLACEHOLDER_FILLED: No unfilled template placeholders found`. Evidence: the strict run printed that line.
- [x] T011 Review the verdict against recommendation 4 (`$R`). Verify: `rg -n "Verdict: (Build|Drop)" $R` prints one line and `rg -n "app-server" $R` prints the experimental status. Evidence: one verdict line at research.md line 48, and the experimental status at lines 32 and 48.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed
- [x] `research.md` records the question, method, findings and one build or drop verdict.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Research**: See `research.md`
<!-- /ANCHOR:cross-refs -->

---

## Verification Checklist

<!-- ANCHOR:protocol -->
## Verification Protocol

| Priority | Handling | Completion Impact |
|----------|----------|-------------------|
| **[P0]** | HARD BLOCKER | Cannot claim done until complete |
| **[P1]** | Required | Must complete OR get user approval |
| **[P2]** | Optional | Can defer with documented reason |

A blocked task is marked `[B]` and blocks the phase handoff until its blocker clears.
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] `spec.md` names the question, the three comparison axes and a build or drop verdict. Verify: `rg -n "session continuity|structured events|approvals|verdict" $P/spec.md` lists matching lines. Evidence: spec.md lines 3, 57, 104, 186 and 187 carry the question, the three axes and the verdict wording.
- [x] CHK-002 [P0] `plan.md` names `research.md` as the only deliverable and states that no code is written. Verify: `rg -n "research.md|no code|writes no code" $P/plan.md` lists matching lines. Evidence: plan.md lines 3, 26, 29, 57 and 69 name `research.md` and no code.
- [x] CHK-003 [P1] Dependencies are named in `plan.md` and the cited Codex CLI reference resolves. Verify: `test -f .skilled/skills/system-cli-orchestration/cli-codex/references/cli-reference.md` exits 0. Evidence: the test exited 0, and plan.md lines 91-92 name both dependencies.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] N/A: the packet writes no code and adds only `research.md`.
- [x] CHK-011 [P0] `research.md` contains no implementation code block. Verify: `rg -n "^```" $R` prints nothing. Evidence: the command printed nothing and exited 1 (no match).
- [x] CHK-012 [P1] N/A: no error-handling code is in scope.
- [x] CHK-013 [P1] `research.md` follows the packet format and the parent recommendation. Verify: `rg -n "^## (Question|Method|Findings)" $R` prints the three headings. Evidence: the command printed lines 14, 22 and 30.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria are Met, Waived or Superseded before closure. Verify: read the Status column of `$P/acceptance-criteria.md` and confirm every row leaves Pending. Evidence: AC-001, AC-002 and AC-003 are all Met.
- [x] CHK-021 [P0] `research.md` records a build or drop verdict. Verify: `rg -n "Verdict: (Build|Drop)" $R` prints one line. Evidence: one line, research.md line 48.
- [x] CHK-022 [P1] `research.md` covers session continuity, structured events and approvals. Verify: `rg -n "session continuity|structured events|approvals" $R` prints the three axes. Evidence: the command printed the three axes at lines 16 and 32, and the comparison table rows at lines 38, 39 and 40 carry each axis with evidence.
- [x] CHK-023 [P1] N/A: the research runs no error scenarios.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] N/A: the packet writes one Markdown document and reads no secret.
- [x] CHK-031 [P0] N/A: no input validation surface exists because no code is written.
- [x] CHK-032 [P1] N/A: no authentication or authorization surface exists.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] `spec.md`, `plan.md`, `tasks.md`, `acceptance-criteria.md`, `implementation-summary.md` and `research.md` state the same question and planned status. Verify: `rg -n "codex app-server|codex exec" $P/*.md` lists the shared question. Evidence: every packet document states the same `codex exec` against `codex app-server` question, and the status is Complete in spec.md, acceptance-criteria.md and implementation-summary.md.
- [x] CHK-041 [P1] N/A: the packet writes no code comments.
- [x] CHK-042 [P2] N/A: no README change is in scope.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] The only new deliverable is `research.md` inside the packet. Verify: `find $P -maxdepth 1 -type f` lists the packet documents and no other new files. Evidence: the listing holds the six packet documents, description.json and graph-metadata.json.
- [x] CHK-051 [P1] Scratch stays empty apart from its placeholder. Verify: `find $P/scratch -type f` prints only `$P/scratch/.gitkeep`. Evidence: the command printed only `scratch/.gitkeep`.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 8 | 8/8 |
| P1 Items | 10 | 10/10 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-17
<!-- /ANCHOR:summary -->
