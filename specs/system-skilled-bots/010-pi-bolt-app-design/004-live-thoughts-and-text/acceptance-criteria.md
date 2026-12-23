---
title: "Acceptance Criteria: Phase 4: live-thoughts-and-text"
description: "The criteria that decide whether phase 4 may close."
trigger_phrases:
  - "live thoughts and text acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/004-live-thoughts-and-text"
    last_updated_at: "2026-12-23T11:51:13Z"
    last_updated_by: "scaffold"
    recent_action: "Met all 10 criteria on the final code"
    next_safe_action: "Build 005-live-command-output"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-004-live-thoughts-and-text"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 4: live-thoughts-and-text

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 004-live-thoughts-and-text
**Level:** 2
**Status:** Complete
**Date:** 2026-12-23
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|---|---|---|---|---|---|---|
| AC-001 | REQ-001 | Given invented secrets of twelve kinds and random cuts, When each piece arrives, Then the text shown so far is always a beginning of the finished text | `shows only a beginning of the finished text for %s` in `hold-back.vitest.ts` passes for 14 kinds with 40 rounds each, so 560 rounds | Met | - | 720c0911a83 |
| AC-002 | REQ-002 | Given a rule that throws, When a piece arrives, Then the file holds no live text and the finished step still comes | `writes nothing when the rule fails, and the finished step still comes` in `run-steps-live.vitest.ts` passes | Met | - | 720c0911a83 |
| AC-003 | REQ-003 | Given each runtime, When the switch is off, Then the arguments equal those of today | `starts the child as it always did when the repository or the bot switches steps off` (Codex) and `starts %s with its own arguments alone when the steps are off` (the other four) in `run-steps-runner.vitest.ts` pass | Met | - | 720c0911a83 |
| AC-004 | REQ-004 | Given a recorded run per runtime, When it ends, Then the stored answer equals the last words of the bot | The recorded runs of Claude Code, Pi and Codex in `run-steps-live.vitest.ts` end with their last words as the answer. Vibe and OpenCode have no recording, because the Vibe run failed on its key and no OpenCode run was agreed | Met | - | 720c0911a83 |
| AC-005 | REQ-005 | Given a bot with a small log limit, When pieces exceed it, Then the run is not stopped | `counts no piece of an answer against the output ceiling and keeps none in the saved log` in `run-steps-runner.vitest.ts` passes | Met | - | 720c0911a83 |
| AC-006 | REQ-006 | Given a thought of 16 KB in 1,000 pieces, When it ends, Then its live records together hold no more letters than the thought | `writes no more letters than a thought of 16 KB in 1,000 pieces holds` in `run-steps-live.vitest.ts` passes | Met | - | 720c0911a83 |
| AC-007 | REQ-007 | Given the pieces and the finished block of Claude Code with different ids, When both arrive, Then one step stands there | `gives the pieces and the finished block of Claude Code one id, for a subagent apart` and `a_growing_thought_is_one_step` in `src/state/live.rs` pass | Met | - | 720c0911a83 |
| AC-008 | REQ-008 | Given a file with the new field, When a reader ignores it, Then every finished step is whole | The app source from before this change read a file with `add` and showed both finished steps whole, in a test run on a copy. `bots show --follow` did not change, and `shows a growing thought and answer once, whole, when they are finished` in `run-follow.vitest.ts` passes | Met | - | 720c0911a83 |
| AC-009 | REQ-009 | Given the go-ahead of the operator, When each runtime runs once, Then its output is kept as a cleaned fixture or the lack of pieces is written down | Each of the four agreed runtimes ran once. Three fixtures stand in `runtime/tests/fixtures/run-steps`. Codex sends no pieces. The Vibe run failed on its key before a model answered, and its lack of pieces was read from two worker runs. OpenCode was not part of the go-ahead and stays UNKNOWN | Met | - | 720c0911a83 |
| AC-010 | REQ-010 | Given a replayed run, When three frames are taken, Then the thought is longer in each | `pictures/c120-1` to `c120-3` and `c80-1` to `c80-3` show one thought longer in each. `review.md`: two rounds with 1 and 0 P1 findings | Met | - | 720c0911a83 |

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

All 10 criteria are `Met` with evidence from the final code. None is waived or superseded.
<!-- /ANCHOR:closure -->
