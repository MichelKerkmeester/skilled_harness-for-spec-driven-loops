---
title: "Implementation Plan: Phase 2: small-window-fixes"
description: "Build the early answer fix and five units in the Rust terminal app: a question view with fixed answers, short key hints, one view below 60 columns, clearer bot rows and whole values. Each unit has its own tests and golden frames."
trigger_phrases:
  - "small window fixes plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 2: small-window-fixes

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Rust 1.92.0, one crate: `.skilled/skills/system-skilled-bots/runtime/bots-tui` |
| **Framework** | ratatui 0.30 and crossterm 0.29 |
| **Storage** | None |
| **Testing** | `cargo test`, golden frames in `tests/golden/`, design frames in `design/` |

### Overview
The app changes in one shared step, one fix and five units, one per approved proposal. All work stays in the crate and its documents. Reducer tests prove that answers are sent or held, and golden frames prove what each small size draws.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] `cargo test --locked` on the crate manifest passes before the first change
- [ ] The mockups in `../scratch/small-window/page.html` were read
- [ ] Decision Q002 in `../decision-record.md` was read

### Definition of Done
- [ ] All acceptance criteria met
- [ ] The crate gate of section 5 passes and prints no failed test
- [ ] Every document of the list in section 5 updated
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
State, reducer and pure drawing. The crate has fixed layers and `tests/architecture.rs` checks which layer may use which. Colors, glyphs and borders stay in `src/style/`.

### Key Components

**Shared step, line breaks** (`src/text/mod.rs`)
- `wrap` and `wrap_joined` break at spaces. A word wider than the line breaks after its last `/` that fits, else after its last `-` that fits, else by character.
- A break inside a word keeps the mark `Join::Cut`, so a copy joins the parts again. The function `wrap()` in `../scratch/small-window/mocks.py` shows the rule.

**Early answer** (`src/state/mod.rs`, `src/update/mod.rs`, `src/update/lists.rs`)
- Add one flag to `State`: `question_owed`. Without it the reducer cannot know that a key was meant for a question that is still being read.
- `NextNeedsYou` sets it when `inbox.last_ok_at` is `None` and `inbox.error` is `None`. The toast says `Reading the questions`.
- While it is set, every key is swallowed except Esc, Alt+N, exit, suspend and redraw. Esc clears it. This check must stand before the `early_draft` branch in `reduce` (`src/update/mod.rs:168`), or the number still lands in the draft.
- When the inbox read lands, clear the flag and call `open_next_waiting`. When it fails, clear the flag and say `Questions not read`. A draft typed before Alt+N stays.
- When the inbox error is already there, Alt+N says `Questions not read` and not "nothing waits on you".

**Unit 1, question view** (`src/layout/overlay.rs`, `src/layout/chat.rs`, `src/components/question_card.rs`, `src/update/overlay.rs`, `src/app.rs`)
- Below 80 columns the open question fills the page and hides the list. New constant `QUESTION_PAGE_BELOW = 80` in `src/style/metrics.rs`. From top to bottom: top line, the rule `QUESTION  n of m`, the bot name with the deadline, the question, the answers, a rule, the send line and the key line. Below 40 columns the deadline stands alone.
- From 80 columns the approved card stays. The same split applies inside its box, so only the question scrolls. At 80x12 this is what makes the send possible.
- The question area gets the rows that are left. At least one row is kept for it. When rows are short, each answer that is not chosen is cut to one line and the chosen answer is shown whole. A chosen answer that still does not fit scrolls after the question.
- While part of the question was not seen, the area ends on `↓ N more lines` and the send line reads `Enter Read on`. Enter then scrolls by one area height less one line. When all was seen it reads `Enter Send`.
- **Seen means drawn.** `State` gets `question_seen`: the item id, the wrapped text width and the furthest line that a frame drew. `App::try_draw` (`src/app.rs:747`) updates it after a frame was drawn without error. It must not be updated in the reducer, because `src/app.rs:944` handles every waiting key before the next frame. Another item, another text or another width starts it from zero.
- `SendArmed`, `ApproveOnce`, `Deny` and `GrantConfirm` in `on_overlay_action` check `question_seen` in place of `card_shows`. The chosen answer must still be on the screen in the last drawn frame (`cursor_on_card` today). Choosing with a number stays possible at any time and sends nothing. The mouse path `card_reply_at` goes through the same check.
- `on_resize` (`src/update/mod.rs:451`) and the page read (`src/update/reads.rs:248`) place the question by its cursor: `reveal_cursor` when `follows_cursor` is set, else `reveal_card`.
- While a question is open no marker says `Ctrl+O read all`, because the key is not bound there. `split_line` in `src/components/timeline_event.rs` cuts the name before it drops the deadline.

