---
title: "Acceptance Criteria: Phase 1: headless-profile-test"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "headless profile test acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "mcp/mcp-browser-use/003-signed-in-headless-browser/001-headless-profile-test"
    last_updated_at: "2026-12-16T13:30:00Z"
    last_updated_by: "claude"
    recent_action: "Closed phase 1: headless route proven live and wrapped in headless-profile.sh"
    next_safe_action: "Phase 2 documents the route in the hub and its three modes"
    blockers: []
    key_files:
      - ".skilled/skills/mcp-browser-use/shared/scripts/headless-profile.sh"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-001-headless-profile-test"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 1: headless-profile-test

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA
<!-- FILL: Fill the packet id, the level, the status and the date. GOOD: `004-rotate-logs-keep`. Level 1. Draft. 2026-10-24. WEAK: Packet TBD. -->

**Packet:** `003-signed-in-headless-browser/001-headless-profile-test`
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
| AC-001 | REQ-001 | Given no headless Aside runs, When `start --browser aside --json` runs, Then it prints `"state":"running"` and `status` exits 0 | Measured-behavior block in `spec.md`: start exit 0 in 6 s, status exit 0. Recorded at spec.md:73 | Met | - |
| AC-002 | REQ-002 | Given a headless Aside copy, When it opens ClickUp DEV-4976, Then the title reads signed in and no window reaches a screen | `tasks.md` T002: title read over CDP and MCP, window probe `activeSpace=false`. Recorded at tasks.md:39 | Met | - |
| AC-003 | REQ-003 | Given a browser on port 9333, When a second `start` runs, Then it exits 1 and the first keeps running | Measured-behavior block: `second-start EXIT=1`, then `stop` still found the first. Recorded at spec.md:78 | Met | - |
| AC-004 | REQ-004 | Given a stopped browser, When `wipe` runs, Then the folder is gone, and the state root is mode 700 | `wipe` printed `"state":"wiped"`, `stat` printed `700`. Recorded at spec.md:82 and spec.md:84 | Met | - |
| AC-005 | REQ-005 | Given the script, When shellcheck, `--help` and `bogus` run, Then they exit 0, 0 and 2 | `tasks.md` T006, T007 and T010. Recorded at tasks.md:51, tasks.md:60 and tasks.md:63 | Met | - |
| AC-006 | REQ-006 | Given the Desktop route, When it was tested, Then the result is recorded | `tasks.md` T001: `suspected_noop`, switch ignored, shortcut visible. Recorded at tasks.md:38 | Met | - |
<!-- /ANCHOR:criteria -->

---

<!-- ANCHOR:closure -->
## 3. CLOSURE STATEMENT
<!-- FILL: Write Yes or No and one sentence. Name a criterion by its id only when it blocks closure. Never write a count of criteria or an id range, because every added row makes it wrong. GOOD: No. AC-002 is unmet. WEAK: All eight criteria AC-001 to AC-008 are met. -->

**Closeable:** Yes

Every criterion is Met with observed evidence.
<!-- /ANCHOR:closure -->
