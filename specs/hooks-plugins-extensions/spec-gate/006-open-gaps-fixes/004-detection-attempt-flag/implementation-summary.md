---
title: "Implementation Summary"
description: "On OpenCode, Vibe and headless Pi the first write in a linked worktree with one changed packet now auto-binds that packet, because detection no longer waits on the notice delivery marker those runtimes set on the classify turn."
trigger_phrases:
  - "detection attempt flag implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "hooks-plugins-extensions/spec-gate/006-open-gaps-fixes/004-detection-attempt-flag"
    last_updated_at: "2026-12-13T15:43:27Z"
    last_updated_by: "generate-context"
    recent_action: "Landed the detection attempt field, review APPROVED, suite 169/0"
    next_safe_action: "Commit the child, then build child 005"
    packet_purpose: "Purpose: On every runtime, the first eligible write in a linked worktree with exactly one changed packet auto-binds that packet, and a failed attempt never runs again for the same open gate."
    blockers: []
    key_files:
      - ".skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs"
      - ".skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs"
    session_dedup:
      fingerprint: "sha256:45c892a3810243cf8d1335cee5988335543721bd19467d110d38d096479b3e8d"
      session_id: "scaffold-004-detection-attempt-flag"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "3e6b4884-da97-4d24-af46-8acd471d6022"
      workspace: "/Users/michelkerkmeester/worktrees/public/748-spec-gate-open-gaps-fixes"
      savedAt: "2026-12-13T15:43:26Z"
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

| Field | Value |
|-------|-------|
| **Spec Folder** | 004-detection-attempt-flag |
| **Completed** | 2026-12-13 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

When you work in a linked worktree on OpenCode, Vibe or headless Pi and the branch has changed exactly one spec packet, your first write now binds that packet instead of leaving the gate open. Before, those runtimes marked the notice delivered on the classify turn, and that marker also switched detection off.

### Phase 4: detection-attempt-flag

`evaluateMutation` now runs detection on a non-bash write when the notice is undelivered or when the new `detectionAttemptedForAskedAtMs` field differs from the gate's `askedAtMs`. It writes the field before detection runs, so a failed attempt never repeats for the same open gate, and a gate that reopens gets one fresh attempt. The delivery marker now only stops the notice from repeating.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs` | Modified | Separated the detection attempt from the delivery marker |
| `.skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs` | Modified | A deferral auto-bind test and a no-repeat test |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

GPT-6 Luna at xhigh on the fast tier wrote the change and tests through cli-codex. The orchestrating session reran the suite, ran both new tests against the pre-change core for the red proof, and dispatched `@review`, which returned APPROVED. Its one P2 was a spec edge-case line that promised detection with no `askedAtMs`. The line was corrected to match the code.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Key the attempt to `askedAtMs` instead of a boolean | A gate that reopens for new work gets one fresh attempt with no reset code |
| Write the attempt before detection runs | A detection that throws still counts as the attempt, so git never runs on every write |
| Keep the `undelivered` conjunct | Deleting it would run up to about 2.5 seconds of git on every write, per research section 5 |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `node --test .../spec-gate-core.test.mjs` | PASS: 172 tests, 169 pass, 0 fail, 3 skipped (167 pass, 3 skipped before) |
| Red proof: both new tests against the pre-change core | FAIL as expected: `autoBound` undefined, expected true |
| Green: both new tests after the change | PASS: 2/2 |
| Review: `@review` | APPROVED, no P0 or P1, advisory score 95/100 |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Detection still needs a linked worktree.** A plain branch in the primary checkout never auto-binds. Dropping that condition is a requirement change, outside this gap.
2. **Each open gate costs one extra state write on its first write.** The attempt is persisted before detection runs. The cost is one small atomic file write per open gate.
<!-- /ANCHOR:limitations -->

---
