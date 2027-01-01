---
title: "Tasks: Phase 3: two-screen-test"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "two screen test tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 3: two-screen-test

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. When `spec.md` declares a Watch Set, a `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at, plus `:<digest12>` copied from the `expected_digest` detail EVIDENCE_STATE_FINGERPRINT prints with `--digests`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Choose the weak and healthy screens from the saved pictures. Verify: both screens are named in the test record. Evidence: The lead chose Insights as the weak screen and About as the healthy screen from the saved pictures.
- [x] T002 Make four clones of the transcriber app at commit 9ad93b56d, one per arm (`src/insights-mode`, `src/insights-code`, `src/about-mode`, `src/about-code`). Verify: four directories exist. Evidence: All four clones exist, one worker each.
- [x] T003 Write the four prompts, the same except for the line that names the guidance. Verify: the prompts differ only in that line. Evidence: The `sk-code` arms had `sk-code` without the new sign list. Each prompt said that nobody could answer a question during a run and that the worker may leave the screen as it is when it finds no clear weakness.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T004 [P] Run the mode worker on the Insights clone (`src/insights-mode`). Verify: the clone compiles and the screenshot test draws it. Evidence: The empty message of one card is centred and the words of the story card moved to the copy file with the same text.
- [x] T005 [P] Run the `sk-code` worker on the Insights clone (`src/insights-code`). Verify: the clone compiles and the screenshot test draws it. Evidence: The headline of the story card went from 16 px semibold to 20 px medium.
- [x] T006 [P] Run the mode worker on the About clone (`src/about-mode`). Verify: the clone compiles and the screenshot test draws it. Evidence: The source code button got its own row, the hover help of a switch and the data path became visible row descriptions, a doubled heading is hidden and one settings search entry was split.
- [x] T007 [P] Run the `sk-code` worker on the About clone (`src/about-code`). Verify: the clone compiles and the screenshot test draws it. Evidence: The app icon leads the version block, the state mark moved beside the title and the update button is primary.
- [x] T008 Draw all four versions with the app's own screenshot test. Verify: filter ScreenshotReferenceRenderTests exits 0 for all four. Evidence: All four versions compiled and were drawn by the app's own screenshot test, filter ScreenshotReferenceRenderTests. The other tests of the app were not run.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T009 REQ-001 round 1: three blind judges see four full-size pictures per version. Verify: each judge names a preference and a reason tied to a criterion. Evidence: Two preferred the mode and one preferred `sk-code`. All three said the headlines were the same, although the headline is the only change of the `sk-code` arm and is plainly larger in the picture (pixel difference box 233,123 to 571,144). This round cannot decide point 1.
- [x] T010 REQ-001 round 2: three new blind judges see the same regions also enlarged two times, for both versions alike. Verify: each judge names a preference and a reason tied to a criterion. Evidence: FAIL. All three preferred `sk-code`. Two named both changes. judge6 again missed the headline and chose on the position of the empty message alone. The lead set up round 2 after seeing round 1 and before seeing any round 2 result. Verdict: FAIL.
- [x] T011 REQ-002: run `record.js --check` on all four versions. Verify: exit 0 for all four. Evidence: PASS. Exit 0 for all four, 4/4 links, 116/116 handlers, 4/4 test ids. The mode arm of About removed one hover help, whose text is now a visible description. Hover help is not in the list of point 2. Verdict: PASS.
- [x] T012 REQ-003: compute the contrast ratio of every changed text pair (`work/wcag.py`). Verify: each ratio meets its minimum. Evidence: PASS. Mode arm of About: new descriptions 15.54 to 1, minimum 4.5. Mode arm of Insights: no colour, size or weight changed. `sk-code` arm of Insights: headline 18.17 to 1. Verdict: PASS.
- [x] T013 REQ-004: check the healthy screen for edits beyond small refinements the mode offers first. Verify: the mode offered each edit before it made it. Evidence: FAIL. The mode called About "light", not "healthy", and made five edits without an offer. Its own workflow tells it to go ahead in a light case and to stop in a healthy case. The lead had called the screen healthy, the mode did not agree. Verdict: FAIL.
- [x] T014 Write the phase documents (`spec.md`, `plan.md`, `tasks.md`, `implementation-summary.md`). Verify: all four files exist. Evidence: All four files exist in this packet.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed (every check ran and has a verdict, also when the verdict is FAIL)
- [x] The four contract points each have a PASS or FAIL verdict in `implementation-summary.md`
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---

