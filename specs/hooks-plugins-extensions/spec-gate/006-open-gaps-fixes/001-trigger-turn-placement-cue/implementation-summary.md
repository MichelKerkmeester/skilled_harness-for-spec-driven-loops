---
title: "Implementation Summary"
description: "A first prompt that only quotes a packet, such as a pasted review report, no longer binds the spec gate. The trigger turn binds only when the path carries a placement cue."
trigger_phrases:
  - "trigger turn placement cue implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "hooks-plugins-extensions/spec-gate/006-open-gaps-fixes/001-trigger-turn-placement-cue"
    last_updated_at: "2026-12-13T15:40:00Z"
    last_updated_by: "claude-opus"
    recent_action: "Landed the placement-cue check, review APPROVED, suite 165/0"
    next_safe_action: "Commit the child, then build child 002"
    blockers: []
    key_files:
      - ".skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs"
      - ".skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs"
    session_dedup:
      fingerprint: "sha256:24c7d4eadf4f05e4f0fa7a7ac75ddc0e253456e4cc4a72840bb25faf3fc5b9ec"
      session_id: "scaffold-001-trigger-turn-placement-cue"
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
| **Spec Folder** | 001-trigger-turn-placement-cue |
| **Completed** | 2026-12-13 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A pasted review report that quotes one live packet no longer binds the spec gate on the first turn. The gate stays open and asks where the work goes, unless the prompt itself places the work with a cue such as `use <path>`.

### Phase 1: trigger-turn-placement-cue

The trigger-turn self-bind used to bind whenever the prompt named one existing folder. Now the quoted path must also carry a placement cue. That means a destination phrase directly before it (`use`, `in`, `under`, `into`, `put it in`, `bind to`, `for this work`), or the path closing the prompt after a comma, as in `implement the export pipeline, 997-name`. The folder count and the folder validation still run after the cue check, so a two-packet prompt and a missing folder stay open as before.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs` | Modified | Added `hasPlacementCueForPath` and required it in the self-bind branch of `classifyIntent` |
| `.skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs` | Modified | Added the pasted-report test and the seven-cue table test |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

GPT-6 Luna at xhigh on the fast tier wrote the code and tests through cli-codex in worktree 748. The orchestrating session then reran the suite and the reproduction itself and read the diff. An `@review` gate-validation pass returned APPROVED with two P2 suggestions, both recorded below.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| A trailing comma-led path counts as a cue | The existing bare-name self-bind test, `implement the export pipeline, 997-self-bind-bare`, uses that form, and it is how operators append a folder to a task |
| The cue check sits before the count and validation checks | The count answers "which folder", never "is this a choice", so the cue had to be a separate condition rather than a tighter count |
| The two review P2 items are residuals, not fixes | Both only add one question, the safe direction, and the code in this build is written by the dispatched executor |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `node --test .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs` | PASS: 168 tests, 165 pass, 0 fail, 3 skipped (baseline 163 pass) |
| Reproduction `scratchpad/repro-gap3.mjs` | PASS: `{"status":"satisfied"}` before, `{"status":"open"}` after |
| `node --check` on `spec-gate-core.mjs` | PASS: exit 0 |
| Review: `@review` gate validation, post_execution | APPROVED, no P0 or P1, advisory score 90/100 |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The cue `in` also appears in report prose.** A pasted line such as `a bug in specs/x/file.ts` still binds when it is the only packet in the prompt. The folder count still blocks a report that quotes two packets.
2. **A closing backtick after a trailing comma-led path is not a cue.** `implement it, \`specs/x\`` now asks the question. Double quotes still bind. Review P2, fail-safe.
3. **A cue followed by `./` or an absolute path is not a cue.** `use ./specs/x` and `use /abs/specs/x` now ask the question. Review P2, fail-safe.
4. **The core suite fails under `AI_SESSION_CHILD=1`.** The gate treats a child session as exempt, so tests must run with the variable unset. This predates the change.
<!-- /ANCHOR:limitations -->

---
