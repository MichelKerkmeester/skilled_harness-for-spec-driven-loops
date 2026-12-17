---
title: "Implementation Summary"
description: "One pure decideArm(facts) now owns the four arm-time gates of prepare, called at the two points where its facts become known, with a row-per-reason truth table and every refusal's exit code and stderr text unchanged."
trigger_phrases:
  - "decide arm truth table implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "hooks-plugins-extensions/session-handover/002-session-handover-loop/061-hapimatic-lessons/002-decide-arm-truth-table"
    last_updated_at: "2026-12-17T11:58:00Z"
    last_updated_by: "implementer"
    recent_action: "Moved the four arm-time gates into decideArm and proved them with a truth table"
    next_safe_action: "Close the packet; re-run the session-handover suites before release"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-002-decide-arm-truth-table"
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
| **Spec Folder** | 002-decide-arm-truth-table |
| **Status** | Complete |
| **Completed** | 2026-12-17 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

`prepare` no longer decides on its own whether it may arm a hand-over. One pure function,
`decideArm(facts)`, now holds the four arm-time gates and returns `{ armed: true }` or a named
refusal: the runtime a `--runtime` flag names against the one `SKILLED_LOOP_RUNTIME` exports, the
note's `Running workers:` declaration, a live shell child of the loop runtime, the hop count against
its cap, and a hop count that is not a whole number. It reads no environment, file or process, so
the caller gathers those facts and the decision is a truth table.

### Phase 2: decide-arm-truth-table

`prepare` consults the decision at the two points where its facts become known. The runtime facts
exist before the note is judged, and consulting there keeps a conflicting invocation from rewriting
the note it would refuse. The note's declaration, the process table and the hop count exist after the
note is validated, so the second consult carries them. A fact that is still out of reach cannot
refuse, which is how the shell child and the hop cap stay out of the manual-claim path where neither
applies, and how the runtime conflict still answers before a missing session id does.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/hooks/session-handover/lib/relaunch-core.cjs` | Modified | Adds `decideArm(facts)` beside `shouldRelaunch`, with its running-workers reader and both exports |
| `.skilled/hooks/session-handover/bin/session-handover.cjs` | Modified | `prepare` gathers the facts and consults `decideArm`; `armRefusal` renders each reason, `declineAtHopCap` prints the decline, and `shellChildOfLoop` returns the child it used to throw over |
| `.skilled/hooks/session-handover/tests/relaunch-core.test.cjs` | Modified | Adds the 12-row truth table for `decideArm` |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

1. Captured `prepare`'s exit code, stdout and stderr for nine states before the edit: armed, runtime
   conflict, shell child, a missing and a malformed `Running workers:` line, a malformed hop count,
   the hop cap, a manual claim and a manual claim with a bad worker line.
2. Added `decideArm` and `runningWorkersProblem` to the core library, in the gate order the command
   has always applied, and exported `decideArm` beside `shouldRelaunch`.
3. Turned `refuseForShellChild` into `shellChildOfLoop`, which returns the child instead of throwing,
   and moved the `Running workers:` reader out of `validatedNote` so one place owns the declaration.
4. Made `prepare` gather the facts and consult `decideArm`, rendering each reason through
   `armRefusal` and the hop cap through `declineAtHopCap`.
5. Re-ran the same nine captures after the edit and diffed them, then ran the truth table and the
   whole session-handover suite against the pre-edit numbers.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Keep every refusal's words in the command and let the core name only the reason | The claim-time decision already works that way through `relaunchRefusal`, so a reader finds the operator-facing text in one file and the decision in another |
| Consult the decision twice rather than once | The runtime conflict has to answer before the note is validated, or the goal packet gets written into a note the same run refuses, while the note's declaration and the process table can only be read after validation. One call site could not hold both without moving a refusal the CLI suite pins |
| Decide the hop count's validity with the cap | An unreadable count would otherwise slip under the cap, and deciding it in the same place keeps the shell-child refusal ahead of it, where the command has always put it |
| Leave `shouldRelaunch` alone | It is the claim-time decision, already pure and tested; this phase owns the arm-time gates only |
| Borrow the `checkArm` design and no code | Hapimatic is AGPL-3.0, so the shape of a single arm check is reused and the implementation is written here |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Strict spec validation (`validate.sh --strict`) | `RESULT: PASSED` |
| Truth-table test (`node --test .skilled/hooks/session-handover/tests/relaunch-core.test.cjs`) | 189 tests, 189 pass, 0 fail |
| CLI suite (`node --test .skilled/hooks/session-handover/tests/session-handover-cli.test.cjs`) | 208 tests, 208 pass, 0 fail |
| Whole session-handover suite (`node --test .skilled/hooks/session-handover/tests/*.test.cjs`) | 1080 tests, 1080 pass, 0 fail, against an operator-shell baseline of 1067 pass and 0 fail before the edit |
| `prepare` refusals before and after the edit | Nine captures, byte-identical in exit code, stdout and stderr |
| Syntax (`node --check` on both changed sources) | exit 0 |

The delta is the 12 truth-table rows plus one CLI case proving a refused note is left unchanged.
A run from inside a child worker showed 34 adapter failures both before and after the edit; the
operator-shell runs show none, so those came from the worker's environment and not the code.
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Two call sites consult the decision.** The running-workers gate runs inside note validation,
   through a check hook, so a refused note is left exactly as the session wrote it, as it was before
   the refactor. The remaining gates run after validation. A refactor that drops the hook would
   bring back the goal-packet stamp on a refused note; the CLI case pins it.
2. **The decision reads its facts only.** A caller that passes a conventional-looking value the
   gates do not expect, such as a `hops` fact that is already a string of digits, gets the string
   read as a number; the facts are documented in the function's contract instead of being coerced
   silently in more places.
3. **Hapimatic is AGPL-3.0.** Only the design of `checkArm` at `server/src/contextReset/policy.ts`
   lines 72-95 informed this work; no code was copied.
<!-- /ANCHOR:limitations -->

---
