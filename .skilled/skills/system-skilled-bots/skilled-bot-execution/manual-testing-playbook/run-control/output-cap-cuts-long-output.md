---
title: BOT-356 -- The output cap cuts a long output
description: This scenario validates run control for `BOT-356`. It focuses on the `max_output_mib` key ending a run whose child writes past the byte ceiling, recorded as `output-capped` with class `budget` and a detail that names the bytes written and the ceiling, while a clean twin run completes.
version: 1.0.3.0
---

# BOT-356 -- The output cap cuts a long output

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `BOT-356`.

---

## 1. OVERVIEW

A bot that declares `max_output_mib` gets a byte ceiling on what its child may write to the run log. The ceiling is the key value in mebibytes. While the child works, the runner adds up the bytes written. When the sum passes the ceiling, the run is ended and recorded as failed with reason `output-capped`, class `budget` and a detail that names the bytes written and the ceiling. A child that stays under the ceiling completes as it always did.

### Why This Matters

A child that loops on printing can fill the disk and drown the log that the operator reads after the run. The cap ends that run early, and the record says how far past the ceiling the child got.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `BOT-356` and confirm the expected signals without contradictory evidence.

- Objective: Prove the output cap ends a run that writes past its ceiling with its own reason and class, and leaves a clean twin run completed.
- Real user request: `My bot printed endless output and filled the log. Cut that run at the cap I set.`
- Prompt: `My bot printed endless output and filled the log. Cut that run at the cap I set.`
- Expected execution process: build the world with a stand-in executor, write two bots that declare the same cap, run the clean one, run the one whose stand-in prints without stop, then read both records.
- Expected signals: the clean run prints `bots: pb-fits run <run id> completed` with `exit=0` and its record reads `converged`, the capped run prints `bots: pb-cap run <run id> failed: output-capped (class budget)` with `exit=1`, and its record carries a detail of the form `<n> bytes written of a 1048576 byte ceiling`.
- Desired user-visible outcome: the operator sees the flooding run ended at the cap with a reason that names the bytes and the ceiling.
- Pass/fail: PASS if the capped run fails with its own reason and class and the clean twin completes. FAIL if the capped run completes, ends as a crash or a stall, or the detail is missing.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `My bot printed endless output and filled the log. Cut that run at the cap I set.`

> **Recursion guard.** The runner's recursion guard reads the command lines of every ancestor process and fails the run when a token's base name equals the executor binary of the bot's runtime kind, here `codex` for `cli-codex`. `bots run` reports that with exit 3. Keep that word out of bot ids, temp paths and arguments, and start the commands from a plain terminal, not from inside an AI runtime session.

> **Executor stand-in.** The shipped stub prints its whole output and exits within milliseconds, so it can never pass a one mebibyte ceiling. This block therefore writes a stand-in executor inside the world and puts it first on PATH. It reads the prompt from stdin and answers by the `STANDIN:` line in the bot's body, so no model is ever called. Its file name is built from two parts in the block, because the recursion guard refuses a run when an ancestor command line holds a token whose base name equals the executor binary. The cap mode prints a 64 kibibyte chunk every 100 milliseconds and never exits on its own, which is what a child flooding its log looks like.

> **Steps off.** Both bots declare `live_steps: false`, so no step recorder runs and every byte the child prints counts against the ceiling.

### Commands

Run from the repository root in a POSIX shell. One block.

