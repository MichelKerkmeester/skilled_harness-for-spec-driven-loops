---
title: "Acceptance Criteria: Give the hook, mode and parent hub READMEs a use-case and user-value opening, fix their broken links and clear the voice-rule hard blockers"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "readme user value pass acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "sk-doc/document-standards/009-readme-user-value-pass"
    last_updated_at: "2026-12-19T08:56:23Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-009-readme-user-value-pass"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Give the hook, mode and parent hub READMEs a use-case and user-value opening, fix their broken links and clear the voice-rule hard blockers

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA
<!-- FILL: Fill the packet id, the level, the status and the date. GOOD: `004-rotate-logs-keep`. Level 1. Draft. 2026-10-24. WEAK: Packet TBD. -->

**Packet:** 009-readme-user-value-pass
**Level:** 2
**Status:** Complete
**Date:** 2026-12-19
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA
<!-- FILL: Write one row per requirement. The Then clause names a command. GOOD: AC-001: When `--keep 3` runs, Then `ls logs/archive | wc -l` prints 3. WEAK: The feature works. When a row repeats a review until no P0 or P1 is left, name a round cap and the exit for a round that makes no progress in the same row. GOOD: review again after each fix, at most 3 rounds, and a round whose P1 count does not fall stops with its findings kept as follow-ups. WEAK: review again until a round reports 0 active P1. -->

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given the 27 hook READMEs and the hooks hub listed in `scratch/targets-and-approach.md`, When the opening pass is complete, Then each README opens with a short user-value paragraph before its technical sections and keeps every existing heading and anchor | `python3 specs/sk-doc/document-standards/009-readme-user-value-pass/scratch/structure-check.py <original> <edited>` prints `headings same: True` and `anchors same: True`, and the rescan shows at least 1 value line in every hook opening | Met | - | 21941bcca28 |
| AC-002 | REQ-002 | Given the 8 parent hub READMEs and the 5 key mode and runtime READMEs, When the opening pass is complete, Then each opens with user value and `.skilled/skills/system-deep-loop/deep-loop/README.md` leads with the on-demand loop builder naming debug loops, clean-up rotation, self-improvement graphs and child loops | `rg -n -e 'debug loop' -e 'clean-up rotation' -e 'self-improvement graph' -e 'child loop' .skilled/skills/system-deep-loop/deep-loop/README.md` matches the opening and `python3 .skilled/skills/sk-doc/shared/scripts/validate_document.py <each target>` prints `VALID` | Met | - | 21941bcca28 |
| AC-003 | REQ-003 | Given the live broken references listed in `scratch/targets-and-approach.md`, When each owning README is repaired, Then every listed reference resolves from its README | `test -e <each listed target>` exits 0 for every reference and `python3 .skilled/skills/sk-doc/shared/scripts/validate_document.py <each owning README>` prints `VALID` with no broken-link error | Met | - | 21941bcca28 |
| AC-004 | REQ-004 | Given every modified README, When the pass is complete, Then headings, anchors, code tokens and numbers are unchanged from the original | `python3 specs/sk-doc/document-standards/009-readme-user-value-pass/scratch/structure-check.py <original> <edited>` prints `headings same: True`, `anchors same: True`, `new code tokens: []` and `dropped code tokens: 0` and `validate_document.py` prints `VALID` for each modified README | Superseded | ADR-001 | - |
| AC-005 | REQ-005 | Given the voice-rule hard blockers recorded in the score file, When the two blocked READMEs are edited, Then `hvr_scan.py` reports 0 hard blockers and a ceiling of at least 85 for both | `python3 .skilled/skills/sk-doc/sk-create-with-human-voice/scripts/hvr_scan.py` on `.skilled/skills/mcp-browser-use/mcp-bladebro/README.md` and `.skilled/skills/system-deep-loop/deep-review/README.md` prints `hard blockers: 0` and a ceiling of at least 85 | Met | - | 21941bcca28 |
| AC-006 | REQ-006 | Given `.skilled/skills/sk-doc/sk-create-readme/assets/hook-readme-template.md`, When the template is amended, Then its hook README overview opens with what the hook does for the user and when it matters before any core file or switch name | `sed -n '/## 1\. OVERVIEW/,+12p' .skilled/skills/sk-doc/sk-create-readme/assets/hook-readme-template.md` shows the user-value opening before the core file line | Met | - | 21941bcca28 |
| AC-007 | REQ-004 | Given every modified README, When the pass is complete, Then headings and anchors are unchanged from the original and every code-token or number difference is an opening that names a command or option, a repaired path, a semicolon fix or a version bump | `structure-check.py` prints `headings same: True` and `anchors same: True` for all 71 changed versions, and each token difference falls in one of the four classes | Met | - | 21941bcca28 |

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

Every criterion is met or superseded with a recorded decision.
<!-- /ANCHOR:closure -->
