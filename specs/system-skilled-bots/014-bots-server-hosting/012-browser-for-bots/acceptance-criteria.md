---
title: "Acceptance Criteria: Browser for bots"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record or superseded by one."
trigger_phrases:
  - "browser for bots acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/012-browser-for-bots"
    last_updated_at: "2026-12-26T14:50:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Wrote the criteria"
    next_safe_action: "Ask the operator for a yes before the build"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-014-012"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Browser for bots

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 012-browser-for-bots
**Level:** 2
**Status:** Draft
**Date:** 2026-12-26
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given a bot with a browser runs in the shipped image, When its Chromium starts, Then its sandbox is on, and with `chroot` refused the run ends with a named reason | Open | Unmet | - | - |
| AC-002 | REQ-002 | Given a page of an allowed site, When it asks for another site, the own machine or the control port, Then each request is refused and the test service saw none | Open | Unmet | - | - |
| AC-003 | REQ-003 | Given an open browser, When a page or the bot opens `file://` or `chrome://`, Then the browser refuses it | Open | Unmet | - | - |
| AC-004 | REQ-004 | Given the old and the new call filter, When they are compared, Then `chroot` is the only difference | Open | Unmet | - | - |
| AC-005 | REQ-005 | Given a bot without `browser: true`, When it runs, Then no browser process starts and the arguments of its AI tool are unchanged | Open | Unmet | - | - |
| AC-006 | REQ-006 | Given a run with a browser, When it ends or is killed, Then no process and no socket of that browser is left | Open | Unmet | - | - |
| AC-007 | REQ-007 | Given a page with a drawn button and no label, When the bot reads the picture and clicks by position, Then the page reports the click | Open | Unmet | - | - |
| AC-008 | REQ-008 | Given a bot that signed in, When it runs again in a new container, Then it is still signed in | Open | Unmet | - | - |
| AC-009 | REQ-009 | Given each of the five AI tools, When a bot with a browser uses it, Then it opens an allowed page, or setup refuses the pair with a named reason | Open | Unmet | - | - |
| AC-010 | REQ-010 | Given the image and a plain host, When the version is read, Then the image has the version of `docker/versions.env` and the host has the one its updater names | Open | Unmet | - | - |
| AC-011 | REQ-011 | Given arm64 and a real amd64 machine, When `docker/check-image.sh` runs, Then it exits 0 on both | Open | Unmet | - | - |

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

Nothing is built. The build waits for a yes of the operator.
<!-- /ANCHOR:closure -->
