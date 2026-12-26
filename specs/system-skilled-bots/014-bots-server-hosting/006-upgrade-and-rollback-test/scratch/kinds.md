---
title: "Upgrade drill data kinds"
description: "The seven kinds of data the drill fills with the old version and checks with each version."
trigger_phrases:
  - "upgrade drill kinds"
importance_tier: "normal"
contextType: "implementation"
---
# Upgrade drill data kinds

Each row names one kind of data, the command that fills it on the old version and the command that checks it later. Every command listed here exists in the last release v4.2.2.2. The drill swaps only the version behind the commands. The temp checkout with its bot definitions stays one folder across the whole run.

| Kind | Fill command on the old version | Check command on the new version and on the way back |
|------|---------------------------------|--------------------------------------------------------|
| question | `bots run drill-decide` parks an open question from the stub executor | `bots inbox --json` lists the same item, then `bots answer <item> merge` answers it on the new version |
| message | `bots enqueue drill-queue --source manual --key drill-waiting --prompt "waiting message body"` queues one waiting request | `bots show drill-queue --json` lists the queued entry with its enqueue time |
| conversation | `bots chat drill-ok --message "hello drill" --conversation drillconvo` stores the human line and the reply | `bots chat drill-ok --transcript --conversation drillconvo --json` prints the same messages |
| memory | `bots remember "Drill fact: the sales sheet is Q3"` appends one fact | `bots remember --list --json` lists the same entry id with the same text |
| secret | `bots secret set drill-secret --store file` stores one value from a piped line | `bots secret list` prints the same name with the same store and times. The stored value file digest captured at fill still matches. A missing captured digest fails the row |
| schedule | `bots enable drill-cron` approves the cron bot and writes its routine state | `bots schedule preview drill-cron --json` prints the same expression and start text. The routine state file digest captured at fill still matches. A missing captured digest fails the row |
| run | `bots chat drill-ok --message "hello drill" --conversation drillconvo` plus `bots run drill-decide` write two run records (one chat run, one parked run) | `bots runs --json` lists the same run ids with the same exit reasons |

Notes on the rows:

- The question row reads open after the update. The drill then answers it on the new version, so the way back without the backup meets an answered question and the way back with the backup meets the open one again.
- The message row stays queued through every check. No check drains the queue, so the request survives each version change untouched.
- The run row covers both records, because the chat run and the parked run end in different exit reasons.
- The schedule definition itself lives in the temp checkout beside the other bot definitions. Its routine state lives in the state root.
