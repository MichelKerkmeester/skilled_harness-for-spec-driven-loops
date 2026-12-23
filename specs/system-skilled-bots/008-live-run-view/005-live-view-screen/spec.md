---
title: "Feature Specification: Phase 5: live-view-screen"
description: "Adds a full live view to the bots terminal app. Ctrl+T shows every step of a running or finished run, from 24 to 160 columns."
trigger_phrases:
  - "live view screen"
  - "phase 5 live view screen"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 5: live-view-screen

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-22 |
| **Branch** | `worktrees/795-live-run-view` |
| **Parent Spec** | ../spec.md |
| **Phase** | 5 of 7 |
| **Predecessor** | 004-pi-and-vibe-steps |
| **Successor** | 006-chat-and-bots-list-steps |
| **Handoff Criteria** | One step row component draws a step at any width, and the gallery test holds it. The crate gate passes |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 5** of the Live view of what each bot does and a terminal app that works in small windows specification.

APP is `.skilled/skills/system-skilled-bots/runtime/bots-tui`. The shapes come from `../shared-contract.md`. The screens come from `../scratch/live-view/mockups/frames.txt`.

**Scope Boundary**: This phase changes the terminal app, its tests and its documents. It changes no file under `runtime/lib` and not `.skilled/bin/bots.cjs`. The step block in the chat and the current step in the bots list belong to phase 006. Search and copying a step belong to phase 007.

**Dependencies**:
- Phase 002 has landed. Below 60 columns the app shows the list or the page, one at a time. The live view becomes the third such screen
- Phase 003 has fixed the output and the exit codes of `bots show <bot> --follow --jsonl`. This phase is built and tested against a fake CLI, so it does not need the real recorder
- Phase 004 is the previous folder, not a build dependency. The two phases touch different files

**Deliverables**:
- A follow reader on its own thread
- A bounded store that merges records into steps
- One step row component, which phase 006 uses again
- The full view on `Ctrl+T`, with its keys, its honest gaps and its place in the command menu
- Recorded frames at eight widths, and one speed check
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
While a bot works, its page draws one row: `run working`. The operator cannot see its thinking, its commands or its file changes, and after the run only the result is left. Phase 003 makes the steps readable from the command line, but the app does not show them.

### Purpose
The operator presses `Ctrl+T` and reads every step of the shown bot's run, live or afterwards, in any window from 24 columns up.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
Run in the worktree on 2026-12-22, before phase 003. No key is bound to `Ctrl+T`, and the command does not know `--follow`.

