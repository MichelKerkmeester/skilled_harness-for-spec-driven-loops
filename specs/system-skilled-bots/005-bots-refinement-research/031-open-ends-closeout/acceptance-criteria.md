---
title: "Acceptance Criteria: Close every open end of system-skilled-bots"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "open ends closeout acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/031-open-ends-closeout"
    last_updated_at: "2026-12-21T21:41:51Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-031-open-ends-closeout"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Close every open end of system-skilled-bots

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 031-open-ends-closeout
**Level:** 2
**Status:** Complete
**Date:** 2026-12-22
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given the final tree, When each formerly red CI command runs, Then it exits 0 | Every group exits 0 on 2026-12-22: the 15 routing steps, the sk-doc script tests, packaging, the lane, catalog, ratchet and citation jobs, the design copies, the post-commit test, the menu test, `cargo fmt --check`, typecheck, `git diff --check` and the five OpenCode battery unit test files | Met | - | 1c6480cd67f |
| AC-002 | REQ-002 | Given the final tree, When both whole suites run, Then they print 0 failed or only failures the unedited tree also has | Bots 3,558 passed, 9 skipped, 0 failed. Deep-loop 4,694 passed, 10 skipped, 0 failed. Both on 2026-12-22, in three shards each | Met | - | 1c6480cd67f |
| AC-003 | REQ-003 | Given the phases in scope, When their status is read, Then each reads Complete with run evidence or names its blocker | `validate.sh --strict` prints `RESULT: PASSED` for all 24 edited phases. A scan of the status row of every `spec.md` under `specs/system-skilled-bots` finds only this packet not Complete before its own closure | Met | - | 1c6480cd67f |
| AC-004 | REQ-004 | Given a parent whose children all read Complete, When its status is read, Then it reads Complete | The seven parents read Complete, and the same scan finds no Draft parent | Met | - | 1c6480cd67f |
| AC-005 | REQ-005 | Given `004-continuous-improvement`, When `validate.sh --strict` runs, Then it prints `RESULT: PASSED` with status Complete | `validate.sh --strict` prints `RESULT: PASSED` for `004-continuous-improvement` and its 27 nested folders, with status Complete | Met | - | 1c6480cd67f |
| AC-006 | REQ-006 | Given the two live checks, When they have run, Then the packets that asked for them hold the printed output | The probe table in `024-omega-recs-build/005-seatbelt-nesting-spike/decision-record.md` and the cloud record in `022-cloud-hosting-build/decision-record.md` hold the printed output. The headless cloud start was refused and the same command under a pseudo-terminal started one session, and both outputs are recorded | Met | - | 1c6480cd67f |
| AC-007 | REQ-007 | Given the bots docs, When the old command form is searched, Then it is found only in history, where a line says the old name keeps working and as a search phrase in the channel sheets | `rg "channel setup"` finds the old order only as the noun, as a search phrase and in the two `bots.cjs` lines that say the old name keeps working. The docs guards ran inside the bots suite | Met | - | 1c6480cd67f |
| AC-008 | REQ-008 | Given a run that hit its time limit, When the attention list and the sidebar draw it, Then they print the plain wording | The crate suite passes with `Ran out of time` asserted in the attention preview, the sidebar and the timeline | Met | - | 1c6480cd67f |
| AC-009 | REQ-009 | Given the mockup gaps left alone, When the summary is read, Then each has a reason | `implementation-summary.md` lists eleven gaps, each with its reason | Met | - | 1c6480cd67f |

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

Every criterion is met with observed evidence. The last document edits were uncommitted when the evidence was read, so `Verified-At` names the commit they sit on.
<!-- /ANCHOR:closure -->
