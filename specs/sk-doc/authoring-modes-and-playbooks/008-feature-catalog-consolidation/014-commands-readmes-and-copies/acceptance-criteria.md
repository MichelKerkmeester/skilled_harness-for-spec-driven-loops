---
title: "Acceptance Criteria: Phase 14: commands-readmes-and-copies"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "commands readmes and copies acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/014-commands-readmes-and-copies"
    last_updated_at: "2027-01-01T23:30:00Z"
    last_updated_by: "mistral-vibe"
    recent_action: "Closed the phase with the evidence of each criterion"
    next_safe_action: "The lead regenerates description.json and graph-metadata.json, then T014 can close"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "feature-catalog-close-014"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 14: commands-readmes-and-copies

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 014-commands-readmes-and-copies
**Level:** 2
**Status:** Complete
**Date:** 2027-01-01
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given the entry points exist, When the three commands run, Then /create:feature-catalog calls `catalog.py`, /create:manual-testing-playbook calls `playbook.cjs` and /create:benchmark calls `playbook.cjs benchmark`. No command text carries a rule that a tool checks | the three router texts name the entry point they call in their section 7, read in full; `check.py catalog-command` and `check.py playbook-command` exit 0 with no output; the options test finds no option that `--help` does not name | Met | - | 6ffb454a4a9 |
| AC-002 | REQ-002 | Given the three command texts, When the options test runs, Then it exits 0 when the texts name the same options as `--help` and exits 1 naming the command file when an option differs | `python3 .skilled/commands/create/assets/tests/test_command_options.py` prints `Ran 6 tests` and `OK`, exit 0; a copy of the tree in a temp folder with `--bogus-flag` added to feature-catalog.md exits 1 with `catalog: feature-catalog.md names options --help does not: ['--bogus-flag']` | Met | - | 6ffb454a4a9 |
| AC-003 | REQ-003 | Given the old script names, When the sibling repositories run their checks, Then HolyArrs `fork/check-skills.sh`, the Transcriber checks, Moneybird and Proton checks exit 0 | HolyArrs `bash fork/check-skills.sh` exits 0, last line `OK: check-skills 4 skills`; the Transcriber names only `bash sk-cli--skilled-transcriber/scripts/status.sh`, its read-only setup check, which exits 0 with no FAIL line, last line `ok    export: on, notes as markdown to meeting-notes/`; Moneybird `check-route-table.py`, `check-fragments.py` and `check-skill-words.py` exit 0, last lines `route-table: ok`, `0 problems` and `ok`; Proton `check-structure.py`, `check-routing.py`, `privacy-check.py --self-test` and `--tree` exit 0, last lines `5 packets agree`, `72 prompts route as expected`, `self-test ok` and `privacy-check: clean` | Met | - | 6ffb454a4a9 |
| AC-004 | REQ-004 | Given the READMEs, the skill and agent texts and the sk-doc catalog and playbook, When they are read against the tools, Then each names the entry point its skill owns and no option that `--help` does not name | `check.py docs` exits 0 with no output; it compares the options of the command texts with `--help` in both directions, requires each skill README to name the tool its skill owns and requires the sk-doc catalog to name `catalog.py` and `playbook.cjs` | Met | - | 6ffb454a4a9 |
| AC-005 | REQ-005 | Given a changed skill, When the phase lands, Then its changelog folder holds one new entry | `check_changelog_shape.py` exits 0 on each of the 57 changelog entries that a30e34c0901 adds, last line per file `SUMMARY files=1 pass=1 fail=0` | Met | - | 6ffb454a4a9 |
| AC-006 | REQ-006 | Given the new vendor state, When Product Owner and Document Writer take it, Then their own gates pass | `check.py vendor` exits 0 with no output; `git log` reads Product Owner main as bd2c87d0 and Document Writer main as e46ab1c | Met | - | 6ffb454a4a9 |
| AC-007 | REQ-007 | Given the Barter copies and the Sync Loop catalog, When they land, Then each copy equals its public repository | `check.py barter` exits 0 with no output; loop-state.jsonl holds the barter step verified with exit 0 at tree 6ffb454a4a9 | Met | - | 6ffb454a4a9 |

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

Every criterion is met.
<!-- /ANCHOR:closure -->

---
