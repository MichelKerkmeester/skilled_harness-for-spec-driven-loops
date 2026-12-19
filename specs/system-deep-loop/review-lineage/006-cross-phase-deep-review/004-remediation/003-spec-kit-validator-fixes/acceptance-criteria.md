---
title: "Acceptance Criteria: Phase 3: spec-kit-validator-fixes"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "spec kit validator fixes acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/review-lineage/006-cross-phase-deep-review/004-remediation/003-spec-kit-validator-fixes"
    last_updated_at: "2026-12-19T04:29:20Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-003-spec-kit-validator-fixes"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 3: spec-kit-validator-fixes

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** `003-spec-kit-validator-fixes`
**Level:** 2
**Status:** Complete
**Date:** 2026-12-19
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given the runtime tree, When `npx vitest run --no-coverage tests/env-reference-drift.vitest.ts` runs from `.skilled/skills/system-spec-kit/runtime`, Then it prints no failure, and with the `SPECKIT_EVIDENCE_STATE_FINGERPRINT` row removed it fails naming that token | the guard run and its revert run. Observed 2026-12-19: `Tests  5 passed (5)`, and with the row removed the guard failed naming `SPECKIT_EVIDENCE_STATE_FINGERPRINT` (`.skilled/skills/system-spec-kit/runtime/tests/env-reference-drift.vitest.ts:285`) | Met | - | d0045b1698f:d3494e93f4b1 |
| AC-002 | REQ-002 | Given the `SPECKIT_PHASE_MAP_STATUS_ENFORCE` row removed, When the guard runs, Then it fails naming that token and its shell read site, and each token on the shell-internal list is a shell variable or a test hook | the guard revert run and a read of each exempt token's set site. Observed 2026-12-19: with the row removed the guard failed naming `cli/rules/check-phase-map-status-drift.sh` through `collectShellEnvTokens()` (`.skilled/skills/system-spec-kit/runtime/tests/env-reference-drift.vitest.ts:135`), and each `SHELL_INTERNAL` entry (`:45`) names its set site | Met | - | d0045b1698f:45ad428054a5 |
| AC-003 | REQ-003 | Given `touched-files: [a.ts, b.ts]`, `[src/{a,b}.ts]` and `[a.ts, ]`, When `readTouchedFiles` reads them, Then it returns two claims, one claim and null, and two `[P]` rows with unquoted lists naming one file form an `identical` group | vitest cases in `parallel-task-overlap.vitest.ts` that fail with the fallback removed, and the overlap command on the 041/001 `tasks.md`. Observed 2026-12-19: `readUnquotedList` (`.skilled/skills/system-spec-kit/runtime/cli/spec/parallel-task-overlap.mjs:166`), cases at `.skilled/skills/system-spec-kit/runtime/tests/parallel-task-overlap.vitest.ts:177` and `:203` failed with the fallback replaced by `null`, and the command printed one `identical` group holding T023 and T024 | Met | - | d0045b1698f:ca04c3620e0d |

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

Every row is Met with the evidence observed in its Verification cell.
<!-- /ANCHOR:closure -->
