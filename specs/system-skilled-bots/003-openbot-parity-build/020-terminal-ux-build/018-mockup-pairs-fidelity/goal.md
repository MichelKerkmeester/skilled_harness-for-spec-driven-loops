---
title: "Goal: Published shots that match the approved mockups"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "packet goal"
  - "durable directive"
  - "completion criteria"
  - "goal binding"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/018-mockup-pairs-fidelity"
    last_updated_at: "2026-12-20T15:25:00Z"
    last_updated_by: "claude-code"
    recent_action: "Authored the durable directive"
    next_safe_action: "None, the packet is closed"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "2340bbfd-9e53-4d64-b0c7-bbd26687569e"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Goal: Published shots that match the approved mockups

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Make the published shots 130 to 133 read as the four approved mockups side by side, in layout, data, wording and ink weight.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The mockups' data lives in the capture kit's own `world=mockup` payloads. The crate's `tests/fixtures/payloads` stay unchanged because its tests share them |
| D2 | Quiet panel groups stand open while the whole panel fits and fold on a crowded panel, and the operator's fold or open holds |
| D3 | Only what the four mockups already draw is in scope. No new screen feature |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] The crate gate `014-loop-finish-the-review-redesign/scratch/verify/crate-gate.sh` prints `failed 0` with at least 1,255 passed tests, including the four new tests for the pinned card, the header age fallback, the tab-free panel walk and the panel fold default.
- [x] `capture.sh --set desktop --no-window` and `capture.sh --set phone --no-window` both finish with no failed shot.
- [x] `retake.sh` prints `0 older than the last crate commit` after the shots are copied into `assets/screenshots/terminal-screen/`.
- [x] Frame `131-mockup-2-pinned-question.txt` shows the decision card's bottom border on the row directly above `Draft saved for hello. Close the question to resume writing.`
- [x] The pairs page artifact `CwJD8ruVXB1mbvSbjmnddR` is republished and names the capture head.
- [x] `validate.sh 018-mockup-pairs-fidelity --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:log -->
## 4. LOG

Everything below is VOLATILE. It is not part of the directive, it is not copied
into the objective, and it is expected to grow. Progress, evidence, deviations
and findings belong here.

### Progress

| Item | State | Evidence |
|------|-------|----------|
| Crate fixes | Done | Commit `d23ec60e4e3`, crate gate `passed 1255 failed 0 test_rc=0` |
| Retake | Done | Phone exit 0, desktop clean after the shot 122 pause |
| Publish | Done | `retake.sh`: `checked 147 files, 0 older than the last crate commit` |
| Pairs page | Done | Version 2, captured at head `d23ec60e4e3` |

### Deviations and findings

| Item | Note |
|------|------|
| Shot 122 | `Escape` and `Alt+J` arrived together and never reached the digest tab, so a one-second pause went between them |
| Residuals | Mockup 4's git wording has no data path, and clock times, the Sunday schedule text and the header age follow the real capture time |
<!-- /ANCHOR:log -->
