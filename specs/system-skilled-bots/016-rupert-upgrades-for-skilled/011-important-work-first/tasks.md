---
title: "Tasks: Phase 11: important-work-first"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "important work first tasks"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/016-rupert-upgrades-for-skilled/011-important-work-first"
    last_updated_at: "2026-12-30T08:30:00Z"
    last_updated_by: "spec-author"
    recent_action: "Wrote the spec of this phase"
    next_safe_action: "Review the spec before the build"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-011-important-work-first"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 11: important-work-first

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. When `spec.md` declares a Watch Set, a `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at, plus `:<digest12>` copied from the `expected_digest` detail EVIDENCE_STATE_FINGERPRINT prints with `--digests`.

Set `S=.skilled/skills/system-skilled-bots` and `B=$S/backend` before running a Verify command from the repository root.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Confirm the current queue and spend code has no priority support (`$S/backend/lib/request-record.ts`, `$S/backend/lib/request-queue.ts`, `$S/backend/lib/request-drain.ts`, `$S/backend/lib/spend-window.ts`). Verify: `rg -n "priority" $S/backend/lib/request-record.ts $S/backend/lib/request-queue.ts $S/backend/lib/request-drain.ts $S/backend/lib/spend-window.ts` exits 1 with no output. Evidence: read before the build, the four files held no priority.
- [x] T002 Run the baseline queue and spend-window tests (`$S/backend/tests/request-queue.vitest.ts`, `$S/backend/tests/queued-run.vitest.ts`, `$S/backend/tests/spend-window.vitest.ts`). Verify: `cd $B && npx vitest run --no-coverage tests/request-queue.vitest.ts tests/queued-run.vitest.ts tests/spend-window.vitest.ts` prints all tests passed and exits 0. Evidence: the worker ran the baseline on Linux before the first edit.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Add the `RequestPriority` type, the three values `high`, `normal` and `low`, the optional `priority` field on `RequestInput` and `QueuedRequest`, the `RECORD_KEYS` entry and validation in `buildRequest` and `validateRequest` (`$S/backend/lib/request-record.ts`). Omit the key when absent so stored old bytes and the rebuild byte test do not change. Verify: `cd $B && npm run typecheck` exits 0 and `rg -n "priority" $S/backend/lib/request-record.ts` prints the new type, key and validation lines. Evidence: commit 23dd12ee9e7.
- [x] T004 Add `priority` to `ENQUEUE_OPTIONS`, the `enqueue` usage line, `checkEnqueue` and the `enqueueFromCheckout` input (`.skilled/bin/bots.cjs`). The check accepts only `high`, `normal` or `low` and refuses anything else with `--priority takes high, normal or low`, exit 2. Verify: `rg -n "priority" .skilled/bin/bots.cjs` prints the option, usage, check and pass-through lines. Evidence: commit 23dd12ee9e7.
- [x] T005 Add an exported cost guess helper beside `windowSpend` that returns the highest metered or gateway cost of one finished run of the bot inside its current window, using the same floor, window length and clock rules, or null when none exists (`$S/backend/lib/spend-window.ts`). Reuse the existing `windowSpend` for the spent total and do not change its counting. Verify: `cd $B && npm run typecheck` exits 0 and `rg -n "guess|highest" $S/backend/lib/spend-window.ts` prints the new helper. Evidence: `windowSpendAndGuess` gives the sum and the guess in one walk, so no second helper reads the records again.
- [x] T006 Extend the inbox peek with `workflowId`, `priority` and `enqueuedAt` and add an exported stable reorder helper that takes the send-ordered names, a set of eligible bot ids and the clock (`$S/backend/lib/request-queue.ts`). The helper sorts only each eligible bot's own slots, orders `high` then `normal` then `low`, keeps ties in send order, keeps one conversation's waiting requests in mutual send order and treats a `low` request older than `WAIT_AGE_BOUND_MS` as `normal`. Verify: `cd $B && npm run typecheck` exits 0 and `rg -n "orderInbox|priority" $S/backend/lib/request-queue.ts` prints the helper signature and rules. Evidence: commit 23dd12ee9e7.
- [x] T007 In the drain pass, read each waiting bot's definition, select bots with `maxWindowCostUsd` and at least one waiting request with a priority other than normal, call `windowSpend` and the cost guess helper, and apply the reorder helper before the existing `runAll` call (`$S/backend/lib/request-drain.ts`). Keep today's listing when no bot qualifies or a spend read fails. Verify: `cd $B && npm run typecheck` exits 0 and `rg -n "priority|windowSpend|guess" $S/backend/lib/request-drain.ts` prints the selection and reorder call. Evidence: commit 23dd12ee9e7.
- [x] T008 Write `queue-priority.vitest.ts` with cases for REQ-001 to REQ-009: CLI `--priority` accept and refusal, record validation, unchanged order without a non-normal priority or window, short-window reorder, covered-window order, cost guess from past run records and empty-window unknown, old low promotion, conversation order, damaged state fallback and no new state file (`$S/backend/tests/queue-priority.vitest.ts`). Verify: `cd $B && npx vitest run --no-coverage tests/queue-priority.vitest.ts` prints all tests passed and exits 0. Evidence: 10 cases, each fails when its rule is removed.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T009 Run the new tests on macOS (`$S/backend/tests/queue-priority.vitest.ts`). Verify: `uname -s` prints `Darwin` and `cd $B && npx vitest run --no-coverage tests/queue-priority.vitest.ts` prints all tests passed and exits 0. Evidence: the macOS jobs of GitHub run 52941133336.
- [x] T010 Run typecheck and the affected existing suites on macOS (`$S/backend/tests/`). Verify: `cd $B && npm run typecheck && npx vitest run --no-coverage tests/queue-priority.vitest.ts tests/request-record.vitest.ts tests/request-queue.vitest.ts tests/queued-run.vitest.ts tests/definition.vitest.ts tests/spend-window.vitest.ts` prints all tests passed and exits 0. Evidence: the macOS jobs of GitHub run 52941133336.
- [x] T011 Run the same typecheck and affected suites on Linux, on a Linux host or CI runner (`$S/backend/tests/`). Verify: `uname -s` prints `Linux` and `cd $B && npm run typecheck && npx vitest run --no-coverage tests/queue-priority.vitest.ts tests/request-record.vitest.ts tests/request-queue.vitest.ts tests/queued-run.vitest.ts tests/definition.vitest.ts tests/spend-window.vitest.ts` prints all tests passed and exits 0. Evidence: the Linux jobs of GitHub run 52941133336.
- [x] T012 Document `--priority`, the order rule, the 6-hour low promotion and the cost guess in the guide (`$S/USER-GUIDE.md`). Verify: `rg -n "priority" $S/USER-GUIDE.md` prints lines in the enqueue and spend window sections. Evidence: one paragraph beside `bots enqueue`.
- [x] T013 Update the feature catalog for the request field and CLI option and the drain order rule (`$S/feature-catalog/requests/request-queue.md`, `$S/feature-catalog/requests/queue-drain.md`). Verify: `rg -n "priority" $S/feature-catalog/requests/request-queue.md $S/feature-catalog/requests/queue-drain.md` prints at least one line in each file. Evidence: both pages stand under `skilled-bot-execution/feature-catalog/requests/`.
- [x] T014 Add a manual scenario for a bot with a short spend window and its row in the playbook index (`$S/manual-testing-playbook/request-queue/priority-with-short-window.md`, `$S/manual-testing-playbook/manual-testing-playbook.md`). Use the next free BOT number for the new scenario and its row. Verify: `test -f $S/manual-testing-playbook/request-queue/priority-with-short-window.md && rg -n "priority" $S/manual-testing-playbook` prints at least one line and exits 0. Evidence: BOT-370, passed on Linux on 2026-12-31.
- [x] T015 Write the changelog entry in the changelog file of the next version (`$S/changelog/`). Verify: `rg -n "priority" $S/changelog` prints at least one line and exits 0. Evidence: `changelog/v1.22.0.0.md`.
- [x] T016 Validate the changed user guide and playbook docs (`$S/USER-GUIDE.md`, `$S/manual-testing-playbook/request-queue/priority-with-short-window.md`, `$S/manual-testing-playbook/manual-testing-playbook.md`). Verify: `python3 .skilled/skills/sk-doc/scripts/validate_document.py $S/USER-GUIDE.md` exits 0, `python3 .skilled/skills/sk-doc/scripts/validate_document.py --type playbook $S/manual-testing-playbook/manual-testing-playbook.md` exits 0 and `python3 .skilled/skills/sk-doc/scripts/validate_document.py --type playbook_feature $S/manual-testing-playbook/request-queue/priority-with-short-window.md` exits 0. Evidence: all three exit 0 on 2026-12-31.
- [x] T017 Validate the changed feature catalog files (`$S/feature-catalog/requests/request-queue.md`, `$S/feature-catalog/requests/queue-drain.md`). Verify: each `python3 .skilled/skills/sk-doc/scripts/validate_document.py --type feature_catalog <file>` exits 0. Evidence: both exit 0 on 2026-12-31.
- [x] T018 Confirm the build touched only the files in the spec scope (`specs/system-skilled-bots/016-rupert-upgrades-for-skilled/011-important-work-first/spec.md`). Verify: `git status --short` lists only paths from the Files to Change table plus this phase's four spec docs. Evidence: `git show --stat 23dd12ee9e7`. Beside the table it holds the version files, ARCHITECTURE.md, two README files, one waiver and the frozen usage text.
- [x] T019 Update the implementation summary with the built files, test results and completed date (`specs/system-skilled-bots/016-rupert-upgrades-for-skilled/011-important-work-first/implementation-summary.md`). Verify: `rg -n "Completed|PASSED|all tests passed" specs/system-skilled-bots/016-rupert-upgrades-for-skilled/011-important-work-first/implementation-summary.md` prints the completed date and test evidence. Evidence: the summary names the date and the run.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed. Evidence: BOT-370 on Linux
- [x] New and affected tests pass on macOS and Linux and all changed doc validators exit 0. Evidence: GitHub run 52941133336
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Research**: `../001-research-rupert-upgrades-for-skilled/research/research.md` section 8 rank 10
<!-- /ANCHOR:cross-refs -->

---
