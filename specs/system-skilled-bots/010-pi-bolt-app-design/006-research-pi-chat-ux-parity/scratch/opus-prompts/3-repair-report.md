# pi_chat: repair after review round 1

I checked every finding against the code first. All of them held, and 6 was already settled. Every change is in `examples/pi_chat/`. The build is clean, with no warnings from these files, and all 14 tests pass (2 of them new). I captured the full set with all2.sh into `/private/tmp/claude-501/s/289729554013/scratchpad/opus/r2/out`, added six extra pictures with `opus/extra.sh`, and looked at every changed picture at 120 and 80 columns.

## Per finding

1. **P1, side panel (variant b).** At 108 columns and wider, the panel now stays on screen. Only one thing is focused at a time:
   - **List focused:** the list shows the arrow and the blue band. The editor shows no cursor block, and an open question shows no arrow.
   - **Chat focused:** the list shows no arrow and no band. The open bot is only marked in bold with "· here", and the editor cursor is back.
   - **Moving focus:** Option+S (Alt+S off macOS) moves focus into the list and back. Esc returns to the chat. Enter opens the chosen bot and hands focus to its chat. The panel's last line names the key for its current state.
   - **At 80 columns** the panel does not fit. The same keys open the full-width list (variant a), and nothing changes in the chat.
2. **Clocks.** The running call and the working line now count from the same start, and both show 3s.
3. **Receipt.** The turn count comes from the real prompts: the approval says "Turn took 4s (Total time 4s · 1 turn)", and the questionnaire still says 2 turns. The approval outcome now reads "└ Allowed once". The other outcomes read "Allowed until tomorrow 22:26", "Denied" and "Denied · <instructions>".
4. **Folded question.** I keep the editor on purpose, so you can steer the bot while a question waits. The hint now says "Ctrl+] to expand · typing queues a follow-up · answers are kept".
5. **Hint on the multi-choice tab.**
   - At 114 columns and wider it uses Pi's long form and order: Enter to select, ↑/↓ to navigate, Space to toggle, n to add notes, Tab to switch questions, Esc for later.
   - Like Pi, a hint wider than the screen ends in "…". At 120 columns that cuts the last hint, Ctrl+] to collapse.
   - At 80 columns the short form now includes "Esc later".
6. **Settled:** Alt+S stays.
7. **Switching bots.** After Option+N or a pick from the list, the new chat shows "Switched from shop-helper · Option+S for all bots".
8. **Expanded failure.** It now shows the first error line under the failed call: "cat: src/cart/price.ts: No such file or directory".
9. **Rhythm at 80x24.** At small heights a blank row comes back under the tab row, and another above the footer, only where everything still fits:
   - The single-choice tab gets both rows.
   - The preview tab and the review screen get neither, because they are full.
10. **Key names.** Every modifier key on screen now goes through one helper. It shows "Option+" on macOS and "Alt+" elsewhere. That covers:
    - the footer, the queued-message line, both bot lists and the switch notice;
    - the `/bots` description and `/help`.
    - The 80-column footer still fits: "? release-notes needs you · Option+N".
11. **One question, singular wording.** The screens now say "Review your answer", "Ready to submit your answer?", "Submit answer" and "Return to the question".

## Also fixed

- `clip` lost a hint's leading space. It now keeps the indent.
- The unused field `App.b` is removed.

## Recommendation

- bots: still **A**. B is now a fair picture of a panel that stays, but it costs 28 columns on every page, and only A matches Pi's full-width page.

## Capture keys

all2.sh is unchanged. New pictures, from `opus/extra.sh` (same helpers):

```
one mock-120-51b-bots-b-chat $CW $CH "bots --variant b" Escape
go $CW $CH "bots --variant b --still"; k Escape; t "Check taxes"; sleep .2; snap mock-120-51c-bots-b-typing
one mock-120-51d-bots-b-switched $CW $CH "bots --variant b" Enter
one mock-120-51e-bots-b-reopen $CW $CH "bots --variant b" Escape M-s
one mock-80-bots-b 80 24 "bots --variant b"
one mock-80-ask-multi 80 24 ask 1
```

## Checks

- `cargo build --locked --offline --example pi_chat`: exit 0, no warnings from `examples/pi_chat`.
- `cargo test --locked --offline --example pi_chat`: 14 passed, exit 0. The new tests are `side_panel_has_one_focus` and `receipts_and_wording`.
- all2.sh plus extra.sh: 61 pictures.
- No em dashes in the changed files.
