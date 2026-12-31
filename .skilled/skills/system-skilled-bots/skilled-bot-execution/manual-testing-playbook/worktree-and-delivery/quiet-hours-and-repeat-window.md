---
title: "BOT-362 -- Quiet hours and a repeat window"
description: "This scenario holds a completed notice inside its quiet window, releases it with a drain after the window leaves the definition, and records a second run of the same news as a repeat."
version: 1.0.1.0
---

# BOT-362 -- Quiet hours and a repeat window

This document records the command, expected output and pass rule for `BOT-362`.

---

## 1. OVERVIEW

A completed run inside its quiet window keeps its notice queued and writes one marker file named by the run id. The window then leaves the bot definition. The next drain pass reads the current `BOT.md`, sends the held notice to the durable chat queue and removes the marker. A second run with the same news inside the repeat window reads `not-attempted` with evidence `repeat-window` and sends nothing.

The notice goes to a chat target, which waits in the durable queue. The block reads the record state only and says so. No visible notice is shown or asserted, so the scenario needs no login and no screen on Linux or macOS.

### Why This Matters

Quiet hours must not lose a notice. The release must read the definition as it stands now. The repeat window must leave evidence when it suppresses a copy.

---

## 2. SCENARIO CONTRACT

- Objective: Prove the hold, the release after the window leaves the definition and the repeat record in one scenario with the bots command.
- Real user request: `Hold my completed notice until morning and send the same news only once.`
- Prompt: `Hold my completed notice until morning and send the same news only once.`
- Expected execution process: build a throwaway world with the stub executor first on PATH, run the bot inside a quiet window that node computes around the present minute, read the queued entry and its marker, remove the window from the definition, drain, read the sent entry and the empty marker folder, run again and read the repeat entry.
- Expected signals: the first run prints `completed` and its entry stays `queued` with no evidence beside one marker named by the run id. The drain exits 0 and the entry then carries its queue key with no marker left. The second run prints `completed` and its entry reads `not-attempted` with evidence `repeat-window`.
- Desired user-visible outcome: the completed notice waits for the window, goes out with the first pass after it and is not sent twice.
- Pass/fail: PASS if every check in the block holds and the block prints `BOT-362 PASS`. FAIL if any check fails.

