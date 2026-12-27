---
title: "Goal: Phase 21: state-pictures"
description: "The durable directive of phase 21 and the criteria that decide when it is done."
trigger_phrases:
  - "state pictures goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/021-state-pictures"
    last_updated_at: "2026-12-27T18:40:00Z"
    last_updated_by: "claude-code"
    recent_action: "Planned the phase"
    next_safe_action: "Start with T001"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "49c669f9-9746-49e6-8bb3-4ed7a704b666"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 21: state-pictures

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Show each state of each part and page of the bots terminal app as its own picture and hold that list to the code.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|---|---|
| D1 | A state counts when the code can draw it. None is invented. |
| D2 | Pictures are drawn from test frames, never by a browser or a window. |
| D3 | The check fails when a state has no picture. |
| D4 | Workers are `opencode-go/muse-ember-1.1` through OpenCode, `#max` for the code and `#high` for documents. Each works in a copy, a second run reviews, the lead lands it on local `main`. A push needs its own yes. |
| D5 | README files, screenshots, the design system folder, the skill and related documents move in the same change. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `component-pages.py --check` and `check-readme-shape.py` in `.skilled/skills/system-skilled-bots/app/design-system/scripts` print `issues 0`.
- [x] `cargo test` in `.skilled/skills/system-skilled-bots/app` prints no failed test on macOS and Linux.
- [x] `scratch/states.md` has one row for each state with its frame and its picture, and none is empty.
- [x] `validate.sh specs/system-skilled-bots/010-pi-bolt-app-design/021-state-pictures --strict` prints `RESULT: PASSED`, and `rg -c '\| Unmet \|'` on its `acceptance-criteria.md` prints nothing.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:log -->
## 4. LOG

Everything below is VOLATILE. It is not part of the directive, it is not copied
into the objective, and it is expected to grow. Progress, evidence, deviations
and findings belong here.

### Progress

| Item | State | Evidence |
|---|---|---|
| Asked for | Done | Operator, 2026-12-27: "Also design system folder seems to be missing screenshots as a lot of components have various statws so we want more screens showing thst" |
| Picture tools | Done in the copy | Commit e1c926d3d86. The lead looked at all 136 pictures, each shows what its name says |
| Eight workers for the looks without a frame | Done | All eight ended with their checks passed. The lead looked at every new picture of each |
| Merge in the build copy | Done | Commit 14e37a0d99a holds 269 states with 269 pictures. The gallery test passed 6 of 6 and the golden test 12 of 12 with one ignored. Both page checks print `issues 0` |
| Second review | Done | Two Muse runs. They found that two composer pictures showed a rule in place of the prompt row and that a few frames held data the app cannot reach. All are repaired, `scratch/picture-review.md` |
| Contact sheet | Done in the copy | `contact_sheet.py` draws it from the page pictures |
| Missing picture trial | Passed | Without `running.png` of the step row both checks exit 1 and name it |
| Whole suites | Passed | 2,004 passed, 0 failed and 2 ignored on Mac and on Linux, commit 22b99a0e8e8 of the build copy. The first Linux run failed the mouse help picture, whose link click has another name there, so its window is shorter now |
| Landing | Done | Commit 7c170a97ec8 on local `main`, not pushed |

### Deviations and findings

| Item | Note |
|---|---|
| Counted before the plan | Activity row and key fit record no state. Elsewhere page, palette confirm, question card, selection mark, too small and working line record one |
| Two old states look odd | `header` showed `branch` the same as `full`. No code of the header draws a branch, so the merge removed that state by D1. And `question-card` cuts its `Expires` text. Both existed before this phase |
| Cause of the cut `Expires` | A test fault. The card is laid out for 80 columns and drawn on 72, so the card frames have to take the width of their state |
| Two frames repaired at the merge | `typed words` of the question card lacked `asks: approval` and said the bots command is older. `taken back` of the permissions page still listed the permission as active |
| Faults of the app, not repaired | The page of another repository says "2 questions wait" and then "Answer it". The narrow Settings page starts wrapped lines at the edge without their indent |
| Not a fault | One worker reported that a search marks no match in the transcript. Its picture shows the match in bold |
<!-- /ANCHOR:log -->
