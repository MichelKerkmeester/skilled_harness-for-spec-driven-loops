# Conversation screens, round 2

Times pushed right now end one cell before the edge. Every screen draws the block cursor.

## done
- Changes: no run row and no left clock. One closing line. The diff now ends on line 12.
- Facts: duration, step count, clock time, line count, tokens, cost, model and effort.
- New code: nothing beyond round 1.

## command
- Changes: a finished turn closes with one line. It now shows its Read, Edit and Run. The working line adds tokens out.
- On 80 the working line drops the step count so it stays on one row.
- Facts: running state, output lines, call duration, run duration, tokens out and step count.
- New code: tokens out on the working line.

## queued
- Changes: the waiting message sits above the working line. 4 steps. Tokens out on the working line.
- Facts: the one held line and Alt+Up. No cost before a first run ends.
- New code: the Queued block, tokens out on the working line.

## failed
- Changes: a red closing line that names /ask why. The box stays empty. The lint error sits in a file outside the diff.
- Facts: failed outcome, exit code, line count, output and the /ask command.
- New code: the closing line with the hint.

## group
- Changes: the failed run stays in the group line. The Edit and the green run follow as rows. 9 steps.
- On 80 the Ctrl+O hint of the group line and the last blank row are left out so the story fits.
- Facts: call kinds and counts, failed count, step count, duration and clock time.
- New code: when a failed group is followed by rows of its own.

## group-open
- Changes: first test run fails, then the edit, then a run that passes all 66, then the answer.
- The second search is for discount.active because seen.has does not exist before the edit.
- On 80 the view is scrolled to the two runs and a line says how much lies below. Each shows the end of its output under "lines above". The answer lies below.
- Facts: line count, exit code, output, duration and lines hidden above.
- New code: red test lines need the app to spot the cross marks and "failed" in output. The "lines above" fold inside a transcript (today only the steps view has it).

## run
- Changes: the page header and key legend are gone. The date moved into a red closing line. Plain words for the check, the folder and the lines added.
- The empty box has a dim line above it: /ask why, Ctrl+T and Esc.
- Facts: how it started, delivery, check result, files changed, lines added, folder, branch, duration, date, runs done since approval and run id.
- New code: the run page drawn as a transcript with this closing line and hint line.

## start
- Changes: the two centred lines become a header with the bare name and the keys that matter. No version number.
- "/bots to see all 3 bots" keeps the bot count of today. The notice is dim without a mark.
- This header is our own choice. The Pi capture of an empty screen shows no such thing.
- Facts: the keys, the bot count, a bot without a conversation, model and effort.
- New code: the header block.
