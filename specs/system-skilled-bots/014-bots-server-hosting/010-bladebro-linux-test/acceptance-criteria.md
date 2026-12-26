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
    recent_action: "All criteria met"
    next_safe_action: "None, the browser build is work of its own"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-014-010"
      parent_session_id: null
    completion_pct: 100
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
**Status:** Complete
**Date:** 2026-12-26
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given the finished test, When the check in the next cell runs, Then this holds: Chromium with its own sandbox is measured under the shipped container settings and under each looser test setting, and the first block of each failed row is named | `scratch/report.md:26`, "Chromium alone": four settings on two processors, first block `sys_chroot` | Met | - | 2026-12-26 |
| AC-002 | REQ-002 | Given the finished test, When the check in the next cell runs, Then this holds: No test turns off the sandbox of Chromium, adds a capability or uses `privileged`, and the report says which start flags Bladebro itself gives Chromium | `scratch/report.md:57`: no script sets the flag. Bladebro itself adds `--no-sandbox` in the shipped setting, and that row counts as not working | Met | - | 2026-12-26 |
| AC-003 | REQ-003 | Given the finished test, When the check in the next cell runs, Then this holds: The report says what a page can reach through Bladebro: files, services on the same machine and other containers | `scratch/report.md:67`, "What the browser reaches" | Met | - | 2026-12-26 |
| AC-004 | REQ-004 | Given the finished test, When the check in the next cell runs, Then this holds: Nothing in the shipped container, the bots runtime or the Bladebro of this Mac changes | `bladebro --version` on this Mac prints v4.8.2 on 2026-12-26, as `spec.md:88` asks, and the test changed no file outside this folder | Met | - | 2026-12-26 |
| AC-005 | REQ-005 | Given the finished test, When the check in the next cell runs, Then this holds: One fixed Bladebro version opens a page, reads it, clicks, fills a form, takes a picture and keeps its state after a restart on Linux | `scratch/report.md:48`, "Bladebro walk", arm64 with `chroot` | Met | - | 2026-12-26 |
| AC-006 | REQ-006 | Given the finished test, When the check in the next cell runs, Then this holds: The walk ran on arm64 and on amd64, or the report says why a processor is missing | `scratch/report.md:58`, "Bladebro walk": both processors. amd64 is marked not proven for the sandbox | Met | - | 2026-12-26 |
| AC-007 | REQ-007 | Given the finished test, When the check in the next cell runs, Then this holds: The report says whether Bladebro runs inside the capture lock or beside it | `scratch/report.md:59`, "Bladebro walk", column "in the lock": it runs there with an open `/proc` and `chroot` | Met | - | 2026-12-26 |
| AC-008 | REQ-008 | Given the finished test, When the check in the next cell runs, Then this holds: The report ends with one recommendation on the container setting and one on a later browser for bots | `scratch/report.md:7`, "Recommendation", stands first in the report | Met | - | 2026-12-26 |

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

**Closeable:** Yes

All eight criteria are met by the measured rows. A plain Linux server and a real amd64 machine stay open by plan and wait for the server of the operator.
<!-- /ANCHOR:closure -->
