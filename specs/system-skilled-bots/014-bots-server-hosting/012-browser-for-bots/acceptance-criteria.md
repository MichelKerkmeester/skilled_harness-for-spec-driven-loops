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
    recent_action: "Committed the closed client and made the Codex run"
    next_safe_action: "Execute one real Claude Code run with the browser"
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
**Status:** In Progress
**Date:** 2026-12-26
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given a bot with a browser runs in the shipped image, When its Chromium starts, Then its sandbox is on, and with `chroot` refused the run ends with a named reason | Sandbox filters stand on each page process with no off switch in scratch/browser-controls.txt lines 2 and 3 and the no-chroot start names the sandbox probe failure in scratch/image-refuse1.txt line 1 | Met | - | 2026-12-27 |
| AC-002 | REQ-002 | Given a page of an allowed site, When it asks for another site, the own machine or the control port, Then each request is refused and the test service saw none | Each attack row in scratch/attacks.txt lines 1 to 18 ends refused with the service at zero hits and the proxy refusal logged at line 2 | Met | - | 2026-12-27 |
| AC-003 | REQ-003 | Given an open browser, When a page or the bot opens `file://` or `chrome://`, Then the browser refuses it | The file and chrome and view-source openings in scratch/attacks.txt lines 10 to 13 end refused | Met | - | 2026-12-27 |
| AC-004 | REQ-004 | Given the old and the new call filter, When they are compared, Then `chroot` is the only difference | A diff of commit 005d4ab9ef1 against docker/seccomp.json shows the chroot name at line 1252 and its comment as the only change | Met | - | 2026-12-27 |
| AC-005 | REQ-005 | Given a bot without `browser: true`, When it runs, Then no browser process starts and the arguments of its AI tool are unchanged | The case at tests/browser-run.vitest.ts line 658 finds no browser start and no browser arguments and linux.log shows that case passed | Met | - | 2026-12-27 |
| AC-006 | REQ-006 | Given a run with a browser, When it ends or is killed, Then no process and no socket of that browser is left | The ended run and the killed run in scratch/browser-controls.txt lines 10 and 11 each leave zero programs | Met | - | 2026-12-27 |
| AC-007 | REQ-007 | Given a page with a drawn button and no label, When the bot reads the picture and clicks by position, Then the page reports the click | Four drawn buttons in scratch/browser-controls.txt lines 6 to 9 are clicked by place from the picture and each changes the title to pressed | Met | - | 2026-12-27 |
| AC-008 | REQ-008 | Given a bot that signed in, When it runs again in a new container, Then it is still signed in | The cookie check at scratch/trial/browser-trials.mts line 98 passes in the new container at scratch/login.txt lines 7 to 10 with ALL PASSED | Met | - | 2026-12-27 |
| AC-009 | REQ-009 | Given each of the five AI tools, When a bot with a browser uses it, Then it opens an allowed page, or setup refuses the pair with a named reason | `scratch/live-runs.txt`: Codex with a real model opened the listed page and read its title, OpenCode, Pi and Vibe are refused by name. Open is one Claude Code run with a real model, it passed against a stand-in model only | Unmet | - | - |
| AC-010 | REQ-010 | Given the image and a plain host, When the version is read, Then the image has the version of `docker/versions.env` and the host has the one its updater names | `docker/versions.env:41` names 0.45.1 and the image check compares it. On the Mac `agent-browser --version` prints 0.45.1, and `update.log` of the updater reads `current: 0.45.1` at 2026-12-26T21:51:08Z | Met | - | 2026-12-27 |
| AC-011 | REQ-011 | Given arm64 and a real amd64 machine, When `docker/check-image.sh` runs, Then it exits 0 on both | Image-on-amd64.log and Image-on-arm64.log each show ok: browser and ok: stop from docker/check-image.sh | Met | - | 2026-12-27 |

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

AC-009 stays unmet until one Claude Code bot with a real model opened an allowed page. The operator chose "Keep the phase open" on 2026-12-27.
<!-- /ANCHOR:closure -->
