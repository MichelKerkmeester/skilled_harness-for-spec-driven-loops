---
title: "Goal: Closer to Pi screens"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "closer to pi screens goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens"
    last_updated_at: "2026-12-30T04:20:00Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "4e07eca7-2fef-4ba0-87bb-d1c2af08826c"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Closer to Pi screens

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** All seventeen approved screens stand in the real bots terminal app, close to Pi-Bolt, with every safety step of an answer kept.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | `scratch/proposals/` is the design. Where a proposal and a safety rule of `scratch/RULES.md` disagree, the safety rule wins. |
| D2 | A question and a permission open with nothing chosen, and every answer takes two steps: choose, then send. The checks of a permission are not touched. |
| D3 | No screen shows a fact the app does not have. |
| D4 | DeepSeek Flash high writes the specs. Mistral 5 Flash at high effort builds through the Vibe CLI, with the proposal pictures, texts and notes of its screens. A second run of it reviews each package and the lead reads each diff. |
| D5 | Phase 001 lands first, because 002 and 003 stand on its shared look. Builders never share a file at the same time. |
| D6 | A setting changed on screen acts at once and is kept in one small file under the config folder of the user. A start flag, `NO_COLOR` and `BOTS_NO_MOTION` always win over it. |
| D7 | Tabs say Question 1 to Question 8. No new runtime field. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:binding -->
## 2. BINDING

**Read the child goal before working a phase.** Each is authoritative for its
phase and binds as if written here.

| Phase | Goal document |
|-------|---------------|
| 001 | `001-conversation-and-start/goal.md` |
| 002 | `002-questions-and-permissions/goal.md` |
| 003 | `003-lists-and-settings/goal.md` |
| 004 | `004-picture-check-and-docs/goal.md` |

**Precedence.** Decisions above outrank child detail. Child detail outranks any
summary of it. Name a conflict rather than resolving it silently.

