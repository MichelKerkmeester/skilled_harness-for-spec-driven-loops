---
title: "Implementation Summary: Enforce the Loop row round cap for list and graph loops"
description: "A list or graph loop now stops capped once an unverified item has used every attempt its round cap allows, instead of accepting attempts until the failure cap."
trigger_phrases:
  - "loop round cap implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/009-loop-round-cap"
    last_updated_at: "2026-12-19T08:58:09Z"
    last_updated_by: "generate-context"
    recent_action: "Shipped the list and graph round cap and closed the packet"
    next_safe_action: "Run the push once the operator approves it"
    packet_purpose: "Purpose: A list or graph loop stops as `capped` once an unverified unit has used as many attempts as the round cap allows."
    blockers: []
    key_files:
      - ".skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs"
      - ".skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs"
      - ".skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md"
    session_dedup:
      fingerprint: "sha256:f804fa572e0ff801373d1920b65d73e165050877a58102435d504689d175a646"
      session_id: "scaffold-009-loop-round-cap"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "54ed7a3a-9356-4dbe-b833-85c68d7821d7"
      workspace: "/Users/michelkerkmeester/MEGA/Development/Skilled"
      savedAt: "2026-12-19T08:58:09Z"
      locatorKind: "transcript_path"
      version: 1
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
<!-- FILL: Fill the folder name, the completion date and the level. Use the real date. GOOD: `004-rotate-logs-keep`. Completed 2026-10-24. Level 1. WEAK: Folder: TBD. -->

| Field | Value |
|-------|-------|
| **Spec Folder** | 009-loop-round-cap |
| **Completed** | 2026-12-19 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

The round cap you choose for a list or graph loop now binds. An item that is still not verified after that many attempts stops the loop as `capped`, and `status` reports the most attempts any item has made as the round.

### Enforce the Loop row round cap for list and graph loops in the deep-loop runner

Before this change the runner read the cap only for rotation loops, so a list with `Round cap: at most 1 rounds` kept accepting attempts at a failing item until the failure cap ended it, and `status` printed round 1 forever. Now each work row an item records counts as one attempt. When an unverified item reaches the cap, `status` prints `capped` with the reason `<item> used <count> attempts without verifying, reaching the round cap of <cap>`, and every further record is refused. An item that verifies on its last allowed attempt still lets the loop finish `done`, and the failure cap keeps its `no_progress` stop when both caps are reached.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Modified | Counts attempts per item in `getStatus`, adds the list and graph `capped` stop and sets `round` |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Modified | Six new cases, plus a `cap` option on `listPacket` so two failure-cap fixtures get a round cap above their retries |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Modified | Cap paragraph, refusal row, status `round` and the stop order |
| `.skilled/skills/system-deep-loop/deep-loop/feature-catalog/runner-commands/stop-values.md` | Modified | Stop order, cap zero and precedence, and the capped reason |
| `.skilled/skills/system-deep-loop/deep-loop/feature-catalog/loop-contract/loop-shapes.md` | Modified | What the cap binds in a one-pass shape |
| `.skilled/commands/deep/assets/deep-loop.yaml` | Modified | The stall rule no longer says only the failure cap may end a loop. Added after the docs review, outside the first file list |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The baseline suite ran first and printed 222 of 223. The `getStatus` change went in next, and the suite then showed two failure-cap fixtures stopping `capped` because their list cap of 3 sat below their retries, as the spec's risk row predicted. Those fixtures now set a round cap of 9 so they keep testing the failure cap alone. Six new cases were added and each was run against the reverted runner: five failed there, and the precedence case failed once the `capped` branch was moved ahead of the failure cap. The whole suite and the Measured Behavior packet were then rerun, followed by a read-only DeepSeek review of the code and of the docs.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| A round in a list or graph loop is one attempt per item | The operator chose attempts per unit, so a unit's Nth work row is its round N |
| The failure cap is checked before the round cap | A unit that keeps failing already has a precise `no_progress` reason, and the order keeps every existing failure-cap stop unchanged |
| Rows keep writing the loop's status round | Only rotation code reads `row.round`, so the state log keeps its shape and no reader changes |
| A `repaired` row counts as an attempt | The decision counts every work row, and a repair is a work row. This is open to the operator, because a repair fixes the verify rather than trying the work again |
| Level 2 instead of the helper's Level 1 | The workflow puts a change of 100 to 499 lines at Level 2, and the diff with its tests lands in that range |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `node --test tests/*.test.cjs` in the deep-loop scripts folder | PASS against baseline: tests 229, pass 228, fail 1. The one failure is the pre-existing `tests/loop.test.cjs:2041` symlinked non-git packet case, which failed the same way before the change |
| Revert check | PASS: five new cases fail with the runner reverted, and the precedence case fails with the branch order swapped |
| Measured Behavior rerun | PASS: record 1 exit 0, records 2 and 3 exit 1, status `{"shape":"list","cap":1,"round":1,"stop":"capped"}`, one row in the state log |
| `rg -n 'attempts without verifying'` over the three docs | PASS: one or more lines in each |
| DeepSeek review (read-only, two briefs) | Code: APPROVED, no findings. Docs: first pass REQUESTED_CHANGES with two P1 and one P2, all three about sentences that still said only the failure cap ends a loop or that round has no floor. Fixed, including the stall rule in `deep-loop.yaml`, and the second pass returned APPROVED with no findings |
| `validate.sh --strict` | PASS, `RESULT: PASSED` |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **A row's `round` field is not the item's attempt number.** `record` writes the loop's status round, which is the most attempts any item had before the row, so an item's second attempt can carry round 1. Count the item's work rows in `loop-state.jsonl` when you need its attempt number.
2. **One suite failure predates this change.** `a non-git packet binds the same through a symlinked directory and its real path` expects `done` and gets `blocked`, before and after this change. It is out of scope here.
<!-- /ANCHOR:limitations -->

---