**Unit 2, keys and failures** (`src/components/footer_keys.rs`, `src/components/header.rs`, `src/state/attention.rs`)
- Each hint may have a short form, such as `Enter Send answer 1` and `Enter Send`. `fit` first uses the full forms, then short forms from the last hint to the first, then drops from the last hint. The status keeps its room before any hint but the first.
- Order of hints: Enter, Esc, Tab, then the rest. In run detail `Esc Back` is first.
- The top line shows, by priority: `Questions not read`, `N need you`, `N failed`, then the read age. The read age goes first when room is short and is not drawn below 60 columns.
- `MAY NEED YOU`: the source is `status.rows`, rows with kind `needs-you` and state `needs-you` of the own identity. It is used only while `inbox.last_ok_at` is `None` and `inbox.error` is set. No new read is needed. It is a second heading text for the group `NeedsYou` and not a new group, so `Group::ALL` keeps six entries.

**Unit 3, one view below 60 columns** (`src/layout/frame.rs`, `src/state/mod.rs`, `src/screens/mod.rs`, `src/keys/shell.rs`)
- The zone that holds the keys decides: `Zone::Panel` draws the list, `Zone::Pane` draws the page. Each fills the whole body. No second field is needed.
- Delete `page_expanded`, `stacked_rows`, `stacked_panel_rows`, the `STACKED_*` constants, `stack_body`, `draw_stacked_panel`, `strip_lines`, `COLLAPSE_HINT`, `Hit::List`, `ExpandPage`, `CollapsePage`, `STACK_ROWS` and the conditions `StackedPanel` and `Expanded`.
- `body_rect` and `body_rows` always measure the full page below 60 columns, also while the list is shown, so scroll places do not move when Tab is pressed.
- Tab switches. Enter on a bot shows its page. Esc on the page goes back to the list. Alt+N shows the question. The right end of the top line reads `Tab List` on the page and `Tab Page` on the list.
- `chat_first_choice` (`src/update/chat.rs:314`) picks the list below 60 columns. When the draft already holds words it stays on the page, so typed words are not lost.
- `on_click` and `panel_hit_at` ask only the view that is drawn.
- Text starts at column 2 below 60 columns and at `SPEAKER_COLUMN` (7) from 60. Put this in one function in `src/layout/chat.rs` and use it in `chat_text_budget`, `turn.rs`, `timeline_event.rs`, `question_card.rs` and `transcript_rows`, or copying by mouse takes the wrong cells.
- 005 adds its live view here as a third screen. Do not build a hook for it now.

**Unit 4, bot rows** (`src/components/sidebar.rs`)
- `panel_name_line`: mark and name only. A name that is too long keeps its start and its ending with `…` between. `mid()` in `mocks.py` shows the cut.
- `panel_news_line`: five columns in, then the age, then the text. A bypass mark takes the place of the age.
- `panel_question`: the last sentence when it ends on `?`, else the first line as today.
- A working bot shows its age and today's words. It never shows output text.

**Unit 5, whole values** (`src/state/health.rs`, `src/layout/palette.rs`, `src/components/health_page.rs`, menu, help, first run)
- `run_rows` keeps every line of the answer. The answer, the kept files, the tree and the branch stand above `WHAT HAPPENED`.
- `health_page_rows` wraps fields, steps, results and facts as it already does for details. Row count and drawing must come from the same function, or the scroll end is wrong.
- `pane_frame.rs:267`: a pane with height 0 draws no composer row. Today `.max(1)` forces one.
- Menu words: run `start a run now`, stop `stop the run at work`, pause `hold its schedule`, resume `start its schedule again`, enable `let it run`, disable `keep it from running`, print `copy chat to the shell`, health `what each bot needs`. A run entry reads `run 6m ago  ⊘ stopped, …`. The last panel row shows the real command of the chosen entry. The confirm line still names the real command.

### Data Flow
A key becomes an action. The reducer changes `State` and returns effects such as `ChatSend` or an answer write. The app draws the state. After a drawn frame the app records the seen part of the open question. The next Enter reads that record.

