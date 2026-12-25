# Fact-check of the rewritten playbook scenarios (worker v13chk)

Scope: the 24 files that `git diff --name-only` prints for
`.skilled/skills/system-skilled-bots/manual-testing-playbook/bot-identity/*.md` and
`.../terminal-screen/*.md`. Every added sentence about the screen was compared with the
working-tree source in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src` (paths below
stand there). The tree is mid-rewrite (58 modified files under `runtime/bots-tui`) and
`tests/golden` is stale, so all evidence is source as read in the working tree at the time of
writing, not goldens. Other workers edit these files concurrently, so playbook line numbers may
shift. Exclusions honored: the place of the working line, Ctrl+O, the shape of question and
permission boxes, line and scroll counts.

## Proven findings

### F1 — "No bot is chosen at start" is false

- File: `bot-identity/screen-alias-bots-column.md:15` and `:99`.
- Sentences: `:15` "No bot is chosen at start, so the operator shows `pb-chat` from the list to
  read its welcome block." `:99` "It opens on the page with no bot chosen, so press `Tab` to open
  the bots list, press `Down` until the list marks `helper`, then press `Enter`."
- Code: `update/chat.rs:313` states "At start-up a bot is chosen whatever the count, the last one
  chatted with first, and the composer takes the keys." `chat_first_choice` (`update/chat.rs:316-352`)
  chooses the remembered bot or the first in attention order whenever `start_on_chat` holds and bots
  exist; it runs on the first Status read (`update/mod.rs:511`); `start_state` sets
  `start_on_chat: true` (`state/mod.rs:676`) and the app builds its initial state from it
  (`app.rs:170`). No bot is chosen only once a tab has been opened and all tabs closed (guard at
  `update/chat.rs:318-321`), which is how `terminal-screen/mouse-click-targets.md:15` reaches its
  no-bot page ("the operator closes the open tabs").
- Cross-file contradiction inside the changed set: `bot-identity/screen-title-test-conversation.md:107`
  "The screen opens on `pb-chat`, the first bot" and `terminal-screen/mouse-click-targets.md:15`
  "The screen opens on the parked bot's page" state the code-consistent behavior.
- Note: the claim was carried over from the previous version of the file; the removed line in the
  diff said the same.
- True sentence: "At start a bot is chosen whatever the count, the last one chatted with first,
  and the composer takes the keys; the list starts closed, one key away. No bot is chosen only
  after the open tabs are closed."

### F2 — `panel_name_line` does not exist

- File: `bot-identity/screen-alias-bots-column.md:143` (source triage table).
- Sentence: "`panel_name_line` draws the idle mark and the shown name on a list row", citing
  `components/sidebar.rs`.
- Code: a grep for `panel_name_line` over all of `runtime/bots-tui/src` returns nothing. List rows
  are drawn by `list_bot_line` (`components/sidebar.rs:607`).
- True sentence: "`list_bot_line` draws the idle mark and the shown name on a list row."

### F3 — the Working heading draws uppercase with its count

- File: `bot-identity/screen-alias-rows-and-notices.md:104`.
- Sentence: "press `Tab` to open the bots list and read `helper` under its `Working` heading".
- Code: list headings draw through `screens/bot_panel.rs:438` (`_ => group_heading::panel_line(...)`);
  `panel_line` (`components/group_heading.rs:23-31`) delegates to `titled_panel_line`, which
  uppercases the title (`:59` `title.to_ascii_uppercase()`) and appends the count (`:63`
  `format!("  {count}")`). The Working group's title is "Working" (`state/attention.rs:372`), so
  the heading draws as `WORKING  1`.
- Contradiction inside the same file: `:116` and `:127` quote the same kind of heading correctly as
  `NEEDS YOU  1`, uppercase with the count.
- True sentence: "read `helper` under its `WORKING  1` heading".

### F4 — Ctrl+N closes the list; no list is on screen to copy

- File: `bot-identity/screen-alias-rows-and-notices.md:114` and `:116`.
- Sentences: `:114` "press `Ctrl+N` and copy the bots list and the pinned card." `:116` "the list's
  `NEEDS YOU  1` heading counts the one open item, its row reads `asker`, and the page's pinned
  card asks `Ship the release now?`."
- Code: Ctrl+N binds `Action::NextNeedsYou` (`keys/chat.rs:564-570`). The default arm calls
  `open_next_waiting` and closes the list when a card opened (`update/mod.rs:1527-1534`, comment
  "the list closes under it"); `open_card` closes the list unconditionally (`update/lists.rs:331`,
  comment at `:329-330` "The card takes the keys, so the list closes over the page"); the first arm
  only sets a toast (`wait_for_questions`, `update/lists.rs:74-86`). In no arm does the list open
  or stay open.
- True sentence: "press `Ctrl+N` and copy the pinned card on the waiting bot's page; the card takes
  the keys and the list closes under it, so press `Tab` to open the list again and read its
  `NEEDS YOU  1` heading."

### F5 — the footer line puts the bot name last, not at the left end

- File: `bot-identity/screen-chat-alias-and-title.md:101`.
- Sentence: "the first footer line names the repository folder, the branch and the shown bot, so it
  reads `helper` at its left end."
- Code: `footer_place_line` (`components/footer_keys.rs:1039`) builds the left group folder first
  (`:1061`), then ` (branch)` (`:1067`), then ` · ` (`:1071`), then the bot name last (`:1073`).
  The line reads `<folder> (<branch>) · helper`; `helper` stands at the right end of the left
  group, not at the left end of the line.
- Cross-file contradiction inside the changed set: `terminal-screen/claude-code-look.md` (added
  line) quotes the same line as `checkout (main) · pb-look`, folder first and bot last.
- True sentence: "the first footer line reads `<folder> (<branch>) · helper`, with the shown bot's
  name last in the left group."

### F6 — a blank row stands before `Today`, so `Today` is not on the first row

- File: `terminal-screen/short-and-narrow-terminals.md:158`.
- Sentence: "The day line `Today` stands on the first row, and the turns follow under it."
- Code: `lines_of` starts with `day = None` (`layout/chat.rs:819`) and pushes a `Blank` before every
  `Day` line including the first, with no empty-lines guard (`:841-847`; Blank at `:843`, Day at
  `:844`). A transcript that fits its window draws from `lines[0]` top first: `rest_window` returns
  start 0 with no marker when the transcript fits (`:1362-1381`, `:1369-1371`), `rest_lines`
  returns the plain slice (`:1458-1460`), and `transcript_lines` draws the window in order with
  unused rows filled below (`screens/bot_page.rs:761-771`). Row 0 is therefore a blank row and
  `Today` stands on the second row. Corroborated by the stale golden `tests/golden/chat.txt`
  (section "=== Chat, empty 80x24 color": row 0 blank, row 1 `Today`), whose day-line code is
  unchanged.
- Note: the claim was retained from the previous version of the line; the removed line in the diff
  carried the same words.
- True sentence: "A blank row stands on the first row, with the day line `Today` under it and the
  turns following under that."
- Scope note: the same file's `:119` ("where the day holds turns, the first row is the day heading
  `Today`") sits in the 24x8 turn, where a window of three rows or fewer draws the transcript's
  last rows (`layout/chat.rs:1663-1700`); whether `Today` lands on the first row there depends on
  the transcript's length, so it is left out under the line-and-scroll-count exclusion.

### F7 — a failed turn's rows copy as drawn, lead included

- File: `terminal-screen/selection-and-copy-paths.md:217` (triage item 6).
- Sentence: "A line copy of a failed turn's row is shorter than the drawn row by its three lead
  cells, the blank and the `×` and the blank after it, which a transcript copy leaves out by
  design."
- Code: the changed set's own vocabulary makes a failed turn the refused send
  (`bot-identity/screen-alias-test-conversation.md:25`, `:119`; `terminal-screen/mouse-click-targets.md:35`,
  `:218`; `terminal-screen/composer-held-and-sending.md:29`). Its rows are `ChatLine::FailedText`
  and `ChatLine::FailedNote`. `transcript_rows` returns no entry for them (`screens/bot_page.rs:1576`
  `_ => return None`), so `copy_selection` classifies them `Row::Drawn` (`update/mod.rs:1177-1182`,
  `.map_or(Row::Drawn, ...)` at `:1181`) and the copy keeps the row as drawn from the region's left
  edge (`selection.rs:34-47`, `:105-107`). Neither row's copy drops its lead. The leads also do not
  match the sentence: FailedText draws through `bar_line` with the prompt mark ` ❯ ` (`turn.rs:101-102`,
  lead at `:77-78`), and FailedNote's lead is four cells `  × ` (`turn.rs:108`, `:115`
  `format!("  {mark} {}")`), not three.
- The sentence would be true only for a bot reply whose text begins `failed: ` (`turn.rs:239` gives
  it the failed mark; `reply_lead` `turn.rs:195-203` draws blank + mark + blank with the text at
  column 3, `layout/chat.rs:645`; such a row is a Text row copied from column 3,
  `screens/bot_page.rs:1542`, `:1550`). The changed set does not call that a failed turn. The
  writer's intent is UNKNOWN.
- True sentence under the set's vocabulary: "A line copy of a failed turn's row copies the row as
  drawn, lead included: the refused line draws ` ❯ <text>` and the note under it `  × <reason>`.
  A copy shorter by blank + mark + blank is a message text row, copied from column 3, such as a
  reply whose text begins `failed: `."

## Lost claims

None found. All eight changed bot-identity files keep their Pass/Fail/Skip blocks (for example
`screen-rename-key.md:142-144`, `screen-alias-test-conversation.md:144-146`,
`screen-chat-alias-and-title.md:125-127`). The safety checks in the removed lines survived in
rewritten form: the rename prompt's Tab-and-click check stands at `screen-rename-key.md:118-121`
with its Fail clause at `:143` ("a click moves the chat while the prompt is open"); the transcript
count check stands as "the count is not 4" at `screen-alias-test-conversation.md:145`; the
refused-send no-second-notice check stands at `screen-alias-test-conversation.md:119`. Removed
lines that describe the old bots column, the tab strip and head lines with clock times were
replaced by whole-page claims, not dropped.

## UNKNOWN, not proven false

- F7's intent, above: true under one reading, false under the set's own vocabulary.
- `bot-identity/screen-rename-key.md:120` "press `Esc` twice": the code proves the second Esc, on
  the page at rest with bots present, opens the bots list (`keys/shell.rs:557-565` Esc →
  `FocusPanel`; `update/mod.rs:1423-1429` `open_list` when bots exist). The scenario never mentions
  the list being open during the following fields copy. Ctrl+P is bound in `Context::Main`
  (`keys/shell.rs:73-80`), so the menu still opens over the list; whether the fields copy then
  reads as the Expected describes was not proven. Flagged for the writer, not reported as false.
- `bot-identity/screen-title-test-conversation.md:107` "The screen opens on `pb-chat`, the first
  bot": `chat_first_choice` picks the remembered bot first, else the first in attention order
  (`update/chat.rs:326-333`); which bot that is in this world was not proven, and the sentence
  carries its own fallback. Not reported.

## Checked and found true

Marks and ASCII stand-ins (`style/sheet.rs:253` idle `○`, composer `❯`, reply `●`, failed `×`);
head rows draw empty and no clock time ever; words start at column 3 (`layout/chat.rs:645`);
transcript copy starts at column 3 and leaves the mark out; the menu rides under the input at most
five rows with no title, head or count (`layout/slash_list.rs:27`, `:38-45`) and the filter shows
in the input row; on the no-bot page the menu keeps the docked panel with the `Commands` title, its
`at of n` count and the `/` filter line (`components/palette_panel.rs:86`, `:196-212`); the confirm
question draws whole in the list's rows over `bots <verb> -- <id>`; the bots list is a layer over
the whole terminal with headings `IDLE  1`, `NEEDS YOU  1`, title ` Bots · 2` and key line
` ↑↓ move · Enter open · Esc close`; no status bar draws on the conversation, under the list or
under the menu, while the help panel draws its own bar `HELP    ↑↓ Scroll    Esc Back`
(`components/footer_keys.rs:813-836`, `state/mod.rs:619-627`, test at
`components/footer_keys.rs:1264-1269`); the first footer line carries toasts and the finished-run
note; the rename prompt takes every key but Ctrl+D, Ctrl+L and Ctrl+Z (`update/chat.rs:1527-1545`);
a refused send stands as a failed turn with the line back in the draft; Enter at rest takes the
composer's keys (`keys/chat.rs:170-176`); Option+S opens the list (`keys/chat.rs:596`); the no-bot
page reads `No bot chosen.` over `Press Tab and pick one in the bots list.`
(`components/welcome.rs:228-230`); the TypeScript-side claims in
`screen-alias-test-conversation.md` match `runtime/lib/conversation.ts` and `.skilled/bin/bots.cjs`.
