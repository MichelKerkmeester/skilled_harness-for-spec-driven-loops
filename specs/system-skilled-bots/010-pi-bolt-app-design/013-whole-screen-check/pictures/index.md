# Pictures

Every picture comes from the real app in a real terminal, beside a stand-in with invented bots. 120 is 120 columns by 40 rows and 80 is 80 by 24. The text of each screen stands beside its picture as a `.txt` file.

A sheet in `compare/` shows the app, then Pi, then the approved mock, each where it has that state. No sheet means that neither has it.

## The input

| State | What it shows | 120 by 40 | 80 by 24 | Beside Pi and the mock |
|---|---|---|---|---|
| g1-empty | A bot without a conversation | `120-g1-empty.png` | `80-g1-empty.png` | `compare/120-g1-empty.png` `compare/80-g1-empty.png` |
| g1-typing | A draft of one line | `120-g1-typing.png` | `80-g1-typing.png` | - |
| g1-multiline | A draft of two lines | `120-g1-multiline.png` | `80-g1-multiline.png` | `compare/120-g1-multiline.png` `compare/80-g1-multiline.png` |
| g1-slash | The slash list | `120-g1-slash.png` | `80-g1-slash.png` | `compare/120-g1-slash.png` `compare/80-g1-slash.png` |
| g1-slash-filter | The slash list filtered by `re` | `120-g1-slash-filter.png` | `80-g1-slash-filter.png` | `compare/120-g1-slash-filter.png` |

## A run at work

| State | What it shows | 120 by 40 | 80 by 24 | Beside Pi and the mock |
|---|---|---|---|---|
| g2-thinking | A live thought | `120-g2-thinking.png` | `80-g2-thinking.png` | `compare/120-g2-thinking.png` `compare/80-g2-thinking.png` |
| g2-grouped | Calls folded into one group | `120-g2-grouped.png` | `80-g2-grouped.png` | `compare/120-g2-grouped.png` |
| g2-grouped-open | The same group opened | `120-g2-grouped-open.png` | `80-g2-grouped-open.png` | - |
| g2-command | A command with its output so far | `120-g2-command.png` | `80-g2-command.png` | `compare/120-g2-command.png` `compare/80-g2-command.png` |
| g2-queued | A line being sent and a second one waiting | `120-g2-queued.png` | `80-g2-queued.png` | `compare/120-g2-queued.png` |

## A finished turn

| State | What it shows | 120 by 40 | 80 by 24 | Beside Pi and the mock |
|---|---|---|---|---|
| g3-done | The whole turn read back | `120-g3-done.png` | `80-g3-done.png` | `compare/120-g3-done.png` `compare/80-g3-done.png` |
| g3-expanded | The same with its output open | `120-g3-expanded.png` | `80-g3-expanded.png` | `compare/120-g3-expanded.png` |
| g3-failed | A failed run | `120-g3-failed.png` | `80-g3-failed.png` | `compare/120-g3-failed.png` `compare/80-g3-failed.png` |
| g3-diff | An edit with its diff | `120-g3-diff.png` | `80-g3-diff.png` | `compare/120-g3-diff.png` `compare/80-g3-diff.png` |
| g3-long | The page behind a long question that was put off | `120-g3-long.png` | `80-g3-long.png` | - |

## A question

| State | What it shows | 120 by 40 | 80 by 24 | Beside Pi and the mock |
|---|---|---|---|---|
| g4-single | One question, nothing chosen | `120-g4-single.png` | `80-g4-single.png` | `compare/120-g4-single.png` `compare/80-g4-single.png` |
| g4-choice | The mark moved with an arrow | `120-g4-choice.png` | `80-g4-choice.png` | `compare/120-g4-choice.png` |
| g4-sendline | The answer on the send line | `120-g4-sendline.png` | `80-g4-sendline.png` | `compare/120-g4-sendline.png` |
| g4-words | Own words typed | `120-g4-words.png` | `80-g4-words.png` | `compare/120-g4-words.png` |
| g4-words-sendline | Own words on the send line | `120-g4-words-sendline.png` | `80-g4-words-sendline.png` | `compare/120-g4-words-sendline.png` |
| g4-sent | After sending | `120-g4-sent.png` | `80-g4-sent.png` | `compare/120-g4-sent.png` |
| g4-folded | The question folded away | `120-g4-folded.png` | `80-g4-folded.png` | `compare/120-g4-folded.png` `compare/80-g4-folded.png` |
| g4-long | Six long options | `120-g4-long.png` | `80-g4-long.png` | - |
| g4-preview | A permission that shows its command | `120-g4-preview.png` | `80-g4-preview.png` | `compare/120-g4-preview.png` `compare/80-g4-preview.png` |

## Permissions and other bots

| State | What it shows | 120 by 40 | 80 by 24 | Beside Pi and the mock |
|---|---|---|---|---|
| g5-approve | A permission, nothing chosen | `120-g5-approve.png` | `80-g5-approve.png` | `compare/120-g5-approve.png` `compare/80-g5-approve.png` |
| g5-approve-highlight | The mark moved with an arrow | `120-g5-approve-highlight.png` | `80-g5-approve-highlight.png` | - |
| g5-approve-sendline | A standing yes on the send line | `120-g5-approve-sendline.png` | `80-g5-approve-sendline.png` | `compare/120-g5-approve-sendline.png` `compare/80-g5-approve-sendline.png` |
| g5-approve-standing | After a standing yes | `120-g5-approve-standing.png` | `80-g5-approve-standing.png` | `compare/120-g5-approve-standing.png` |
| g5-approve-sent | After a yes for one time | `120-g5-approve-sent.png` | `80-g5-approve-sent.png` | `compare/120-g5-approve-sent.png` |
| g5-approve-deny | A no with words | `120-g5-approve-deny.png` | `80-g5-approve-deny.png` | `compare/120-g5-approve-deny.png` |
| g5-approve-deny-sendline | A no with words on the send line | `120-g5-approve-deny-sendline.png` | `80-g5-approve-deny-sendline.png` | - |
| g5-masked | A command with a hidden part | `120-g5-masked.png` | `80-g5-masked.png` | - |
| g5-expired | A question whose wait ran out | `120-g5-expired.png` | `80-g5-expired.png` | - |
| g5-switch | The bots list over the page | `120-g5-switch.png` | `80-g5-switch.png` | `compare/120-g5-switch.png` `compare/80-g5-switch.png` |
| g5-switch-page | The page of another bot | `120-g5-switch-page.png` | `80-g5-switch-page.png` | - |
| g5-attention | Another bot asks | `120-g5-attention.png` | `80-g5-attention.png` | `compare/120-g5-attention.png` |
