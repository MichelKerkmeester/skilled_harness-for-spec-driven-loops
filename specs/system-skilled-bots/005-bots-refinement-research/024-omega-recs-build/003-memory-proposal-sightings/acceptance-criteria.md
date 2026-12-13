---
title: "Acceptance Criteria: Phase 3: memory-proposal-sightings"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "memory proposal sightings acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/003-memory-proposal-sightings"
    last_updated_at: "2026-12-13T08:27:21Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Build the phase in its own worktree, then meet each criterion"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-003-memory-proposal-sightings"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 3: memory-proposal-sightings

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 003-memory-proposal-sightings
**Level:** 2
**Status:** Draft
**Date:** 2026-12-13
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

`R` is `.skilled/skills/system-skilled-bots/runtime`, `L` is `$R/lib`, `T` is `$R/tests` and `S` is `.skilled/skills/system-skilled-bots`, as in `tasks.md`. Every case uses the codex stub and a throwaway state root.

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given the codex stub and bot `manual-ok`, When three manual runs each print `[REMEMBER] user Prefers ISO dates.` with varied spacing, Then one item exists, keyed by the first run, with `sightings` 2 after the second run and 3 after the third, `lastSightingRunId` the latest run and `lastSightingSource` `manual` | New case `memory proposal: a repeated fact counts a sighting on the open item` in `$T/runner.vitest.ts`. It fails before the change because the item carries no `sightings`. After: `(cd $R && npx vitest run tests/runner.vitest.ts -t 'counts a sighting')` prints 0 failed | Pending | - |
| AC-002 | REQ-002 | Given an item seen three times, When the runs end, Then no memory file holds the fact, `answer` is null, `options` are `confirm` and `reject` and the question is unchanged, and When the operator confirms, Then one entry lands with source `bot:manual-ok (run <first run id>)` | New runner case `memory proposal: sightings never promote the fact`, which also asserts `sightings` 3 so it fails before the change, and new case `confirm on a counted memory proposal names the first run` in `$T/answer.vitest.ts`, which fails before because the counted item is refused as `unknown-key`. After: both print 0 failed | Pending | - |
| AC-003 | REQ-003 | Given an open item, When an answer is written between the check and the count, Then the stored answer is unchanged and no count is added, and Given the item lock held by another holder, When a repeat run ends, Then no count, no second item, the run completes and the event names `item-busy` | New cases `recordProposalSighting keeps an answer given first` and `recordProposalSighting skips a held lock` in `$T/needs-you.vitest.ts`, and the runner case `memory proposal: a held item lock skips the count`. Each fails before the change because the helper and the `item-busy` reason do not exist. After: each prints 0 failed | Pending | - |
| AC-004 | REQ-004 | Given the proposal fixture, When it carries none or all three fields, Then it validates, and When a field sits on another kind, is alone, holds `sightings` 1 or 2.5, a run id `../x`, or a source `Manual` or 65 characters long, Then `item-field-invalid` names that field | New case `sighting fields` in the `memory proposal item` block of `$T/needs-you.vitest.ts`. It fails before the change because the valid trio is refused `unknown-key`. After: it prints 0 failed | Pending | - |
| AC-005 | REQ-005 | Given one counted and one uncounted item, When `bots inbox --json` and `bots inbox` run, Then only the counted row holds the three keys and the text prints `proposed 2 times, last by run <run-id> from manual` under its question, and the frozen payload shape is unchanged | New case `bots inbox prints the sighting count of a repeated memory proposal` in `$T/cli-run.vitest.ts`, which fails before the change because no row holds `sightings`. After: it and `(cd $R && npx vitest run tests/payload-contract.vitest.ts)` print 0 failed | Pending | - |
| AC-006 | REQ-006 | Given a repeat run, When its observability stream is read, Then the `memory-proposal` `skipped` row holds `reason: fact-proposed`, the item id and `sightings: 2`, and the fact text appears nowhere in the stream | The runner case from AC-001 asserts `"itemId":"<first run id>"` and `"sightings":2` in the stream, which fails before the change, and asserts the stream does not contain `ISO dates` | Pending | - |
| AC-007 | REQ-007 | Given an item whose `lastSightingRunId` is run B, When `recordProposalSighting` runs again for run B, Then `sightings` is unchanged and the result names `already-counted` | New case `recordProposalSighting counts one run once` in `$T/needs-you.vitest.ts`, which fails before the change because the export does not exist. After: it prints 0 failed | Pending | - |
| AC-008 | REQ-008 | Given the docs, When they are searched, Then the user guide names the count line and the operator-only confirm, and the lib README names the fields and the lock | `rg -n 'proposed <n> times' $S/USER-GUIDE.md` and `rg -n 'sightings' $L/README.md` each print at least one line. Both print nothing before the change | Pending | - |

### Status values

| Value | Meaning |
|-------|---------|
| `Met` | Verified. The Verification cell names evidence that was actually observed. |
| `Pending` | Planned and not yet built. Blocks closure, like `Unmet`. |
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

Every row is Pending until the phase is built in its own worktree and each criterion's command prints the stated result there.
<!-- /ANCHOR:closure -->
