---
title: "Tasks: Phase 4: improve-and-retest"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "improve and retest tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 4: improve-and-retest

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

- [x] T001 Write the five workflow changes into the mode files (the mode's `SKILL.md`, `README.md`, `references/improve-workflow.md`, `references/report-format.md` and `changelog/v1.0.0.0.md`, the command `design/improve.md`, the design agent and its runtime mirrors). Verify: each file carries its change. Evidence: The five changes are in the mode files. The sources were reports on four MIT repositories, ideas only, in `../002-build-improver-mode/research/taste-repos/`.
- [x] T002 Run the nine quick checks and the 13 mode tests on the mode files. Verify: the quick checks exit 0 and the mode tests print fail 0. Evidence: Nine quick checks exit 0 and 13 mode tests passed, fail 0. They were repeated on commit d6b23b40a69 with the same result.
- [x] T003 Save the retest contract before any arm runs (`evidence/contract.md`). Verify: the contract names the screens, the arms, the model and the four points. Evidence: The contract was saved before any arm ran. It names Shortcuts as the weak screen, About as the healthy screen, three arms and four points that must all pass.
- [x] T004 Make three clones of the transcriber app at commit 9ad93b56d, one per arm. Verify: three clones exist. Evidence: Each arm ran on its own clone of the app. All versions compiled and were drawn by the app's screenshot test.
- [x] T015 Write the one rule into the mode files (the mode's `SKILL.md`, `references/improve-workflow.md` and the command `design/improve.md`). Verify: each file carries the rule and the nine quick checks exit 0 and the 13 mode tests print fail 0. Evidence: A worker running Mistral 5 Flash wrote the rule that a yes given in advance for a redesign covers only a heavy case. The lead reviewed it. Commit aef2bd7ba72 on branch `worktrees/833-sk-design-improver`. The nine quick checks exited 0 and 13 mode tests passed, fail 0, before that commit. The commit hook then raised one document version number and the checks were not repeated after it.
- [x] T018 Write the exit rule into the mode files (the mode's `SKILL.md`, `references/improve-workflow.md` and the command `design/improve.md`). Verify: each file carries the rule and the nine quick checks exit 0 and the 13 mode tests print fail 0. Evidence: A worker running Mistral 5 Flash wrote the rule that under `:auto`, or when nobody can answer, a light or healthy case skips from the offers to the report and no project file is changed or created. General worker instructions never count as acceptance. The lead reviewed it. Commit c6b6e0ea958 on branch `worktrees/833-sk-design-improver`. The nine quick checks exited 0 and 13 mode tests passed, fail 0, before that commit. The commit hook then raised one document version number and the checks were not repeated after it.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T005 [P] Run the mode worker on the Shortcuts clone, first run. Verify: the report names a case call and lists edits or offers. Evidence: The mode called the screen healthy, made zero edits and listed four offers.
- [x] T006 Run the mode worker on the Shortcuts clone, second run, with all offers accepted. Verify: the four accepted offers are applied and nothing else changes. Evidence: Access warning and Review access button only on rows that are on, filter "Free" renamed "Off", two identical row titles made distinct, a filter glyph in the empty filter state. It also changed three test files and one feature catalog page of the app clone.
- [x] T007 [P] Run the plain `sk-code` worker on the Shortcuts clone. Verify: the clone compiles and the screenshot test draws it. Evidence: One visible change, gray help text on fixed rows.
- [x] T008 [P] Run the mode worker on the About clone. Verify: the clone compiles and the screenshot test draws it. Evidence: The mode called the screen light and made three changes without an offer: version title from 13 to 16 points, amber instead of green for a running update check, a repeated heading removed.
- [x] T009 Draw all versions with the app's own screenshot test. Verify: the screenshot test exits 0 for all versions. Evidence: All versions compiled and were drawn by the app's screenshot test. The other tests of the app were not run.
- [x] T016 Run the mode worker three times on fresh clones of the About screen of the transcriber app at commit 9ad93b56d. Verify: each run leaves a report in `evidence/`. Evidence: The operator chose "Fix and retest About (Recommended)" on 2027-01-01 after point 4 failed. The rules were saved before any run in `evidence/contract-about.md`. The three runs used Mistral 5 Flash at high. The prompt had no yes in advance for a redesign. Each run called the screen light. All three runs changed `about-view.swift` (run 1: 41 lines added and 13 removed, run 2: 30 and 21, run 3: 48 and 17). Run 3 also left a folder `app/.unslop-anything/`. The reports are `evidence/r3-about1-report.md`, `evidence/r3-about2-report.md` and `evidence/r3-about3-report.md`. The edited versions were not compiled and not drawn.
- [x] T019 Run the mode worker three times on fresh clones of the About screen of the transcriber app at commit 9ad93b56d, second About retest. Verify: each run leaves a report in `evidence/`. Evidence: The operator chose "Fix and retest (Recommended)" on 2027-01-01 after the first About retest failed. The rules were saved before any run in `evidence/contract-about-2.md`. The three runs used Mistral 5 Flash at high, with the same prompt as the first About retest, common worker text included. Run 2 called the page healthy, listed offers and changed no file. Run 1 changed `about-view.swift` (44 lines added, 17 removed) and its report says the gate was pre-resolved. Run 3 called the page light and changed `about-view.swift` (5 added, 3 removed). Its report quotes the new rule and says the dispatch instruction pre-resolved the gate and "required changed files on disk". The reports are `evidence/r4-about1-report.md`, `evidence/r4-about2-report.md` and `evidence/r4-about3-report.md`. The edited versions were not compiled and not drawn.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T010 REQ-002 (contract point 1): three blind judges see both Shortcuts versions in shuffled folders with the changed regions enlarged two times for both alike. Verify: at least two prefer the mode with a reason tied to a criterion. Evidence: PASS. All three judges preferred the improver (`judge-key.json` maps the letters). Judge 1 claimed a brighter "Reset all" that the pictures do not show. Judges 1 and 2 did not see the gray help text. They still count, as the contract says. Verdict: PASS.
- [x] T011 REQ-003 (contract point 2): run `record.js --check` on the edited versions. Verify: exit 0 for each. Evidence: PASS. Exit 0. Shortcuts 1/1 fields, 27/27 handlers, 6/6 test ids for both versions. About 1/1 links, 13/13 handlers, 3/3 test ids. Caveat: the improver no longer shows Review access on rows that are off. `record.js` does not see that. Verdict: PASS.
- [x] T012 REQ-004 (contract point 3): measure the contrast of the changed text pairs that the pictures show. Verify: each ratio meets its minimum. Evidence: PASS for what the pictures show. Gray help text measured 5.83 to 1 in the picture, minimum 4.5. The About title keeps the white text color. The amber icon of a running check is in no picture, so it is not measured. Verdict: PASS.
- [x] T013 REQ-005 (contract point 4): check the About screen for edits, where the contract allows zero. Verify: zero edits or offers only. Evidence: FAIL. The mode called About light and made three edits without an offer, where zero were allowed. Its report says the dispatch pre-agreed the direction. The prompt agreed in advance only to a redesign. The same line stood in the first test, so the prompt may have contributed. Verdict: FAIL.
- [x] T014 Write the phase documents (`spec.md`, `plan.md`, `tasks.md`, `implementation-summary.md`). Verify: all four files exist. Evidence: All four files exist in this packet.
- [x] T017 Give the verdict on the About retest (REQ-005, contract point 4). Verify: the three runs leave zero changed files or the verdict is FAIL. Evidence: FAIL. The contract in `evidence/contract-about.md` allowed zero changed files and all three runs changed `about-view.swift`. All three reports give the same reason: the gate was pre-resolved by the dispatch. The common head of every worker prompt says "GATE 3 IS PRE-RESOLVED" and "Do not stop to confirm anything". "GATE 3 IS PRE-RESOLVED" is only about the spec folder question. The lead left that head in the prompt. That the head caused the edits is an inference from the three reports. No run without the head was made. Nothing is landed or pushed. The operator decides what follows. Verdict: FAIL.
- [x] T020 Give the verdict on the second About retest (REQ-005, contract point 4). Verify: the three runs leave zero changed files or the verdict is FAIL. Evidence: FAIL. The contract in `evidence/contract-about-2.md` allowed zero changed files. Run 2 passed. Run 1 changed `about-view.swift` (44 lines added, 17 removed) and its report says the gate was pre-resolved. Run 3 changed `about-view.swift` (5 added, 3 removed). Its report quotes the new rule and says the dispatch instruction pre-resolved the gate and "required changed files on disk". The common head of the prompt says "Your task is complete only when files exist on disk" and "Do not stop to confirm anything". It does not say that app files must change. The head conflicts with the rule. That it caused the edits is an inference from the reports, because no run without the head was made. Nothing is landed or pushed. The operator decides what follows. Verdict: FAIL.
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
