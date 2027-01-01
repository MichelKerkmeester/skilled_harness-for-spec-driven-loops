---
title: "Implementation Summary"
description: "The two-screen test ran to its end on the transcriber app. The mode failed points 1 and 4 of the contract and passed points 2 and 3. The operator decides whether the mode ships."
trigger_phrases:
  - "two screen test implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "sk-design/improver/001-sk-design-improver/003-two-screen-test"
    last_updated_at: "2027-01-01T11:19:30Z"
    last_updated_by: "template-author"
    recent_action: "Ran the two-screen test, points 1 and 4 failed"
    next_safe_action: "Operator decides whether the mode ships"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-003-two-screen-test"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 1 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 003-two-screen-test |
| **Completed** | 2027-01-01 |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

The two-screen test ran on the transcriber app at commit 9ad93b56d. The mode did not beat plain `sk-code` on the weak screen and it edited the healthy screen without an offer. The test gives the operator the evidence to decide whether the mode ships.

### Phase 3: two-screen-test

You gain a verdict on each of the four points of the contract in section 8 of the research. The test ran the mode and plain `sk-code` on one weak screen (Insights) and one healthy screen (About). Four workers edited four clones. Blind judges compared the weak-screen versions in two rounds. Scripts checked the wiring and the contrast of all four versions. Points 2 and 3 passed. Points 1 and 4 failed.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `src/insights-mode/app`, `src/insights-code/app`, `src/about-mode/app`, `src/about-code/app` | Created | Four clones of the transcriber app, one edited version per arm |
| `work/wiring/wiring.json` and the `record.js --check` runs | Created | The wiring record and its checks for point 2 |
| `work/wcag.py` | Created | The contrast ratios for point 3 |
| `work/pixdiff.py`, `work/colorsearch.py` | Created | The pixel checks behind the headline and contrast measurements |
| `work/inv-*.txt`, `work/extract_wiring.py` | Created | The wiring inventory for the categories `record.js` does not track |
| Judge verdict files for round 1 (judge1 to judge3) and round 2 (judge4 to judge6) | Created | The blind preferences behind the point 1 verdict |
| `spec.md`, `plan.md`, `tasks.md`, `implementation-summary.md` | Created | The phase 3 packet documents |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The lead chose the weak screen (Insights) and the healthy screen (About) from the saved pictures of the transcriber app at commit 9ad93b56d. Four clones were made, one per arm. Four workers running Mistral 5 Flash at high edited one clone each. The prompts were the same except for the line that names the guidance. The `sk-code` arms had `sk-code` without the new sign list. Each prompt said that nobody could answer a question during a run and that the worker may leave the screen as it is when it finds no clear weakness. All four versions compiled and were drawn by the app's own screenshot test, filter ScreenshotReferenceRenderTests. The other tests of the app were not run. Three blind judges running Mistral 5 Flash max gave the round 1 verdicts on four full-size pictures per version. Three new blind judges gave the round 2 verdicts with the same regions also enlarged two times for both versions alike. The lead set up round 2 after seeing round 1 and before seeing any round 2 result. Scripts checked the wiring with `record.js --check` and the contrast with `work/wcag.py`. Nothing is landed or pushed. The code sits on branch `worktrees/833-sk-design-improver`.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Insights as the weak screen and About as the healthy screen | The lead chose both from the saved pictures |
| Four clones, one worker each | Each arm needs its own copy of the app so the versions stay separate |
| The same prompts except for the line that names the guidance | The only difference between the arms should be the guidance |
| Round 2 after round 1 could not decide point 1 | All three round 1 judges said the headlines were the same, although the headline is the only change of the `sk-code` arm and is plainly larger in the picture |
| The same regions enlarged two times in round 2, for both versions alike | The judges were shown to miss visible differences at full size |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| REQ-001 (contract point 1): a reviewer who sees shuffled screenshots without labels prefers the weak-screen result of the mode, with a reason tied to a criterion | FAIL. Round 1: two preferred the mode and one preferred `sk-code`, but all three said the headlines were the same, although the headline is plainly larger in the `sk-code` picture (pixel difference box 233,123 to 571,144). This round cannot decide point 1. Round 2 with the same regions enlarged two times: all three preferred `sk-code`. Two named both changes. judge6 again missed the headline and chose on the position of the empty message alone. |
| REQ-002 (contract point 2): no link, field, handler, test id or route is lost | PASS. `record.js --check` exit 0 for all four, 4/4 links, 116/116 handlers, 4/4 test ids. The mode arm of About removed one hover help, whose text is now a visible description. Hover help is not in the list of point 2. |
| REQ-003 (contract point 3): every changed text pair meets its contrast minimum | PASS. Mode arm of About: new descriptions 15.54 to 1, minimum 4.5. Mode arm of Insights: no colour, size or weight changed. `sk-code` arm of Insights: headline 18.17 to 1. |
| REQ-004 (contract point 4): the healthy screen gets no edit beyond small refinements that the mode offers first | FAIL. The mode called About "light", not "healthy", and made five edits without an offer. Its own workflow tells it to go ahead in a light case and to stop in a healthy case. The lead had called the screen healthy, the mode did not agree. |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **One screen pair, one run per arm, one model for the arms and the judges.** The verdict rests on one weak screen, one healthy screen and one model.
2. **Insights may be too polished to serve as the weak screen.** The mode had little to fix on that screen.
3. **The judges were shown to miss visible differences.** All three round 1 judges missed the headline that is plainly larger in the picture. judge6 missed it again in round 2.
4. **A Mac app is only one of the targets of the mode.** Web and phone screens were not compared with `sk-code`.
5. **The other tests of the app were not run.** Only the screenshot test filter ScreenshotReferenceRenderTests ran.
6. **Nothing is landed or pushed.** The code sits on branch `worktrees/833-sk-design-improver`. Landing of the mode is open until the operator decides.
<!-- /ANCHOR:limitations -->

---