```bash
# 1. Build a throwaway world with two bots and a stand-in executor inside it.
REPO_ROOT="$(git rev-parse --show-toplevel)"
NODE="$(command -v node)"
BOTS_CLI="$REPO_ROOT/.skilled/bin/bots.cjs"
STUB_DIR="$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/fixtures/stub-executor"
W="$(d="$(mktemp -d)" && cd "$d" && pwd -P)" && test -n "$W" && echo "world: $W" || { echo "mktemp failed, no world made" >&2; exit 1; }
mkdir -p "$W/checkout/bots/pb-cap" "$W/checkout/bots/pb-fits" "$W/bin" "$W/acct" "$W/state" "$W/skilled/.skilled/skills/.state"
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
if (mode === 'cap') {
  const chunk = 'x'.repeat(65536) + '\n';
  setInterval(() => say(chunk), 100);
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
printf -- '---\nid: pb-cap\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\nmax_output_mib: 1\nlive_steps: false\n---\nRun the long task.\nSTANDIN:cap\n' > "$W/checkout/bots/pb-cap/BOT.md"
printf -- '---\nid: pb-fits\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\nmax_output_mib: 1\nlive_steps: false\n---\nRun the short task.\nSTANDIN:idle\n' > "$W/checkout/bots/pb-fits/BOT.md"
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "bot world"
pbots() { HOME="$W/acct" PATH="$W/bin:$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin" "$NODE" "$BOTS_CLI" "$@" --repo "$W/checkout" --skilled-tree "$W/skilled"; }
record() { "$NODE" -e 'const fs=require("fs"),p=require("path");const d=process.argv[1];for(const f of fs.readdirSync(d)){const r=JSON.parse(fs.readFileSync(p.join(d,f),"utf8"));console.log([r.identity.runId,r.identity.botId,r.exit.reason,String(r.exit.class),JSON.stringify(r.exit.detail??null)].join(" | "))}' "$W"/state/*/records; }
pbots enable pb-cap >/dev/null 2>&1; echo "enable cap exit=$?"
pbots enable pb-fits >/dev/null 2>&1; echo "enable fits exit=$?"
# 2. Run the clean twin first, then the flooding one, and read both records.
OUT="$(pbots run pb-fits)"; echo "$OUT exit=$?"
record
OUT="$(pbots run pb-cap)"; echo "$OUT exit=$?"
record
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f pbots record
```

### Expected

- The stand-in write prints `stand-in written: <path>` with `exit=0`, and the source write prints `standin source written exit=0`.
- Both enables print `enable cap exit=0` and `enable fits exit=0`.
- The clean run prints `bots: pb-fits run <run id> completed` with `exit=0`. The `record` helper prints one row `<run id> | pb-fits | converged | null | null`.
- The capped run prints `bots: pb-cap run <run id> failed: output-capped (class budget)` with `exit=1`.
- The `record` helper then prints both rows, the capped one reading `<run id> | pb-cap | output-capped | budget | "<n> bytes written of a 1048576 byte ceiling"`. The byte count `<n>` is a little over the ceiling and changes from run to run.

### Evidence

The clean run line, the capped run line with its exit, and both `record` rows with the reason, the class and the detail. The detail names the bytes written and the ceiling in bytes.

### Pass / Fail

- **Pass**: the capped run fails with reason `output-capped`, class `budget` and the byte detail, and the clean twin completes with reason `converged`.
- **Fail**: the capped run completes, ends as `crash` or `stalled`, the class is not `budget`, the detail is missing, or the clean twin fails.
- **Skip**: only when node or git is unavailable, or the repository path itself contains an executor word, naming that blocker.

### Failure Triage

1. The capped run completes: the ceiling was never passed. Read the cap check in `backend/lib/runner.ts` and check that the stand-in keeps printing.
2. The run ends as `crash`: the cap did not fire before the child ended. Read the control timer in `backend/lib/runner.ts`.
3. The detail is missing: the record lost the byte counts. Read the verdict in `backend/lib/runner.ts`.
4. The clean twin fails: the stand-in's idle mode broke. Read its answer file write in the block.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `run-control/output-cap-cuts-long-output.md` | Canonical per-feature execution contract |
| [Run guards](../../references/feature-catalog/features--running-a-bot.md#run-guards) | Feature-catalog source describing the guards of a run |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/runner.ts` | The byte count against the ceiling and the verdict |
| `.skilled/skills/system-skilled-bots/backend/lib/definition.ts` | The `max_output_mib` key, its bounds and its refused kinds |
| `.skilled/skills/system-skilled-bots/backend/lib/run-record.ts` | The reason and class constants |
| `.skilled/skills/system-skilled-bots/backend/tests/run-control.vitest.ts` | Automated coverage of the ceiling |
| `.skilled/skills/system-skilled-bots/backend/tests/request-queue.vitest.ts` | Automated coverage of the capped run record |
| `.skilled/skills/system-skilled-bots/backend/tests/definition.vitest.ts` | Automated coverage of the key's bounds and refusals |

---

## 5. SOURCE METADATA

- Group: Run Control
- Playbook ID: BOT-356
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `run-control/output-cap-cuts-long-output.md`
