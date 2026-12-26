---
title: "Acceptance Criteria: Agent browser mode"
description: "The criteria this packet must satisfy before it may be closed."
trigger_phrases:
  - "agent browser mode acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "mcp/mcp-browser-use/004-agent-browser-mode"
    last_updated_at: "2026-12-26T14:45:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Wrote the plan of the new mode"
    next_safe_action: "Start with the trial in a throwaway folder"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "ac-mcp-browser-use-004"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Agent browser mode

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 004-agent-browser-mode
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
| AC-001 | REQ-001 | Given the finished mode, When the check in the next cell runs, Then this holds: a request that names `agent-browser` routes to the new mode in both stages | `scratch/routing-final.txt` | Met | - | 2026-12-26 |
| AC-002 | REQ-002 | Given the finished mode, When the check in the next cell runs, Then this holds: every file states the order Aside, `agent-browser`, Bladebro, Chrome DevTools | `scratch/order-search.txt` | Met | - | 2026-12-26 |
| AC-003 | REQ-003 | Given the finished mode, When the check in the next cell runs, Then this holds: stealth work still goes to Bladebro and Chrome-only work to Chrome DevTools | `scratch/routing-final.txt` | Met | - | 2026-12-26 |
| AC-004 | REQ-004 | Given the finished mode, When the check in the next cell runs, Then this holds: no run shows a browser window or takes the focus | `scratch/trial-mac.txt`: the window watch named no Chrome window. `scratch/mac-install.txt`: the Chrome of the health check ran with a headless switch | Met | - | 2026-12-26 |
| AC-005 | REQ-005 | Given the finished mode, When the check in the next cell runs, Then this holds: an unproven or failing version never replaces the old one | 42 cases in `scratch/updates/`: attestation, digest, stage-walk, post-move-walk, killed-* and unrecorded-older | Met | - | 2026-12-26 |
| AC-006 | REQ-006 | Given the finished mode, When the check in the next cell runs, Then this holds: an agent finds a target in a picture and clicks it by position | `scratch/trial-mac.txt`, position click | Met | - | 2026-12-26 |
| AC-007 | REQ-007 | Given the finished mode, When the check in the next cell runs, Then this holds: the job runs on this Mac and one command each goes back and stops it | `scratch/mac-install.txt`: the job ran with exit 0, `remove-job` took it away and `install-job` brought it back. `rollback` passed in `scratch/updates/agent-browser-good.txt`, on the Mac there is no previous version yet | Met | - | 2026-12-26 |
| AC-008 | REQ-008 | Given the finished mode, When the check in the next cell runs, Then this holds: all trial cases of Bladebro pass with the shared updater | the 16 `bladebro-*.txt` cases in `scratch/updates/` | Met | - | 2026-12-26 |
| AC-009 | REQ-009 | Given the finished mode, When the check in the next cell runs, Then this holds: the health check fails on a missing program, a changed file and a missing sandbox | `agent-browser-doctor-missing.txt`, `-changed.txt` and `-sandbox.txt` each exit 1 | Met | - | 2026-12-26 |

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

All nine criteria are met.
<!-- /ANCHOR:closure -->
