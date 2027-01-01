---
title: BOT-355 -- The stuck judge ends a run whose tool error repeats
description: This scenario validates run control for `BOT-355`. It focuses on the `stuck_repeats` key ending a run whose child prints the same tool error as many times in a row as the bot allows, recorded as `stuck-repeating-error` with class `author`, while a clean twin run completes.
version: 1.0.3.0
---

# BOT-355 -- The stuck judge ends a run whose tool error repeats

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `BOT-355`.

---

## 1. OVERVIEW

A bot that declares `stuck_repeats` has its child's output read line by line while it works. A plain line holding the word `error` counts as a tool error, any other line counts as a success and resets the count, and a JSON event is read by its fields. When the same error text comes as many times in a row as the key allows, the run is ended and recorded as failed with reason `stuck-repeating-error`, class `author` and a detail that names the count only, never the error text. A run whose errors differ, or that works between two errors, goes on as it always did.

### Why This Matters

A child that loops on one failing tool call keeps writing, so no silence watchdog ever fires and the run spends its whole budget. The judge ends that loop early, and it never hands the error text on, because that text may hold a secret.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `BOT-355` and confirm the expected signals without contradictory evidence.

- Objective: Prove the stuck judge ends a run on the repeated error with its own reason and class, and leaves a clean twin run completed.
- Real user request: `My bot keeps hitting the same failing tool. End that run instead of letting it burn the whole budget.`
- Prompt: `My bot keeps hitting the same failing tool. End that run instead of letting it burn the whole budget.`
- Expected execution process: build the world with a stand-in executor, write two bots that declare the same repeat bound, run the clean one, run the one whose stand-in repeats one error, then read both records.
- Expected signals: the clean run prints `bots: pb-ok run <run id> completed` with `exit=0` and its record reads `converged`, the stuck run prints `bots: pb-stuck run <run id> failed: stuck-repeating-error (class author)` with `exit=1`, and its record carries the detail `the same tool error came 3 times in a row`.
- Desired user-visible outcome: the operator sees the looping run ended early with a reason that names the count and no output text.
- Pass/fail: PASS if the stuck run fails with its own reason and class and the clean twin completes. FAIL if the stuck run completes, ends as a crash or a stall, or the detail carries the error text.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `My bot keeps hitting the same failing tool. End that run instead of letting it burn the whole budget.`

> **Recursion guard.** The runner's recursion guard reads the command lines of every ancestor process and fails the run when a token's base name equals the executor binary of the bot's runtime kind, here `codex` for `cli-codex`. `bots run` reports that with exit 3. Keep that word out of bot ids, temp paths and arguments, and start the commands from a plain terminal, not from inside an AI runtime session.

> **Executor stand-in.** The shipped stub prints its whole output and exits within milliseconds, so the judge would never see a repeat while the child lives. This block therefore writes a stand-in executor inside the world and puts it first on PATH. It reads the prompt from stdin and answers by the `STANDIN:` line in the bot's body, so no model is ever called. Its file name is built from two parts in the block, because the recursion guard refuses a run when an ancestor command line holds a token whose base name equals the executor binary. The stuck mode prints one identical error line every 300 milliseconds and never exits on its own, which is what a child looping on one failing tool looks like.

> **Steps off.** Both bots declare `live_steps: false`, so no step recorder runs and every line the child prints is judged as it stands.

### Commands

Run from the repository root in a POSIX shell. One block.

