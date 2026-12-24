# pi_chat: last repair round

I checked every finding against the code first. All of them held. All changes are in `examples/pi_chat/`. The build is clean, with no warnings from these files, and all 17 tests pass. I captured the full set with all2.sh into `opus/r3/out`, added extras with `opus/extra.sh`, and looked at every changed picture at 120 and 80 columns.

## P0: a digit and Enter in one burst decided

**Cause:** the guard was set in one place only, when the step was reached with Enter. Every other path left it empty.

**Repair:** the guard now depends on what is on screen, not on which key led there.
- The form knows when its deciding line is visible: the send line, the confirm line or the Submit tab. It is not visible while a note is being edited, while the question is folded, while the bot list holds the keys, or after the form is sent.
- A `sync()` arms the guard when that line appears and drops it when the line goes away.
- `sync()` runs before and after every form key, on every frame, after a fold, and on every app key. The bot list taking focus is noticed on the key path too, not only at the next frame.
- A bot switch clears the guard on the bot you leave and on the bot you open.
- Enter decides only when the line has been on screen for 350 ms. An earlier Enter starts the wait again, so a held Return keeps the guard alive.

**Tests:**
- `burst_never_decides` walks 17 ways onto the deciding line and presses Enter at once. None decides. The ways are:
  - digit, arrow and Enter, typed answer, Esc and back, fold and unfold, bot list open and closed, note on the confirm line, a return from another bot, Tab to Submit;
  - across approve, ask-one in both variants, and the last question of ask.
- `deliberate_enter_decides` walks the same 17 ways. Three Enters 150 ms apart are held, then a later Enter decides.

**Real terminal:** each burst below went to tmux as one `send-keys` call (`opus/burst.sh`). All 14 were held:

| Scene | Bursts |
|---|---|
| approve | `1 Enter`, `Down Enter Enter`, `3 x Enter Enter`, `1 C-] C-] Enter` |
| ask-one | `1 Enter`, `Down Enter Enter`, `4 x Enter Enter`, `1 n x Enter Enter` |
| ask-one, variant b | `1 Enter`, `Down Enter Enter`, `4 x Enter Enter` |
| ask, last question | `1 1 5 2 Enter`, `... BTab Tab Enter`, `... 3 x Enter Enter` |

`1 Enter`, then a pause, then `Enter` approved, as it should.

## P1: hint cut at 120 columns

The multiple-choice hint now starts with Space, which does what Enter does there, so it fits whole at 114 cells. `hints_fit_whole` checks every reachable form state at 120 and at 80: no hint row ends in an ellipsis, and none is wider than the screen.

## P2

- **Hint wording:**
  - Every hint has a sentence form at 114 columns and wider, and a short form below.
  - The one-question card now uses Pi's sentence form at 120.
  - The review hint is short at 80 columns.
  - Approval and note-editing hints follow the same rule.
- **Confirm line:** the one-question card now reads "Esc to change · n to add a note". A note given there sits under the answer, as "Note: ...". The approval card has no note key, so its line is unchanged.
- **Second bot's fixture values:** release-notes has its own clock ("2m 4s", matching "2m" in the list) and its own footer numbers. price-watch has its own too.
- **Notes line at 80 columns:** it now sits under the stacked preview. The blank row under the tabs gives way, and everything still fits in 16 rows.
- **Side panel summaries:** they wrap to two lines of 22 cells before an ellipsis, so the release-notes row reads "Asks who should see the release notes" in full.
- **Switcher shape:** left as drawn. A code comment beside the key choice says the operator chose a list on demand. The defaults for thoughts and command output are unchanged.

## Capture keys

all2.sh is unchanged. These are new in `opus/extra.sh` (same helpers):

```
go $CW $CH "approve --still"; tm send-keys -t s 1 Enter; sleep .3; snap mock-120-45-approve-burst
go $CW $CH "ask-one --still"; tm send-keys -t s 1 Enter; sleep .3; snap mock-120-34-ask-one-burst
go $CW $CH "ask-one --still"; k 1; sleep .5; k n; t "Also gift cards."; k Enter; snap mock-120-35-ask-one-note
```

The burst check is `bash opus/burst.sh`. It prints HELD or SENT for each burst.

## Checks

- `cargo build --locked --offline --example pi_chat`: exit 0, no warnings from `examples/pi_chat`.
- `cargo test --locked --offline --example pi_chat`: 17 passed, exit 0. The three new tests are `burst_never_decides`, `deliberate_enter_decides` and `hints_fit_whole`. Older tests now wait 400 ms before a deciding Enter, like a person who reads the line.
- all2.sh plus extra.sh: 64 pictures.
- burst.sh: 14 of 14 bursts held, and the deliberate Enter decided.
- No em dashes in the changed files.
