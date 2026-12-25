# Pictures

Whole screens of the real app in a real terminal, driven by the stand-in in `../scratch/harness/`. Every bot, name, path and value in them is invented. No real secret and no real person appears in any picture.

`../scratch/harness/capture.sh` took all of them in one run, at 120 columns by 40 rows and at 80 columns by 24 rows. The width comes first in each file name. Each PNG has a `.txt` beside it with the same screen as plain text.

The Pi pictures sit in `../../006-research-pi-chat-ux-parity/pictures/pi/`. The Pi column names the one picture that shows the same state, or says that Pi has no such screen. A size note means Pi has that picture at that width only.

In the Keys column, none means the scene alone reaches the state and no key is pressed.

## States

| State | Files | Scene | Keys | Pi picture |
|---|---|---|---|---|
| g1-empty | `120-g1-empty.png`, `80-g1-empty.png` | empty | none | pi-120-01-empty.png (120 only) |
| g1-typing | `120-g1-typing.png`, `80-g1-typing.png` | rest | Enter, then letters | Pi has no such screen |
| g1-multiline | `120-g1-multiline.png`, `80-g1-multiline.png` | rest | Ctrl+J, then letters | Pi has no such screen |
| g1-slash | `120-g1-slash.png`, `80-g1-slash.png` | rest | Ctrl+U, then / | pi-120-09-slash.png (120 only) |
| g1-slash-filter | `120-g1-slash-filter.png`, `80-g1-slash-filter.png` | rest | the letters re | pi-120-10-slash-filter.png (120 only) |
| g2-thinking | `120-g2-thinking.png`, `80-g2-thinking.png` | think | none | pi-120-08-thinking-live.png (120 only) |
| g2-grouped | `120-g2-grouped.png`, `80-g2-grouped.png` | group | none | pi-120-02-grouped.png (120 only) |
| g2-command | `120-g2-command.png`, `80-g2-command.png` | command | none | pi-120-05-command-running.png (120 only) |
| g2-queued | `120-g2-queued.png`, `80-g2-queued.png` | queued | Enter, a line, Enter, a second line, Enter | pi-120-06-steering.png (120 only) |
| g3-done | `120-g3-done.png`, `80-g3-done.png` | rest | none | pi-120-03-done.png and pi-80-02-done.png |
| g3-expanded | `120-g3-expanded.png`, `80-g3-expanded.png` | rest | Ctrl+O | pi-120-04-expanded.png (120 only) |
| g3-failed | `120-g3-failed.png`, `80-g3-failed.png` | failed | none | pi-80-01-failed.png (80 only) |
| g3-diff | `120-g3-diff.png`, `80-g3-diff.png` | edit | none | Pi has no such screen |
| g3-long | `120-g3-long.png`, `80-g3-long.png` | long | Escape, once the card is put off | Pi has no such screen |
| g4-single | `120-g4-single.png`, `80-g4-single.png` | ask | none, the card opens itself | pi-120-20-ask-single.png and pi-80-03-ask.png |
| g4-choice | `120-g4-choice.png`, `80-g4-choice.png` | ask | Down | pi-120-21-ask-move.png (120 only) |
| g4-words | `120-g4-words.png`, `80-g4-words.png` | ask | letters, typed on the card | Pi has no such screen (closest pi-120-22-ask-note.png) |
| g4-sendline | `120-g4-sendline.png`, `80-g4-sendline.png` | ask | Enter, with words typed | Pi has no such screen |
| g4-sent | `120-g4-sent.png`, `80-g4-sent.png` | ask | Enter again, after the wait | pi-120-29-ask-sent.png (120 only) |
| g4-folded | `120-g4-folded.png`, `80-g4-folded.png` | ask | Ctrl+] | pi-80-05-ask-collapsed.png (80 only) |
| g4-preview | `120-g4-preview.png`, `80-g4-preview.png` | approve | none | Pi has no such screen |
| g4-long | `120-g4-long.png`, `80-g4-long.png` | long | none, the card opens itself | Pi has no such screen |
| g5-approve | `120-g5-approve.png`, `80-g5-approve.png` | approve | none | Pi has no such screen |
| g5-switch | `120-g5-switch.png`, `80-g5-switch.png` | approve | Alt+S | Pi has no such screen |
| g5-switch-page | `120-g5-switch-page.png`, `80-g5-switch-page.png` | approve | Alt+J | Pi has no such screen |
| g5-attention | `120-g5-attention.png`, `80-g5-attention.png` | attention | none | Pi has no such screen |
| g5-masked | `120-g5-masked.png`, `80-g5-masked.png` | masked | none | Pi has no such screen |
| g5-expired | `120-g5-expired.png`, `80-g5-expired.png` | expired | none | Pi has no such screen |

## Not built, so no picture

- The full questionnaire: several questions at once, checkboxes, a notes field, option previews and a review screen. Pi has pictures of these. The app does not build them.
- A message sent into a running bot. The g2-queued pictures show a draft held back while a send is still out. A line landing in a bot that is working is not built.
