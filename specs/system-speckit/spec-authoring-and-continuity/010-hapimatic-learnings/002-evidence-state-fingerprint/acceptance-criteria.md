---
title: "Acceptance Criteria: Phase 2: evidence-state-fingerprint"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "evidence state fingerprint acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/002-evidence-state-fingerprint"
    last_updated_at: "2026-12-17T06:18:17Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-002-evidence-state-fingerprint"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 2: evidence-state-fingerprint

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 002-evidence-state-fingerprint
**Level:** 2
**Status:** Complete
**Date:** 2026-12-17
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

The `Verified-At` column is appended last on purpose. `check-completion.sh` reads status from column 6 and waiver from column 7 by position (`count_acceptance_rows`, `check-completion.sh:278-292`), while `check-ac-closure.sh` locates both by header name (`check-ac-closure.sh:108-110`). A column appended after `Waiver` satisfies both readers. A column inserted before it satisfies neither quietly.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given a packet whose `spec.md` carries a `Watch Set` block, When the rule runs, Then it reads exactly those paths and no path outside the block | `.skilled/skills/system-spec-kit/runtime/cli/tests/evidence-state-fingerprint.vitest.ts:163`, the `watch set present` cases: the fresh row stays fresh after an unwatched file moves, and the stale row names only `src/watched.txt`. 18 of 18 pass. | Met | - | 27a882874a0 |
| AC-002 | REQ-002 | Given a `[x]` task row carrying `[VERIFIED_AT:<sha>]` whose sha exists, When the rule reads the row, Then it resolves that sha and reports neither `missing_verified_at` nor `unknown_commit` | `.skilled/skills/system-spec-kit/runtime/cli/tests/evidence-state-fingerprint.vitest.ts:163`, the `stale sha` and `fresh sha` rows resolve their commit and report `stale` and `fresh`, never `unknown_commit`. | Met | - | 27a882874a0 |
| AC-003 | REQ-002 | Given a `[x]` task row with no marker, When the rule runs, Then it prints `status	pass` with `code	missing_verified_at` and exits 0 | Run on this packet before any row was pinned: `status pass`, `code missing_verified_at`, exit 0 (T014). | Met | - | 27a882874a0 |
| AC-004 | REQ-003 | Given a row whose `verified_at` commit is older than the last commit touching a watched path, When the rule runs, Then it prints `status	warn` with `code	stale` and exits 1 | On a scratch fixture: `status warn`, `code stale`, exit 1 (T012). | Met | - | 27a882874a0 |
| AC-005 | REQ-003 | Given a row whose `verified_at` commit is `HEAD`, When the rule runs, Then it prints `status	pass` with `code	fresh` and exits 0 | On the same fixture with the row moved to `HEAD`: `status pass`, `code fresh`, exit 0 (T013). | Met | - | 27a882874a0 |
| AC-006 | REQ-004 | Given a packet with no `Watch Set` block, When the rule runs, Then it prints `code	missing_watch_set` and makes no git call | `.skilled/skills/system-spec-kit/runtime/cli/tests/evidence-state-fingerprint.vitest.ts:138`: all four rows assert `calls` has length 0 on the injected git runner. | Met | - | 27a882874a0 |
| AC-007 | REQ-005 | Given the acceptance table with `Verified-At` appended, When `check-completion.sh` runs on the packet, Then it still reads status from column 6 and waiver from column 7 | `check-completion.sh --json` printed `total` 10, `unmet` 7 for this packet copied with and without the column. | Met | - | 27a882874a0 |
| AC-008 | REQ-006 | Given a stale row, When `validate.sh --strict --quiet` runs, Then the run prints `RESULT: PASSED` and the rule's line reads `!` not `x` | With T001 pinned to `76a93c60198`, `validate.sh <packet> --strict` printed `! EVIDENCE_STATE_FINGERPRINT ... stale` and `RESULT: PASSED`. | Met | - | 27a882874a0 |
| AC-009 | REQ-007 | Given a `[x]` row whose marker carries `:<digest12>` and whose text was edited after the digest was recorded, When the rule runs, Then it prints `status	warn` with `code	stale` and a detail line naming the row | `.skilled/skills/system-spec-kit/runtime/cli/tests/evidence-state-fingerprint.vitest.ts:233`: `warn`, `stale`, and a detail naming `T007` with `digest`. The compiled rule printed the same on a fixture (T018). | Met | - | 27a882874a0 |
| AC-010 | REQ-007 | Given a `[x]` row whose marker digest is `000000000000`, When the rule runs, Then it prints `status	pass` with `code	zero_fingerprint` and exits 0 | `.skilled/skills/system-spec-kit/runtime/cli/tests/evidence-state-fingerprint.vitest.ts:248`: `pass`, `zero_fingerprint`. The compiled rule printed the same with exit 0 (T019). | Met | - | 27a882874a0 |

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

Every criterion is `Met` with observed evidence and is pinned to `27a882874a0`, the commit that carries the rule. Nothing was waived or superseded.
<!-- /ANCHOR:closure -->
