---
title: "Tasks: Phase 3: rate-limit-signal-research"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "rate limit signal research tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 3: rate-limit-signal-research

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

**Packet path**: `specs/hooks-plugins-extensions/session-handover/002-session-handover-loop/061-hapimatic-lessons/003-rate-limit-signal-research`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Confirm the research question and the five runtimes (claude, codex, opencode, pi, vibe) are recorded in `spec.md` and `research.md`. Verify: `rg -n "claude, codex, opencode, pi, vibe" spec.md research.md` prints at least two lines. Evidence: rg printed spec.md lines 43, 56, 140 and 191 plus research.md lines 15 and 28-32.
- [x] T002 [P] Confirm the packet is research only and writes no code. Verify: `rg -n "no code" spec.md plan.md` prints at least one line. Evidence: rg printed spec.md lines 40, 59, 112, 170 and 180 and plan.md lines 3, 23, 29, 58, 69 and 87.
- [x] T003 [P] Confirm `research.md` carries the question, the method and the findings section. Verify: `rg -n "^## (Question|Method|Findings)" research.md` prints three lines. Evidence: rg printed research.md lines 13, 17 and 24; Findings is filled with the table and verdict.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T004 Inspect each of the five runtimes (claude, codex, opencode, pi, vibe) for a machine-readable rate-limit signal a hook or wrapper can read. Verify: each runtime has a row in the `research.md` table. Evidence: the table at research.md lines 28-32 has one row each for claude, codex, opencode, pi and vibe, each naming the signal, where it lives, how to read it and path:line evidence.
- [x] T005 Fill the per-runtime table in `research.md` with the observed signal and evidence. Verify: `rg -n '^\| (claude|codex|opencode|pi|vibe) ' research.md` prints five rows. Evidence: the command printed five rows at research.md lines 28-32.
- [x] T006 Record findings in `research.md`, marking an uninspected runtime UNKNOWN with what would resolve it. Verify: `rg -n "UNKNOWN" research.md` prints a resolution note for every hit. Evidence: all five runtimes were inspected and no row is UNKNOWN; the command printed nothing and exited 1. The findings paragraphs at research.md lines 34 and 36 record Skilled's hook adapters and the deep-loop 429 detection.
- [x] T007 Write the build or drop verdict, weighing that the old session is equally rate-limited and that Hapimatic's grace exists because its reset message starts a turn. Verify: `rg -n "Verdict" research.md` prints the verdict line. Evidence: rg printed research.md lines 38 and 40; line 40 is `Verdict: Drop the defer-the-hop grace.` and lines 42-44 give the shared-limit and Hapimatic reasons.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T008 Verify the table and the verdict answer both research questions. Verify: `rg -n '^\| (claude|codex|opencode|pi|vibe) ' research.md` prints five rows and `rg -n "build|drop" research.md` prints the verdict. Evidence: the first command printed rows at research.md lines 28-32; the second printed line 3 and the lowercase verdict sentence at line 46, alongside `Verdict: Drop` at line 40.
- [x] T009 Verify no code file is created or modified. Verify: `git status --porcelain -- specs/hooks-plugins-extensions/session-handover/002-session-handover-loop/061-hapimatic-lessons/003-rate-limit-signal-research` lists no `.ts`, `.js`, `.sh` or `.cjs` path. Evidence: the scoped status listed only the untracked packet directory and a find over the packet showed only Markdown, JSON and the scratch .gitkeep, with no .ts, .js, .sh or .cjs path.
- [x] T010 Run strict validation. Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/hooks-plugins-extensions/session-handover/002-session-handover-loop/061-hapimatic-lessons/003-rate-limit-signal-research --strict` prints `RESULT: PASSED`. Evidence: the final strict run printed `RESULT: PASSED` with zero errors and warnings.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed
- [x] `research.md` holds a per-runtime table and a build or drop verdict, and strict validation prints `RESULT: PASSED`. Evidence: research.md lines 28-32 hold the table, line 40 holds the Drop verdict, and strict validation printed `RESULT: PASSED`.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: `spec.md`
- **Plan**: `plan.md`
- **Research deliverable**: `research.md`
- **Parent specification**: `../spec.md`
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
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] `spec.md` records the research question, the five runtimes and the no-code scope. Verify: `rg -n "claude, codex, opencode, pi, vibe" spec.md` prints one line. Evidence: rg printed spec.md lines 43, 56, 140 and 191; scope lines 40 and 91 state research only and no code.
- [x] CHK-002 [P0] `plan.md` records the research approach and the `research.md` deliverable. Verify: `rg -n "research.md" plan.md` prints at least one line. Evidence: rg printed plan.md lines 3, 29, 44, 57, 61, 77 and 89 naming the approach and the research.md deliverable.
- [x] CHK-003 [P1] Dependencies are identified in `plan.md`. Verify: `rg -n "Dependency" plan.md` prints the dependency table. Evidence: plan.md lines 97-100 name the five runtime interfaces as external and the spec validator as internal.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] No code file is created or modified. Verify: `git status --porcelain -- specs/hooks-plugins-extensions/session-handover/002-session-handover-loop/061-hapimatic-lessons/003-rate-limit-signal-research` lists no `.ts`, `.js`, `.sh` or `.cjs` path. Evidence: the scoped status listed only the untracked packet directory and the packet tree contains only Markdown, JSON and `scratch/.gitkeep`.
- [x] CHK-011 [P0] N/A - no code, so no lint or format check applies. Evidence: the packet tree holds no code file.
- [x] CHK-012 [P1] N/A - no code; uninspected runtimes are recorded as UNKNOWN with what would resolve them. Evidence: no code was written and all five runtimes were inspected, so no row is UNKNOWN.
- [x] CHK-013 [P1] `research.md` keeps the question, method and findings structure. Verify: `rg -n "^## (Question|Method|Findings)" research.md` prints three lines. Evidence: the command printed research.md lines 13, 17 and 24.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria are Met, Waived or Superseded before closure. Verify: `rg -n "\| (Pending|Unmet) \|" acceptance-criteria.md` prints no line. Evidence: the command printed no line; AC-001, AC-002 and AC-003 are Met in acceptance-criteria.md.
- [x] CHK-021 [P0] Manual verification of `research.md` is complete. Verify: `rg -n "Verdict" research.md` prints the build or drop verdict. Evidence: the command printed research.md lines 38 and 40; line 40 is `Verdict: Drop the defer-the-hop grace.`.
- [x] CHK-022 [P1] Each runtime's row states the observed signal. Verify: `rg -n '^\| (claude|codex|opencode|pi|vibe) ' research.md` prints five rows. Evidence: the command printed research.md lines 28-32, one row for each runtime.
- [x] CHK-023 [P1] Every UNKNOWN row says what would resolve it. Verify: `rg -n "UNKNOWN" research.md` prints a resolution note for every hit. Evidence: no UNKNOWN row exists because all five runtimes were inspected; the command printed nothing and exited 1.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: the packet is a research child and fixes no reported finding.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] `research.md` records no secrets or credentials. Verify: review `research.md` for tokens, keys and cookies. Evidence: reviewed research.md lines 1-46; it holds install paths and API field names, no token, key or cookie value.
- [x] CHK-031 [P0] N/A - the packet accepts no input and adds no validation surface. Evidence: no code or input surface was added.
- [x] CHK-032 [P1] N/A - the packet adds no auth or authz surface. Evidence: no code or auth surface was added.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Packet docs agree the packet is Complete and research is finished. Verify: `rg -n "Complete" spec.md acceptance-criteria.md implementation-summary.md` prints the status lines. Evidence: spec.md, acceptance-criteria.md and implementation-summary.md all carry Complete, while plan.md records the research approach and completed scope.
- [x] CHK-041 [P1] `research.md` states the question and method and holds the filled Findings section. Verify: `rg -n "^## (Question|Method|Findings)" research.md` prints three lines. Evidence: the command printed research.md lines 13, 17 and 24; Findings holds the table at lines 28-32 and the verdict at line 40.
- [x] CHK-042 [P2] README update: N/A - the packet has no README. Evidence: no README file exists in the packet.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] The deliverable sits at the packet root as `research.md`. Verify: `ls research.md` prints the path. Evidence: research.md sits at the packet root beside the other packet documents.
- [x] CHK-051 [P1] `scratch/` holds only `.gitkeep`. Verify: `ls -A scratch` prints only `.gitkeep`. Evidence: `ls -A scratch` printed `.gitkeep` alone.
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

---
