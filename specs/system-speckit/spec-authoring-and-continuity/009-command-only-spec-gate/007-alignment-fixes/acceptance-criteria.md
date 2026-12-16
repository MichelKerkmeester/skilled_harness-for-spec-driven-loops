---
title: "Acceptance Criteria: Phase 7: alignment-fixes"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "alignment fixes acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-speckit/spec-authoring-and-continuity/009-command-only-spec-gate/007-alignment-fixes"
    last_updated_at: "2026-12-16T14:05:39Z"
    last_updated_by: "claude-opus"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-007-alignment-fixes"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 7: alignment-fixes

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA
<!-- FILL: Fill the packet id, the level, the status and the date. GOOD: `004-rotate-logs-keep`. Level 1. Draft. 2026-10-24. WEAK: Packet TBD. -->

**Packet:** 009-command-only-spec-gate/007-alignment-fixes
**Level:** 2
**Status:** Complete
**Date:** 2026-12-16
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA
<!-- FILL: Write one row per requirement. The Then clause names a command. GOOD: AC-001: When `--keep 3` runs, Then `ls logs/archive | wc -l` prints 3. WEAK: The feature works. When a row repeats a review until no P0 or P1 is left, name a round cap and the exit for a round that makes no progress in the same row. GOOD: review again after each fix, at most 3 rounds, and a round whose P1 count does not fall stops with its findings kept as follow-ups. WEAK: review again until a round reports 0 active P1. -->

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given the changed surfaces, When searched for the old enforcement wording, Then no current-state sentence claims the switch never turns enforcement off | `rg -n "never turns enforcement off\|silences the asking side only\|never decide denial"` over the changed files printed nothing. Historical checklist rows in phases 002 and 006 are left as shipped | Met | - |
| AC-002 | REQ-002 | Given the core suite, When run with the switch unset and with `SYSTEM_SPEC_GATE_COMMAND_ONLY=1` exported, Then both runs pass | `tests 187`, `pass 187`, `fail 0`, `skipped 0` on both runs | Met | - |
| AC-003 | REQ-003 | Given the CI workflows, When `bash .github/scripts/check-gate-inputs.sh` runs, Then it passes | `files=49 inputs_resolved=356 ... failures=0`, `RESULT: PASSED`, exit 0 | Met | - |
| AC-004 | REQ-004 | Given the env template and references, When searched, Then each names the switch | `.env.example:182`, `environment-variables.md:137`, spec-gate `README.md` table row and settable list | Met | - |
| AC-005 | REQ-005 | Given the feature catalogs, When the validator runs, Then no `[fail]` row prints | `validate_catalog_package.py --report-only` printed no `[fail]`, down from 7 | Met | - |
| AC-006 | REQ-006 | Given the reworded AGENTS.md, When the manifest is regenerated and checked, Then both checks pass | `agents-md-manifest.cjs --check` PASS exit 0, `agents-md-check.cjs` `STATUS=OK findings=0` exit 0 | Met | - |
| AC-007 | REQ-007 | Given the runtime package, When `npm run check` runs, Then lint and typecheck pass | exit 0 | Met | - |
| AC-008 | REQ-008 | Given enforce playbook step 14, When run live, Then neither hook asks or denies | classify rc 0 and enforce rc 0 with empty stdout, state count `0` | Met | - |
| AC-009 | REQ-009 | Given the findings left out of scope, When the summary is read, Then each carries its disposition and reason | `implementation-summary.md` Known Limitations names D1, C-4, C-5, P04 and P08 | Met | - |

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

Every criterion is Met, so the packet may close once `validate.sh --strict` passes.
<!-- /ANCHOR:closure -->