**Stop.** Only the criteria below decide done. An evaluator sees the objective
string, not these files.
<!-- /ANCHOR:binding -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `004-picture-check-and-docs/pictures` holds 34 PNG files of the running app, one for each proposal at 120 and at 80 columns, and `review.md` beside it holds no open P0 or P1.
- [x] `cargo test` and `cargo clippy --all-targets -- -D warnings` in `.skilled/skills/system-skilled-bots/app` exit 0 with no failed test, on macOS and on Linux.
- [x] `npx vitest run` in `.skilled/skills/system-skilled-bots/backend` exits 0 with no failed test, on macOS and on Linux.
- [x] `rg -c '\| Unmet \|' specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens -g acceptance-criteria.md` prints nothing.
- [x] `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens --strict --recursive` prints `RESULT: PASSED`.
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
| Split into four phases | Done | `recommend-level.sh --loc 4000 --files 40 --architectural` printed Level 3 and phase score 40/50 |
| Specs of the four phases | Done | DeepSeek Flash high wrote them, the lead read and amended each |
| Phase 001, all screens | Closed, on main as bcd4eb14382 | The lead read the diff and the last fresh review names no open P0 or P1 |
| Phase 001, tests and recordings | Pass on Linux and macOS | The app jobs of run 52766370035 on 96f25aa5dbe are green on both systems. The macOS job failed before in one test that slept 17 ms where it asked for 3, and the copy check failed on a version line. Both are repaired |
| Phase 001, comparison with the proposals | Done | The footer names tokens, cost and model on every conversation page now |
| Phase 002, card rules, six screens, ask rows | Built, attacked and reviewed in copies | The attack on the guard of a yes found no P0 or P1. The review of the screens named four P1 and the lead refuted each against the code. It did not cover batch clicks, mono looks and take-back |
| Phase 003, settings file and list state | Built and reviewed in a copy | 1070 library tests pass, 21 file and environment cases start right |
| Phase 003, list screens and keys | Merged, reviewed and repaired in a copy | The lead read the seven repairs, 1074 library tests pass before the merge |
| Merged copy, tests joined | The frame and flow tests are in, and the panes and live suites pass | 160 and 42 passed on Linux. The four frozen safety tests equal those on main |
| Merged copy of the three phases | Library tests and lint pass | 1102 passed, 0 failed on Linux. A fresh review of the lists found no P0 or P1 |
| Phase 003, old filters | Removed in the merged copy | The three filter entries, the folding groups and their keys are gone |
| Merged copy, five design gaps | Closed in the merged copy, a fresh review runs | The steps of a run that asks stand above its ask, a folded question leaves while a list is open, the health list keeps the quiet place row, the reinstall words are right and one blank row parts the keys from the footer. 1116 library tests pass and lint of all targets exits 0 on Linux |
| Merged copy, whole suite | Passes on Linux | The run of 2026-12-30 had two failures in document tests. Both are repaired and passed on their own again, with the format check and lint |
| Merged copy, last code review | No open P0 or P1 | A fresh Mistral 5 Flash answered seven questions with probes and named only P2 notes |
| Speed of the gap change | No cost | The slow card test took 63 and 59 s without it and 56 and 64 s with it |
| Phases 002 and 003 | Closed, on main as 03833c97562 | The app suite passed with 2163 tests on Linux and on macOS in GitHub run 52803717013 |
| Phase 004, pictures and version | 34 pictures stand, the hub is at 1.19.0.0 | Taken again at 3e3095ee7e2. No release and no tag |
| Phase 004, review rounds | Closed, P0 0 and P1 0 after round 2 | Round 1 named the grey box behind a path in 16 pictures, repaired in 3e3095ee7e2. The other P1 was refuted. `review.md` holds every finding |
| Whole goal | Met | Run 52817959416 on 3e3095ee7e2: app 2163 passed on both systems, backend 7021 passed on Linux and 7029 on macOS, 0 failed, lint exits 0 |
| Checked again on 2026-12-31 | Still met | A later push broke two older backend tests, repaired in 1424c0278ad. Run 52888568263 on that commit: app 2163 passed on both systems, backend 7062 passed on Linux and 7071 on macOS, 0 failed |
| Checked again on 2026-12-31, second time | Still met | A push of that morning broke 17 backend tests on both systems, repaired in 452b238e010. Run 52928444616 on 1bb2c02e9d0: app 2163 passed on both systems, backend 7131 passed on Linux and 7140 on macOS, 0 failed, lint exits 0 |
| Checked again on 2026-12-31, third time | Still met | Run 52935438693 on 398ccbbc83a: app 2163 passed on both systems, backend 7131 passed on Linux and 7140 on macOS, 0 failed, lint exits 0. One timing fault in an old macOS test was repaired first |

### Deviations and findings

