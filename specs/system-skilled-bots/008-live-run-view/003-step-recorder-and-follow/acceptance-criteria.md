---
title: "Acceptance Criteria: Phase 3: step-recorder-and-follow"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "step recorder and follow acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/008-live-run-view/003-step-recorder-and-follow"
    last_updated_at: "2026-12-22T14:06:34Z"
    last_updated_by: "claude-code"
    recent_action: "Wrote the evidence of each criterion"
    next_safe_action: "None, the phase is complete"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "32e74bc6-1de8-4ac8-ae97-5e6bc748c039"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 3: step-recorder-and-follow

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** `system-skilled-bots/008-live-run-view/003-step-recorder-and-follow`
**Level:** 2
**Status:** Draft
**Date:** 2026-12-22
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

`V` is `npx --no-install vitest run --no-coverage`. Commands run in `.skilled/skills/system-skilled-bots/runtime`. Test numbers are those of the tables in `tasks.md`.

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given a run of each of the three runtimes, When it ends, Then its run folder holds `events.jsonl` with `run` first, `task` second and `seq` without a hole | `V tests/run-steps.vitest.ts -t sample` prints `3 passed` and test 1 of `V tests/run-steps-runner.vitest.ts` passes. Seen: vitest run of 2026-12-22 (17 files, 528 passed, 3 skipped) lists the three sample tests and runner test 1 as passed | Met | - | - |
| AC-002 | REQ-002 | Given a stored secret in any field and any listed form, When the record is written, Then no record holds it | Tests 5 to 10 of `V tests/run-steps.vitest.ts` pass. Seen: vitest run of 2026-12-22 (17 files, 528 passed, 3 skipped) lists tests 5 to 10 as passed | Met | - | - |
| AC-003 | REQ-003 | Given a recorder that fails or is slow, When the run goes on or gets a stop request, Then the run ends as it would have and in time | Tests 6 and 8 of `V tests/run-steps-runner.vitest.ts` pass. Seen: vitest run of 2026-12-22 (17 files, 528 passed, 3 skipped) lists runner tests 6 and 8 as passed | Met | - | - |
| AC-004 | REQ-004 | Given a Codex run with steps on, When it asks a question or leaves no readable answer, Then it parks or ends as `answer-unreadable` and is never retried | Tests 2 and 4 of `V tests/run-steps-runner.vitest.ts` and `V tests/request-queue.vitest.ts` pass. Seen: vitest run of 2026-12-22 (17 files, 528 passed, 3 skipped) lists runner tests 2 and 4 as passed and `request-queue` without a failure | Met | - | - |
| AC-005 | REQ-005 | Given `live_steps: false` in either file, When a bot runs, Then its command line is the one of today and no `events.jsonl` exists | Test 5 of `V tests/run-steps-runner.vitest.ts` passes. Seen: vitest run of 2026-12-22 (17 files, 528 passed, 3 skipped) lists runner test 5 as passed | Met | - | - |
| AC-006 | REQ-006 | Given a run folder with steps, When `bots show <bot> --follow` or `--follow --jsonl` runs, Then output and exit code are those of `plan.md` section 3 | `V tests/run-follow.vitest.ts tests/cli-follow.vitest.ts` prints `Tests  15 passed (15)`. Seen: vitest run of 2026-12-22 (17 files, 528 passed, 3 skipped) lists 10 follow and 11 command tests as passed, 21 where the plan counted 15 because reviews and later tasks added tests | Met | - | - |
| AC-007 | REQ-007 | Given a process inside a bot run, When it calls `bots show <bot> --follow`, Then stdout is empty, stderr says `child-read-refused` and the exit code is 2 | The child refusal test of `V tests/cli-follow.vitest.ts` passes. Seen: vitest run of 2026-12-22 (17 files, 528 passed, 3 skipped) lists `refuses inside a bot run with nothing on stdout` as passed | Met | - | - |
| AC-008 | REQ-008 | Given a completed, parked, refused, stopped or failed run, When its record is written, Then `end` is the last record and no tool is left `running` | Tests 1, 2, 3, 4 and 6 of `V tests/run-steps-runner.vitest.ts` and the `endSteps` test of `V tests/run-steps-recorder.vitest.ts` pass. Seen: vitest run of 2026-12-22 (17 files, 528 passed, 3 skipped) lists runner tests 1, 2, 3, 4 and 6 and `ends a file once, makes none and writes through no link` as passed | Met | - | - |
| AC-009 | REQ-009 | Given a 40 MB line or a file of 8 MB, When the recorder reads it, Then the limits hold and the next step is still recorded | Tests 11 and 12 of `V tests/run-steps.vitest.ts` and the 40 MB test of `V tests/run-steps-recorder.vitest.ts` pass. Seen: vitest run of 2026-12-22 (17 files, 528 passed, 3 skipped) lists `cuts by size`, `a line that is too long` and the 40 MB test as passed | Met | - | - |
| AC-010 | REQ-010 | Given Codex JSON output, When it holds warnings, a hostile web result or token counts, Then the judge, the scan and the cost treat them as the requirement says | `V tests/runner-hardening.vitest.ts tests/tool-result-scan.vitest.ts -t "^live steps "` prints `3 passed` and test 9 of `run-steps-runner` passes. Seen: vitest run of 2026-12-22 (17 files, 528 passed, 3 skipped) lists the `live steps` tests of both files as passed, 4 where the plan counted 3, and runner test 9 | Met | - | - |
| AC-011 | REQ-011 | Given a Codex run record without `outputFormat`, When `bots runs show` reads it, Then it prints the same answer as today | Test 10 of `V tests/run-steps-runner.vitest.ts` passes. Seen: vitest run of 2026-12-22 (17 files, 528 passed, 3 skipped) lists runner test 10 as passed | Met | - | - |
| AC-012 | REQ-012 | Given a word that stands only in a tool result, When the run is delivered and the next run starts, Then the word is in no message and no prompt | Test 7 of `V tests/run-steps-runner.vitest.ts` passes. Seen: vitest run of 2026-12-22 (17 files, 528 passed, 3 skipped) lists runner test 7 as passed | Met | - | - |
| AC-014 | REQ-014 | Given an environment secret with a double quote, When a child prints it inside JSON, Then no file of the run folder holds it after the run | `V tests/secrets.vitest.ts -t 'JSON escapes it'` prints `1 passed`. Seen: vitest run of 2026-12-22 (17 files, 528 passed, 3 skipped) lists `redacts an environment value as JSON escapes it` as passed | Met | - | - |
| AC-015 | REQ-015 | Given a stored value of several lines, When a text holds one long line of it or the value with CRLF line ends, Then `findSecretLiteral` names the value, and a text with only its armor line passes | `V tests/dispatch.vitest.ts -t 'several lines'` prints `Tests  2 passed`. Seen: vitest run of 2026-12-22 (17 files, 528 passed, 3 skipped) lists both tests of the criterion as passed, next to two later dotenv tests | Met | - | - |
| AC-013 | REQ-013 | Given the three real runtimes, When the lead runs each once, Then each prints `run exit 5`, an `end` record and its counts | The output of T055, T056 and T057, copied into `implementation-summary.md`. Seen: the lead recorded the three runs in tasks T055 to T057 and in the Paid Runs table of `implementation-summary.md`, each with exit 5, `end` and counts. The run folders were not read again | Met | - | - |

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

Every row is met. The last gate of 2026-12-23, on the tree with main merged in, had the type check at exit 0 and the runtime suite at 6,015 passed, 10 skipped and 0 failed.
<!-- /ANCHOR:closure -->
