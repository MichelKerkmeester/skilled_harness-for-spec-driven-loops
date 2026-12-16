---
title: "Implementation Summary"
description: "What the sightings phase built, the gates it passed and what it leaves open."
trigger_phrases:
  - "memory proposal sightings implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/003-memory-proposal-sightings"
    last_updated_at: "2026-12-16T06:02:10Z"
    last_updated_by: "generate-context"
    recent_action: "Merged 003 into 679 after a clean fix round"
    next_safe_action: "Resolve the merge-003 verify cap with the operator"
    packet_purpose: "Purpose: A repeated proposal of the same fact raises a count on the existing open item and names the last run and its source, so the operator weighs repeats when deciding, while confirming the fact stays the operator's act alone."
    blockers:
      - "merge-003 verify exceeds 120 s loop cap"
    key_files:
      - "specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/003-memory-proposal-sightings/review/review.md"
      - "specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/loop.md"
      - "specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/decision-record.md"
      - ".skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts"
      - ".skilled/skills/system-skilled-bots/runtime/tests/command-assets.vitest.ts"
    session_dedup:
      fingerprint: "sha256:86b7db694b317653122038918be3cca81241e2e472ff4cdbd412403c4679a2af"
      session_id: "phase-3-memory-proposal-sightings"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "649c5e9f-93ba-4068-ab77-d6f8ccdf1db4"
      workspace: "/Users/michelkerkmeester/worktrees/public/679-bots-claude-code-dark-match"
      savedAt: "2026-12-16T06:02:10Z"
      locatorKind: "transcript_path"
      version: 1
    completion_pct: 40
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 003-memory-proposal-sightings |
| **Completed** | 2026-12-13 |
| **Level** | 2 |
| **Status** | Implemented |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

`bots inbox` now says how often a bot has asked you to remember the same fact. A run whose fact already waits in an open proposal adds a count to that one item instead of raising a second question, and the text inbox prints `proposed <n> times, last by run <run-id> from <source>` under the question. Nothing is written to memory until you answer `confirm`, however many runs keep asking.

### Phase 3: memory-proposal-sightings

The runner already skipped a proposal whose fact was stored, memory was full, or an open proposal of the same bot held it. That last branch now names the item it matched, and the run counts itself on it: the item keeps its question, its options, its grant and its expiry, and only `sightings`, `lastSightingRunId` and `lastSightingSource` move. The count is written under the item lock every answer takes, after a fresh read shows the item still open, so a race with an operator's answer loses the count and never the answer, and a busy lock or a closed item skips the count rather than raising a second question. An absent count reads as one, so the first repeat writes 2.

The three fields carry no text the operator did not already see: the count is an integer of 2 or more, the run id is a safe path segment and the source is the run's own requesting source, held to a lower-case word of at most 64 characters. Validation refuses any one of the three alone, any of them on another item kind, and every out-of-shape value by the field it names.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts` | Modified | The three item fields, their validation and `recordProposalSighting`, which counts under the item lock and refuses a closed item, another kind or the run it already names last |
| `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts` | Modified | `memoryProposalBlock` returns the matched item id, and the `fact-proposed` branch counts the sighting and names the item as `detail` and the count as `count` in its skip event, both keys the shared sink already keeps |
| `.skilled/bin/bots.cjs` | Modified | `bots inbox --json` adds the three keys to a row that has them, and the text form prints the count line under the question |
| `.skilled/skills/system-skilled-bots/runtime/tests/needs-you.vitest.ts` | Modified | Validation, count, held lock, answered item, same run and wrong kind cases |
| `.skilled/skills/system-skilled-bots/runtime/tests/runner.vitest.ts` | Modified | Three runs leaving one item with `sightings` 3, the locked-item skip, and the same fact from another bot counting on that bot's own item |
| `.skilled/skills/system-skilled-bots/runtime/tests/cli-run.vitest.ts` | Modified | The inbox JSON row and the text count line, and that an uncounted item adds no key |
| `.skilled/skills/system-skilled-bots/runtime/tests/answer.vitest.ts` | Modified | Confirm on a counted item writes one entry naming the first run |
| `.skilled/skills/system-skilled-bots/USER-GUIDE.md` | Modified | One paragraph on repeats beside the memory proposal inbox example |
| `.skilled/skills/system-skilled-bots/runtime/lib/README.md` | Modified | The `needs-you.ts` row names the fields, the lock and the no-promotion rule |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Ten cases landed first, across the four test files, and each one was run against the unchanged code to see it fail: the reads of the count, the lock, the answered item, the same run, the other bot, the inbox row and the confirm. Then the fields, the helper, the runner branch, the CLI read and the two docs passages were built to make them pass.

