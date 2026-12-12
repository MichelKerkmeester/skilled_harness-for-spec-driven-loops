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
    last_updated_at: "2026-12-12T23:10:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Built the phase and recorded the evidence"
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

Four silent paths in the run core now end visibly. The drain quarantines a run that ended on `maxDurationReached`, and quarantines a `timeout` unless the bot sets `retry_timeout: true`. A standing grant no longer answers in a queued run whose request tripped a `high` injection rule, so the operator is asked. A remember line raises no review item when the bot's memory is full or the fact is already stored or already waiting. A manual run over a drifted definition prints the changed files on stderr and writes an `approval-renewed-over-drift` observation, then approves as before.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts` | Modified | `routeOutcome` takes route options; budget and timeout rows; the drain reads the opt-in for a timed-out run only |
| `.skilled/skills/system-skilled-bots/runtime/lib/definition.ts` | Modified | `retry_timeout` key, default false, `retry_timeout-invalid` refusal |
| `.skilled/skills/system-skilled-bots/assets/bot-template.txt` | Modified | Documents `retry_timeout`, commented out |
| `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts` | Modified | Grant guard on high warnings; `memoryProposalBlock`; drift observation and `onApprovalOverDrift` |
| `.skilled/skills/system-skilled-bots/runtime/lib/approval.ts` | Modified | `driftedFiles`, sharing one list with `checkApproval` |
| `.skilled/bin/bots.cjs` | Modified | `bots run` prints the drift notice on stderr |
| `runtime/tests/request-queue.vitest.ts` | Modified | 25-row routeOutcome table, source-scan guard, drain opt-in test |
| `runtime/tests/definition.vitest.ts` | Modified | Key parse, refusal and template cases |
| `runtime/tests/runner.vitest.ts` | Modified | Injection and memory proposal cases |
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
| The grant guard reads only the queued request's warnings | The spec names the run's request; a resume request carries none of its own (see Known Limitations) |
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
| Final full run from the final state | 0 failed, 2036 passed (2036), 107 files, exit 0; delta +36 tests |
| `npm run typecheck` | exit 0, before and after |
| `node --check .skilled/bin/bots.cjs` | exit 0 |
| `-t routeOutcome` / `-t injection` / `-t 'memory proposal'` / `-t drift` | 28, 2, 2 and 3 passed, 0 failed |
| `node bot-check.cjs .` | exit 2 on `definitions-missing` before and after: this repository has no `bots/` folder |
| `bot-check.cjs` on the template with `retry_timeout: true` | exit 0, 0 FAIL |

<!-- /ANCHOR:verification -->
---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Resumed runs** - a resume of a run whose request was flagged high can still be answered by a standing grant, since the resume request carries no warnings. Closing it means reading the parked run's record.
2. **`action-kind-invalid` still retries** - it repeats on every attempt like `decision-marker-empty`; the table pins today's route so a later phase can change it in one row.
3. **Room is checked against the file alone** - open proposals that would fill the file together are not counted.
4. **Seams for the merge** - `routeOutcome` now takes a second options argument, the table in `request-queue.vitest.ts` is the place the stuck-loop judge adds rows, and `RunBotInput` gains `onApprovalOverDrift`. `skilled-bot-creation/references/bot-definition.md` lists every field and does not yet name `retry_timeout`; that doc is outside this phase's files.
5. **Likely conflicts** - `runner.ts` (grant block, remember block, manual-run approval), `request-drain.ts` near `NO_RETRY_FAILURES`, `definition.ts` key list, and the `bots run` block of `bots.cjs`.

<!-- /ANCHOR:limitations -->