The scenario uses the shipped stub executor. It starts no paid run. It sends no real notice and reads the record state only.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Hold my completed notice until morning and send the same news only once.`

> **Recursion guard.** The command line of `bots run` and `bots drain` must never hold an executor binary name as its own word. The runner reads the command lines of every ancestor process and fails the run on a match. Keep those words out of bot ids, temp paths and arguments, and start the commands from a plain terminal, not from inside an AI runtime session.

> **Executor stand-in.** `pbots` puts the shipped test executor first on PATH, so the runtime kind in the bot file resolves to a stub that never calls a model. The notice target is a chat, which waits in the durable queue, so no login and no screen are needed and no visible notice is asserted.

### Commands

Run from the repository root in a POSIX shell.

```bash
# 1. Build a throwaway world: a checkout, a home, a state root and a run tree, all under one temp folder.
REPO_ROOT="$(git rev-parse --show-toplevel)"
NODE="$(command -v node)"
BOTS_CLI="$REPO_ROOT/.skilled/bin/bots.cjs"
STUB_DIR="$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/fixtures/stub-executor"
W="$(d="$(mktemp -d)" && cd "$d" && pwd -P)" && test -n "$W" && echo "world: $W" || { echo "mktemp failed, no world made" >&2; exit 1; }
mkdir -p "$W/checkout/bots/pb-quiet" "$W/acct" "$W/state" "$W/skilled/.skilled/skills/.state"
git -C "$W/checkout" init -q && git -C "$W/skilled" init -q
printf '.skilled/skills/.state/*/*\n' > "$W/skilled/.gitignore"
printf '{"identity": "local/bot-362", "stateRoot": "%s"}\n' "$W/state" > "$W/checkout/bots/config.json"
# 2. Node computes a quiet window around the present minute in the host zone, so the first run starts inside it.
Window="$(node -e 'const hm=(d)=>String(d.getHours()).padStart(2,"0")+":"+String(d.getMinutes()).padStart(2,"0");const n=Date.now();console.log(hm(new Date(n-300000))+" "+hm(new Date(n+300000)))')"
FROM="${Window% *}"; TO="${Window#* }"
echo "window: $FROM to $TO"
printf -- '---\nid: pb-quiet\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: {targets: [telegram:42], quietHours: {from: "%s", to: "%s"}, repeatWindow: 24h}\n---\nReport on the notes folder.\n' "$FROM" "$TO" > "$W/checkout/bots/pb-quiet/BOT.md"
# 3. Commit the world (the run binds its result to HEAD) and define the helpers.
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "bot world"
pbots() { HOME="$W/acct" PATH="$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin" "$NODE" "$BOTS_CLI" "$@" --repo "$W/checkout" --skilled-tree "$W/skilled"; }
entry() { node -e 'const fs=require("fs"),p=require("path");const [state,runId]=process.argv.slice(1);const base=fs.readdirSync(state).map(d=>p.join(state,d)).find(d=>fs.existsSync(p.join(d,"records")));const r=JSON.parse(fs.readFileSync(p.join(base,"records",runId+".json"),"utf8"));const e=r.delivery[0];console.log([e.channel,e.target,e.state,e.evidence===null?"null":e.evidence].join(" | "))' "$W/state" "$1"; }
held() { ls "$W"/state/*/deliveries/held 2>/dev/null | sort; }
fail() { echo "BOT-362 FAIL: $1" >&2; rm -rf "$W"; exit 1; }
# 4. Run inside the window. The completed notice is held: the entry stays queued and one marker named by the run id appears.
OUT="$(pbots run pb-quiet)" || fail "the first run did not exit 0"
echo "$OUT"
RUN1="$(printf '%s\n' "$OUT" | sed -n 's/.* run \([^ ]*\) completed/\1/p')"
test -n "$RUN1" || fail "no run id in the first run output"
E1="$(entry "$RUN1")"; echo "entry after run: $E1"
test "$E1" = "telegram | telegram:42 | queued | null" || fail "the held entry is not queued with no evidence"
H1="$(held)"; echo "markers after run: $H1"
test "$H1" = "$RUN1" || fail "the marker is not named by the run id"
# 5. The window leaves the definition. The drain release pass reads the current BOT.md and sends the held notice to the durable chat queue.
printf -- '---\nid: pb-quiet\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: {targets: [telegram:42], repeatWindow: 24h}\n---\nReport on the notes folder.\n' > "$W/checkout/bots/pb-quiet/BOT.md"
pbots drain || fail "the drain did not exit 0"
E2="$(entry "$RUN1")"; echo "entry after drain: $E2"
test "$E2" = "telegram | telegram:42 | queued | notice-$RUN1-telegram" || fail "the released entry does not carry its queue key"
H2="$(held)"; echo "markers after drain: $H2"
test -z "$H2" || fail "the marker survived the release"
# 6. A second run carries the same news inside the repeat window, so it reads repeat-window and sends nothing.
OUT2="$(pbots run pb-quiet)" || fail "the second run did not exit 0"
echo "$OUT2"
RUN2="$(printf '%s\n' "$OUT2" | sed -n 's/.* run \([^ ]*\) completed/\1/p')"
test -n "$RUN2" || fail "no run id in the second run output"
E3="$(entry "$RUN2")"; echo "entry after second run: $E3"
test "$E3" = "telegram | telegram:42 | not-attempted | repeat-window" || fail "the second run did not read repeat-window"
H3="$(held)"; echo "markers after second run: $H3"
test -z "$H3" || fail "a marker appeared after the second run"
echo "BOT-362 PASS"
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f pbots entry held fail
```

### Expected

- The window line prints two `HH:MM` values around the present minute.
- The first run prints `bots: pb-quiet run <run id> completed`. The entry line reads `telegram | telegram:42 | queued | null`. The markers line prints the run id alone.
- The drain exits 0 and prints nothing. The entry line then reads `telegram | telegram:42 | queued | notice-<run id>-telegram`, which is the durable queue key. The markers line prints nothing.
- The second run prints `bots: pb-quiet run <run id> completed`. Its entry line reads `telegram | telegram:42 | not-attempted | repeat-window`. The markers line prints nothing.
- The block prints `BOT-362 PASS`.

The entry state `queued` after the drain is the sent state for a chat target: the notice waits in the durable queue with its key as evidence. The block reads the record state only and asserts no visible notice.

### Evidence

Every command's output with its exit, the two run ids, the three entry lines and the three marker lines, and the `BOT-362 PASS` line.

### Pass / Fail

- **Pass**: every check holds and the block prints `BOT-362 PASS`.
- **Fail**: the block prints `BOT-362 FAIL: <reason>` and exits 1. The notice sends inside the window, the marker is not named by the run id, the drain does not release, the marker survives, or the second run sends instead of reading `repeat-window`.
- **Skip**: only when node or git is unavailable, or the repository path itself holds an executor binary name as its own word, naming that blocker.

### Failure Triage

1. The first run refuses: read the refusal line and check the recursion guard note above.
2. The entry is not `queued` after the first run: the window did not cover the present minute. Check the window line against the host clock.
3. The marker is missing or misnamed: read the hold write in `backend/lib/delivery.ts`.
4. The drain exits non-zero or the entry keeps no queue key: read the release call in `drainVerb` in `.skilled/bin/bots.cjs` and `releaseHeldNotices` in `backend/lib/delivery.ts`.
5. The second run sends instead of reading `repeat-window`: read the repeat check and the recent file in `backend/lib/delivery.ts`.

---

## 4. SOURCE FILES

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/delivery.ts` | Holds, releases and records repeat suppression |
| `.skilled/skills/system-skilled-bots/backend/lib/runner.ts` | Carries the delivery settings into the terminal delivery |
| `.skilled/bin/bots.cjs` | Runs the release pass on a drain |
| `.skilled/skills/system-skilled-bots/backend/tests/delivery.vitest.ts` | Automated coverage of the windows |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/references/feature-catalog-operator-loop-messages-and-tickets.md#run-delivery` | Describes the delivery contract |

---

## 5. SOURCE METADATA

- Group: Worktree And Delivery
- Playbook ID: BOT-362
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `worktree-and-delivery/quiet-hours-and-repeat-window.md`