```bash
# 1. Build a throwaway world with two bots and a stand-in executor inside it.
REPO_ROOT="$(git rev-parse --show-toplevel)"
NODE="$(command -v node)"
BOTS_CLI="$REPO_ROOT/.skilled/bin/bots.cjs"
STUB_DIR="$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/fixtures/stub-executor"
W="$(d="$(mktemp -d)" && cd "$d" && pwd -P)" && test -n "$W" && echo "world: $W" || { echo "mktemp failed, no world made" >&2; exit 1; }
mkdir -p "$W/checkout/bots/pb-stuck" "$W/checkout/bots/pb-ok" "$W/bin" "$W/acct" "$W/state" "$W/skilled/.skilled/skills/.state"
git -C "$W/checkout" init -q && git -C "$W/skilled" init -q
printf '.skilled/skills/.state/*/*\n' > "$W/skilled/.gitignore"
printf '{"identity": "local/bots-playbook", "stateRoot": "%s"}\n' "$W/state" > "$W/checkout/bots/config.json"
"$NODE" -e 'const fs=require("fs");const dir=process.argv[1];const name="cod"+"ex";fs.writeFileSync(dir+"/"+name,"#!/bin/sh\nexec node \""+dir+"/standin.cjs\" \"$@\"\n",{mode:0o755});console.log("stand-in written:",dir+"/"+name)' "$W/bin"; echo "exit=$?"
cat > "$W/bin/standin.cjs" <<'EOF'
'use strict';
const fs = require('node:fs');
if (process.argv.includes('--version')) { process.stdout.write('standin 1.0.0\n'); process.exit(0); }
const prompt = fs.readFileSync(0, 'utf8');
const mode = (prompt.match(/^STANDIN:(.+)$/m) || [])[1] || 'idle';
const say = (text) => { process.stdout.write(text); };
if (mode === 'stuck') {
  setInterval(() => say('error: tool call failed\n'), 300);
} else {
  let text = '';
  text += 'standin done\n';
  say(text);
  const at = process.argv.indexOf('-o');
  if (at !== -1) fs.writeFileSync(process.argv[at + 1], text);
  process.exit(0);
}
EOF
echo "standin source written exit=$?"
printf -- '---\nid: pb-stuck\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\nstuck_repeats: 3\nlive_steps: false\n---\nRun the stuck task.\nSTANDIN:stuck\n' > "$W/checkout/bots/pb-stuck/BOT.md"
printf -- '---\nid: pb-ok\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\nstuck_repeats: 3\nlive_steps: false\n---\nRun the clean task.\nSTANDIN:idle\n' > "$W/checkout/bots/pb-ok/BOT.md"
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "bot world"
pbots() { HOME="$W/acct" PATH="$W/bin:$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin" "$NODE" "$BOTS_CLI" "$@" --repo "$W/checkout" --skilled-tree "$W/skilled"; }
record() { "$NODE" -e 'const fs=require("fs"),p=require("path");const d=process.argv[1];for(const f of fs.readdirSync(d)){const r=JSON.parse(fs.readFileSync(p.join(d,f),"utf8"));console.log([r.identity.runId,r.identity.botId,r.exit.reason,String(r.exit.class),JSON.stringify(r.exit.detail??null)].join(" | "))}' "$W"/state/*/records; }
pbots enable pb-stuck >/dev/null 2>&1; echo "enable stuck exit=$?"
pbots enable pb-ok >/dev/null 2>&1; echo "enable ok exit=$?"
# 2. Run the clean twin first, then the stuck one, and read both records.
OUT="$(pbots run pb-ok)"; echo "$OUT exit=$?"
record
OUT="$(pbots run pb-stuck)"; echo "$OUT exit=$?"
record
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f pbots record
```

### Expected

- The stand-in write prints `stand-in written: <path>` with `exit=0`, and the source write prints `standin source written exit=0`.
- Both enables print `enable stuck exit=0` and `enable ok exit=0`.
- The clean run prints `bots: pb-ok run <run id> completed` with `exit=0`. The `record` helper prints one row `<run id> | pb-ok | converged | null | null`.
- The stuck run prints `bots: pb-stuck run <run id> failed: stuck-repeating-error (class author)` with `exit=1`.
- The `record` helper then prints both rows, the stuck one reading `<run id> | pb-stuck | stuck-repeating-error | author | "the same tool error came 3 times in a row"`.

### Evidence

The clean run line, the stuck run line with its exit, and both `record` rows with the reason, the class and the detail. The detail names the count and no error text.

### Pass / Fail

- **Pass**: the stuck run fails with reason `stuck-repeating-error`, class `author` and the count detail, and the clean twin completes with reason `converged`.
- **Fail**: the stuck run completes, ends as `crash` or `stalled`, the class is not `author`, the detail carries output text, or the clean twin fails.
- **Skip**: only when node or git is unavailable, or the repository path itself contains an executor word, naming that blocker.

### Failure Triage

1. The stuck run completes: the judge never saw three equal errors. Read `createStuckJudge` in `backend/lib/stuck-judge.ts` and check that the stand-in prints only the one error line.
2. The run ends as `crash`: the judge did not fire before the child ended. Read the control timer in `backend/lib/runner.ts`.
3. The detail names output text: the judge leaked the error. Read the verdict in `backend/lib/stuck-judge.ts`.
4. The clean twin fails: the stand-in's idle mode broke. Read its answer file write in the block.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `run-control/stuck-judge-ends-run.md` | Canonical per-feature execution contract |
| [Run guards](../../references/feature-catalog/features--running-a-bot.md#run-guards) | Feature-catalog source describing the guards of a run |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/stuck-judge.ts` | The line outcomes, the digest comparison and the verdict |
| `.skilled/skills/system-skilled-bots/backend/lib/runner.ts` | The control timer that reads the log and ends the run |
| `.skilled/skills/system-skilled-bots/backend/lib/definition.ts` | The `stuck_repeats` key, its bounds and its refused kinds |
| `.skilled/skills/system-skilled-bots/backend/lib/run-record.ts` | The reason and class constants |
| `.skilled/skills/system-skilled-bots/backend/tests/runner-hardening.vitest.ts` | Automated coverage of the stuck judge |
| `.skilled/skills/system-skilled-bots/backend/tests/definition.vitest.ts` | Automated coverage of the key's bounds and refusals |

---

## 5. SOURCE METADATA

- Group: Run Control
- Playbook ID: BOT-355
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `run-control/stuck-judge-ends-run.md`
