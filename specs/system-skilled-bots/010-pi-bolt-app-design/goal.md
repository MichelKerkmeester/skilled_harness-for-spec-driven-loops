---
title: "Goal: Pi-Bolt design for the bots terminal app"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "pi bolt app design goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design"
    last_updated_at: "2026-12-27T15:40:00Z"
    last_updated_by: "claude-code"
    recent_action: "Landed phase 018 on local main"
    next_safe_action: "Review the Linux jobs after the next approved push"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "8a63323f-fb08-4c37-a1b0-5d12b07879f1"
      parent_session_id: null
    completion_pct: 94
    open_questions: []
    answered_questions: []
---
# Goal: Pi-Bolt design for the bots terminal app

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** The operator follows and answers a bot in the bots terminal app the way Pi and Pi-Bolt show their own work, without a stored secret on the screen and without a yes that was not meant.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Phases are built by number. |
| D2 | A live thought or output passes the hold-back rule first, so secrets stay hidden. |
| D3 | Every answer takes two clicks on real buttons: one chooses, one on `Send` sends. |
| D4 | Workers: `opencode-go/muse-ember-1.1`, 4 to 12 side by side, each with own files. The goal of 023 names its own. The lead reads each diff and tests. |
| D5 | Opus judges the pictures of 003, 004 and 013, by the rounds of the goal of 013. |
| D6 | A bot runs with a real model only after the operator agreed. |
| D7 | Code from Pi or Pi-Bolt keeps its MIT notice in `THIRD-PARTY-NOTICES.md`. |
| D8 | Look, keys and Orca colours follow the mock of 006, without its side panel. Permission checks never weaken. |
| D9 | Linux counts as much as macOS. Done means both suites pass on real Linux and in CI there. |
| D10 | Each change also updates the README, screenshots, design system, skill and related docs. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:binding -->
## 2. BINDING

**Read the child goal before working a phase.** Each is authoritative for its
phase and binds as if written here.

| Phase | Goal document |
|-------|---------------|
| 001 | `001-research-pi-bolt-terminal-design/goal.md` |
| 002 | `002-buttons-and-mouse/goal.md` |
| 003 | `003-pi-look/goal.md` |
| 004 | `004-live-thoughts-and-text/goal.md` |
| 005 | `005-live-command-output/goal.md` |
| 006 | `006-research-pi-chat-ux-parity/goal.md` |
| 007 | `007-safe-answers-and-small-fixes/goal.md` |
| 008 | `008-full-page-chat/goal.md` |
| 009 | `009-one-transcript/goal.md` |
| 010 | `010-quiet-tools/goal.md` |
| 011 | `011-working-line-input-and-slash/goal.md` |
| 012 | `012-questions-and-approvals/goal.md` |
| 013 | `013-whole-screen-check/goal.md` |
| 014 | `014-bots-list-over-lower-part/goal.md` |
| 015 | `015-six-picture-findings/goal.md` |
| 016 | `016-linux-servers/goal.md` |
| 017 | `017-component-pages/goal.md` |
| 018 | `018-design-system-folder/goal.md` |
| 019 | `019-app-folder/goal.md` |
| 020 | `020-readme-and-commands/goal.md` |
| 021 | `021-state-pictures/goal.md` |
| 022 | `022-one-call-refresh/goal.md` |
| 023 | `023-closer-to-pi-screens/goal.md` |

**Precedence.** Decisions above outrank child detail. Child detail outranks any
summary of it. Name a conflict rather than resolving it silently.

