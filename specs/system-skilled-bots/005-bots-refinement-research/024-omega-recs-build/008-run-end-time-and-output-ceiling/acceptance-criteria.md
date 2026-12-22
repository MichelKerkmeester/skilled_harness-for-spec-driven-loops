---
title: "Acceptance Criteria: Phase 8: run-end-time-and-output-ceiling"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "run end time and output ceiling acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/008-run-end-time-and-output-ceiling"
    last_updated_at: "2026-12-21T22:45:00Z"
    last_updated_by: "open-ends-closeout"
    recent_action: "Closed the phase on the whole-suite runs of 2026-12-21"
    next_safe_action: "None, the phase is complete"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-008-run-end-time-and-output-ceiling"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 8: run-end-time-and-output-ceiling

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 008-run-end-time-and-output-ceiling
**Level:** 2
**Status:** Complete
**Date:** 2026-12-13
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one. `$R` is `.skilled/skills/system-skilled-bots/runtime` and `$S` is `.skilled/skills/system-skilled-bots`. Every named case must fail on the code before the change, and its failure is recorded in `goal.md` section 4.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given `endsAt` `2026-12-13T10:30:00.000Z` and 30 minutes, When `buildBotPrompt` runs, Then exactly one line starts with `RUN_END_PREFIX` and holds that time, `30 minutes`, `date -u` and `[NEEDS-DECISION]`, and without `endsAt` the prompt equals today's | `(cd $R && npx vitest run --no-coverage tests/dispatch.vitest.ts -t 'run end line')` prints 0 failed. Observed on the final tree: `Tests 2 passed, 42 skipped (44)`, exit 0. Fails before the change: `RUN_END_PREFIX` and `runEndLine` do not exist | Met | - |
| AC-002 | REQ-002 | Given a manual run of a fixture bot with the stub child, When it dispatches, Then the prompt in the stub receipt holds one end line whose time is at or after the time before `runBot` plus the bound, and at or before the side file's child deadline minus `DISPATCH_KILL_GRACE_MS` | `(cd $R && npx vitest run --no-coverage tests/runner.vitest.ts -t 'run end line')` prints 0 failed. Observed on the final tree: `Tests 1 passed, 93 skipped (94)`, exit 0. Fails before the change: the prompt has no end line | Met | - |
| AC-003 | REQ-003 | Given a parked prompt with an old end line, and another with none, When each is resumed, Then the child's prompt holds exactly one end line with the new time | `(cd $R && npx vitest run --no-coverage tests/resume.vitest.ts -t 'run end line')` prints 0 failed. Observed on the final tree: `Tests 1 passed, 6 skipped (7)`, exit 0. Fails before the change: the resumed prompt has no current end line | Met | - |
| AC-004 | REQ-004 | Given BOT.md files with `max_output_mib` absent, 1, 1024, 0, 1025, 1.5 and `"big"`, and one with 8 on `cli-pi`, When each is parsed, Then absent reads null, 1 and 1024 are kept, the next four are refused `max_output_mib-invalid` and the `cli-pi` one `max_output_mib-unsupported` | `(cd $R && npx vitest run --no-coverage tests/definition.vitest.ts -t 'max_output_mib')` prints 0 failed. Observed on the final tree: `Tests 3 passed, 51 skipped (54)`, exit 0. Fails before the change: the key is refused as unknown | Met | - |
| AC-005 | REQ-005 | Given `max_output_mib: 1` and a fake child that writes 2 MiB holding a marker and then sleeps, When the run goes, Then it ends failed with reason `output-capped`, class `budget`, a detail naming bytes and the 1 MiB ceiling, no answer, and a run record that does not contain the marker | `(cd $R && npx vitest run --no-coverage tests/run-control.vitest.ts -t 'output ceiling')` prints 0 failed. Observed on the final tree: `Tests 5 passed, 7 skipped (12)`, exit 0, the two closure cases in the same block included. Fails before the change: the run is not ended until its bound | Met | - |
| AC-006 | REQ-006 | Given a queued request whose run returns `output-capped`, When the drain routes it, Then it is quarantined under `output-capped` at once, and the routing table and `FAILED_RUN_REASONS` both hold the reason | `(cd $R && npx vitest run --no-coverage tests/request-queue.vitest.ts tests/run-control.vitest.ts -t 'output-capped')` prints 0 failed. Observed on the final tree: `Tests 1 passed, 73 skipped (74)`, exit 0. Fails before the change: the reason routes to retry | Met | - |
| AC-007 | REQ-007 | Given a fake child that writes 2 MiB and exits 0, a bot with no `max_output_mib` and a bot with `max_output_mib: 4`, When each runs, Then neither is ended `output-capped` and both complete as they do today | `(cd $R && npx vitest run --no-coverage tests/run-control.vitest.ts -t 'no ceiling')` prints 0 failed. Observed on the final tree: `Tests 1 passed, 11 skipped (12)`, exit 0. Fails before the change: the bot with `max_output_mib: 4` is refused as an unknown key | Met | - |
| AC-008 | REQ-008 | Given the docs, When they are searched, Then the template, the definition reference and the user guide each name `max_output_mib`, and the reference names `output-capped` and the end line | `rg -c 'max_output_mib' $S/assets/bot-template.txt $S/skilled-bot-creation/references/bot-definition.md $S/USER-GUIDE.md` prints at least 1 per file, and `rg -n 'output-capped' $S/skilled-bot-creation/references/bot-definition.md` prints a line. Observed on the final tree: the three counts read 1, 1 and 3, and the reference prints its `output-capped` sentence. Fails before the change: both searches print nothing | Met | - |

### Status values

| Value | Meaning |
|-------|---------|
| `Met` | Verified. The Verification cell names evidence that was actually observed. |
| `Pending` | Not built yet. Counts as unmet and blocks closure. |
| `Unmet` | Not yet satisfied. Blocks closure. |
| `Waived` | Deliberately not pursued. Requires an ADR in the Waiver cell. |
| `Superseded` | Replaced by a different criterion or decision. Requires an ADR in the Waiver cell. |

### Waiver cell

Write `-` when the row is `Met`, `Pending` or `Unmet`. Write `ADR-NNN` when the row is
`Waived` or `Superseded`, naming a decision record that exists in
`decision-record.md`. A waiver naming an ADR that is not there fails validation:
the point of a waiver is that someone recorded the reasoning, so an unbacked
waiver is treated as an unmet criterion rather than as a pass.
<!-- /ANCHOR:criteria -->

---

<!-- ANCHOR:closure -->
## 3. CLOSURE STATEMENT

**Closeable:** Yes

Every row is Met, each measured on the final tree in this worktree. The completion command printed `Test Files 6 passed (6)` and `Tests 273 passed (273)` with exit 0, and `npm --prefix .skilled/skills/system-skilled-bots/runtime run typecheck` exited 0 on the same tree. The whole bots suite passed on 2026-12-21, on `82630f56658` plus the open-ends closeout edits: 3,558 passed, 10 skipped, 0 failed, typecheck exit 0.
<!-- /ANCHOR:closure -->
