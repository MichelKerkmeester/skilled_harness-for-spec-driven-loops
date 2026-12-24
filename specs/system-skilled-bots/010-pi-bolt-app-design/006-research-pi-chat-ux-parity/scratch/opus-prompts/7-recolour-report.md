# Recolour report: Orca theme (Claude Code, built on dark)

I followed the operator's palette change: the values are from the Orca theme. The roles, the usage rules and points 1 to 6 come from the recolour brief. Layout, marks, wording, keys and behaviour are unchanged.

## Files changed

All files are under `/private/tmp/claude-501/s/289729554013/scratchpad/mock/bots-tui/examples/pi_chat/`.

- `theme.rs` (new): one `Palette` struct with a field per role, one table `ORCA`, `ACTIVE = ORCA`, and role constants read from `ACTIVE`. A second palette is one more table plus a change to `ACTIVE`.
- `ui.rs`: the old palette constants are removed. Chosen rows are marked in `CHOSEN` instead of on a band. The input frame is `INPUT_FRAME`. "Working" in the bot list is `WORK`.
- `chat.rs`: the diff uses the theme's row, context (gutter) and word backgrounds, with keyword, function and plain colours by token. Running dots are text, done dots green and failed ones red. Paths and arguments are plain text. The working star shimmers. The own message mark and line are bold.
- `form.rs`: question and permission frames and titles are `DIALOG`. Options and arrows are `CHOSEN`. The active tab chip is `INVERSE_TEXT` on `CHOSEN`. The dangerous command is `ERROR`.
- `main.rs`: `mod theme`.
- `tests.rs`: colour checks retargeted to the new roles. New tests are `no_pi_colour_left` and `attention_differs_from_work` (renamed from `attention_is_orange`).

## Roles

"Exact" means the value is from the Orca theme file. "Measured" means the value is from the dark base, read off the screen.

| Role | Colour | Source |
|---|---|---|
| text | terminal default (#ffffff in the theme) | exact |
| strong (tool names, own message) | #ffffff | exact (text) |
| muted (hints, thoughts) | #a1a09f | exact (inactive) |
| inverse_text (chip label) | #141110 | exact |
| rule_subtle (rules only) | #666464 | exact (subtle) |
| input_frame | #a5d5fe | exact (promptBorder) |
| own_band | #221f1e | exact (userMessageBackground) |
| work (star and verb) | #a5d5fe | exact (claude) |
| work_shimmer | #c5e4fe | exact |
| done | #b4fa72 | exact (success) |
| error | #ff8272 | exact |
| attention | #fefdc2 | exact (warning) |
| dialog (frame, title) | #a5d5fe | exact (permission) |
| chosen (row, arrow, label, chip) | #d0d1fe | exact (suggestion) |
| plan_mode | #d0d1fe | exact (kept for the app, unused in the mock) |
| shell_frame | #ffb1fe | exact (bashBorder, kept for the app) |
| code / keyword / function / string | #f8f8f2 / #66d9ef / #a6e22e / #e6db74 | measured, dark base |
| add row / context / word | #2c341f / #212418 / #475c2f | exact |
| removed row / context / word | #37221f / #271a18 / #5f352f | exact |
| add and removed marks | success / error | exact |

## Decisions

- **2, attention:** another bot that waits is shown in warning `#fefdc2`. Work, frames and dialogs all share the light blue `#a5d5fe`, so attention needs a different hue. Warning is the theme's own word for "look here", and it is not blue, green or red. It also carries the `?` mark, so the hue is not its only signal. `attention_differs_from_work` asserts it differs from WORK and DIALOG.
- **3, dangerous command:** the card stays in the dialog blue. Only the command line under the question is bold `ERROR` red (6.9 to 1). The title, options and description stay calm.
- **Own message on #221f1e:** the band is 1.02 to 1 against #1e1e1e, so colour alone cannot find it. The message keeps its `❯` mark, now in STRONG, and the whole line is bold. I added no new colour.
- **Other choices:** chosen list rows no longer stand on a band, like Claude Code's lists. The active question tab is a filled `CHOSEN` chip with `INVERSE_TEXT`, because #221f1e would be invisible there. Unchanged diff context is muted, and the change stands out.

## Contrast (WCAG ratio)

| Text role | on #1e1e1e | on #141110 | on own band #221f1e |
|---|---|---|---|
| text / strong #ffffff | 16.67 | 18.79 | 16.37 |
| muted #a1a09f | 6.39 | 7.20 | 6.27 |
| work, frame, dialog #a5d5fe | 10.76 | 12.13 | 10.56 |
| shimmer #c5e4fe | 12.62 | 14.23 | 12.40 |
| chosen #d0d1fe | 11.30 | 12.74 | 11.10 |
| done #b4fa72 | 13.38 | 15.09 | 13.14 |
| error #ff8272 | 6.90 | 7.78 | 6.77 |
| attention #fefdc2 | 15.91 | 17.94 | 15.63 |
| code #f8f8f2 | 15.64 | 17.63 | 15.36 |
| keyword #66d9ef | 10.11 | 11.40 | 9.93 |
| function #a6e22e | 10.75 | 12.12 | 10.55 |
| rule_subtle #666464 (rules only, never text) | 2.84 | 3.20 | 2.78 |

On their own bands:

- Chip #141110 on #d0d1fe: 12.74.
- Code on the add row: 12.18. Keyword 7.87, function 8.37.
- Code on the added word: 6.94.
- Code on the removed row: 13.96. Keyword 9.03.
- Done on the add context: 12.67. Error on the removed context: 6.97.

Keyword on the added word measures 4.48, but no keyword falls inside the added span. Every text pair that is actually drawn reaches 4.5 to 1. `grep` confirms `RULE_SUBTLE` colours only connectors and rules.

## Checks (run from the final state, CARGO_TARGET_DIR set)

- `cargo build --locked --offline --example pi_chat`: Finished, 0 warning lines.
- `cargo test --locked --offline --example pi_chat`: `test result: ok. 18 passed; 0 failed`.
- `rustfmt --check examples/pi_chat/main.rs`: exit 0.
- `measured_cells` still compares the text and columns with the Pi frames. Its colour part now checks the new roles by cell: the diff marks, the gutters, rows and added word, the syntax colours found by word, the frame, the own band and the chosen chip.
- `no_pi_colour_left` scans all 14 scenes in both variants at 120x40 and 80x24. No cell carries any of the 17 old Pi colours.
- `mockcap/all2.sh` wrote 64 pictures to `opus/orca/out`. I viewed all of them side by side as 8 contact sheets (6 at 120 columns, 2 at 80 columns) in `opus/orca/sheets`, made by `opus/sheet.py`.
- No em dash in the changed files or in this report.
- No capture keys were added or changed.

## Open

- The own message is still hard to spot by colour, because the theme's band is nearly the canvas. Bold text and the mark carry it. If the operator wants more, the theme value has to change. I did not invent a colour.
- The `attention` pale yellow reads close to white at a glance. It differs from work by hue, and the `?` mark carries it too.
- `plan_mode`, `shell_frame`, `code_string` and `del_word` sit in the table for the app, but the mock draws nothing with them.
