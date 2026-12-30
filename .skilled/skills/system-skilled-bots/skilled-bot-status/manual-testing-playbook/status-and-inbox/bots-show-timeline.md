---
title: BOT-220 -- bots show prints one timeline and --follow prints steps as they happen
description: This scenario validates status and the inbox for `BOT-220`. It focuses on `bots show <bot>` printing one timeline in text and in JSON with `--answered` and on `--follow` printing the steps of a run as they land.
version: 1.0.2.0
---

# BOT-220 -- bots show prints one timeline and --follow prints steps as they happen

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `BOT-220`.

---

## 1. OVERVIEW

`bots show <bot>` joins the schedule and the conversation messages and the runs and the items of one bot into one oldest-first timeline. Answered items stay out unless `--answered` asks for them. A parked bot message draws once as its item when that item shows and stays as a message when the item is hidden. `bots show <bot> --follow` chooses one run and prints the records of its cleaned steps file as the run writes them. It prints no secret store output and it ends on its own at the end record.

### Why This Matters

An operator who asks what a bot did needs one ordered story and not four separate reads to stitch together by hand. A follow that only prints at the end would answer a different question. The point of the follow is to watch the steps land while the run still sleeps.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `BOT-220` and confirm the expected signals without contradictory evidence.

- Objective: Prove `bots show` prints one timeline with answered items on request and `--follow` prints a live run steps before it ends.
- Real user request: `Show me the whole story of my bot and follow its next run live.`
- Prompt: `Show me the whole story of my bot and follow its next run live.`
- Expected execution process: Park one question on a chat run. Show the timeline. Answer the item and drain the resume so it parks again. Show the timeline in JSON with and without answered items. Start a long run and follow it while it sleeps. Wait for both to end.
- Expected signals: A text timeline with the human message and one open item and JSON summaries that add the answered item only under `--answered` and a follow log with the run heading and the task before the run ends.
- Desired user-visible outcome: The operator reads one bot whole story in order and watches the next run steps arrive live.
- Pass/fail: PASS if the answered item appears only with `--answered` and the follow log holds the heading and the task while the run sleeps and both processes exit 0. FAIL if an item id differs between views or the follow prints nothing until the run ends. SKIP only when node or git is missing or the recursion guard refuses a command with exit 3, naming that blocker.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Show me the whole story of my bot and follow its next run live.`

> **Recursion guard.** The command line of `bots run` and `bots drain` and `bots chat` must never contain an executor word such as `claude`, `codex`, `opencode` or `vibe`. The runner guard reads the command lines of every ancestor process. It fails the run on a match. `bots run` reports that refusal with exit 3. `bots drain` and `bots chat` report it as a failed run and never exit 3. Start the block in bash from a plain terminal with a clean environment. Never start it from inside an AI runtime session. Record a refusal as a SKIP with its blocker.

> **Executor stand-in.** `pbots` puts the shipped test executor first on PATH. A bot with `runtime: {kind: cli-codex}` runs the stub and never calls a model. `STUB:decide=` parks a question and `STUB:sleep=` holds the child. No step in this block needs a login or spends model credit.

### Commands

Run from the repository root in a POSIX shell. One block. The answer and drain steps change state only inside the throwaway world.

```bash
REPO_ROOT="$(git rev-parse --show-toplevel)"
NODE="$(command -v node)"
BOTS_CLI="$REPO_ROOT/.skilled/bin/bots.cjs"
STUB_DIR="$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/fixtures/stub-executor"
W="$(d="$(mktemp -d)" && cd "$d" && pwd -P)" && test -n "$W" && echo "world: $W" || { echo "mktemp failed, no world made" >&2; exit 1; }
mkdir -p "$W/checkout/bots/pb-show" "$W/checkout/bots/pb-long" "$W/acct" "$W/state" "$W/skilled/.skilled/skills/.state"
git -C "$W/checkout" init -q && git -C "$W/skilled" init -q
printf '.skilled/skills/.state/*/*\n' > "$W/skilled/.gitignore"
printf '{"identity": "local/bots-playbook", "stateRoot": "%s"}\n' "$W/state" > "$W/checkout/bots/config.json"
printf -- '---\nid: pb-show\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\nPrepare the release notes.\nSTUB:decide=Publish the notes today?\nSTUB:option=publish now\nSTUB:option=wait for review\n' > "$W/checkout/bots/pb-show/BOT.md"
printf -- '---\nid: pb-long\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\nWork through the backlog.\nSTUB:sleep=45\n' > "$W/checkout/bots/pb-long/BOT.md"
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "bot world"
pbots() { HOME="$W/acct" PATH="$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin" "$NODE" "$BOTS_CLI" "$@" --repo "$W/checkout" --skilled-tree "$W/skilled"; }
pbots enable pb-show >/dev/null 2>&1
pbots chat pb-show --message 'Prepare the notes.'; echo "exit=$?"
ITEM="$(ls -tr "$W"/state/*/needs-you | tail -1 | sed 's/\.json$//')"; echo "item: $ITEM"
pbots show pb-show; echo "exit=$?"
pbots answer "$ITEM" 'publish now' --scope once; echo "exit=$?"
pbots drain; echo "exit=$?"
ITEM2="$(ls -tr "$W"/state/*/needs-you | tail -1 | sed 's/\.json$//')"; echo "item2: $ITEM2"
test "$ITEM2" != "$ITEM" && echo "item2 is new: true"
pbots show pb-show --json > "$W/show.json"; echo "exit=$?"
$NODE -e "const j=JSON.parse(require('fs').readFileSync(process.argv[1],'utf8'));console.log('bot '+j.botId+' transcript '+j.transcript+' runs '+j.runs+' items '+j.items+' truncated '+j.truncated);for(const e of j.entries)console.log([e.kind,e.state??e.role??'-',e.id??e.runId??'-'].join(' | '))" "$W/show.json"
pbots show pb-show --json --answered > "$W/show-answered.json"; echo "exit=$?"
$NODE -e "const j=JSON.parse(require('fs').readFileSync(process.argv[1],'utf8'));for(const e of j.entries)console.log([e.kind,e.state??e.role??'-',e.id??e.runId??'-'].join(' | '))" "$W/show-answered.json"
pbots show nobody; echo "exit=$?"
pbots run pb-long > "$W/run.log" 2>&1 &
RUNPID=$!
for _ in $(seq 1 60); do ls "$W"/state/*/leases/*.lock.run.json >/dev/null 2>&1 && break; sleep 0.5; done
pbots show pb-long --follow > "$W/follow.log" 2>&1 &
FOLLOWPID=$!
for _ in $(seq 1 90); do grep -q 'Work through the backlog.' "$W/follow.log" && break; sleep 0.5; done
if grep -q 'Work through the backlog.' "$W/follow.log" && kill -0 "$RUNPID" 2>/dev/null; then echo "follow saw the task while the run slept: true"; else echo "follow saw the task while the run slept: false"; fi
wait "$RUNPID"; echo "run exit=$?"
wait "$FOLLOWPID"; echo "follow exit=$?"
cat "$W/follow.log"
cat "$W/run.log"
rm -rf "$W" && unset -f pbots
```

### Expected

- The chat prints `pb-show › needs you: Publish the notes today? (item <item id>)` with `exit=5` and `item: <same item id>`.
- The first `bots show pb-show` prints a human message line with the text `Prepare the notes.` and an item line `<at><TAB>item open<TAB><item id><TAB>Publish the notes today?` with `exit=0`.
- The answer prints `bots: item <item id> answered; resume request <request id> enqueued` with `exit=0`. The drain prints one `<request id> ran` line with `exit=0` and parks a second item with a new id.
- The plain JSON summary prints `bot pb-show transcript ok runs ok items ok truncated false` and then a human message row and a bot message row and an `item | open | <item2 id>` row. The answered first item is absent and its parked bot message remains.
- The `--answered` JSON summary prints the human message row and `item | answered | <item1 id>` and `item | open | <item2 id>`. The parked bot message for the first item is gone.
- `bots show nobody` prints `bots: no bot named nobody` with `exit=2`.
- The follow probe prints `follow saw the task while the run slept: true` before the run ends. The follow log then holds a heading `run <run id> of pb-long: cli-codex` with a model after the runtime when the run holds one and a task block whose first line is `Work through the backlog.` and an end block with `completed`.
- The background run exits 0 with `run exit=0` and its log holds the completed line for the same run id as the follow heading. The follow exits 0 with `follow exit=0`.

### Evidence

The chat park line and both item ids and the text timeline and both JSON summaries and the unknown bot refusal and the follow probe line and the full follow log and the run log.

### Pass / Fail

- **Pass**: The two item ids stay distinct across every view and the answered item appears only under `--answered` and the follow shows the heading and the task while the run sleeps and both long processes exit 0.
- **Fail**: An item id differs between views or the answered item shows without `--answered` or the follow log is empty until the run ends or either process exits non-zero.
- **Skip**: Only when node or git is unavailable or mktemp fails or the recursion guard refused a command with exit 3, naming that blocker.

### Failure Triage

1. The parked bot message draws twice beside its item: the join did not suppress it. Reread the parked message rule in timeline.ts.
2. The answered item shows without `--answered`: the item filter let an answered state through. Reread the filter in `buildTimeline`.
3. The follow prints `steps-not-kept`: the run kept no steps file. Check `liveSteps` in the bot definition and `config.liveSteps` for the world.
4. The follow probe stays false while the run sleeps: the recorder did not write the run and task records. Reread `startStepRecorder` in run-steps-recorder.ts.
5. The follow exits 1 with `follow-incomplete`: the runner died with no end record. Read the run log for the runner failure first.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `status-and-inbox/bots-show-timeline.md` | Canonical per-feature execution contract |
| [../../feature-catalog/status/bot-list-and-timeline.md](../../feature-catalog/status/bot-list-and-timeline.md) | Feature-catalog source describing the implementation contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/bin/bots.cjs` | `timelineVerb` prints the timeline and `followVerb` and `checkFollow` gate the follow forms |
| `.skilled/skills/system-skilled-bots/backend/lib/timeline.ts` | `buildTimeline` joins the sources and `formatTimeline` prints one line per entry |
| `.skilled/skills/system-skilled-bots/backend/lib/run-follow.ts` | `followRun` prints cleaned steps records as the run writes them |
| `.skilled/skills/system-skilled-bots/backend/tests/timeline.vitest.ts` | Automated timeline and answered read coverage |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-follow.vitest.ts` | Automated follow coverage for live and finished runs |

---

## 5. SOURCE METADATA

- Group: Status And Inbox
- Playbook ID: BOT-220
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `status-and-inbox/bots-show-timeline.md`
