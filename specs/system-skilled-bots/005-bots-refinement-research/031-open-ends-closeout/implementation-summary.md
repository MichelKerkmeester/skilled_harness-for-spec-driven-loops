---
title: "Implementation Summary"
description: "Work in progress. The packet is planned and the red CI causes are traced."
trigger_phrases:
  - "open ends closeout implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/031-open-ends-closeout"
    last_updated_at: "2026-12-22T04:21:23Z"
    last_updated_by: "generate-context"
    recent_action: "Fixed the stale command name the last review found"
    next_safe_action: "Run the docs A review once more, then the closing script"
    packet_purpose: "Purpose: Every open end of `system-skilled-bots` is closed with evidence or carries a written reason for staying open."
    blockers: []
    key_files:
      - "specs/system-skilled-bots/005-bots-refinement-research/031-open-ends-closeout/goal.md"
      - "specs/system-skilled-bots/005-bots-refinement-research/031-open-ends-closeout/tasks.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-031-open-ends-closeout"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "a0ef3ef0-1b3f-4505-a98e-fb83f2d1277b"
      workspace: "/Users/michelkerkmeester/worktrees/public/789-bots-open-ends-closeout"
      savedAt: "2026-12-22T04:21:23Z"
      locatorKind: "transcript_path"
      version: 1
    completion_pct: 95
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
| **Spec Folder** | 031-open-ends-closeout |
| **Completed** | In progress |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

Work in progress. The causes of the red CI checks are traced and the fixes are next.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `specs/system-skilled-bots/005-bots-refinement-research/031-open-ends-closeout/` | Created | The packet itself |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Not delivered yet.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| One whole-suite run closes many phases | The phases waited for the same run, so running it once from the final state answers all of them. |
| Wall-clock test budgets run in the stress run | A busy CI runner broke the 200 ms scan budget with no change to the scan. `tests/stress-support.ts` already keeps such budgets for a quiet machine. |

### Mockup gaps left as they are

Each row is a difference between the bots screen and the four approved mockups that the phases of `003-openbot-parity-build/020-terminal-ux-build` recorded.

| Gap | Recorded in | Why it stays |
|-----|-------------|--------------|
| No outer border, so right-aligned text sits two columns further right | 013, 015 | The app has no outer border by design |
| The `▾` caret before an open group heading | 013, 015 | It is the app's fold mark and shows the group can close |
| Run event wording and the `PgUp  N earlier` count | 013, 015 | Both come from the run log and the fixture data, not from layout |
| The title stays on its rule under 24 rows | 015 | A divider row of its own would cost a short terminal one row of its list |
| `Retry in progress` where mockup 3 reads `No retry in progress` | 016 | The capture data holds a run that is retrying, so the screen is right |
| Shot 132's header has no `Updated` age | 016 | It is a state of that capture, not a layout gap |
| `Upload timed out` in mockup 3 | 016 | The run record holds the code `timeout` and no cause. The screen now reads `Ran out of time` instead of the raw code |
| `Git rejected the push` and its two detail lines in mockup 4 | 018 | No run record carries that text, so the screen reads `Postcheck failed` |
| Clock times, the schedule day and the header age | 018 | They follow the moment of capture |
| The bypass mark can lag a revoke made in another terminal by up to 30 seconds | 017 | The screen reads grants every 30 seconds, and `r` reads at once |
| Mockups 1 and 2 still draw the old `WRITE` chip | 019 | They are the approved record, and 019 leaves a redraw to the operator |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Final-state gates | Not run yet |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Codex cloud is untested.** The installed codex has no `codex cloud`, so that leg stays open.
<!-- /ANCHOR:limitations -->

