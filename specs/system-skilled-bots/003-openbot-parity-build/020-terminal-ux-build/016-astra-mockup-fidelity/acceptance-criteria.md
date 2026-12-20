---
title: "Acceptance Criteria: Phase 16: astra-mockup-fidelity"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "astra mockup fidelity acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/016-astra-mockup-fidelity"
    last_updated_at: "2026-12-20T07:31:08Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-016-astra-mockup-fidelity"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 16: astra-mockup-fidelity

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA
<!-- FILL: Fill the packet id, the level, the status and the date. GOOD: `004-rotate-logs-keep`. Level 1. Draft. 2026-10-24. WEAK: Packet TBD. -->

**Packet:** `016-astra-mockup-fidelity`
**Level:** 2
**Status:** Complete
**Date:** 2026-12-20
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA
<!-- FILL: Write one row per requirement. The Then clause names a command. GOOD: AC-001: When `--keep 3` runs, Then `ls logs/archive | wc -l` prints 3. WEAK: The feature works. When a row repeats a review until no P0 or P1 is left, name a round cap and the exit for a round that makes no progress in the same row. GOOD: review again after each fix, at most 3 rounds, and a round whose P1 count does not fall stops with its findings kept as follow-ups. WEAK: review again until a round reports 0 active P1. -->

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given the pinned question at 140 columns and at the mockup size, When the card draws, Then it is at most 64 columns wide and its cells stand on `CardSurface` | Picture page and capture 118. Evidence: `#211e1d` spans 64 columns over 11 rows in capture 131 at 100 columns and capture 118 at 140 columns, and the picture page draws the card on its surface; crate gate `passed 1251 failed 0` | Met | - | c8e2ce98cae |
| AC-002 | REQ-002 | Given Mockup 4, When the run detail draws, Then `ErrorSurface` covers the headline through the last consequence row, the delivery value is done green and the sheet rules are rule grey | Picture page Mockup 4. Evidence: the band samples solid `#221a1a` over the whole diagnosis block with its two padding rows, the delivery value draws `#10b981` and both rules `#3f3f46`; crate gate `passed 1243 failed 0` | Met | - | 88900ae8f85 |
| AC-003 | REQ-003 | Given a bot page with fewer entries than rows, When it draws, Then the first entry sits under the schedule line with no empty band | Capture 118 and the mockup golden. Evidence: the mockup golden draws `Today` on the row under the schedule line with no empty band and no page chip; crate gate `passed 1243 failed 0`. Capture 118 is rechecked at T013 | Met | - | 432b2bf272b |
| AC-004 | REQ-004 | Given Mockup 1, When the panel draws, Then counts draw in the group ink and an open group draws no `▾` | Picture page Mockup 1. Evidence: an RGB unit test pins each count to its title's ink and the open `DONE` heading draws with no `▾` in the mockup golden; crate gate `passed 1245 failed 0`. The picture page recheck runs at T012 | Met | - | f2689a6e29c |
| AC-005 | REQ-005 | Given Mockup 1, When the footer and schedule line draw, Then keys are text ink and schedule values secondary ink | Picture page Mockup 1. Evidence: `render_keys` pins every later footer key to the text ink without bold and a unit test pins both schedule values to the secondary ink; crate gate `passed 1245 failed 0`. The picture page recheck runs at T012 | Met | - | 39c9a2d58d5 |
| AC-006 | REQ-006 | Given Mockup 1, When the run event draws, Then it reads `Scheduled run finished in 12s` | `rg` on `tests/golden/mockups.txt`. Evidence: `rg` prints row 11 `09:00  ✓ Scheduled run finished in 12s`; runtime vitest matches its baseline and the crate gate prints `passed 1246 failed 0` | Met | - | fcfc43f140f |
| AC-007 | REQ-007 | Given Mockup 4, When the steps and Reason draw, Then no step ends in `…`, the headline reads the readable phrase for the raw reason and Reason reads the raw `postcheck-failed (environment)` | `rg` on `tests/golden/mockups.txt`. Evidence: Mockup 4 reads `Postcheck failed` in the headline, `Reason   postcheck-failed (environment)` and four step rows with no `…`; a unit test pins a known code's phrase and an unknown code's fallback; crate gate `passed 1247 failed 0` | Met | - | c5cdc06fc7e |
| AC-008 | REQ-008 | Given the retaken captures, When 05 and 118 are read, Then ages are minutes or hours, previews are run summaries and the expiry is within the hour | Captures 05 and 118. Evidence: capture 05 reads ages 8m, 1m, 3m and 59m with previews `timeout` and `18 files archived`, and capture 118 reads `Expires in 40m` with the card inside 64 columns and the timeline under the schedule line | Met | - | 15f04b55d58 |
| AC-009 | REQ-009 | Given the picture page and the 100-column captures, When set beside the approved mockups, Then the operator has the pairs | Published pairs page. Evidence: the pairs page at https://claude.ai/artifact/CwJD8ruVXB1mbvSbjmnddR sets each approved frame beside shots 130 to 133, retaken from the final commit, and lists the three open gaps | Met | - | ef7adeef131 |
| AC-010 | REQ-001 | Given the final code state, When the crate gate runs, Then it prints `failed 0` with at least the baseline count and exits 0 | `bash $G`. Evidence: `bash $G` printed `passed 1251 failed 0 test_rc=0` and exited 0, above the baseline 1241 | Met | - | c8e2ce98cae |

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
<!-- FILL: Write Yes or No and one sentence. Name a criterion by its id only when it blocks closure. Never write a count of criteria or an id range, because every added row makes it wrong. GOOD: No. AC-002 is unmet. WEAK: All eight criteria AC-001 to AC-008 are met. -->

**Closeable:** Yes

Yes. Every criterion is met, each with the commit its evidence was observed at.
<!-- /ANCHOR:closure -->
