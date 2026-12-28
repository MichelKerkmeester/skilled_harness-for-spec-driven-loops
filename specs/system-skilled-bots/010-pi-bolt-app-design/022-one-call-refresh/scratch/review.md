# Second review of the one call refresh

Two runs of `opencode-go/muse-ember-1.1#high` read the change in their own copies on 2026-12-28. Neither wrote the code.

## First run, the whole change

Verdict: FAIL, one P1.

| Rule | Result |
|---|---|
| An older command still gives a full screen | Holds, run |
| A failed part never hides another part or shows old data as new | Did not hold, see the finding |
| An answer never lands under another bot or conversation | Holds, read |
| The slower poll and the first touch | Holds, read |
| Every refusal and permission guard | Holds, run and read |
| The words and the indent | Holds, read |

**Finding, P1.** The one call reads the transcript before the board and the timeline. A message sent in that time could return before the poll did. The app then started no read of its own, because the poll's read was still out. The poll's older transcript replaced the page and the sent line was gone until the next poll.

**Repair.** A send that returned gives up the older read and reads the transcript again. The older reply no longer matches and is dropped. A stopped send had the same gap and has the same repair. The new test fails without the repair and passes with it.

## Second run, the repair

Verdict: PASS, one P2.

**Finding, P2, not repaired.** A run started from the app can end while a poll is out. The app then shows that bot as working until the next poll, about five seconds. It corrects itself and no work is lost.