The verification step ran the phase's own gate and found two failures, both in the runner's repeat event and neither in the new counting code: the event carried `itemId`, `sightings` and `sighting`, and `sinkAllowlist` in the shared observability sink dropped all three because `SINK_ALLOWLIST_KEYS` named none of them. Widening that set reached into a file the loop skill owns, so it was reverted and the event was rewritten to ride keys the sink already keeps: the count as `count`, the word that stopped the count as `reason` and the item id as `detail`. Two assertions moved to those words. The gate then printed 258 passed and 0 failed, ten above the 248-case baseline, with no file outside this skill touched.

<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Count on the item, not in a second item or a run log | The operator answers one question, so the number that says how often it came back belongs on that question, and a closed item keeps the count it ended with |
| Write the count only under the item lock, after a fresh read | An operator may answer between the runner's check and the write, and the answer is the more important of the two facts; a lost count costs nothing, a lost answer costs the decision |
| Refuse the run already named last | A resumed or re-entered run proposes the same fact twice, and counting it twice would overstate how often the operator was asked |
| Store the run's requesting source, not the trigger kind | A schedule and a manual run read alike in the trigger, so the source is what tells the operator whether a clock keeps proposing this or they do |
| Absent count reads as one instead of storing 1 | Every item written before this phase exists already, and a stored 1 would have to be validated, migrated and explained for a value the reader can derive |
| Three fields as one trio | A count with no run, or a run with no source, is half a sighting and cannot be read; validating them together keeps every counted item readable |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Gate suites: `cd .skilled/skills/system-skilled-bots/runtime && npx vitest run --no-coverage tests/needs-you.vitest.ts tests/runner.vitest.ts tests/cli-run.vitest.ts tests/answer.vitest.ts tests/payload-contract.vitest.ts` | PASS, `Test Files 5 passed (5)`, `Tests 258 passed (258)`, 0 failed, exit 0, 862.93s with three other suites running on the same machine. The baseline was 248 passed |
| The shared sink stays as it stands: `git status --short \| grep -c system-deep-loop` | PASS, prints `0`, so no file of the loop skill changed |
| The two event rows, read from the same gate run | PASS, `"detail":"<first run id>"` with `"count":2` and `"count":3` on the counted runs, `"reason":"item-busy"` with no `"count":` on the locked one, and neither stream holds the fact |
| Targeted re-proof from the final state: `npx vitest run --no-coverage tests/runner.vitest.ts -t 'memory proposal'` | PASS, `Tests 6 passed \| 90 skipped (96)`, 0 failed, exit 0, 45.66s |
| Types: `npm --prefix .skilled/skills/system-skilled-bots/runtime run typecheck` | PASS, exit 0, no output from `tsc` |
| Acceptance criteria: all eight rows of `acceptance-criteria.md` | 8 of 8 `Met`, each with the command and count it printed |
| Verification checklist: 19 items (9 P0, 9 P1, 1 P2) | 19 of 19 checked, recorded in `tasks.md` with the evidence for the three that differ from their literal command |
| Comment hygiene over the changed source: `git diff -U0 -- .skilled/ \| grep -nE '^\+.*(024-\|[Pp]hase [0-9]\|T0[0-9]{2}\|REQ-0\|AC-0)'` | PASS, prints nothing |
| No new memory writer: `git diff -U0 -- <lib> .skilled/bin/bots.cjs \| grep -nE '^\+.*(appendMemoryEntry\|checkMemoryAppend\|writeMemory)'` | PASS, prints nothing |
| No secrets and no network in tests: `git diff \| grep -nEi '^\+.*(token\|secret\|password\|api_key)\s*[:=]\s*"[A-Za-z0-9_-]{12,}'` and `git diff -- <tests> \| grep -nE '^\+.*https?://'` | PASS, both print nothing |
| Docs: `rg -n 'proposed <n> times' USER-GUIDE.md`, `rg -n 'sightings' runtime/lib/README.md` | PASS, line 2345 and line 70 |
| Packet validation: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh <this folder> --strict` | PASS, `RESULT: PASSED`, Errors 0, Warnings 0, and `AC_COVERAGE advisory: 8/8 ACs have evidence` |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **A lock held longer than the wait drops the count.** The helper waits two seconds for the item lock and then returns `item-busy`, which the run records as its event's reason word beside the item id and nothing else. The next run that proposes the same fact counts instead, so a burst of repeats around one operator answer undercounts by the runs that lost the race.
2. **The terminal screen does not draw the count.** The crate reads only the keys it knows and ignores the rest, so `bots inbox` and `bots inbox --json` show the count and the screen shows the question alone. A screen change is a later phase, listed out of scope in `spec.md`.
3. **A confirmed item keeps its count but no longer moves it.** After a `confirm`, a later run of the same fact is refused as `fact-stored` rather than counted, so the count answers how often the fact was proposed before the decision and never after it.
<!-- /ANCHOR:limitations -->

---
