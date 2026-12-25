# Changed conversation scenarios vs the code — read-only check (worker u13chk)

Scope: the 13 files `git diff --name-only` prints for `.skilled/skills/system-skilled-bots/manual-testing-playbook/conversations/*.md`, compared against `.skilled/skills/system-skilled-bots/runtime/bots-tui/src`. Excluded as instructed: the place of the working line, Ctrl+O, the shape of question and permission boxes, and line and scroll counts.

Paths below: `P/` = `.skilled/skills/system-skilled-bots/manual-testing-playbook/conversations/`, `S/` = `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/`.

Verified against the files as they stand on disk at writing time. Other workers edit these files concurrently; two things an earlier pass of this check found are already fixed on disk and are NOT reported: the `@pb-two` turn claims in chat-switch-bot.md (Turns 9-10 now agree with `own_turns`) and the editing artifacts in chat-select-and-copy-reply.md.

## Findings

### 1. No key legend row draws on a conversation page — the `READ … / Commands` footer readings and the `READ`/`WRITE` chip are false

Code: `S/screens/mod.rs:165-166` — "A conversation is the whole terminal: no header line, no bots column, no pane title row, no outer rules, no key legend row and no side margin, at every width." The conversation path (`S/screens/mod.rs:172-215`) calls `draw_page`; `footer_keys::draw` (the legend) is called only in the whole-window question path (`:193`, excluded scope) and on non-conversation screens (`:234`, `:254`, `:393` `draw_live`). What draws on the page instead is `page_footer`, two lines: place line + run line (`S/components/footer_keys.rs:952-958`; its doc `:945-951` says "no notice is lost now that no key legend row draws under the page"). The `READ`/`WRITE` chip exists only inside legend row structs (`S/components/footer_keys.rs:249-250`, `:285-426`) that `footer_keys::draw` renders.

False sentences:
- `P/chat-long-markdown-reply.md:29`, `:161`, `:247`, `:280` — "the first footer line reads `READ    Enter Type    Esc Bots    ↑↓ Scroll    / Commands`"
- `P/chat-scroll-and-jump-to-bottom.md:185` — the same `READ …` reading; `:201` — "the first footer line reads `WRITE    Enter Queue    Esc Read    Ctrl+C Stop    Tab Bots    / Commands`"; `:216` — "`WRITE    Enter Send    Esc Read    Tab Bots    / Commands`"
- `P/chat-scroll-and-jump-to-bottom.md:244` — "the footer line's chip reads `READ`"; `:295` — "with the chip `READ` on the first footer line"
- `P/chat-scroll-and-jump-to-bottom.md:19` — "the footer line names `Ctrl+C Stop`"; `:35` — "`Ctrl+C Stop` on the first footer line while the send is out"
- `P/live-bot-multi-turn-markdown.md:106` — "the footer line reading `READ    Enter Type    Esc Bots    ↑↓ Scroll    / Commands`"

True sentence: "The conversation page draws no key legend row at any width; its two footer lines are the place line (repository folder, branch, shown bot, or the status words while one stands) and the run line (`S/components/footer_keys.rs:952-958`). Keys such as Ctrl+C Stop still bind on the page (`S/keys/chat.rs:167-174`, `:234-241`) but no row names them there."

### 2. Footer status words stand at the left end, not the right end

Code: `S/components/footer_keys.rs:1039-1051` — `footer_place_line` draws the status words (`bar_parts`) through `clip_spans` from column 0 and builds the place words as a `left` string from column 0; the only right-edge element is the cue for another bot that waits (`:1086-1108`). The words themselves: exit hint, toast, failure (`S/components/status_line.rs:137-198` `lead_parts`), `✓ pb-chat done` for five seconds (`:52-70` `finished_parts`), combined at `:239-249` `bar_parts`.