```text
$ rg -n "Ctrl\('t'\)" .skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys; echo "exit=$?"
exit=1
$ node .skilled/bin/bots.cjs show nobot --follow --jsonl 2>&1 >/dev/null | head -1
bots: unknown option: --follow
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Read `bots show <bot> --follow --jsonl` in one long-lived child on its own thread
- Keep at most 2,000 steps, merged by record type and id
- Draw one step in a component that works at any width, folded or open
- Show the full view on `Ctrl+T` and from the command menu, with its keys and its follow and hold behavior
- Say plainly what a runtime does not share, what is missing and when nothing was kept
- Measure the time of one update and one redraw with a full store

### Out of Scope
- The step block in the chat, the step in the bots list and `Alt+J` and `Alt+K` inside the view - phase 006 owns them
- `Ctrl+F`, `n`, `N`, copying a step and the run's file changes so far - phase 007 owns them. The footers in `frames.txt` already name `Ctrl+F Find` and `Alt+J Next bot`. This phase does not draw those hints, because the keys would do nothing
- A moving mark for a running step - the elapsed time already changes each second, and the app keeps its working mark still on purpose
- Word-by-word text - the contract records whole steps only
- Selecting text with the mouse inside the view - no phase of this packet plans it. Phase 007 copies the whole picked step with a key. The terminal's own selection still works
- A bump of the payload contract number 2 - it would force every operator to rebuild

### Files to Change

All paths start at APP unless they start with a dot or `specs/`.

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `src/model.rs` | Modify | `StepRecord` and its parts, read with missing and unknown fields allowed |
| `src/text/mod.rs` | Modify | `plain_output`, the cleaner for tool text |
| `src/cli/argv.rs`, `src/cli/mod.rs` | Modify | `follow_argv` and the new module |
| `src/cli/follow.rs` | Create | The line reader. Without it no code can read a child that stays open, since `read_output` waits for the end of the output |
| `src/data.rs` | Modify | `FollowWorker`, one thread that runs one follow child at a time |
| `src/app.rs` | Modify | Hand the two new effects to the worker, stop it on quit, keep keys out of the paste detector |
| `src/state/messages.rs`, `src/state/mod.rs`, `src/state/context.rs`, `src/state/palette.rs` | Modify | New messages, effects, state fields, key context and menu command |
| `src/state/live.rs` | Create | The step store and the view's own state. The chat state cannot hold them, since its lines are rebuilt for every frame |
| `src/keys/mod.rs`, `src/keys/shell.rs`, `src/keys/chat.rs`, `src/keys/health.rs`, `src/keys/tests.rs` | Modify | `Context::Live`, the actions, the opening keys and the counts |
| `src/keys/live.rs` | Create | The view's key rows. Each zone keeps its rows in its own file |
| `src/update/mod.rs`, `src/update/shell.rs` | Modify | Route messages, keys, wheel, clicks and the menu command |
| `src/update/live.rs` | Create | Open, close, pick, fold, scroll, hold and the one function that starts and stops the reader |
| `src/layout/live.rs`, `src/layout/mod.rs`, `src/style/metrics.rs` | Create and modify | The view's rectangles and the cached rows of each step. The key logic and the drawing must read the same sizes |
| `src/components/step_row.rs`, `src/components/mod.rs` | Create and modify | One step as lines. Phase 006 draws the same component in the chat |
| `src/components/footer_keys.rs` | Modify | The `LIVE` mode and its hints |
| `src/screens/live_run.rs`, `src/screens/mod.rs` | Create and modify | Draw the view and return before the page is laid out |
| `tests/fixtures/bots`, `tests/fixtures/payloads/steps.jsonl` | Modify and create | The fake CLI learns `show --follow` |
| `tests/common/live.rs`, `tests/common/mod.rs`, `tests/live.rs` | Create and modify | Shared states, the flow tests and the speed check |
| `tests/golden.rs`, `tests/golden/`, `tests/gallery.rs`, `tests/gallery/states.rs`, `tests/pty_smoke.rs` | Modify | Frames, component states and the real key byte |
| `design/DESIGN.md`, `README.md`, `src/*/README.md`, `tests/README.md`, `tests/fixtures/payloads/README.md` | Modify | The view, its keys and the new files |
| `design/mockups.md`, `design/chat-mockups.md` and their two copies under `specs/system-skilled-bots/003-openbot-parity-build/` | Modify only if an existing frame changes | `design/write-frames.sh` writes them together |
| `.skilled/skills/system-skilled-bots/skilled-bot-status/references/terminal-screen.md` | Modify | The twelfth key context and its keys |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/cli/follow.rs
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/live.rs
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/live.rs
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/live.rs
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/live.rs
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/live_run.rs
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/step_row.rs
.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/live.rs
.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/fixtures/bots
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | `Ctrl+T` opens the live view of the shown bot from the bots panel, from its page and while a message is typed. The command menu opens it with `live`. `Ctrl+T`, `Esc` and `Ctrl+C` close it. After closing, the draft, the caret, the chat position and the zone that holds the keys are as they were. `Ctrl+C` changed: see ADR-001 in `decision-record.md` |
| REQ-002 | Records with the same `type` and `id` become one step, and a later record replaces only the fields it carries. Unknown fields and types are ignored. Every record type of the contract has a drawn form, except `usage` and `run`, which feed the title and the status line |
| REQ-003 | The app runs at most one follow child. That child and its process group are gone within 1 second after the view closes, the shown bot changes, the app quits or the run ends |
| REQ-004 | The view follows the newest step until the reader moves up or folds a step. Then no new step moves a drawn row, and the status line counts the new steps. `End` follows again |
| REQ-005 | At 24, 32, 40, 60, 80, 100, 120 and 160 columns, with at least 8 rows, every row fits and the footer names `Esc`. Below 100 columns the view takes the whole screen. From 100 columns the bots panel stays at its left. An ASCII frame holds only ASCII, and a mono frame holds the same symbols as the color frame |
| REQ-006 | An open question goes first. While a question card or prompt is open, `Ctrl+T` does nothing. When one opens over the live view, the view closes. While a question waits, the view's status line says so and names `Alt+N`, at every width. Both keys changed: see ADR-001 in `decision-record.md` |
| REQ-007 | Text from a step is drawn as plain text after a second cleaning. No escape code, control character or invisible direction mark reaches a cell. Markdown and links in it stay plain characters. Thoughts and speech changed: see ADR-001 in `decision-record.md` |
| REQ-008 | The view says what it does not know. It covers a model that shares no thinking, a runtime that reports a step only at its end, output that was cut, each `gap` record, a run with no steps kept, a run that ended without an `end` record and older steps the app left out |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-009 | Steps are folded at first. A failed step shows its last lines, an edit up to four changed lines, or two below 60 columns, and any other step one line and a count. `Enter` opens and folds the picked step. The failed step changed: see ADR-001 in `decision-record.md` |
| REQ-010 | A CLI without `--follow` gives `This bots runtime has no live view yet` and is not asked again in this session. A record with a higher `v` gives a line that asks for a rebuild. A reader that stops early while the run still works is started again with `--after <last seq>` when the next page read lands |
| REQ-011 | With 2,000 stored steps, one batch of 10 records plus one redraw at 160x50 takes at most 100 ms at the slowest in a release build. The reader sends at most 10 batches per second |
| REQ-012 | `i` opens the run detail of the followed run, and closing it returns to the view. `Ctrl+T` in a run detail opens the live view of that run, so an older run can be read too |
| REQ-013 | A click, a drag or the wheel never reaches the page that is hidden under the view. The wheel scrolls the steps |
| REQ-014 | When a new run of the same bot starts, a view that follows switches to it. A view that is held stays on the old run and says that a new run started, until `End` |
| REQ-015 | `DESIGN.md`, `terminal-screen.md`, the app's README files and the help panel name the live view, its context and its keys |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `cargo test --locked` for the crate exits 0, and the eight recorded widths are in `tests/golden/panels.txt`
- **SC-002**: The speed check prints a slowest time of at most 100 ms
- **SC-003**: After the flow tests, no fake follow child is left running
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Phase 002 changes `footer_keys.rs`, `state/mod.rs`, `state/context.rs` and the frames | High if both are built at once | Start after 002 passed its gate. Read its result in T001 |
| Dependency | Phase 003 builds the exit codes of `../shared-contract.md` section 2 | Medium | T001 checks them against the built command. The mapping lives in one function, `follow_outcome` |
| Risk | Slow drawing at a high step rate. The chat rebuilds all its lines for each frame | High | Own store, cached rows per step, an early return before the page is laid out and the speed check |
| Risk | Some terminals may keep `Ctrl+T`. On macOS a terminal that is not in raw mode turns it into a status signal | Medium | The menu command is a second way in. A pseudo-terminal test sends the real byte. The operator tries his own terminals |
| Risk | A follow child outlives the app when the app is killed with SIGKILL | Low | The child ends by itself when the run ends. No clean-up can run after SIGKILL |
| Risk | A reply that lands while the view is open could move the chat's place | Low | The view gets its own rectangles. `body_rect` keeps its meaning, so the chat is measured as before |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: One batch of 10 records plus one redraw takes at most 100 ms at the slowest with 2,000 steps at 160x50, in a release build. That is the time between two batches
- **NFR-P02**: The reader sends at most 10 batches per second, so a fast run causes at most 10 redraws per second

### Security
- **NFR-S01**: The app opens no file of the run folder. It reads steps only through the CLI
- **NFR-S02**: No step text reaches a message draft, a command, a link target, the terminal title or a notice

### Reliability
- **NFR-R01**: A failed reader never changes the chat, the panel or a run. It leaves one line in the view
- **NFR-R02**: Quitting the app with an open view returns within 1 second
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a run with no steps file draws `No steps were kept for this run.` and the hint `i Run detail`
- No run yet: a bot that never ran draws `This bot has no run yet.`
- Maximum input: at step 2,001 the oldest step leaves the store, and the first row says how many earlier steps are not shown
- Broken line: a line that is not a record is counted, and the view draws one line for it. The reader goes on
- Failure path: the reader's error line from the CLI stands in the view, cleaned. The steps already read stay. The error line changed: see ADR-001 in `decision-record.md`
- Window below 24 columns or 8 rows: the app draws its one size line, as today. The view is still open after the window grows
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 20/25 | About 40 files in one crate, 7 of them new source files |
| Risk | 13/25 | A new thread and child, and a new key context. No runtime file changes |
| Research | 5/20 | Shapes, screens and code paths are known. Phase 003's exit codes are read at the start |
| **Total** | **38/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Do the operator's own terminals pass `Ctrl+T` through? UNKNOWN until he tries it. It does not block, because the menu opens the same view.
<!-- /ANCHOR:questions -->
