---
title: "Acceptance Criteria: Phase 4: publish-and-repin"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "publish and repin acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "mcp/mcp-browser-use/003-signed-in-headless-browser/004-publish-and-repin"
    last_updated_at: "2026-12-16T14:10:00Z"
    last_updated_by: "claude"
    recent_action: "Closed phase 4: Skilled pushed, both vendor packages re-pinned, gates pass"
    next_safe_action: "None, the packet is complete"
    blockers: []
    key_files:
      - "AI Systems/Product Owner/vendor.json"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-004-publish-and-repin"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 4: publish-and-repin

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA
<!-- FILL: Fill the packet id, the level, the status and the date. GOOD: `004-rotate-logs-keep`. Level 1. Draft. 2026-10-24. WEAK: Packet TBD. -->

**Packet:** `003-signed-in-headless-browser/004-publish-and-repin`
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
| AC-001 | REQ-001 | Given the scratch commit, When it is pushed, Then `git ls-remote` for Skilled main prints its hash | `tasks.md` T004: `9309ef07a68`, which holds `a20b18f895f`. Recorded at tasks.md:49 | Met | - |
| AC-002 | REQ-002 | Given the pushed commit, When both packages are re-pinned, Then vendor status reports both matching at that hash | `tasks.md` T006: both pinned at `a20b18f895f`. Recorded at tasks.md:51 | Met | - |
| AC-003 | REQ-003 | Given the re-pinned packages, When the gates run, Then they pass | `tasks.md` T007: `all 18 gates pass`. Recorded at tasks.md:60 | Met | - |
| AC-004 | REQ-004 | Given the AI Systems config, When it is listed, Then it names `chrome_devtools_headless` | `tasks.md` T005. Recorded at tasks.md:50 | Met | - |
| AC-005 | REQ-005 | Given each commit, When its message is read, Then it has a body and a `Spec:` trailer | `tasks.md` CHK-012, with Barter naming the packet in its body. Recorded at tasks.md:123 | Met | - |
| AC-006 | REQ-006 | Given each push, When it ran, Then the operator had said yes for it | `tasks.md` CHK-031. Recorded at tasks.md:155 | Met | - |
<!-- /ANCHOR:criteria -->

---

<!-- ANCHOR:closure -->
## 3. CLOSURE STATEMENT
<!-- FILL: Write Yes or No and one sentence. Name a criterion by its id only when it blocks closure. Never write a count of criteria or an id range, because every added row makes it wrong. GOOD: No. AC-002 is unmet. WEAK: All eight criteria AC-001 to AC-008 are met. -->

**Closeable:** Yes

Every criterion is Met with observed evidence.
<!-- /ANCHOR:closure -->
