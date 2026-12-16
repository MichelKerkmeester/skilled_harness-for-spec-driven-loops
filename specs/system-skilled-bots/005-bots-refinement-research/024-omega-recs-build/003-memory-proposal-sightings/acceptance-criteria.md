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
    last_updated_at: "2026-12-13T12:52:00Z"
    last_updated_by: "phase-3-verification"
    recent_action: "Met all eight rows with the command and count each printed"
    next_safe_action: "Conductor commits the phase and closes it"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-003-memory-proposal-sightings"
      parent_session_id: null
    completion_pct: 100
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
**Status:** Implemented
**Date:** 2026-12-13
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

`R` is `.skilled/skills/system-skilled-bots/runtime`, `L` is `$R/lib`, `T` is `$R/tests` and `S` is `.skilled/skills/system-skilled-bots`, as in `tasks.md`. Every case uses the codex stub and a throwaway state root.

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given the codex stub and bot `manual-ok`, When three manual runs each print `[REMEMBER] user Prefers ISO dates.` with varied spacing, Then one item exists, keyed by the first run, with `sightings` 2 after the second run and 3 after the third, `lastSightingRunId` the latest run and `lastSightingSource` `manual` | New case `memory proposal: a repeated fact raises the count on the open item and stores nothing` in `runner.vitest.ts`, run through `npx vitest run --no-coverage tests/runner.vitest.ts -t 'memory proposal'`. It failed on the start commit because the item carried no `sightings`. Observed: three stub runs left one item keyed by the first run, its count 2 after the second and 3 after the third, and the last count named the third run and `manual`. Gate run: `Tests 258 passed (258)`, 0 failed, exit 0. Evidence: `.skilled/skills/system-skilled-bots/runtime/tests/runner.vitest.ts:1584`. | Met | - |
| AC-002 | REQ-002 | Given an item seen three times, When the runs end, Then no memory file holds the fact, `answer` is null, `options` are `confirm` and `reject` and the question is unchanged, and When the operator confirms, Then one entry lands with source `bot:manual-ok (run <first run id>)` | That same runner case asserts the bot memory file is absent and the shared file holds no such entry, and the new case `confirm on a counted proposal writes one entry naming the first run` in `$T/answer.vitest.ts` confirms it; the second failed on the start commit as `unknown-key`. Observed: no file held the fact before the confirm, the counted item kept its question, its two options and a null answer, and the confirm wrote one entry reading `bot:manual-ok (run <first run id>)`. Gate run: `Tests 258 passed (258)`, 0 failed, exit 0. Evidence: `.skilled/skills/system-skilled-bots/runtime/tests/runner.vitest.ts:1584`, `.skilled/skills/system-skilled-bots/runtime/tests/answer.vitest.ts:929`. | Met | - |
| AC-003 | REQ-003 | Given an open item, When an answer is written between the check and the count, Then the stored answer is unchanged and no count is added, and Given the item lock held by another holder, When a repeat run ends, Then no count, no second item, the run completes and the event names `item-busy` | New cases `skips the count while another answer holds the item lock` and `skips the count on an item answered before it, leaving the stored answer untouched` in `$T/needs-you.vitest.ts`, plus the runner case `memory proposal: a locked item skips the count and the run still completes`; each failed on the start commit because the helper and the `item-busy` reason did not exist. Observed: the held lock and the answered item each left the stored answer and the count as they were, raised no second item, and the run event named `item-busy` as its reason word beside the item id. Gate run: `Tests 258 passed (258)`, 0 failed, exit 0. Evidence: `.skilled/skills/system-skilled-bots/runtime/tests/needs-you.vitest.ts:476`, `.skilled/skills/system-skilled-bots/runtime/tests/needs-you.vitest.ts:491`, `.skilled/skills/system-skilled-bots/runtime/tests/runner.vitest.ts:1630`. | Met | - |
| AC-004 | REQ-004 | Given the proposal fixture, When it carries none or all three fields, Then it validates, and When a field sits on another kind, is alone, holds `sightings` 1 or 2.5, a run id `../x`, or a source `Manual` or 65 characters long, Then `item-field-invalid` names that field | New case `carries the count only on a memory proposal, all three fields together and each one checked` in the `memory proposal sightings` block of `$T/needs-you.vitest.ts`; it failed on the start commit because the valid trio was refused `unknown-key`. Observed: the absent trio, the all-three case, each single field, each wrong kind and every out-of-shape count, run id and source were each refused by the field they name. Gate run: `Tests 258 passed (258)`, 0 failed, exit 0. Evidence: `.skilled/skills/system-skilled-bots/runtime/tests/needs-you.vitest.ts:421`. | Met | - |
| AC-005 | REQ-005 | Given a counted item carrying `sightings` 3, `lastSightingRunId` `run-second` and `lastSightingSource` `schedule`, and an uncounted item, When `bots inbox --json` and `bots inbox` run, Then only the counted row holds the three keys, its key set is the uncounted row's keys plus exactly those three, the text prints `proposed 3 times, last by run run-second from schedule` under its question, and the frozen payload shape is unchanged | New case `prints the count of a repeated proposal and none of its keys on an item that has no count` in `$T/cli-run.vitest.ts`, which failed on the start commit because no row held `sightings`, and `$T/payload-contract.vitest.ts` in the same run. Observed: only the counted row held the three keys and its key set was exactly the uncounted row's plus those three, the text printed `proposed 3 times, last by run run-second from schedule` under its question, the uncounted row added no key and the frozen payload shape held. Gate run: `Tests 258 passed (258)`, 0 failed, exit 0. Evidence: `.skilled/skills/system-skilled-bots/runtime/tests/cli-run.vitest.ts:518`, `.skilled/skills/system-skilled-bots/runtime/tests/payload-contract.vitest.ts`. | Met | - |
| AC-006 | REQ-006 | Given a repeat run, When its observability stream is read, Then the `memory-proposal` `skipped` row holds `reason: fact-proposed`, the item id as `detail` and the new count as `count` (2 on the second run, 3 on the third), the locked run holds `item-busy` as its `reason` beside that same `detail` and no `count` at all, and the fact text appears nowhere in the stream | The runner cases `memory proposal: a repeated fact raises the count on the open item and stores nothing` and `memory proposal: a locked item skips the count and the run still completes` assert `"detail":"<first run id>"` with `"count":2` and `"count":3` on the counted runs, `"reason":"item-busy"` with no `"count":` on the locked one, and that no stream holds `ISO dates`. Every field is a key the shared sink keeps as it stands, so no file outside this skill changes: `git status --short` lists no `system-deep-loop` path. Gate run: `Tests 258 passed (258)`, 0 failed, exit 0. Evidence: `.skilled/skills/system-skilled-bots/runtime/tests/runner.vitest.ts:1622`, `.skilled/skills/system-skilled-bots/runtime/tests/runner.vitest.ts:1644`. | Met | - |
| AC-007 | REQ-007 | Given an item whose `lastSightingRunId` is run B, When `recordProposalSighting` runs again for run B, Then `sightings` is unchanged and the result names `already-counted` | New case `counts a repeat on the open item once per run and moves nothing else` in `$T/needs-you.vitest.ts`, which failed on the start commit because the export did not exist. Observed: the second call for the same run returned `already-counted`, the count stayed 3 and nothing else on the item moved. Gate run: `Tests 258 passed (258)`, 0 failed, exit 0. Evidence: `.skilled/skills/system-skilled-bots/runtime/tests/needs-you.vitest.ts:461`. | Met | - |
| AC-008 | REQ-008 | Given the docs, When they are searched, Then the user guide names the count line and the operator-only confirm, and the lib README names the fields and the lock | `rg -n 'proposed <n> times' $S/USER-GUIDE.md` and `rg -n 'sightings' $L/README.md` each print a line; both printed nothing before the change. Observed: the guide names the count line and the operator-only confirm at line 2345, and the lib README names the three fields and the lock at line 70. Evidence: `.skilled/skills/system-skilled-bots/USER-GUIDE.md:2345`, `.skilled/skills/system-skilled-bots/runtime/lib/README.md:70`. | Met | - |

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

**Closeable:** Yes

Every row is `Met` with the command it ran and the count it printed. The eight criteria were met in this phase's own worktree against the codex stub and a throwaway state root, and the gate command printed `Tests 258 passed (258)`, 0 failed, exit 0. The repeat run's event rides keys the shared observability sink already keeps, so no file of another skill changed.
<!-- /ANCHOR:closure -->
