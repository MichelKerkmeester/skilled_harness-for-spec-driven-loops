---
title: "Feature Specification: Phase 1: conversation-and-start"
description: "The shared conversation look and the eight conversation and start screens of the bots terminal app, close to Pi-Bolt and true to the facts the app holds."
trigger_phrases:
  - "conversation and start"
  - "phase 1 conversation and start"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 1: conversation-and-start

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-29 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 1 of 4 |
| **Predecessor** | None |
| **Successor** | 002-questions-and-permissions |
| **Handoff Criteria** | The eight screens draw as proposed at 120 by 40 and 80 by 24, the shared look stands and the app suite passes |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 1** of the Closer to Pi screens specification.

**Scope Boundary**: The shared look of a turn, the footer and the input. The eight screens done, command, queued, failed, group, group-open, run and start. Questions, permissions, lists and settings are not changed here.

**Dependencies**:
- The frozen decisions D1 to D7 of the parent goal
- The proposals in `scratch/proposals/`
- The safety rules in `scratch/RULES.md`

**Deliverables**:
- One closing line for a turn and no run row or left clock
- The two quiet footer rows and the two accent rules round the input
- The eight named screens at 120 columns and at 80 columns
- The run detail page drawn as a conversation page
- Passing key, mouse, mono and ASCII checks
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Today a run row with a left clock stands above the work. The input says `Message shop-helper` between two grey rules. The footer carries one line with `repo (main)`. The working line hides the tokens it gives. A failed test output has no red rule. The run detail opens as a page with a `RUN DETAIL` header and a key legend bar. An empty conversation shows two centred lines.

### Purpose
The operator reads one calm transcript in the look of Pi-Bolt, with one closing line for each turn, two quiet footer rows and the input between two accent rules. No screen shows a fact the app does not hold.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ cat specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/scratch/references/app-120-rest.txt
22:42  ✓ done in 21s · 8 steps
 ● Edit src/cart/discount.ts                                                                                       +3 -1
   ◦ Changed: src/cart/discount.ts keeps a set of the codes it has used.
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 ❯ Message shop-helper
────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
repo (main) · shop-helper
$ cat specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/scratch/references/app-120-command.txt
22:27  ✓ done in 1m · 3 steps
 ✶ Running ./scripts/test.sh 3… (36s)                                                                       Ctrl+T Steps
$ cat specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/scratch/references/app-120-queued.txt
 ✶ Running grep -rn applyDiscounts src… (36s)                                                               Ctrl+T Steps
$ cat specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/scratch/references/app-120-failed.txt
22:42  × failed after 21s · 8 steps
 ● Run npm run lint (Ctrl+O to toggle)                                                                  exit 1 · 2 lines
$ cat specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/scratch/references/app-120-group.txt
22:42  ✓ done in 21s · 7 steps
 ● Read 2 files, searched for 2 patterns, ran 1 shell command · 1 failed (Ctrl+O to toggle)
$ cat specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/scratch/references/app-120-group-open.txt
 ● Run ./scripts/test.sh (Ctrl+O to toggle)                                                             exit 1 · 8 lines
$ cat specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/scratch/references/app-120-empty.txt
                                               shop-helper · 3 bots ready
                                                       No run yet
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Land the shared look of a turn: a mark in column 1 and text in column 3, one blank row between blocks, one closing line for a turn, two quiet footer rows and two accent rules round the input
- Draw the done, command, queued, failed, group and group-open screens as their proposals show them
- Draw the run detail page as a conversation page with a red closing line and one dim hint line
- Draw the start header with the bare name, the keys that matter and the bot count
- Add the narrow red rule for failed test lines and the lines above fold inside a transcript
- Keep Ctrl+T, Ctrl+O, Alt+Up, Esc and the mouse routes working
- Draw every screen at 120 by 40 and 80 by 24, under colour, mono and ASCII

