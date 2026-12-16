---
title: "Acceptance Criteria: Phase 3: peekaboo-code-mode"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "peekaboo code mode acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "mcp/mcp-browser-use/003-signed-in-headless-browser/003-peekaboo-code-mode"
    last_updated_at: "2026-12-16T13:30:00Z"
    last_updated_by: "claude"
    recent_action: "Closed phase 3: Peekaboo and headless manuals shipped, doctor row passes its suites"
    next_safe_action: "Phase 4 commits, pushes and re-pins the vendor copy in AI Systems"
    blockers: []
    key_files:
      - ".utcp_config.json"
      - ".skilled/commands/doctor/scripts/mcp-doctor.sh"
      - ".skilled/skills/mcp-code-mode/INSTALL-GUIDE.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-003-peekaboo-code-mode"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 3: peekaboo-code-mode

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA
<!-- FILL: Fill the packet id, the level, the status and the date. GOOD: `004-rotate-logs-keep`. Level 1. Draft. 2026-10-24. WEAK: Packet TBD. -->

**Packet:** `003-signed-in-headless-browser/003-peekaboo-code-mode`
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
| AC-001 | REQ-001 | Given the shipped config, When `jq` counts the manuals, Then it prints 16 with both new names and no removed line | `tasks.md` T003. Recorded at tasks.md:48 | Met | - |
| AC-002 | REQ-002 | Given the doctor script, When both suites run, Then they print `21 passed, 0 failed` and `fail 0` | `tasks.md` T009. Recorded at tasks.md:62 | Met | - |
| AC-003 | REQ-003 | Given a registered or missing manual, When the doctor runs, Then the row prints PASS or SKIP and never WARN | `tasks.md` T010 and CHK-012. Recorded at tasks.md:63 and tasks.md:126 | Met | - |
| AC-004 | REQ-004 | Given the doctor script, When `shellcheck -x` runs, Then it exits 0 | `tasks.md` T008. Recorded at tasks.md:61 | Met | - |
| AC-005 | REQ-005 | Given the INSTALL-GUIDE, When it is searched, Then the entry, both permissions and the check command are present | `tasks.md` T004. Recorded at tasks.md:49 | Met | - |
| AC-006 | REQ-006 | Given the two changelogs and SKILL.md files, When the shape and doc checks run, Then each passes | `tasks.md` T007 and T011. Recorded at tasks.md:52 and tasks.md:64 | Met | - |
<!-- /ANCHOR:criteria -->

---

<!-- ANCHOR:closure -->
## 3. CLOSURE STATEMENT
<!-- FILL: Write Yes or No and one sentence. Name a criterion by its id only when it blocks closure. Never write a count of criteria or an id range, because every added row makes it wrong. GOOD: No. AC-002 is unmet. WEAK: All eight criteria AC-001 to AC-008 are met. -->

**Closeable:** Yes

Every criterion is Met with observed evidence.
<!-- /ANCHOR:closure -->
