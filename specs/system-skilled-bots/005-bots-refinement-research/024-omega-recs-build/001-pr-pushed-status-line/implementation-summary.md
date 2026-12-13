---
title: "Implementation Summary"
description: "A failed pull request step whose push landed now says so, in the run message and in `bots runs show`, plain and JSON."
trigger_phrases:
  - "pr pushed status line implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/001-pr-pushed-status-line"
    last_updated_at: "2026-12-13T09:46:06Z"
    last_updated_by: "mistral-vibe"
    recent_action: "Ran the Phase 3 verification and closed the packet"
    next_safe_action: "Commit the phase; the conductor owns the commit"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-001-pr-pushed-status-line"
      parent_session_id: null
    completion_pct: 100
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
| **Spec Folder** | 001-pr-pushed-status-line |
| **Completed** | 2026-12-13 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A bot whose pull request call fails after the push now tells you the branch landed. The line reads `pr-failed (branch pushed): pr-api-failed: HTTP 422: Validation Failed` instead of `pr-failed: pr-api-failed: HTTP 422: Validation Failed`, so a failed API call reads as "open the pull request yourself" rather than "nothing landed". `bots runs show` prints that same line and `--json` carries the evidence behind it.

### Phase 1: pr-pushed-status-line

The pull request step already recorded `pushed: true` once git accepted the push, and three later failures kept it true. Nothing read the field when the line was made, so every end read as a failure with no branch behind it. `pullRequestLine` now inserts ` (branch pushed)` between `pr-<state>` and the colon, and only on a `failed`, `refused` or `skipped` end whose `pushed` is true. The marker follows the record's field, never the reason, so a rejected push still reads `pr-failed: push-failed: <git's line>` and never claims the branch landed.

`bots runs show` read the record through `runDetail`, which copied no pull request evidence at all. `RunDetail` now carries `pullRequest` and `pullRequestLine`, and `formatRunDetail` prints the line after the delivery lines. The words are still made in one place: the run message and the run detail both call `pullRequestLine`, so what the operator reads on the two surfaces cannot drift.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| .skilled/skills/system-skilled-bots/runtime/lib/run-record.ts | Modified | `pullRequestLine` marks a pushed branch, and its doc comment names the new form |
| .skilled/skills/system-skilled-bots/runtime/lib/run-history.ts | Modified | `RunDetail` gains `pullRequest` and `pullRequestLine`, and `formatRunDetail` prints the line |
| .skilled/skills/system-skilled-bots/runtime/tests/pull-request.vitest.ts | Modified | The pinned 422 line, a 15-row table over every end, and a run message case |
| .skilled/skills/system-skilled-bots/runtime/tests/run-history.vitest.ts | Modified | Run detail with and without evidence, and the line's position after the delivery lines |
| .skilled/skills/system-skilled-bots/runtime/tests/cli-logic.vitest.ts | Modified | `bots runs show` plain and `--json` on a record holding a pushed, failed step |
| .skilled/skills/system-skilled-bots/USER-GUIDE.md | Modified | The `pr-api-failed` table row and the `bots runs show` paragraph |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The baseline came first, before any edit: the four targeted files printed `Tests 51 passed (51)`, exit 0. Then the cases were written ahead of the code and each was watched to fail on HEAD. The pinned 422 case and five table rows read `pr-failed: ...` where the new form was expected, both run detail cases failed on the missing `pullRequest` key and the `bots runs show` case printed no `pr` line. That left the three targeted files at 10 failed and 59 passed, exit 1.

The code came next, in two places. `pullRequestLine` took the marker in one expression, and `RunDetail` took the two keys, the `runDetail` fill and the one `formatRunDetail` line. Then the phase was verified from the final state: the four targeted files at 70 passed with 0 failed, the golden file untouched with `BOTS_GOLDEN_UPDATE` unset, and the typecheck clean. Every command ran with a throwaway state root and a throwaway `HOME` under `$TMPDIR`, so nothing touched a real state folder, a real remote or a real credential.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| One formatter, read twice | The run message and the run detail both call `pullRequestLine`, so the words are made once and a later surface cannot word them differently |
| The marker follows `pushed`, not the reason | A reason can be reused across ends that pushed and ends that did not, and the record's own field is the only fact that says whether the branch is on the remote |
| The marker sits between the state and the colon | `pr-failed` still starts the line, so an operator scanning for the state reads it as before, and no code in the repository parses the prefix |
| Additive JSON keys, no golden move | `bots runs show --json` gains two keys and no golden bot declares a pull request step, so the CLI golden output needed no update |
| The status list and the bot timeline left alone | Neither reads pull request evidence today, and adding it would widen a one-line status summary; the run-detail screen that needs it reads the new JSON keys |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `(cd $R && npx vitest run --no-coverage tests/pull-request.vitest.ts tests/run-history.vitest.ts tests/cli-logic.vitest.ts tests/cli-golden-output.vitest.ts)` | PASS: `Test Files 4 passed (4)`, `Tests 70 passed (70)`, 0 failed, exit 0, up from the 51-test baseline by the 19 new cases |
| `(cd $R && npx vitest run --no-coverage tests/pull-request.vitest.ts)` | PASS: `Tests 46 passed (46)`, exit 0, with the pinned case at `:618` reading `pr-failed (branch pushed): pr-api-failed: HTTP 422: Validation Failed` |
| `(cd $R && npx vitest run --no-coverage tests/run-history.vitest.ts)` | PASS: `Tests 11 passed (11)`, exit 0 |
| `(cd $R && npx vitest run --no-coverage tests/cli-logic.vitest.ts)` | PASS: `Tests 12 passed (12)`, exit 0, with `run.pullRequestLine` equal to the pinned line |
| `(cd $R && npx vitest run --no-coverage tests/cli-golden-output.vitest.ts)` with `BOTS_GOLDEN_UPDATE` unset | PASS: `Tests 1 passed (1)`, exit 0, and `git diff --stat $T/fixtures/golden` printed nothing |
| `npm --prefix .skilled/skills/system-skilled-bots/runtime run typecheck` | PASS: exit 0, no `tsc` diagnostic |
| `rg -n "branch pushed" $L` | PASS: two lines, both in `run-record.ts`, so the words live in one place |
| `git diff -U0 -- $L \| rg -n '^\+.*(024-\|[Pp]hase [0-9]\|T0[0-9]{2}\|REQ-0\|AC-0)'` | PASS: printed nothing, so no comment carries a spec path, a phase number or a task id |
| `git diff --stat -- $L/delivery.ts .skilled/bin/bots.cjs` | PASS: printed nothing, so both files are unchanged |
| `git diff \| rg -n -i '^\+.*(token\|secret\|password\|api_key)\s*[:=]\s*["\x27][A-Za-z0-9_-]{12,}'` | PASS: printed nothing, so no secret was added |
| `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh <spec-folder> --strict` | PASS: `RESULT: PASSED` |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **A throw after the push still reads as no push.** The runner's catch records `pushed: false` whatever the step reached, so a `pr-step-threw` end that happened after the push cannot say the branch landed. Fixing it needs the step to return its partial evidence, which is a change to the step rather than a wording fix. Check the remote by hand on that end until then.
2. **The status list and the bot timeline stay silent.** `bots status` and `bots show <bot>` read no pull request evidence, so the line appears only in the run message and in `bots runs show`. The run-detail screen that will show it reads `bots runs show --json`.
<!-- /ANCHOR:limitations -->

---
