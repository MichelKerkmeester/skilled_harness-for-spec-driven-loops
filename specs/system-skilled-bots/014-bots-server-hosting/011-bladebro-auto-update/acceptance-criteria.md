---
title: "Acceptance Criteria: Automatic Bladebro update"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record or superseded by one."
trigger_phrases:
  - "bladebro auto update acceptance criteria"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/011-bladebro-auto-update"
    last_updated_at: "2026-12-26T14:50:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Installed the job and closed the phase"
    next_safe_action: "None, the phase is complete"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-014-011"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Automatic Bladebro update

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 011-bladebro-auto-update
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
| AC-001 | REQ-001 | Given the finished updater, When the check in the next cell runs, Then this holds: a new version runs only after its digest and the npm signatures passed | `trial-digest.txt`: a wrong digest ends with exit 2 and 4.8.2 stays. Review 3 confirms that nothing runs before digest and signatures | Met | - | 60c9925085a |
| AC-002 | REQ-002 | Given the finished updater, When the check in the next cell runs, Then this holds: no run shows a browser window or takes the focus | `windows.txt` names no Chrome window during the trials on macOS | Met | - | 60c9925085a |
| AC-003 | REQ-003 | Given the finished updater, When the check in the next cell runs, Then this holds: a version that fails before or after the move leaves the old one in place and working | `trial-stage-walk.txt`: exit 2, and `trial-walk.txt`: exit 3, both back on the same tree of 4.8.2 | Met | - | 60c9925085a |
| AC-004 | REQ-004 | Given the finished updater, When the check in the next cell runs, Then this holds: a killed run leaves an install that the next run repairs | The files `trial-killed-*.txt`: the next run repairs each state | Met | - | 60c9925085a |
| AC-005 | REQ-005 | Given the finished updater, When the check in the next cell runs, Then this holds: one command brings the previous version back | `trial-good.txt`: `rollback` ends with the same tree as at the start | Met | - | 60c9925085a |
| AC-006 | REQ-006 | Given the finished updater, When the check in the next cell runs, Then this holds: a version that was taken out is not installed again until a newer one appears | `trial-good.txt`: the next update prints `held: 4.11.0` | Met | - | 60c9925085a |
| AC-007 | REQ-007 | Given the finished updater, When the check in the next cell runs, Then this holds: an update waits while a Bladebro daemon is in use | `trial-daemon.txt`: `waiting`, exit 0, then the update after the daemon ended | Met | - | 60c9925085a |
| AC-008 | REQ-008 | Given the finished updater, When the check in the next cell runs, Then this holds: the health check accepts an updated install and fails on a changed file | `doctor-ok.txt` ends with exit 0, `doctor-changed.txt` with exit 1 | Met | - | 60c9925085a |
| AC-009 | REQ-009 | Given the finished updater, When the check in the next cell runs, Then this holds: the job runs on this Mac and the documents say what it does and how to stop it | `job.txt`: the job ran once with exit 0 and moved 4.8.2 to 4.11.0. `INSTALL-GUIDE.md` of the skill names the steps to go back and to stop it | Met | - | 60c9925085a |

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

All nine rows are `Met`.
<!-- /ANCHOR:closure -->
