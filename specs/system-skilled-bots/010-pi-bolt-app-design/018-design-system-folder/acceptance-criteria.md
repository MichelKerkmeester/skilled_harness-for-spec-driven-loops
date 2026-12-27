---
title: "Acceptance Criteria: Phase 18: design-system-folder"
description: "The criteria that decide whether phase 18 may close."
trigger_phrases:
  - "design system folder acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/018-design-system-folder"
    last_updated_at: "2026-12-27T15:40:00Z"
    last_updated_by: "claude-code"
    recent_action: "Met all nine criteria"
    next_safe_action: "Review the folder and decide on a push"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "353b8a7f-3302-45d6-8348-a35183563077"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 18: design-system-folder

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 018-design-system-folder
**Level:** 2
**Status:** Complete
**Date:** 2026-12-27
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given the folder table of `spec.md`, When the finished folder is compared with it, Then every root file and folder is there and each folder has a README | `scratch/compare.md` compares each folder. `component-pages.py --check` prints `issues 0` | Met | - | 9daf6b1c037 |
| AC-002 | REQ-002 | Given the 35 parts and 5 token files, When the checks walk the layers, Then each has its README, its source link and its picture | `component-pages.py --check` prints `issues 0`, the `gallery` tests pass, `ls` counts 9, 12, 14 and 5 folders | Met | - | 9daf6b1c037 |
| AC-003 | REQ-003 | Given the 13 pages of the app, When the checks walk `pages/`, Then each has a README, code links and a picture drawn from the frames of today | 13 page folders, the same check and the same tests pass | Met | - | 9daf6b1c037 |
| AC-004 | REQ-004 | Given one missing state, one old picture, one dead link and one README without a section, When the checks run, Then each fails and names the file | Each planted fault failed with exit 101 or 1 and named its file. A left-out `stopped` row passed at first, the check was repaired and fails now | Met | - | 9daf6b1c037 |
| AC-005 | REQ-005 | Given the new folder, When its READMEs and pictures are listed, Then none of them is a link | `find design-system -type l` lists no `.md` and no `.png` | Met | - | 9daf6b1c037 |
| AC-006 | REQ-006 | Given a hand edit in a generated block, When the script runs with `--check`, Then it fails, and `--apply` restores the block | `--check` exited 1 after a hand edit, `--apply` restored the block, then `--check` exited 0 | Met | - | 9daf6b1c037 |
| AC-007 | REQ-007 | Given one changed value in the style sheet, When the tests run, Then `design_md` names the token, and with equal values it passes | `design_md` failed on a changed `needs_you` value and named it. It passes with equal values | Met | - | 9daf6b1c037 |
| AC-008 | REQ-008 | Given a finished page, When a reader who did not write it compares it with the code, Then no claim is wrong | `scratch/page-review.md` has 85 rows and no open wrong claim | Met | - | 9daf6b1c037 |
| AC-009 | REQ-009 | Given the repository without `specs/`, When it is searched for the old place, Then nothing leads there | `git grep` for the two old paths of the app finds nothing outside `specs/` after the index rebuild | Met | - | 9daf6b1c037 |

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

All nine criteria are met. The folder is on local `main`, and a push needs its own yes.
<!-- /ANCHOR:closure -->
