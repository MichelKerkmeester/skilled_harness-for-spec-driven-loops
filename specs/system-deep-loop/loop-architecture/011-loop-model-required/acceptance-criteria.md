---
title: "Acceptance Criteria: Refuse an OpenCode or Pi deep-loop run that names no model"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "loop model required acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "scaffold/011-loop-model-required"
    last_updated_at: "2026-12-23T17:52:31Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-011-loop-model-required"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Refuse an OpenCode or Pi deep-loop run that names no model

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 011-loop-model-required
**Level:** 2
**Status:** Complete
**Date:** 2026-12-23
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given a `cli-opencode` or `cli-pi` config, When it names no model, Then the parser refuses it with `needs a model` | `npx vitest run --no-coverage tests/unit/executor-config.vitest.ts` prints 0 failed | Met | - | 5b6f5b0a102 |
| AC-002 | REQ-002 | Given a lineage of either kind, When it names no model, Then the builder refuses it and no child starts | The two calls of the Measured Behavior block print `refused:`, and `tests/unit/fanout-run.vitest.ts` prints 0 failed | Met | - | 5b6f5b0a102 |
| AC-003 | REQ-003 | Given the single-iteration dispatcher, When the model is missing, Then it exits 64 and prints no stack trace | `npx vitest run --no-coverage tests/unit/dispatch-iteration.vitest.ts` prints 0 failed | Met | - | 5b6f5b0a102 |
| AC-004 | REQ-004 | Given a bot of either kind, When its `BOT.md` names no model, Then it is refused `executor-config-invalid` | `npx vitest run --no-coverage tests/posture.vitest.ts` in the bots runtime prints 0 failed | Met | - | bdb4b42fa03 |
| AC-005 | REQ-005 | Given the live documents, When they are searched for a default of an unpinned loop run, Then none promises one and the contracts match their sources | `git grep -n 'unpinned' -- .skilled/skills/system-cli-orchestration ':!*/changelog/*'` prints no line, and `tests/unit/check-contract-drift.vitest.ts` prints 0 failed | Met | - | 5b6f5b0a102 |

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

Every criterion is met on the final code.
<!-- /ANCHOR:closure -->