### Order of the units and what may run side by side

| Unit | Files of its own | May run beside | Must wait for |
|------|------------------|----------------|---------------|
| Shared step | `text/mod.rs` | nothing | - |
| Early answer | `state/mod.rs`, `update/mod.rs`, `update/lists.rs` | 5 | Shared step |
| 1 | `update/overlay.rs`, `update/reads.rs`, `update/mod.rs`, `app.rs`, `state/mod.rs`, `layout/overlay.rs`, `layout/chat.rs`, `question_card.rs`, `scroll_marker.rs`, `timeline_event.rs`, `keys/overlay.rs`, `metrics.rs`, `screens/mod.rs`, `screens/bot_page.rs` | 5 | Early answer |
| 2 | `footer_keys.rs`, `header.rs`, `status_line.rs`, `state/attention.rs`, `screens/bot_panel.rs`, `sidebar.rs` | 5 | 1 |
| 3 | `layout/frame.rs`, `layout/chat.rs`, `metrics.rs`, `state/mod.rs`, `state/context.rs`, `keys/shell.rs`, `keys/mod.rs`, `screens/*`, `update/mod.rs`, `update/chat.rs`, `turn.rs`, `timeline_event.rs`, `question_card.rs`, `footer_keys.rs`, `header.rs` | 4 and 5 | 2 |
| 4 | `sidebar.rs` | 3 and 5 | 2 |
| 5 | `state/health.rs`, `state/palette.rs`, `layout/palette.rs`, `health_page.rs`, `help_panel.rs`, `first_run.rs`, `pane_frame.rs`, `palette_panel.rs` | the early answer and 1 to 4 | Shared step |

All units share `tests/golden.rs`, `tests/golden/*.txt` and the documents. So the golden task and the document task of a unit run one unit at a time. While one unit records frames, no other unit edits the crate. Phases 003 and 004 also edit `USER-GUIDE.md`, `ARCHITECTURE.md` and the playbook index, so `../shared-contract.md` section 5 holds for T060, T061 and T064.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `on_overlay_action` in `src/update/overlay.rs` | Decides if an answer is sent | update | Tests in `tests/answer_flow/` |
| `card_shows` in `src/layout/chat.rs` | Says if the whole question is drawn at once | update | `rg -n 'card_shows' src` lists every caller, each one reviewed |
| Docked answer panel (`row_shown` path in `src/update/overlay.rs`) | Answers without a card | unchanged | Existing tests in `tests/answer_flow/prompt_list.rs` stay green |
| `State::stacked`, `page_expanded` and their readers | Two views below 60 columns | delete | `rg` for the deleted names prints nothing |
| `wrap` and `wrap_joined` callers | Layout, help, confirm lines, chat | update | Lib tests of `text`, `layout`, `state::help` |
| Runtime CLI in `runtime/lib/` | Writes the JSON the app reads | not a consumer | No file under `runtime/lib/` changes |
| Documents and playbook | Describe the screen | update | List in section 5 |

Required inventories:
- Same-class producers: `rg -n 'ChatSend|early_draft|chat_first_choice' src` for every way a key can reach a message.
- Consumers of changed symbols: `rg -n 'page_expanded|stacked|ExpandPage|CollapsePage|strip_lines|SPEAKER_COLUMN|card_shows|Hit::List' src tests design README.md`.
- Matrix axes for the send rule: size (eight sizes of REQ-002), kind of answer (picked, typed), seen (no, yes, burst without a draw).
- Algorithm invariant: no answer effect exists unless `question_seen` covers the last question line for this item, text and width and the whole chosen answer was in the last drawn frame. Hostile cases: burst of Enter, resize between choose and send, question text that changes while it is open.
<!-- /ANCHOR:affected-surfaces -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

- **Setup** proves the baseline and changes the line breaks.
- **Implementation** builds the early answer fix, then units 1 to 5.
- **Verification** updates the design frames and the documents, runs the crate gate and checks the real screen.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Line breaks, hints, top line, bot rows, run detail, menu, help, first run | `cargo test --lib` |
| Integration | Early answer, sending at every size, burst, resize, page read, one view below 60 columns | `cargo test --test answer_flow`, `--test chat`, `--test panes` |
| Frames | New golden entries at 24x24, 40x12, 40x24, 60x24, 80x12 and 80x24, only the sizes a unit changes | `cargo test --test golden` |
| Manual | The real binary in a terminal with the test executor of the playbook, no paid model | tmux, scenario `phone-grid.md` |

