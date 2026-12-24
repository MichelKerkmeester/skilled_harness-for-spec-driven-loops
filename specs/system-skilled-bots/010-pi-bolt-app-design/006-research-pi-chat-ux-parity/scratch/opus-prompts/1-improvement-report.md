# pi_chat: second round

All changes are in `examples/pi_chat/` (main.rs, chat.rs, form.rs, ui.rs, tests.rs). The build and all 12 tests pass (exit 0, no warnings from these files). I captured the whole set again with all.sh, plus the extra snippets listed at the end, and looked at the new pictures at 120 and 80 columns.

## Per point

1. **Bots list key: Alt+S, plus `/bots`.** I checked Pi's keymaps (`pi-coding-agent/dist/core/keybindings.js` and `pi-tui/dist/keybindings.js`). Alt+S is bound in neither. Pi uses Alt+B, F, D, Y, Z, V, Q, P, Enter and the arrows, and our app uses Alt+N and Alt+Up. Alt+S also pairs with Alt+N ("next question"), so the two bot keys sit together. `/bots` opens the same list from the slash menu with no chord, which helps on macOS terminals where Option is not Meta. Ctrl+G is the external editor again. The hints, `/help` and the slash description now say Alt+S.
2. **Ctrl+] fold.** The code takes Ctrl+], Ctrl+5 and the raw byte 0x1D. The new capture (mock-120-27-ask-folded) shows the fold. The text dump in ref/mock1 came from an older binary. A test now presses Ctrl+5. The shipped app needs the same three-way match.
3. **Scene `work` now says one thing.** The group reads "Read 2 files, running 1 shell command…" with a blinking green dot. The running call stays under it ("└ Bash rg applyDiscounts src/cart" with its own 2s), and the working line names it: "Running rg applyDiscounts src/cart… (thought for 1s · ↓ 24 tokens · 3s)". "Ionizing" and "0s" are gone.
4. **Approve.**
   - The header shows "Expires in 23h".
   - The options are those of today's card: 1. Yes, 2. Yes, and don't ask again for this exact command until tomorrow 22:26, 3. No, and tell shop-helper what to do instead. Option 3 opens a text field, and empty instructions are allowed.
   - "shop-helper starts nothing until you answer." is kept.
   - **Safe start: nothing is focused.** Enter and Space do nothing until a digit or an arrow picks an option, and the hint says "Nothing is chosen yet". Two quick presses of Enter do nothing.
   - The confirm step says in words what will happen ("rm -r dist/2025-* runs once in storefront.") before the second press.
   - Switching bots clears both the choice and the focus.
   - A waiting Permission or Ask User Question dot blinks in the lavender of the working line, not green. Green now only means running or done.
5. **Bots list.**
   - Each bot has one line saying what it waits for or does, plus an age on the right ("here" for the open one).
   - Bots are grouped by needs you, working and done, and the arrow keys follow that order.
   - The full-width list is now a table across the whole width, with "Bots · 3" and "? 1 needs you" in its header.
   - The sidebar variant shows the line, cut short with an ellipsis, under each name, and its selection band now reaches the divider.
6. **Attention colour.** Another bot that needs you is orange (#D77757) in the footer, in the "Needs you" heading, in the ? glyph and in the list header. A test checks the footer cell.
7. **`--still` dot.** The shared blink starts in its bright half and the per-scene offsets are gone, so every still frame shows the dot.
8. **`command --variant b`.** The newest five output lines show under the running command, with a tree branch, without a key. Variant a stays as Pi is. The tail applies to any running command when b is set.
9. **80 columns, decided.**
   - Hiding the description of an option that is not focused was wrong. You compare options, so every option keeps its description, and it fits in the 16-row limit.
   - The stacked preview box moves from column 0 to column 2, so it lines up with the option numbers. Pi's own box sits at column 0. I chose alignment on purpose.
10. **Multiline input.**
    - Shift+Enter, Ctrl+J and Alt+Enter while idle insert a newline, and the editor grows upward.
    - Ctrl+J matters because most terminals and tmux send Shift+Enter as a plain Return.
    - Alt+Enter while the bot works queues a follow-up, as in Pi.
    - A queued multiline message joins into one line in the queue row.
    - The new scene `multiline` opens with a three-line draft.

## Also seen and fixed

- The capture of mock-120-26-ask-sent was the same as the review picture. The Enter came within the 350 ms held-Return guard after the previous Enter. The guard is right, but the snippet needs a pause (see the keys below).
- The old approve-confirm and approve-deny keys now (correctly) do nothing, so they have new keys.
- Running group children show the verb in bold and the subject in lavender, like the tool headers.
- The footer hint falls back to "? 1 needs you · Alt+N" when even the bot name does not fit.

## Left on purpose

- The held-Return guard on review and confirm stays at 350 ms.
- The bots list opens on the conversation you are in, so Esc and Enter both bring you back to it.
- The steer frame now differs from Pi's picture on one row. Pi was captured in the dark half of the blink, and we freeze the bright half. The test skips that row, and the ask header row too.
- The sidebar variant still cuts the line short at 22 cells.

## Recommendations

- **bots: A** (full-width list). It keeps the chat full width and now carries one line per bot.
- **ask-one: A** (compact confirm).
- **rest: A** (thoughts expanded).
- **command: B** (live tail). Our app has it today and the operator asked for it before. Once a command runs longer than a few seconds, a header with only a line count does not show whether it still produces output. The tail costs five rows only while the command runs, and it folds back to Pi's "Done (11 lines)" when it ends.

## Keys for the capture script

Changed:

```
one mock-120-41-approve-confirm $CW $CH approve Down Enter
one mock-120-42-approve-deny $CW $CH approve Up
one mock-80-approve-confirm 80 24 approve Down Enter
go $CW $CH "ask --still"; k n; t "Also for gift cards."; k Enter Enter Space Down Space Down Down Down Enter Down Enter; sleep .5; k Enter; snap mock-120-26-ask-sent
```

New:

```
go $CW $CH "approve --still"; k 3; t "Keep the December builds."; k Enter; snap mock-120-43-approve-deny-typed
one mock-120-14-multiline $CW $CH multiline
go $CW $CH "empty --still"; t "Check the receipt mail."; k M-Enter; t "Then the tax line."; k C-j; t "Keep gift cards as they are."; snap mock-120-15-multiline-typed
one mock-120-07b-command-tail $CW $CH "command --variant b"
one mock-80-command-tail 80 24 "command --variant b"
one mock-120-54-bots-key $CW $CH other-asks M-s
```

Also add `multiline` to the `for s in ...` loop for 80 columns.

## Checks run

- `cargo build --locked --offline --example pi_chat`: exit 0, no warning lines from `examples/pi_chat`.
- `cargo test --locked --offline --example pi_chat`: 12 passed, 0 failed, exit 0.
- New tests: two_steps (now covers approval), multiline_and_live_tail, work_names_the_running_call, attention_is_orange, and Ctrl+5 inside questionnaire.
- The full all.sh capture, plus the snippets above.
- No em dashes in the changed files.

Open: the shipped app still needs the Ctrl+5 and 0x1D fold mapping, Alt+S, Ctrl+J newline and the unfocused permission start. Only this mock has them.