**Stop.** Only the criteria below decide done. An evaluator sees the objective
string, not these files.
<!-- /ANCHOR:binding -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `rg -c '\| Unmet \|' specs/system-skilled-bots/010-pi-bolt-app-design -g acceptance-criteria.md` prints nothing.
- [x] `cargo test` and `cargo clippy --all-targets -- -D warnings` in `.skilled/skills/system-skilled-bots/app` exit 0 with no failed test.
- [x] `npx vitest run` in `.skilled/skills/system-skilled-bots/backend` exits 0 with no failed test, the hold-back test among them.
- [x] The `pictures` folders of phases 003, 004 and 013 hold PNG files of the running app, and the `review.md` of each holds no open P0 or P1.
- [x] Both suites pass on Linux as a user without root rights, and the Linux jobs of `Bots Runtime Tests` are green on main.
- [x] `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/010-pi-bolt-app-design --strict --recursive` prints `RESULT: PASSED`.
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
| Goal authored | Done | Operator, 2026-12-23: "No opencode go anymore only use  mistral 5 flash max swarm cli vibe as workers", then "Add to goal, state, loops" |
| 002-buttons-and-mouse | Done | Commits `df4ab29adc9` and `5b62e4aebcd` |
| 003-pi-look | Done | Commit `879c506ee63`. 1,658 tests passed, 0 failed, and no open P0 or P1 |
| 004-live-thoughts-and-text | Done | Commit `720c0911a83`. vitest: 6,082 passed against 6,034, 0 failed, 10 skipped in both. App: 1,659 passed, 0 failed |
| 005-live-command-output | Done | Commit `5b58ef7d4c3`. vitest: 6,103 passed against 6,082 before this phase, 0 failed, 10 skipped in both. App: 1,662 passed against 1,659, 0 failed |
| 006-research-pi-chat-ux-parity | Done | Four reviews of the mock are done, the last one in the Orca colours. The operator chose the design and has a private page. The start of a build is open |
| 013-whole-screen-check | Done | Commit `42f8254de55`. Runtime: 6,119 passed against 6,115, 0 failed, 11 skipped in both. App: 1,956 passed against 1,920, 0 failed, 2 ignored. Reviews: P1 6, then 1, then 0, never a P0 |
| All five criteria | Met | On merge `c4ace491080`: no `Unmet` row. App: 1,956 passed, 0 failed, 2 ignored, clippy exit 0. Runtime: 6,119 passed, 0 failed, 11 skipped, typecheck exit 0. 25, 10 and 72 PNG files in the picture folders and no open P0 or P1. Strict recursive validation: 14 of 14 `RESULT: PASSED`. Landing waits for the operator |
| 001-research-pi-bolt-terminal-design | Done with a limit | The close of the research loop is refused, limit 1 of its `implementation-summary.md` |
| 007-safe-answers-and-small-fixes | Done | Commit `68ee255ff2d`. Runtime: 6,108 passed against 6,105, 0 failed, 11 skipped in both. App: 1,670 passed against 1,662, 0 failed, 2 ignored |
| 008-full-page-chat | Done | Commits `fe830007a5b` and `5086dfaf12a`. Runtime: 6,114 passed against 6,108, 0 failed, 11 skipped in both. App: 1,786 passed against 1,670, 0 failed, 2 ignored, put together from two runs |
| 010 and 011 in work | In progress | Accepted 2026-12-24: b10group, f11short, o13docs, n13play. r12safe found one P1, a hidden slash command that Enter ran, repaired by f11short. e10fix and c10open are accepted too, c10open without the key Ctrl+V it invented. Accepted documents: q13play, s13play, w13fix, x13fix, y13docs. a12wire is accepted but for two faults, which b12fit and p11line repair. z14proof reports which criteria a test proves, g14gaps and h14chain close the gaps. e10view, d10copy, b12fit, g14gaps and h14chain run, p11line waits for the first two |
| Phases 010 and 011, seven workers read | In progress | Accepted: e10view, z14play, l11gal, g14gaps, d10copy, h14chain, k11hint. Gallery 5 passed, 0 failed. Running: b12fit, n10edit, p11line |
| Phases 010 to 012, next workers read | In progress | Accepted: b12fit, n10edit, a14play, b14guide, c12open, d12keys, e12slip, g13ask. By hand: the newest edit of a run at work stands whole, and the question screen says why a yes waits for its folder. Questions and cards: 218 passed, 0 failed. Running: p11line, f13ask |
| Phases 010 to 012, the last workers read | In progress | Accepted: p11line, f13ask and five document workers. By hand: the slash list counts the fixed rows with the shared counter, and four tests got the new row. Frames recorded. Runtime: 6,115 passed, 0 failed, 11 skipped. The whole app suite is still to be read |
| App suite read, repairs started | In progress | Suite of 22:50: 11 failed in 5 files, clippy and fmt exit 0. Three question screen faults repaired: answer_sizes 5, answer_flow 76, card_frames 23 and question_screen_frames 19 passed, 0 failed. Open: the held page change is not compiled, old expectations in conversations, gallery, live and pty_smoke |
| Repairs toward the mock | In progress | The first pictures of phase 013 were read against the mock. Whole app gate before them: 1,880 passed, 0 failed, 2 ignored, clippy and fmt exit 0. Five Vibe workers repair at once: a16line (working line), e16sent (sent line), b16indent (column of the steps), c16diff (colours of an edit), d16keys (Alt+S over a question) |
| Repairs toward the mock, read | In progress | Accepted: d16keys (Alt+S over a question), a16line (one working line above the input) and e16sent (the sent line). Open: b16indent, c16diff and a scrolled reader that moves when a send starts. Runtime suite of 23:18: 6,115 passed, 0 failed, 11 skipped, typecheck exit 0, to run again since tests were added |
| Phases 009 to 012 committed | In progress | Commit `d90e80ac3eb`, factory tests apart in `f2766fd0021`. App: 1,911 passed, 0 failed, 2 ignored, clippy and fmt exit 0. Two Vibe workers bring the question screen to the look of the mock and take raw text out of the bots list, before the Opus review |
| Night order | Active until 2026-12-25 07:00 | Operator, 2026-12-24 about 23:05: "Dont stop and wait on me to answer a question. Continue autonomously untill i wake up at 6/7". No questions, recommended options are taken and logged. Landing, releases and real-model runs still wait for a yes. The graph stands in `.skilled/skills/.state/pi-chat-build/NIGHT-LOOP.md` |
| 009 to 012 | Done | Commit `cd2add82e77`. Runtime: 6,115 passed against 6,114, 0 failed, 11 skipped in both. App: 1,920 passed against 1,786, 0 failed, 2 ignored |
| 009 to 012 | Done | Commits cd2add82e77 and 42bef7782cc. App: 1,920 passed, 0 failed, 2 ignored. Review round 1 of 013 started |
| 014-bots-list-over-lower-part | Done | Commits `dd313d74561` and `154fe3bf799`. App: 1,958 passed against 1,956, 0 failed, 2 ignored. Runtime: 6,119 passed in both |
| 015-six-picture-findings | Done | Commit `b7172256a71`. App: 1,961 passed against 1,958, 0 failed, 2 ignored. Runtime: 6,119 passed in both, 0 failed, 11 skipped |
| All five criteria again | Met | On commit `b7172256a71`: no `Unmet` row. App: 1,961 passed, 0 failed, 2 ignored, clippy exit 0. Runtime: 6,119 passed, 0 failed, 11 skipped, typecheck exit 0. Strict recursive validation: 16 of 16 `RESULT: PASSED`. Pushed as `5b30dccf60f` after the operator's yes |
| 016-linux-servers | Done | Commit `b0664f423dd`. Linux: runtime 6,088 passed, 0 failed, 44 skipped, app 1,961 passed, 0 failed, 2 ignored. macOS: runtime 6,121 passed, 0 failed, 11 skipped, app 1,961 passed, 0 failed, 2 ignored. The Linux jobs run after the push |
| Linux jobs | Met | On `2dc7cf9fb9c`, run 51765590725: all eight bots jobs green, five of them on Linux, and 16 of 16 workflows. The push before it failed one test on a shared millisecond, repaired in `eb9029dd0ee` |
| 017-component-pages | Done | The whole app suite: 2000 passed, 0 failed. Clippy and fmt exit 0. It changes nothing in the app, so the suite of the runtime and the proof on Linux stand |
| 018-design-system-folder | Done | Commit `9daf6b1c037` on local main. App: 2,004 passed on macOS and on Linux, 0 failed, 2 ignored. The app itself did not change. The Linux jobs run after the next push, which needs a yes |