False sentences:
- `P/chat-failed-send.md:185` — "the footer line's right end reads `✓ pb-chat done` for the five seconds after"
- `P/chat-long-markdown-reply.md:29`, `:49`, `:135`, `:280` — "`✓ pb-chat done` on the first footer line's right end" / "the footer line's right end reads `✓ pb-chat done`"
- `P/chat-refused-send.md:238` — "The footer line's right end holds `✓ pb-chat done` for five seconds after a run finishes"
- `P/chat-scroll-and-jump-to-bottom.md:215` — "the footer line's right end reads `✓ pb-chat done` once the reply lands"
- `P/chat-select-and-copy-reply.md:113` — "the footer line's right end holds the toast `Copied 78 characters with pbcopy` … while the keys that act now stay on its left" (false twice: the toast stands at the left end, and no keys draw on the page at all); `:122` — the same for `Copied 22 characters`; `:51`, `:189`, `:201` instruct reading "the footer line's right end"
- `P/chat-long-markdown-reply.md:303` — "Read the footer line's right end…"
- The "moves to the footer line's right end" halves of `P/chat-failed-send.md:51` and `P/chat-refused-send.md:49`, `:228` (their bare-row halves are finding 3)

True sentence: "The status words — exit hint, copy toast, failure, `✓ pb-chat done` — stand at the LEFT end of the first footer line for their few seconds (`S/components/footer_keys.rs:1039-1051`); the right edge holds only the cue for another bot that waits (`:1086-1108`), and no key legend draws on the page."

### 3. The composer is framed at every height on a conversation page

Code: `S/layout/chat.rs:174-182` — `chat_composer_framed` = `bot.is_some() && (conversation() || body_rows >= COMPOSER_FRAMED_ROWS)`; doc `:174-176`: "on a conversation always, since the input stands between two rules whatever the height."

False sentences:
- `P/chat-failed-send.md:51` — "With 8 text rows or fewer the composer is one bare row with no frame, so a failure has no row of its own above the composer…"
- `P/chat-refused-send.md:49` — the same claim ("one bare row with no rules"); `:228` — "the pane holds 8 text rows or fewer, so the composer is one bare row with no rules and a failure has no row of its own above it"
- `P/live-bot-first-conversation.md:51` — "At 8 text rows or fewer, as at 92x12 and 24x8, it is one bare row with no frame."

True sentence: "On a conversation page the composer stands between its two rules at every height (`S/layout/chat.rs:174-182`), so a failure keeps its notice row above the composer's top rule at any terminal size."

### 4. A conversation's body holds every row of the terminal

Code: `S/state/mod.rs:593-600` — `body_rows` returns `usize::from(self.size.rows)` when `conversation()`. The framed composer block takes the input row plus two rule rows plus the two footer rows that ride with it (`S/layout/chat.rs:197-217`: `chat_rule_rows` = 2 and `chat_footer_rows` = 2 on a conversation; `:459-465`: `chat_composer_rows` = 1 + rules + footer, "with a one-row draft").

