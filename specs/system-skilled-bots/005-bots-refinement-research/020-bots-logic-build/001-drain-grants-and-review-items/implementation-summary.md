---
title: "Implementation Summary: Phase 1: drain-grants-and-review-items"
description: "A spent budget and an unopted timeout are quarantined, a high injection warning removes the standing grant, a full memory or a repeated fact raises no proposal, and a manual run over drift says which files it approves."
trigger_phrases:
  - "drain grants and review items summary"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/001-drain-grants-and-review-items"
    last_updated_at: "2026-12-13T00:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Fixed the review findings and reran the gates"
    next_safe_action: "Review and merge the phase"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-020-001"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Implementation Summary

<!-- SPECKIT_LEVEL: 1 -->
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.2 -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 001-drain-grants-and-review-items |
| **Completed** | 2026-12-12 |
| **Level** | 1 |

<!-- /ANCHOR:metadata -->
---

<!-- ANCHOR:what-built -->
## What Was Built

Four silent paths in the run core now end visibly. The drain quarantines a run that ended on `maxDurationReached`, and quarantines a `timeout` unless the bot sets `retry_timeout: true`. A standing grant no longer answers when outside text a run was given tripped a `high` injection rule, so the operator is asked. A queued run joins the scan of the prompt it is given (a chat run's whole transcript included) to the request's stored warnings and records them, and a resume carries the parked run's recorded warnings on in its own record. A remember line raises no review item when the bot's memory is full or the fact is already stored or already waiting. A manual run over a drifted definition prints the changed files on stderr and writes an `approval-renewed-over-drift` observation, then approves as before.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts` | Modified | `routeOutcome` takes route options; budget and timeout rows; the drain reads the opt-in for a timed-out run only |
| `.skilled/skills/system-skilled-bots/runtime/lib/definition.ts` | Modified | `retry_timeout` key, default false, `retry_timeout-invalid` refusal |
| `.skilled/skills/system-skilled-bots/assets/bot-template.txt` | Modified | Documents `retry_timeout`, commented out |
| `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts` | Modified | `FAILED_RUN_REASONS`; grant guard over the given text; warnings carried into a resume; a budget equal to the timeout counts as the budget; `memoryProposalBlock` under the run's actor; drift read apart from the approval write, notice after it |
| `.skilled/skills/system-skilled-bots/runtime/lib/run-record.ts` | Modified | `memory-proposal-full` in `POST_RUN_CAUSES` |
| `.skilled/skills/system-skilled-bots/feature-catalog/requests/queue-drain.md` | Modified | Six no-retry reasons, the timeout opt-in |
| `.skilled/skills/system-skilled-bots/skilled-bot-creation/references/bot-definition.md` | Modified | Names `retry_timeout` and its refusal |
| `.skilled/skills/system-skilled-bots/runtime/lib/approval.ts` | Modified | `driftedFiles`, sharing one list with `checkApproval` |
| `.skilled/bin/bots.cjs` | Modified | `bots run` prints the drift notice on stderr |
| `runtime/tests/request-queue.vitest.ts` | Modified | 30-row routeOutcome table, the list check and the producer scan, drain opt-in test |
| `runtime/tests/definition.vitest.ts` | Modified | Key parse, refusal and template cases |
| `runtime/tests/runner.vitest.ts` | Modified | Injection cases (queued, resume, chat), memory proposal cases (full, duplicate, actor), the even-bound budget case |
| `runtime/tests/approval.vitest.ts`, `runtime/tests/cli-run.vitest.ts` | Modified | Drift cases |

`memory.ts` was not changed: the runner reuses `checkMemoryAppend`, the same check confirm runs. No screen file changed, so no screenshot was retaken.

<!-- /ANCHOR:what-built -->
---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Test-first in the build worktree. The routeOutcome table failed on the three budget rows before the drain changed. The injection and memory cases each failed with their guard switched off and passed with it on.
<!-- /ANCHOR:how-delivered -->
---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Rationale |
|----------|-----------|
| A queued run scans the prompt it is given and records the result; a resume reads the recorded warnings and never rescans the parked prompt | The parked prompt holds the bot's approved body, so rescanning it made a clean resume of a bot whose body trips a rule ask every time. The outside text is scanned once, where it enters, and the record carries it down the chain. Scanning only adds asks, so the scan stays audit-only |
| One exported `FAILED_RUN_REASONS` list | The routing table is checked against it, and the producers (failure objects in dispatch and the runner, plus the executor-audit unions) are checked against it, so a new reason fails a test |
| The room check drafts under the run's resolved actor | Confirm writes the answering operator, resolved the same way; a different answerer with a longer name can still be refused at confirm |
| Only a full memory adds a post-run cause | The operator has to free a line; a repeated fact is routine, so it gets an observation and no cause |
| Duplicates compare case-insensitively after whitespace collapse, in the shared file and the bot's own | Both files reach the bot's prompt, so a fact in either is already known |
| Drifted files go in the observation's `detail` | The observability sink keeps only allow-listed keys, so a `files` key would be dropped |
| The drain reads the definition only for a timed-out run | It is the one route the key changes |

<!-- /ANCHOR:decisions -->
---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Baseline `npx vitest run --no-coverage` on `0b276ed2397` | 3 failed, 1997 passed (2000), exit 1: load timeouts in drain-lanes, queue-property and race |
| First full run after the change | 3 failed, 2033 passed (2036): load timeouts in queue-property, race and runner `remember`; those three files rerun alone passed 86 of 86 |
| Full run before the review fixes | 0 failed, 2036 passed (2036), 107 files, exit 0; delta +36 tests |
| Affected files after the review fixes | 9 files, 289 passed (289) |
| Full run after the review fixes | 2 failed, 2045 passed (2047): `queue-property` and `race`, both `Test timed out in 120000ms`; rerun alone, both timed out again. Both failed the same way in the baseline before any change, and neither drives a timeout or a grant; delta +47 tests over the baseline |
| `npm run typecheck` | exit 0, before and after |
| `node --check .skilled/bin/bots.cjs` | exit 0 |
| `-t routeOutcome` / `-t injection` / `-t 'memory proposal'` / `-t drift` | 34, 5, 3 and 4 passed, 0 failed; the clean-resume body case failed with the parked-prompt rescan |
| `node bot-check.cjs .` | exit 2 on `definitions-missing` before and after: this repository has no `bots/` folder |
| `bot-check.cjs` on the template with `retry_timeout: true` | exit 0, 0 FAIL |

<!-- /ANCHOR:verification -->
---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Room against another answerer** - the room check drafts under the run's actor; an operator with a longer name who answers instead can still meet a full file at confirm.
2. **`action-kind-invalid` still retries** - it repeats on every attempt like `decision-marker-empty`; the table pins today's route so a later phase can change it in one row.
3. **Room is checked against the file alone** - open proposals that would fill the file together are not counted.
4. **Seams for the merge** - `routeOutcome` takes a second options argument, `FAILED_RUN_REASONS` is the list a new failure reason joins, the table in `request-queue.vitest.ts` is where the stuck-loop judge adds rows, and `RunBotInput` gains `onApprovalOverDrift`.
5. **Likely conflicts** - `runner.ts` (the outcome types, resume item block, grant block, budget bound, remember block, manual-run approval), `request-drain.ts` near `NO_RETRY_FAILURES`, `definition.ts` key list, `run-record.ts` `POST_RUN_CAUSES`, the two docs, and the `bots run` block of `bots.cjs`.

<!-- /ANCHOR:limitations -->
