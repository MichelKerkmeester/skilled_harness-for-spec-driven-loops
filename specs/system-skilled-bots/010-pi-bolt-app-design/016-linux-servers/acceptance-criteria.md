---
title: "Acceptance Criteria: Phase 16: linux-servers"
description: "The criteria that decide whether phase 16 may close."
trigger_phrases:
  - "linux servers acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/016-linux-servers"
    last_updated_at: "2026-12-25T09:00:00Z"
    last_updated_by: "claude-code"
    recent_action: "Closed phase 016, both suites pass on Linux"
    next_safe_action: "None. A release of the Linux app waits for the operator"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "9181bdfa-f96c-4f6d-b8df-f453db3676c3"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 16: linux-servers

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 016-linux-servers
**Level:** 2
**Status:** Complete
**Date:** 2026-12-25
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given a Debian host and a user without root rights, When both suites run, Then no test fails | `npx vitest run`: 6,088 passed, 0 failed, 44 skipped. `cargo test`: 1,961 passed, 0 failed, 2 ignored | Met | - | b0664f423dd |
| AC-002 | REQ-002 | Given three replies queued in one millisecond under keys in another order, When the queue drains, Then they are sent as they were queued | The order test in `tests/channel-queue.vitest.ts` passes on both systems | Met | - | b0664f423dd |
| AC-003 | REQ-003 | Given the static build, When it starts in a container without the build libraries, Then it prints its version | The ARM file prints `bots-ui 0.1.0 contract 2` in Alpine, and the Intel file does so in Debian | Met | - | b0664f423dd |
| AC-004 | REQ-004 | Given a release folder, When `bots ui --download` runs on Linux, Then it installs the right build and refuses a changed one | The build installs after a typed yes. A changed file, a failed attestation and a missing `gh` are each refused with exit 4 | Met | - | b0664f423dd |
| AC-005 | REQ-005 | Given the CI workflow, When it starts, Then the suite runs in three parts on each system | `.github/workflows/bots-runtime.yml` names both systems and three parts, and `actionlint` accepts the matrix | Met | - | b0664f423dd |
| AC-006 | REQ-006 | Given the guides, When a Linux user reads them, Then the download and its limits are named | README, `USER-GUIDE.md`, `INSTALL-GUIDE.md` and `ARCHITECTURE.md` name both systems | Met | - | b0664f423dd |

`Verified-At` stays last because `check-completion.sh` reads Status and Waiver by position. When a row turns `Met`, write the commit its evidence was observed at, plus `:<digest12>` when the rule hands one out, so EVIDENCE_STATE_FINGERPRINT can warn once a watched path moves past it.

### Status values

| Value | Meaning |
|-------|---------|
| `Met` | Verified. The Verification cell names evidence that was actually observed. |
| `Unmet` | Not yet satisfied. Blocks closure. |
| `Waived` | Deliberately not pursued. Requires an ADR in the Waiver cell. |
| `Superseded` | Replaced by a different criterion or decision. Requires an ADR in the Waiver cell. |

### Waiver cell

Write `-` when the row is `Met` or `Unmet`. Write `ADR-NNN` when the row is
`Waived` or `Superseded`, naming a decision record that exists in
`decision-record.md`. A waiver naming an ADR that is not there fails validation:
the point of a waiver is that someone recorded the reasoning, so an unbacked
waiver is treated as an unmet criterion rather than as a pass.
<!-- /ANCHOR:criteria -->

---

<!-- ANCHOR:closure -->
## 3. CLOSURE STATEMENT

**Closeable:** Yes

All 6 criteria are met with evidence. None is waived.
<!-- /ANCHOR:closure -->