False sentences:
- `P/live-bot-first-conversation.md:51` — "Open the screen at 80 columns by 24 rows, which leaves 20 text rows in the pane, the terminal's rows" (false: the body is all 24 rows; also internally contradictory, 20 ≠ 24)
- `P/chat-long-markdown-reply.md:45` — "The body is 20 rows. The framed composer takes four of them and one blank row sets the transcript off from it" (false: 24 rows; the block takes 5 with a one-row draft; the composer's own top rule sets the transcript off, no blank row — `S/layout/chat.rs:193-207`)

True sentence: "At 80x24 a conversation's body holds all 24 rows (`S/state/mod.rs:593-600`); the framed composer block takes the input row, two rule rows and two footer rows (`S/layout/chat.rs:197-217`, `:459-465`), and its own top rule sets the transcript off from it."

### 5. The composer's hint has no `Enter Send` / `Enter Queue` words

Code: `S/components/composer.rs:37-55` — `chat_hint` returns `"{verb} {bot}"` ("Message pb-chat", or "Answer pb-chat" while a question of that bot waits) or the held refusal. The labels `Enter Send` / `Enter Queue` exist only as key-legend row labels (`S/keys/chat.rs:213`, `:222`), and no legend row draws on this page (finding 1).

False sentences:
- `P/chat-working-then-reply.md:29` — "the composer's hint swaps its `Enter Send` words for `Enter Queue` while the send is out"
- `P/chat-working-then-reply.md:106` — "the composer's hint swaps its `Enter Send` words for `Enter Queue`, because a typed line would wait behind the send"
- `P/chat-working-then-reply.md:155` — "the composer's hint keeps `Enter Queue`"

True sentence: "The composer's empty row reads `❯ Message pb-chat` (or `❯ Answer pb-chat` while that bot's question waits) in every send state (`S/components/composer.rs:37-55`); while a send is out a typed line waits as the `queued` row above the composer, and `Enter Send` / `Enter Queue` are legend labels that draw nowhere on this page."

Minor, same file: stale source anchors — `P/chat-working-then-reply.md:208` and `:239` cite `keys/chat.rs:151` for the `Enter Send` row and `:160` for `Enter Queue`; those lines now hold `Ctrl+V Transcript` and `Home End Jump`. The rows stand at `S/keys/chat.rs:209-216` and `:218-225` (the `when` conditions the file names are still correct).

### 6. The day line draws no clock

Code: `S/components/timeline_event.rs:634-641` — `day_name` returns "Today" or a day date; `:644-650` — `day_line` draws only that name. No clock is drawn on any day line; the `<hh:mm>` stands on run rows.

False sentences (one shared phrase): `P/chat-failed-send.md:116`, `P/chat-first-send-and-reply.md:107`, `P/chat-long-markdown-reply.md:116`, `P/chat-refused-send.md:126`, `P/chat-select-and-copy-reply.md:106`, `P/chat-working-then-reply.md:140` — "the clock stays on the day line and the run row, which already show it".

True sentence: "No head row carries a clock; the day line draws the day's name alone (`S/components/timeline_event.rs:634-650`) and the clock stands on the run row only." (`P/chat-multi-turn-and-history.md` already says this correctly.)

### 7. Start-up chooses a bot — the "opens with no bot chosen" claims contradict the code (logic-sync, UNKNOWN which side is intended)

Code: `S/state/mod.rs:676` sets `start_on_chat: true`. On the status read (`S/update/mod.rs:511`) `chat_first_choice` (`S/update/chat.rs:316-347`) runs: with bots listed it computes `remembered = start_bot(...)` (`:353-366`, None for several bots + named checkout + no last chat) and then `let Some(bot) = remembered.or(first)` (`:329`) — it falls back to the first bot by attention, opens its tab and sets mode Typing (`:330-336`). The function's own doc now agrees (`:312-315`): "At start-up a bot is chosen whatever the count, the last one chatted with first, and the composer takes the keys."

False sentences in `P/chat-switch-bot.md` if the code is right:
- `:15` — "The screen opens on the page with no bot chosen, so the operator opens the bots list with Tab"
- `:29` — "at the open the page shows no bot and draws no composer"
- `:90` — "the screen opens on the page with no bot chosen, because the world defines two bots and records no last chat"
- `:244` — "The open frame with no bot chosen and no composer…"
- `:255` — "Copy the open frame with no bot chosen…"

True sentence if the code is right: "Once a status read lands with the bots listed, the screen opens on the first bot by attention with the composer in typing mode (`S/update/chat.rs:316-347`), and Tab opens the bots list over it." If the design intends several bots with no remembered bot to open with no bot chosen, then the `.or(first)` fallback at `S/update/chat.rs:329` is what must change. Code and doc agree against the playbook; the owners must rule which truth prevails. Marked UNKNOWN because the intended behavior is not provable from the code alone.

### 8. Alt+J / Alt+K also pick a bot

Code: `S/keys/chat.rs:626-641` — Alt+J → NextBot, Alt+K → PrevBot, description "Show the next or the previous bot", Composer context.

False sentence: `P/chat-switch-bot.md:180` — "The bots list and the command menu are the only ways to pick a bot."

True sentence: "Alt+J and Alt+K show the next or the previous bot straight from the page (`S/keys/chat.rs:626-641`), beside the bots list and the command menu."

### 9. The bots list is a layer over the whole terminal, not a column beside the page

Code: `S/screens/mod.rs:165-166` — "no bots column … at every width. The bots list opens as a layer over the page"; `:211-213` and `:711` `draw_list_layer` — "widened to the whole area".

False sentences: `P/chat-long-markdown-reply.md:45` — "the bots list stands beside the page at 80 columns and leaves it 53 cells, so the reply's wider rows wrap there"; `:141` — "because the bots list stands beside the page at this width".

True sentence: "The bots list opens as a layer over the whole terminal at every width (`S/screens/mod.rs:165-166`, `:711`); the page keeps its full width and the reply's rows wrap at the page's own text column."

### 10. The nested bullet's continuation is seven cells, not eleven

Code: `S/layout/chat.rs:646` — `MESSAGE_TEXT_COLUMN = 3` (blank, mark, blank); `S/text/markdown.rs:359` — the wrap hang is `format!("{indent}  ")`, the item's indent plus two cells for the glyph and its space. The fixture's nested item carries a two-cell indent, so its continuation stands at 3 + 2 + 2 = 7 cells.

False sentence: `P/chat-long-markdown-reply.md:309` — "compare it against the nested bullet's eleven-cell continuation" (an unchanged sentence inside a changed file; eleven was true under the old seven-cell lead).

True sentence: "compare it against the nested bullet's seven-cell continuation (three-cell lead, two-cell indent, two cells for the glyph and its space)".

### 11. live-bot-multi-turn-markdown.md: lost pass lines, an internal contradiction, one kept false sentence

- LOST: Turn 2 (`P/live-bot-multi-turn-markdown.md:98-100`) keeps only its Action ("run `pui`, and look at the bot page once the first reads have landed"); its Expected line is gone with no replacement, while the Expected section (`:132`) still requires "The screen opening on the page with the transcript on the first row and the composer in typing mode". A pass line with no turn that checks it.
- CONTRADICTION: no turn tells the operator to read the working line while the markdown send is out, yet the Expected section (`:133`) requires "The working line `<hh:mm>  ⠋ working 0s` standing while the markdown send is out" and Evidence (`:140`) says "Copy the working line while the markdown send is out".
- FALSE (kept sentence): `:105` — "the reply lands with no mark and draws as markdown". `S/components/turn.rs:195-205` `reply_lead` opens a plain reply on the round reply mark (`reply_mark` `:226+` returns None for a plain reply, so `glyphs.reply` = `●` draws).

True sentence for `:105`: "the reply lands opening on the round reply mark `●` and draws as markdown."

### 12. The too-small line has three forms, not one (minor)

Code: `S/components/too_small.rs:25-37` — the full form `Too small {cols}x{rows} · needs 24x8 · Ctrl+D Exit` while it fits the width, else `Too small · Ctrl+D Exit`, else `Ctrl+D Exit` alone.

Imprecise sentences: "A terminal under 24 columns or 8 rows draws `Too small · Ctrl+D Exit` alone" at `P/chat-first-send-and-reply.md:45`, `P/chat-fixture-transcripts-render.md:47`, `P/chat-refused-send.md:49`, `P/live-bot-first-conversation.md:51` — false for a wide-short terminal (80x7 draws the full form). `P/chat-switch-bot.md:45` words it accurately.

True sentence: "A terminal under 24 columns or 8 rows draws the too-small line in whichever form fits: `Too small <cols>x<rows> · needs 24x8 · Ctrl+D Exit`, then `Too small · Ctrl+D Exit`, then `Ctrl+D Exit` alone (`S/components/too_small.rs:25-37`)."

### 13. Editing artifact (minor)

`P/live-bot-first-conversation.md:96` — "stands on a row.." (double period). The similar artifacts in chat-select-and-copy-reply.md are already fixed on disk.

## Checked and found correct (not findings)

- The `@pb-two` routing turns: chat-switch-bot.md Turns 9-10 now agree with `own_turns` (`S/state/chat.rs:541-550`, applied at `S/update/reads.rs:567`) — addressed turns draw on the addressed bot's page only.
- Turn marks and the three-cell lead: `S/components/turn.rs:66`, `:195-205`, `:226+` (`❯`, `●`, `×` for `failed: `, `?` for `needs you: `, `◇` for an unknown role).
- Empty head rows when no name stands; no tab strip on a conversation page; the notice row and its key-label math; Tab opening the list as a layer; the copy toast taking the first footer line (at its left end); `chat_top_rows` = 0 on a conversation.

## UNKNOWN

- Finding 7: which start-up behavior is intended (code + doc vs playbook). Needs the owners' ruling.
- Everything else above is quoted from the files on disk and cited to code on disk at writing time; no other claim is reported unproven.
