---
title: "Acceptance Criteria: Phase 10: builder-rules-and-gate"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "builder rules and gate acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/007-software-factory/010-builder-rules-and-gate"
    last_updated_at: "2026-12-31T16:50:04Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Wrote the criteria of this phase"
    next_safe_action: "Meet the open criteria after the build"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "a2d90f15-09ca-4375-8a9e-9159f5c81f81"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 10: builder-rules-and-gate

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** system-skilled-bots/007-software-factory/010-builder-rules-and-gate
**Level:** 3
**Status:** Draft
**Date:** 2026-12-31
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given a repository whose base commit holds its own `sk-code`, When a job is written, Then `skCode.origin` is `repository`, and it is `skilled` for a repository without one | `tests/factory-work-folder.vitest.ts` | Unmet | - | - |
| AC-002 | REQ-002 | Given an answer that ends in `done` and a tree with a gate blocker, When the publish job runs, Then it ends as `quality-failed` and no push and no pull request call is made | `tests/factory-publisher-guard.vitest.ts` | Unmet | - | - |
| AC-003 | REQ-003 | Given a quality config the bot changed to start its own command, When the gate runs, Then the command of the base commit is the one used and no secret is in its environment | `tests/factory-publisher-guard.vitest.ts` | Unmet | - | - |
| AC-004 | REQ-004 | Given an export of the tree, When its file list is read, Then it holds no path that ends in `factory.txt` or `factory.json` and no `assets/recipes/ticket/` | `tests/public-export.vitest.ts` | Unmet | - | - |
| AC-005 | REQ-005 | Given a repository with a `review-core.md` of its own, When a review is proposed, Then its input holds the bytes of that file | `tests/factory-review.vitest.ts` | Unmet | - | - |
| AC-006 | REQ-006 | Given a job with the origin `skilled`, When the pull request text is built, Then one line names the general Skilled rules, and with `repository` the line is absent | `tests/factory-outgoing-text.vitest.ts` | Unmet | - | - |
| AC-007 | REQ-007 | Given an answer with one `[REMEMBER]` line before its result line, When the run ends, Then one `memory-proposal` item waits, the result word is read as before and the next run holds the fact only after a confirm | `tests/factory-feeder.vitest.ts` | Unmet | - | - |
| AC-008 | REQ-008 | Given two facts that wait in the state of the factory, When the status is read, Then one line holds the number 2 and the command with the state root of the factory | `tests/factory-verbs.vitest.ts` | Unmet | - | - |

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

**Closeable:** No

Nothing is built yet, so every criterion is open.
<!-- /ANCHOR:closure -->
