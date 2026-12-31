---
title: "BOT-330 -- bots inbox --json --with joins reads and refuses a bad form"
description: "This scenario validates the joined inbox read for `BOT-330`. It focuses on `bots inbox --json --with` answering the inbox and several other reads in one process and on the refusals of a mistyped form."
version: 1.0.0.0
---

# BOT-330 -- bots inbox --json --with joins reads and refuses a bad form

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `BOT-330`.

---

## 1. OVERVIEW

`bots inbox --json --with <names>` answers the inbox and each named read in one process. The document holds `version` and a `parts` object with `inbox` first. Each part carries the `code`, `stdout` and `stderr` that verb's own `--json` call prints, so a part that fails keeps its own code and the whole call still exits 0. A mistyped form is refused at exit 2 before any read runs.

### Why This Matters

The terminal screen draws its panes from one spawn instead of one per pane. A reader that wants the inbox beside the status and the board should read one document and never stitch five verbs together by hand. The refusals matter because a caller that names a part wrong must learn it at once, not from a half-drawn pane.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `BOT-330` and confirm the expected signals without contradictory evidence.

- Objective: Prove the joined read answers the inbox and three named reads from one process, each part byte for byte its own verb's call, and that five mistyped forms are refused at exit 2.
- Real user request: `Show me my inbox with the status, the activity and the routines in one call.`
- Prompt: `Show me my inbox with the status, the activity and the routines in one call.`
- Expected execution process: Build one bot and park one question. Read the joined document and each verb's own JSON call. Compare the parts. Read a joined call whose bot parts name an unknown bot. Try five bad forms.
- Expected signals: The joined call exits 0 with empty stderr. Its parts are `inbox,status,activity,routines` and each part matches its own verb's call byte for byte. A joined call with an unknown bot still exits 0 and keeps the failing codes inside its parts. Each bad form exits 2 with its refusal.
- Desired user-visible outcome: The operator reads one document that carries the inbox and the other reads, each exactly as its own verb prints it.
- Pass/fail: PASS if every part matches its own verb's call and every bad form exits 2 with its refusal line. FAIL if a part differs from its own call or a bad form exits 0. SKIP only when node or git is unavailable, naming that blocker.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Show me my inbox with the status, the activity and the routines in one call.`

> **Recursion guard.** The command line of `bots run` and `bots drain` and `bots chat` must never contain an executor word such as `claude`, `codex`, `opencode` or `vibe`. The runner guard reads the command lines of every ancestor process. It fails the run on a match. `bots run` reports that refusal with exit 3. Start the block in bash from a plain terminal with a clean environment. Never start it from inside an AI runtime session. Record a refusal as a SKIP with its blocker.

> **Executor stand-in.** `pbots` puts the shipped test executor first on PATH. A bot with `runtime: {kind: cli-codex}` runs the stub and never calls a model. `STUB:decide=` parks a question. No step in this block needs a login or spends model credit.

### Commands

Run from the repository root in a POSIX shell. One block. The block builds a throwaway world and removes it in its last step.

```bash
REPO_ROOT="$(git rev-parse --show-toplevel)"
NODE="$(command -v node)"
BOTS_CLI="$REPO_ROOT/.skilled/bin/bots.cjs"
STUB_DIR="$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/fixtures/stub-executor"
W="$(d="$(mktemp -d)" && cd "$d" && pwd -P)" && test -n "$W" && echo "world: $W" || { echo "mktemp failed, no world made" >&2; exit 1; }
mkdir -p "$W/checkout/bots/pb-ask" "$W/acct" "$W/state" "$W/skilled/.skilled/skills/.state"
git -C "$W/checkout" init -q && git -C "$W/skilled" init -q
printf '.skilled/skills/.state/*/*\n' > "$W/skilled/.gitignore"
printf '{"identity": "local/bots-playbook", "stateRoot": "%s"}\n' "$W/state" > "$W/checkout/bots/config.json"
printf -- '---\nid: pb-ask\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\nPrepare the release notes.\nSTUB:decide=Publish the notes today?\nSTUB:option=publish now\nSTUB:option=wait for review\n' > "$W/checkout/bots/pb-ask/BOT.md"
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "bot world"
pbots() { HOME="$W/acct" PATH="$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin" "$NODE" "$BOTS_CLI" "$@" --repo "$W/checkout" --skilled-tree "$W/skilled"; }
pbots run pb-ask; echo "exit=$?"
ITEM="$(ls -tr "$W"/state/*/needs-you | tail -1 | sed 's/\.json$//')"; echo "item: $ITEM"
pbots inbox --json --with status,activity,routines > "$W/refresh.json" 2> "$W/refresh.err"; echo "exit=$?"
echo "refresh stderr bytes: $(wc -c < "$W/refresh.err")"
pbots inbox --json > "$W/own-inbox.json" 2> "$W/own-inbox.err"; echo "exit=$?"
pbots status --json > "$W/own-status.json" 2> "$W/own-status.err"; echo "exit=$?"
pbots activity --json > "$W/own-activity.json" 2> "$W/own-activity.err"; echo "exit=$?"
pbots routines --json > "$W/own-routines.json" 2> "$W/own-routines.err"; echo "exit=$?"
"$NODE" -e '
const fs=require("fs");
const dir=process.argv[2];
const j=JSON.parse(fs.readFileSync(process.argv[1],"utf8"));
console.log("version "+j.version);
console.log("parts "+Object.keys(j.parts).join(","));
for (const name of ["inbox","status","activity","routines"]) {
  const part=j.parts[name];
  const ownOut=fs.readFileSync(dir+"/own-"+name+".json","utf8");
  const ownErr=fs.readFileSync(dir+"/own-"+name+".err","utf8");
  console.log("part "+name+" code "+part.code+" stdoutMatch "+(part.stdout===ownOut)+" stderrMatch "+(part.stderr===ownErr));
}
const items=JSON.parse(j.parts.inbox.stdout).items;
console.log("inbox part items "+items.length+" first state "+(items[0]&&items[0].state)+" first id "+(items[0]&&items[0].id));
' "$W/refresh.json" "$W"
pbots inbox --json --with show,chat --bot nobody > "$W/badbot.json" 2> "$W/badbot.err"; echo "exit=$?"
"$NODE" -e 'const j=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));for(const n of Object.keys(j.parts))console.log("part "+n+" code "+j.parts[n].code)' "$W/badbot.json"
pbots inbox --with status > "$W/r1.out" 2> "$W/r1.err"; echo "exit=$?"
echo "r1 stdout bytes: $(wc -c < "$W/r1.out")"; head -1 "$W/r1.err"
pbots inbox --json --with status,status > "$W/r2.out" 2> "$W/r2.err"; echo "exit=$?"
echo "r2 stderr bytes: $(wc -c < "$W/r2.err")"; cat "$W/r2.out"
pbots inbox --json --with status,runs > "$W/r3.out" 2> "$W/r3.err"; echo "exit=$?"
cat "$W/r3.out"
pbots inbox --json --with show > "$W/r4.out" 2> "$W/r4.err"; echo "exit=$?"
cat "$W/r4.out"
pbots inbox --json --bot pb-ask > "$W/r5.out" 2> "$W/r5.err"; echo "exit=$?"
cat "$W/r5.out"
rm -rf "$W" && unset -f pbots
```