**Crate gate**, with `M=.skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml`, in this order. Each command exits 0:

```text
cargo fmt --check --manifest-path $M
cargo clippy --locked --manifest-path $M --all-targets -- -D warnings
cargo test --locked --manifest-path $M
cargo build --release --locked --manifest-path $M
```

Then compare the two design files with their packet copies, as `.github/workflows/bots-runtime.yml:256` does.

**Frames.** Record golden frames only with `BOTS_GOLDEN_WRITE=1`. Read the diff of every changed frame before you keep it. Record design frames only with `design/write-frames.sh`. It stops when more than ten frames change. Set `BOTS_FRAMES_ACCEPT=1` only after each named frame was read.

**Documents that describe changed behavior.** Paths stand under `.skilled/skills/system-skilled-bots/`.

| Document | What changes |
|----------|--------------|
| `runtime/bots-tui/design/DESIGN.md` | Body layout, header line, bot rows, question card, run detail, key hints |
| `runtime/bots-tui/README.md` and the folder READMEs under `src/` and `tests/` that name a changed part | Keys, layout, removed names |
| `USER-GUIDE.md` | Terminal screen section: bots panel, status bar, run detail, key tables, answering, small sizes |
| `ARCHITECTURE.md` | The bots panel, near line 764 |
| `skilled-bot-status/references/terminal-screen.md` | Key table, header line, panel, status bar, run detail, answering, smallest frame |
| `feature-catalog/terminal-screen/terminal-screen.md` | Layout, keys, sizes |
| `feature-catalog/feature-catalog.md`, `feature-catalog/operator-loop/needs-you-answer.md` | Summary and the answer steps |

| Playbook scenario | Unit |
|-------------------|------|
| `terminal-screen/next-waiting-and-advance.md` | Early answer and 1 |
| `terminal-screen/inbox-pane-answers.md`, `terminal-screen/more-below-marker.md`, `terminal-screen/crisp-panes.md` | 1 |
| `terminal-screen/mouse-click-targets.md` | 1 and 3 |
| `terminal-screen/footer-row-action.md`, `terminal-screen/claude-code-look.md` | 2 |
| `terminal-screen/phone-grid.md`, `terminal-screen/real-window-look.md`, `terminal-screen/short-and-narrow-terminals.md` | 1, 2 and 3 |
| `terminal-screen/startup-chat-first.md`, `terminal-screen/tabs-and-navigation.md` | 3 |
| `terminal-screen/activity-fold.md`, `terminal-screen/working-run-age-and-quiet-reason.md`, `terminal-screen/bots-column-attention-order.md` | 3 and 4 |
| `terminal-screen/failed-reason-and-fresh-done.md`, `terminal-screen/every-defined-bot.md`, `bot-identity/screen-alias-bots-column.md` | 4 |
| `terminal-screen/health-page.md`, `terminal-screen/help-and-command-menu.md`, `terminal-screen/menu-answer-entries-and-initials.md`, `terminal-screen/startup-welcome-and-last-bot.md` | 5 |
| `manual-testing-playbook.md` | Index rows of every scenario above |

Playbook paths stand under `manual-testing-playbook/`. Read each scenario and correct every line that no longer matches. A scenario that turns out to match stays as it is.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Rust 1.92.0 and the crates in `Cargo.lock` | External | Green | Nothing can be built. No new crate is added |
| Decision Q002 | Internal | Green | Unit 3 would break the older decision D001 |
| Phase 001 | Internal | Not needed | None |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: an answer is sent that the operator did not see whole, or the app cannot be used at 80x24.
- **Procedure**: commit each unit on its own, then `git revert` the commit of the unit that broke. Units 4 and 5 can be reverted alone. Revert unit 3 before unit 1, because both change `src/layout/chat.rs`. After a revert run the crate gate again. No stored data changes, so there is nothing to convert.
<!-- /ANCHOR:rollback -->

---


---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Early answer ──► Unit 1 ──► Unit 2 ──► Unit 3 and Unit 4 ──► Verification
   └────────────────────► Unit 5 ─────────────────────────────────────────┘
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | None | All units |
| Implementation | Setup | Verification |
| Verification | All five units | Phase 005 |
<!-- /ANCHOR:phase-deps -->

---