### Deviations and findings

| Item | Note |
|------|------|
| D4 amended for phase 023 | Operator, 2026-12-30: "Lets build all proposals use deepseek flash high to write specs, etc snd implement with soment 5.6 mediums be sure to give them the proposal reference" |
| Several questions now in scope | The same order covers the two screens with several questions. The payload already holds them, so no runtime field is added |
| D1 and D5 shortened | Room for the rows of phases 019 to 021. The build order stands in `spec.md`, the rounds in the goal of 013 |
| Standing rule added | Operator, 2026-12-27: "Add to loop, goal, state that we keepnroot readme, screenshots, design system, skill and related updated" |
| The last open criterion is met | On 262d5fe89c6, run 52150038636: every Linux job is green, the three suite parts, the timers, the pictures, the vault, the drill and the app. Two macOS parts still ran when this was read |
| Phases 019 to 021 planned | They fall under the same criteria, so those are checked again when each phase lands |
| D4 amended: worker model | Operator, 2026-12-27: "only cheap muse ember", "Use muse high" and "For non complex" |
| Loops and workers paused | Operator, 2026-12-25 about 09:51: "opencode go is running out of usage so we need to pause all work regartding loops". Phase 016 has no worker and is finished inline |
| D2, D7 and D9 shortened again | A few words fewer to make room for phase 017. The rules are the same |
| D1 to D6, D8 and D9 shortened | Fewer words so the goal fits its length limit. The rules are the same |
| D9 added, criterion added | Operator, 2026-12-25: "Make sure it works perfect on linux", "As most servers are linux", "Add to loop goal state etc" |
| Prebuilt Linux app | Operator, 2026-12-25: "Yes, add them" to ready-built versions for Intel, AMD and ARM. A release still waits for a yes |
| D4 amended: another fallback | Operator, 2026-12-25: "Use opencode go with muse ember". The weekly limit of Vibe ends 2026-12-30 |
| D4 amended: a fallback for the workers | Operator, 2026-12-24 about 23:15: "Keep using cli vibe swarm as planned, fallback to deepseek opencode go 1214 max flash if needed" |
| D4 amended | Operator, 2026-12-24: "Increase or maximize mistral 5 flash max cli vibe swarm parallelism" |
| D4 amended again | Operator, 2026-12-24: "we prefer 4 to 12 agents. But needs to be effictive and not overtaking each others work or making it slower by over paralisation" |
| Criteria opened again | The seven new phases fall under the same criteria, so all five are open until those are built |
| Goal written after phases 001 and 002 | The packet ran without a goal until the operator asked for the worker rule to stand in one |
<!-- /ANCHOR:log -->
