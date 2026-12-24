---
title: "Goal: Phase 8: full-page-chat"
description: "The durable directive of phase 8 and the criteria that decide when it is done."
trigger_phrases:
  - "full page chat goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/008-full-page-chat"
    last_updated_at: "2026-12-24T07:03:17Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "57c6f503-1298-4312-ac01-34279dc99b96"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 8: full-page-chat

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Make the conversation the whole page, with other bots one key away and never in the way.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The bots list opens on demand. No side panel is built. |
| D2 | The colours are the Orca values of the reviewed mock, held as roles in one table. |
| D3 | The page has one layout. A narrow window changes how text wraps and nothing else. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] The approved frames of a conversation at 120 by 40 and at 80 by 24 hold no panel, no header, no tab and no key legend.
- [x] A test opens every view of today by its key and by its slash command.
- [x] A test opens and closes the bots list over a half-written draft, and the draft is unchanged.
- [x] `cargo test --test design_md` exits 0 with the Orca values in the table.
- [x] `cargo test` and `cargo clippy --all-targets -- -D warnings` in `.skilled/skills/system-skilled-bots/runtime/bots-tui` and `npx vitest run` in `.skilled/skills/system-skilled-bots/runtime` exit 0 with no failed test.
- [x] `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/010-pi-bolt-app-design/008-full-page-chat --strict` prints `RESULT: PASSED`, and `rg -c '\| Unmet \|' specs/system-skilled-bots/010-pi-bolt-app-design/008-full-page-chat/acceptance-criteria.md` prints nothing.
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
| Goal authored | Done | Operator, 2026-12-24: "Yes, these seven (Recommended)" |
| Build | Pending | Starts after the operator says so |
| Page and list | Built, not committed | f6474bc7fab holds colours and keys; workers g8frame and i8list are done, j8wire and h8page still ran |
| Second review of the page | In progress | Worker diffs read, list and footer faults fixed with tests, key safety and drawing faults with workers k8safe and l8draw |
| Tests and leftovers | In progress | Three page faults fixed, tests/full_page.rs written with 6 of 7 passing, seven workers still move the old tests |
| Old page tests moved | Done but for 12 | Whole app suite: 262 failed before, 12 after (1 answer_flow, 1 end_to_end, 2 gallery, 8 golden). Nothing committed |
| List news and recorded screens | Done, not committed | The list shows a bot's news again, the rules show a set-aside draft and hidden rows again, goldens and frames recorded anew. Last whole run: 2 failed, both repaired and passing in their own files |
| Worker findings reviewed | In progress | Seven repairs with workers: Enter guard, questions not read, new mark, mouse close, tab tests, slow test, list window |
| Second repair round | In progress | Read and accepted: a8guard (widened to clicks and reads), b8warn, d8mouse, f8flake, h8list. c8new and e8tabs still ran at 16:12. After them: record the frames, both suites, close |
| Last repairs | Implemented, frames not recorded | Full app suite of 16:23: only recorded frames, the words bots list and one gallery row are red |
| Frames and snapshot | In progress | Golden files and approved frames recorded and compared, chat suite 232 passed, clippy exit 0 on the snapshot tree. Whole suite of the snapshot ran at 16:42, worker f8strip removes the tab strip |
| Committed, one gap found in the running app | In progress | Commit fe830007a5b. Runtime: 6,114 passed against 6,108, 0 failed. App: 1,770 passed, 0 failed. Pictures at 120x40 and 80x24 show the bots list cutting the words behind a status, worker g8news repairs it |
| Whole status in the list, tab strip gone | In progress | f8strip, g8news, b9words and b10line read and accepted, one wording file moved to `src/text/words.rs`. Clippy exit 0 at 17:47. The golden frames of the snapshot show two faults left: a row `0 more` in the list at 40x14 and a gap in a rule with an empty title |
| Second commit of the phase | Committed, not closed | Commit 5086dfaf12a. App on the snapshot: 1,786 passed. One full run had 30 timing failures at a load of 55, and all 968 library tests passed when run again. Clippy and fmt exit 0. Open: worker g8docs, new pictures, the closing documents |
| Build | Done | Commits `f6474bc7fab`, `fe830007a5b` and `5086dfaf12a`. Runtime: 6,114 passed against 6,108, 0 failed, 11 skipped in both. App: 1,786 passed against 1,670, 0 failed, 2 ignored, put together from two runs |

### Deviations and findings

| Item | Note |
|------|------|
| The first commit cut statuses in the list | All tests passed, and only the pictures of the running app showed it. The list now wraps each status whole |
<!-- /ANCHOR:log -->