### Expected

- The run parks a question: `bots: pb-ask run <run id> is waiting on a decision: item <item id>. See bots inbox.` with `exit=5`, then `item: <same item id>`.
- The joined call prints `exit=0` and `refresh stderr bytes: 0`. Each own call prints `exit=0`.
- The comparison prints `version 1` and `parts inbox,status,activity,routines`.
- Each part line reads `part <name> code 0 stdoutMatch true stderrMatch true` for `inbox`, `status`, `activity` and `routines`.
- The inbox part line reads `inbox part items 1 first state open first id <item id>`.
- The joined call with the unknown bot prints `exit=0`, then `part inbox code 0`, `part chat code 4` and `part show code 2`.
- The call without `--json` prints `exit=2`, `r1 stdout bytes: 0` and `bots: --with needs --json` as the first stderr line.
- The duplicate name prints `exit=2`, `r2 stderr bytes: 0` and `{"version":1,"ok":false,"refusal":"usage","detail":"--with names each part once: status"}`.
- The unknown name prints `exit=2` and `{"version":1,"ok":false,"refusal":"usage","detail":"--with names status, activity, routines, list, show or chat: runs"}`.
- `show` without `--bot` prints `exit=2` and `{"version":1,"ok":false,"refusal":"usage","detail":"--with show needs --bot"}`.
- `--bot` without `--with` prints `exit=2` and `{"version":1,"ok":false,"refusal":"usage","detail":"--bot needs --with"}`.

### Evidence

The park line with its exit, the joined call with its exit and stderr size, the four own calls with their exits, the comparison lines, the unknown-bot parts with the overall exit, and the five refusals with their exits and output sizes.

### Pass / Fail

- **Pass**: Every part matches its own verb's call byte for byte, the unknown-bot call exits 0 with the failing codes inside its parts, and all five bad forms exit 2 with their refusal.
- **Fail**: A part differs from its own call, a bad form exits 0, or a refusal prints on the wrong stream.
- **Skip**: Only when node or git is unavailable or mktemp fails, naming that blocker.

### Failure Triage

1. A part differs from its own call: the part did not run in the machine form. Reread `jsonPart` and `refreshVerb` in `.skilled/bin/bots.cjs`.
2. The document holds no `parts` object: the call ran the plain inbox verb. Reread the dispatch branch for `inbox` with `--with` in `main`.
3. A bad form exits 0: the refusal check is missing. Reread `checkWith` in `.skilled/bin/bots.cjs`.
4. The refusal prints on stderr under `--json`: the call did not get the machine form. Reread `usageExit` and `jsonRequested` in `.skilled/bin/bots.cjs`.
5. The unknown-bot call exits non-zero: a failing part failed the whole call. Reread the capture loop in `refreshVerb`.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `status-and-inbox/inbox-with-joins-reads.md` | Canonical per-feature execution contract |
| [../../feature-catalog/status/inbox-joined-read.md](../../feature-catalog/status/inbox-joined-read.md) | Feature-catalog source describing the implementation contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/bin/bots.cjs` | `checkWith` refuses a bad form, `refreshVerb` runs the parts, `captureRead` keeps each part's bytes and code |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-run.vitest.ts` | Automated coverage for the joined read, its refusals and the unknown bot inside its parts |
| `.skilled/skills/system-skilled-bots/backend/tests/fixtures/stub-executor` | The stand-in executor, so no model is called |

---

## 5. SOURCE METADATA

- Group: Status And Inbox
- Playbook ID: BOT-330
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `status-and-inbox/inbox-with-joins-reads.md`
