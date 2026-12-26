---
title: "Acceptance Criteria: Bladebro with Chromium on Linux"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record or superseded by one."
trigger_phrases:
  - "bladebro linux test acceptance criteria"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/010-bladebro-linux-test"
    last_updated_at: "2026-12-26T12:15:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Planned the acceptance criteria"
    next_safe_action: "Build the test image and run the four settings"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-014-010"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Bladebro with Chromium on Linux

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 010-bladebro-linux-test
**Level:** 2
**Status:** In Progress
**Date:** 2026-12-26
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given the finished test, When the check in the next cell runs, Then this holds: Chromium with its own sandbox is measured under the shipped container settings and under each looser test setting, and the first block of each failed row is named | `scratch/report.md`, the setting table | Unmet | - | - |
| AC-002 | REQ-002 | Given the finished test, When the check in the next cell runs, Then this holds: No test turns off the sandbox of Chromium, adds a capability or uses `privileged`, and the report says which start flags Bladebro itself gives Chromium | `scratch/report.md`, the start flags row | Unmet | - | - |
| AC-003 | REQ-003 | Given the finished test, When the check in the next cell runs, Then this holds: The report says what a page can reach through Bladebro: files, services on the same machine and other containers | `scratch/report.md`, the reach table | Unmet | - | - |
| AC-004 | REQ-004 | Given the finished test, When the check in the next cell runs, Then this holds: Nothing in the shipped container, the bots runtime or the Bladebro of this Mac changes | `git status` outside this folder, `bladebro --version` on this Mac prints v4.8.2 | Unmet | - | - |
| AC-005 | REQ-005 | Given the finished test, When the check in the next cell runs, Then this holds: One fixed Bladebro version opens a page, reads it, clicks, fills a form, takes a picture and keeps its state after a restart on Linux | `scratch/report.md`, the walk table | Unmet | - | - |
| AC-006 | REQ-006 | Given the finished test, When the check in the next cell runs, Then this holds: The walk ran on arm64 and on amd64, or the report says why a processor is missing | `scratch/report.md`, the processor column | Unmet | - | - |
| AC-007 | REQ-007 | Given the finished test, When the check in the next cell runs, Then this holds: The report says whether Bladebro runs inside the capture lock or beside it | `scratch/report.md`, the lock row | Unmet | - | - |
| AC-008 | REQ-008 | Given the finished test, When the check in the next cell runs, Then this holds: The report ends with one recommendation on the container setting and one on a later browser for bots | `scratch/report.md`, the first section | Unmet | - | - |

### Status values

| Value | Meaning |
|-------|---------|
| `Met` | Verified. The Verification cell names evidence that was actually observed. |
| `Unmet` | Not yet satisfied. Blocks closure. |
| `Waived` | Deliberately not pursued. Requires an ADR in the Waiver cell. |
| `Superseded` | Replaced by a different criterion or decision. Requires an ADR in the Waiver cell. |

### Waiver cell

Write `-` when the row is `Met` or `Unmet`. Write `ADR-NNN` when the row is `Waived` or `Superseded`, naming a decision record that exists in `decision-record.md`.
<!-- /ANCHOR:criteria -->

---

<!-- ANCHOR:closure -->
## 3. CLOSURE STATEMENT

**Closeable:** No

The test has not run yet.
<!-- /ANCHOR:closure -->