| Item | Note |
|------|------|
| Frame and choice | In a window of 32 by 8 to 40 by 8 the card says `Enlarge for Yes` with nothing chosen, and Enter sends the yes chosen before. The card is drawn twice and only the second verdict is kept. The repair lets an answer go only when the last drawn frame showed that answer as chosen |
| Group picture at 80 | The approved picture says 8 lines and accounts for 7, so its `13 lines below` cannot be true. The app counts 15. AC-006 of phase 001 gets the true count |
| Held Enter | A key held down repeats after half a second, which passed the 350 ms wait. A held Enter chose and sent. Enter on a question no longer opens Send, and an Enter sends only 700 ms after the last Enter that did something. The single question fault is older and stands on main until 002 lands |
| Small window card | After a window is made very small, 30 by 8 or 80 by 9, a yes can be sent while the folder is off screen, or while a long command is cut with no mark. An Enter that waits behind a change of size sends for a size nobody saw |
| Rows without a name | At 24 columns the state words and the time leave no cell for the name of a bot in the bots list. The lead found it in the test changes of phase 003, and a worker repairs it in the copy |
| Settings at 40 by 10 | A failed save shows only the start of its message there, so the reason cannot be read. Repair it with the tests of 003 |
| Linux container | Without Node the smoke test cannot start its stand-in command, and without an init process ended children stay and three tests fail. Two smoke tests failed once under the load of four suites and passed four times alone |
| Text typed on a run page | It never counts as the answer to a question of that bot, because no question stood on that screen. The letter `a` alone no longer asks why a run failed, `/ask why` does |
| Paging and drafts | The fresh review of the run page repairs found that Page Up and Page Down skip a line while a run works or a message is queued, and that `/ask why` typed on a run page joins a standing draft. The arrow keys still reach the line and a click on the hint works. Both are new in the copy and are being repaired |
| Small differences left | Thoughts stay italic. A path in backticks kept its code ink until review round 1 of phase 004 named it a P1. It wears the accent since 3e3095ee7e2. The start footer names no model before a first run, as no record holds one |
| Send clicks | On the screens of today a click on `←/→ to change the end` sends a standing yes, and a long command hides its folder while the yes can be sent. Both are older than this packet, stand on main and are repaired with 002 |
| Ask rows left out of the join | The rows `● Ask 1 question` and `✻ Waiting for your answer` stood in one copy only and were missing in the joined one. A capture run on 2026-12-30 showed it. Both commits are in the joined copy now |
| Work of a run that asks | The backend lists no run for a question, so the steps of that run leave the transcript once it asks, also the sentence the proposals draw above the ask. The id of a question is the id of its run, so the app can read those steps without a new field. To be repaired in the joined copy |
| List over a folded question | With the bots or health list open, the folded question still stands above it and the health footer names a listener in the place of the folder. The proposals draw neither. To be repaired in the joined copy |
| Refused starts | A bot that waits refuses each new start and lists it as a run. The waiting line stays through such entries |
| Delivery states | The runtime writes `delivered`, never `sent`. The run page drew a success as stopped until its repair |
| Edit in a group | The diff stands open until the operator folds it. The group pictures draw it folded, the done and failed pictures open |
| Building ahead | 002 is built in copies on the shared look. It lands after 001, as D5 says |
| 002 and 003 land together | Their commits are interleaved in the copies, so the lead joined both on the finished 001 in one copy. 001 still lands first, as D5 says |
| 002 and 003 share one file | `app/src/keys/mod.rs`. The key actions of 002 land there first, then the first package of 003 starts |
| Effort in the footer | Drawn only from the suffix of the model id, as in `deepseek-v4.1-flash#high` |
| Answered bots | The menu entries that listed only the bots with an answered question went with the filters, as the spec of 003 says. No other list shows them alone |
| Age of stale data | The bots list says `stale` and no longer how old the read is |
| End of a standing yes | The marks around the end time take no click any more. The arrow keys change it |
| Theme row | Reads `dark` or `mono`. `system` is an old name for dark in the app |
| D4 amended | On 2026-12-30 the operator moved the building and the reviews from Sonnet 5.6 to Mistral 5 Flash at high effort. The work before that day was built by Sonnet |
| D6 is the lead's choice | The operator approved a settings screen that changes values. Where they are kept was not said |
| Tighter question box | The operator asked for it on 2026-12-30. The proposals of the six question and permission screens are redrawn to it, see the log of phase 002 |
| First macOS run on GitHub | On 2026-12-30 the app job of main failed on macOS in one test, `interposer_holds_a_report_cut_after_its_escape`. The app lets a lone escape go after 15 ms and the slow runner slept longer between the two halves. The test measures its gap now, in the copy of phase 001. The app is not changed |
| Captures on the server | The final pictures come from the app running in a Linux container on the server, so the key reads `Alt+Up` as the proposals show. The PNG files are drawn there too since 2026-12-30. A trial drew all 34, and the one compared with its proposal has the same size, face and colours |
| Tests on the server | On 2026-12-30 the operator asked for the tests to leave this Mac. Builds, tests and lint run on the Linux server, and the macOS proof comes from GitHub |
| All work on the server | On 2026-12-30 the operator said "Run all work and tests on cloud" and "Dont do locally". The five Vibe workers on the Mac were stopped, their files and notes are kept, and they go on on the server |
| Workers on the server | The Vibe runs work in the agents container with its standing sign-in, each in a copy of its own. Cargo runs beside it in a build lane that takes checked arguments only. A trial run proved the way before the three open pieces went on |
| Order of the bots list | The app lists a failed bot before one that works, the bots picture draws them the other way round. The spec asks for attention order and the health picture agrees with the app, so the app stays |
<!-- /ANCHOR:log -->