### Out of Scope
- The questions and permissions screens of phase 002, which build on this shared look
- The bots, health and settings lists of phase 003
- The design-system pages, pictures and guides of phase 004
- A new runtime field for question labels or any other fact
- Any change to the checks of a permission or to the two steps of an answer
- A new field for the model, the effort, context use or a percentage done

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-skilled-bots/app/src/layout/chat.rs` | Modify | Closing line row, one blank row between blocks, mark and text columns |
| `.skilled/skills/system-skilled-bots/app/src/layout/chat/kept.rs` | Modify | Kept run rows with the lines above fold and Edit and Run as own rows |
| `.skilled/skills/system-skilled-bots/app/src/layout/chat/talk.rs` | Modify | Run head rows and the steps link that the closing line replaces |
| `.skilled/skills/system-skilled-bots/app/src/layout/chat/block.rs` | Modify | The block of last steps under the working line at both widths |
| `.skilled/skills/system-skilled-bots/app/src/layout/live.rs` | Modify | Shared fold that gives the last lines and the count above them |
| `.skilled/skills/system-skilled-bots/app/src/components/turn.rs` | Modify | Turn marks in column 1 and the quiet stopped reply |
| `.skilled/skills/system-skilled-bots/app/src/components/timeline_event.rs` | Modify | Run head row removal and the closing row draw hook |
| `.skilled/skills/system-skilled-bots/app/src/components/working_line.rs` | Modify | Tokens out, step count and the 80 column wording |
| `.skilled/skills/system-skilled-bots/app/src/components/footer_keys.rs` | Modify | Two quiet footer rows with place, tokens, cost and model |
| `.skilled/skills/system-skilled-bots/app/src/components/composer.rs` | Modify | Input between two accent rules with the accent prompt |
| `.skilled/skills/system-skilled-bots/app/src/components/welcome.rs` | Modify | Start header with the bare name, key rows and dim notice |
| `.skilled/skills/system-skilled-bots/app/src/components/step_row.rs` | Modify | Narrow red rule for failed output lines and the red failed count |
| `.skilled/skills/system-skilled-bots/app/src/components/health_page.rs` | Modify | Run detail page drawn with the conversation rows and footer |
| `.skilled/skills/system-skilled-bots/app/src/state/timeline.rs` | Modify | Closing line words and missing fact cases |
| `.skilled/skills/system-skilled-bots/app/src/state/health.rs` | Modify | Run detail rows in plain words and the red closing line |
| `.skilled/skills/system-skilled-bots/app/src/state/mod.rs` | Modify | Run detail treated as a conversation for drawing and title rows |
| `.skilled/skills/system-skilled-bots/app/src/state/context.rs` | Modify | Run detail keys kept open for the steps view |
| `.skilled/skills/system-skilled-bots/app/src/screens/bot_page.rs` | Modify | Queued block, start notice placement and closing line draw |
| `.skilled/skills/system-skilled-bots/app/src/screens/live_run.rs` | Modify | Steps view kept reachable from the page and the run detail |
| `.skilled/skills/system-skilled-bots/app/src/screens/mod.rs` | Modify | Run detail drawn through the conversation path |
| `.skilled/skills/system-skilled-bots/app/src/layout/palette.rs` | Modify | Run detail geometry beside the health sheet |
| `.skilled/skills/system-skilled-bots/app/src/keys/health.rs` | Modify | Esc, Ctrl+T and the failed run why route kept on the run page |
| `.skilled/skills/system-skilled-bots/app/src/style/sheet.rs` | Modify | Accent roles and the two new glyphs with ASCII stand-ins |
| `.skilled/skills/system-skilled-bots/app/src/style/look.rs` | Modify | Glyph fields for the queued arrow and the accent reply bullet |
| `.skilled/skills/system-skilled-bots/app/design-system/tokens/tokens.json` | Modify | Token export kept in step with the style sheet |
| `.skilled/skills/system-skilled-bots/app/tests/chat.rs` | Modify | Closing line, footer, composer and missing fact cases |
| `.skilled/skills/system-skilled-bots/app/tests/chat/queued.rs` | Modify | Queued block and take back cases |
| `.skilled/skills/system-skilled-bots/app/tests/chat/working_line.rs` | Modify | Working line tokens, steps and width cases |
| `.skilled/skills/system-skilled-bots/app/tests/chat/quiet.rs` | Modify | Group line and red output line cases |
| `.skilled/skills/system-skilled-bots/app/tests/chat/transcript.rs` | Modify | Kept steps and lines above cases |
| `.skilled/skills/system-skilled-bots/app/tests/panes/timeline.rs` | Modify | Run detail transcript cases |
| `.skilled/skills/system-skilled-bots/app/tests/panes/first_run.rs` | Modify | Start header cases for 0, 1 and many bots |
| `.skilled/skills/system-skilled-bots/app/tests/gallery.rs` | Modify | Gallery entries for the new states |
| `.skilled/skills/system-skilled-bots/app/tests/golden.rs` | Modify | Golden case list for the changed screens |
| `.skilled/skills/system-skilled-bots/app/tests/golden/chat.txt` | Modify | Golden frames at 120 by 40 and 80 by 24 |
| `.skilled/skills/system-skilled-bots/app/tests/golden/mockups.txt` | Modify | Golden mockup frames for the changed look |
| `.skilled/skills/system-skilled-bots/app/tests/live.rs` | Modify | Steps view and run detail reachability cases |
| `.skilled/skills/system-skilled-bots/app/tests/full_page.rs` | Modify | Key and mouse cases on the full page |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/skills/system-skilled-bots/app/src/layout/chat.rs
.skilled/skills/system-skilled-bots/app/src/components/step_row.rs
.skilled/skills/system-skilled-bots/app/src/components/health_page.rs
.skilled/skills/system-skilled-bots/app/src/components/welcome.rs
.skilled/skills/system-skilled-bots/app/src/components/footer_keys.rs
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | The done screen draws as `scratch/proposals/done-120.txt` and `done-80.txt`. No run row and no left clock stand above the work. The diff ends on line 12. The reply bullets are `◉` in accent with bold labels. One quiet closing line `✻ Turn took 21s (8 steps · 22:42)` stands after the reply. Two quiet footer rows and two accent rules round the input close the page. |
| REQ-002 | The command screen draws as `scratch/proposals/command-120.txt` and `command-80.txt`. The finished turn closes with one line `✻ Turn took 1m (5 steps · 22:27)`. The finished turn shows its Read, Edit and Run rows. The working line adds tokens out. At 80 columns the working line drops the step count so it stays on one row. |
| REQ-003 | The queued screen draws as `scratch/proposals/queued-120.txt` and `queued-80.txt`. The held line stands above the working line as `Queued: <line>` and `↳ Sends when this reply is in · Alt+Up takes it back`. The working line counts 4 steps and shows tokens out. The footer shows no tokens and no cost before a first run ends. |
| REQ-004 | The failed screen draws as `scratch/proposals/failed-120.txt` and `failed-80.txt`. A red closing line reads `✻ Turn failed after 21s` then the dim `(8 steps · 22:42) · /ask why for the reason`. The input box stays empty. The lint error stands in a file outside the diff. |
| REQ-005 | The group screen draws as `scratch/proposals/group-120.txt` and `group-80.txt`. The failed call stays inside the group line as `· 1 failed`. The Edit and the green Run follow as rows under it. The closing line counts 9 steps. At 80 columns the group line drops the Ctrl+O hint and the last blank row so the story fits. |
| REQ-006 | The group-open screen draws as `scratch/proposals/group-open-120.txt` and `group-open-80.txt`. The first test run fails. Then the Edit stands. Then a Run passes all 66 tests. Then the answer stands. The second search is for `discount.active` at line 8. Red test lines follow REQ-011. At 80 columns each run shows the end of its output under `▸ N lines above` and the view shows `↓ 15 lines below · PgDn`, the true count where the picture says 13. |
| REQ-007 | The run screen draws as `scratch/proposals/run-120.txt` and `run-80.txt`. No page header and no key legend bar stand. A red closing line reads `✻ Run failed after 4m 12s` then the dim `(24 Nov 21:50 · 2 of 3 runs done since approval)`. The run id line reads `Run 20261124T205000Z-aa11bb22`. The check, folder and lines added use plain words. One dim hint line `/ask why for the reason · Ctrl+T shows the steps · Esc goes back` stands above the input. This page today is drawn by `src/components/health_page.rs` (`draw_health` and `run_title`) from rows in `src/state/health.rs` (`run_rows`). |
| REQ-008 | The start screen draws as `scratch/proposals/start-120.txt` and `start-80.txt`. A bare `bots` header stands in accent bold with no version number. Five key rows stand for `/`, `/bots`, `Ctrl+N`, `Ctrl+T` and `Ctrl+D` with their plain words. A dim notice `shop-helper has no conversation yet. Write a message to start one.` stands with no mark. With 3 bots the `/bots` row reads `to see all 3 bots`. With 1 bot it reads `to see 1 bot`. With 0 bots the start header does not draw and the first-run page stands. The footer shows the model only when a run record holds it. |
| REQ-009 | The shared transcript look holds on every screen in this phase. A mark stands in column 1 and its text in column 3. One blank row stands between blocks. No run row and no left clock stand above the work. A turn closes with one closing line. Two quiet footer rows stand under the input. Two accent rules close round the input. The model stands at the right by its own name: the part after the last `/` of the id. When the id carries an effort suffix, as `deepseek-v4.1-flash#high` does, the effort follows as ` · high`. An id without a suffix shows the name alone. |
| REQ-010 | The closing line uses only facts the app holds. Outcome and length come from `src/state/timeline.rs::run_standing`. The step count comes from `src/state/live.rs::step_count`. The clock is the local time the run began from `local_clock` and `run.at`. A done line and a stopped line draw quiet. A failed line draws red before its dim bracket and names `/ask why for the reason`. When the step count is missing its item and its separator are dropped. When the clock is missing its item and its separator are dropped. When both are missing no brackets draw. When the length is missing the word is `ended` and any known items stay in brackets. While a run is still running no closing line draws and the working line stands above the input. A run stopped by the operator reads `Turn stopped after <length>` in quiet ink with no `/ask why` hint. |
| REQ-011 | Only inside the output of a tool call whose state is `failed` a line that opens on `✗` or `×` turns red in full. On a line without a cross only the phrase `<n> failed` with n of 1 or more turns red, so `0 failed` stays dim, and the rest stays dim. Every other output line stays plain or dim. A passed line and a passing count never turn red. A final answer never turns red. A failed call's folded last line stays red as today. |
| REQ-012 | No screen shows a fact the app does not hold. Orca colours stay and yellow `needs` stands only on what waits for the operator. No side panel draws. A question and a permission keep nothing chosen and two steps to answer and their checks are not touched. Invented data stands in tests and fixtures only. A stop by the operator is never drawn as a failure. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-013 | Above the input the working line shows the moving star, what runs, the elapsed time, tokens out as `↓ <n> tokens`, the step count and the steps key. At 120 columns it reads `(36s · ↓ 52 tokens · 2 steps · Ctrl+T shows them)`. At 80 columns it drops the step count and reads `(36s · ↓ 52 tokens · Ctrl+T steps)`. |
| REQ-014 | The queued block is two rows above the working line. Row one reads `Queued: <first held line>` and row two reads `↳ Sends when this reply is in · Alt+Up takes it back`. The block holds one line and a longer line ends in the ellipsis. The held line adds no step to the count and the working line counts the run's own steps alone, 4 steps here. |
| REQ-015 | The group line keeps a failed call in the same sentence as `· <n> failed`. The dot takes failed ink and the failed phrase takes error ink while the rest stays plain. A denied call reads `· 1 denied` and an ended call reads `· 1 stopped`. Edit, web, MCP, agent and other calls never fold and keep their own rows. When the row narrows the hint goes whole first, then the words cut with the ellipsis, and the failed count stays whole as long as it fits. |
| REQ-016 | Ctrl+T still opens the steps view from the page, the bots panel, an open card and the run detail and closes it from the steps view. Ctrl+O toggles tool output on the page. Alt+Up takes the queued line back into the draft and sends nothing. A click on a group line toggles its calls. A click on the working line's steps key opens the steps view. A click on the queued line takes it back. On the run detail Esc goes back and Ctrl+T shows the steps of that run. |
| REQ-017 | At 80 by 24 every one of the eight screens draws in 80 columns and 24 rows. No row cuts a word in the middle and no key hint needed to act is lost. The working line drops the step count. The group line drops the Ctrl+O hint. Long tool output folds to its last lines under `▸ N lines above` and the transcript shows `↓ N lines below · PgDn` where more lies below. |
| REQ-018 | Under mono the frame keeps the same symbols as the colour frame and only drops ink. Under ASCII every new glyph has a stand-in in `src/style/sheet.rs`. The star is `*`, the queued arrow is `->`, the reply bullet is `o`, the separators and rules are ASCII. No screen depends on colour to say failed, stopped, done or waiting. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `cargo test --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml` exits 0 with no failed test.
- **SC-002**: The golden frames hold the closing line and the two footer rows at 120 by 40 and 80 by 24.
- **SC-003**: Every one of the eight proposal states has a golden frame or a test case at both approved sizes.
- **SC-004**: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/001-conversation-and-start --strict --quiet` prints `RESULT: PASSED`.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The parent goal decisions D1 to D7 | High | The bits from `D1` to `D7` are copied into `goal.md` and any change is an amendment |
| Dependency | The proposals in `scratch/proposals/` and the rules in `scratch/RULES.md` | High | Every screen requirement names its proposal file and the safety rule wins |
| Dependency | Phases 002 and 003 wait for the shared look | High | Phase 001 lands first and its handoff criteria gate the next phase |
| Dependency | `tests/design_md.rs` reads `app/design-system/tokens/tokens.json` | Med | Phase 001 updates the token export alone and leaves pages and pictures to phase 004 |
| Risk | A shared layout change breaks the ask or permission screens of phase 002 | High | The whole app suite checks every old frame and every key case |
| Risk | A new glyph has no ASCII stand-in | Med | Every glyph is added to `src/style/sheet.rs` with a stand-in and the ASCII frame check proves no high byte |
| Risk | The screen shows a fact the app lacks such as a model before a run or an effort the model id does not carry | High | Missing facts are dropped and the finding is written in `goal.md` section 4 |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: N/A, this phase adds no read and no process, it only draws state the app already holds.

### Security
- **NFR-S01**: No screen draws a fact the app does not hold and no context use, no percentage done and no effort that the model id does not carry is drawn.
- **NFR-S02**: No credential is read and no file outside the app test fixtures is written by the screen.

### Reliability
- **NFR-R01**: Each of the eight screens draws at 120 by 40 and 80 by 24 without panic.
- **NFR-R02**: Mono and ASCII frames keep the same symbols and structure as the colour frame.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: with 0 bots the first-run page draws and the start header stays away. With a chosen bot and no messages the start header draws. The second footer row leaves the right side empty when no run record holds a model.
- Maximum input: a long queued line ends in the ellipsis. A long group line keeps its failed count while it fits. Long tool output folds to its last lines under the lines above marker.
- Failure path: a failed run draws a red closing line with `/ask why for the reason`. A missing step count drops its item. A missing clock drops its item. A stopped run draws a quiet line with no failure hint.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 12/25 | One shared conversation look and eight screens across layout, components and state |
| Risk | 10/25 | The shared look is the base for phases 002 and 003 |
| Research | 4/20 | The proposals and the rules were measured before |
| **Total** | **26/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None.
<!-- /ANCHOR:questions -->

---
