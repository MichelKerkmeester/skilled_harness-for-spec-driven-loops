---
title: "Acceptance Criteria: Phase 2: hub-and-mode-rules"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "hub and mode rules acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "mcp/mcp-browser-use/003-signed-in-headless-browser/002-hub-and-mode-rules"
    last_updated_at: "2026-12-16T13:30:00Z"
    last_updated_by: "claude"
    recent_action: "Closed phase 2: hub and three modes document the headless route, hub checks pass"
    next_safe_action: "Phase 3 ships the Peekaboo manual and doctor check"
    blockers: []
    key_files:
      - ".skilled/skills/mcp-browser-use/SKILL.md"
      - ".skilled/skills/mcp-browser-use/mcp-aside-devtools/SKILL.md"
      - ".skilled/skills/mcp-browser-use/mcp-bladebro/SKILL.md"
      - ".skilled/skills/mcp-browser-use/mcp-chrome-devtools/SKILL.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-002-hub-and-mode-rules"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 2: hub-and-mode-rules

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA
<!-- FILL: Fill the packet id, the level, the status and the date. GOOD: `004-rotate-logs-keep`. Level 1. Draft. 2026-10-24. WEAK: Packet TBD. -->

**Packet:** `003-signed-in-headless-browser/002-hub-and-mode-rules`
**Level:** 2
**Status:** Complete
**Date:** 2026-12-16
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA
<!-- FILL: Write one row per requirement. The Then clause names a command. GOOD: AC-001: When `--keep 3` runs, Then `ls logs/archive | wc -l` prints 3. WEAK: The feature works. When a row repeats a review until no P0 or P1 is left, name a round cap and the exit for a round that makes no progress in the same row. GOOD: review again after each fix, at most 3 rounds, and a round whose P1 count does not fall stops with its findings kept as follow-ups. WEAK: review again until a round reports 0 active P1. -->

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given the hub `SKILL.md`, When it is searched, Then the subsection, the capability row and the NEVER rule are present | `tasks.md` T003. Recorded at tasks.md:48 | Met | - |
| AC-002 | REQ-002 | Given each mode `SKILL.md`, When it is searched, Then its no-window section is present | `tasks.md` T006, T007 and T008. Recorded at tasks.md:51, tasks.md:52 and tasks.md:53 | Met | - |
| AC-003 | REQ-003 | Given the hub, When `parent-skill-check.cjs` runs, Then it prints `OK: parent-skill-check` | `tasks.md` T011. Recorded at tasks.md:64 | Met | - |
| AC-004 | REQ-004 | Given the version change, When admission and freshness run, Then they print pass and `"fresh":true` | `tasks.md` T010 and T012. Recorded at tasks.md:55 and tasks.md:65 | Met | - |
| AC-005 | REQ-005 | Given the hub, When the drift check runs, Then it prints `Findings: 0` | `tasks.md` T013. Recorded at tasks.md:66 | Met | - |
| AC-006 | REQ-006 | Given each changed doc, When `validate_document.py --blocking-only` runs, Then it prints `Total issues: 0`, and each SKILL.md is under 5000 words | `tasks.md` T014. Recorded at tasks.md:67 | Met | - |
| AC-007 | REQ-007 | Given the four changelog entries, When `check_changelog_shape.py` runs, Then each prints PASS | `tasks.md` T009. Recorded at tasks.md:54 | Met | - |
<!-- /ANCHOR:criteria -->

---

<!-- ANCHOR:closure -->
## 3. CLOSURE STATEMENT
<!-- FILL: Write Yes or No and one sentence. Name a criterion by its id only when it blocks closure. Never write a count of criteria or an id range, because every added row makes it wrong. GOOD: No. AC-002 is unmet. WEAK: All eight criteria AC-001 to AC-008 are met. -->

**Closeable:** Yes

Every criterion is Met with observed evidence.
<!-- /ANCHOR:closure -->
