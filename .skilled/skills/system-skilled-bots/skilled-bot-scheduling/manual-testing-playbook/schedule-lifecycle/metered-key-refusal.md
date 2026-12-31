---
title: "BOT-294 -- A metered key in the scheduler's environment is refused"
description: "This scenario validates the metered key check for `BOT-294`. It focuses on the refusal of an install whose job would start with a metered provider key from the scheduler's own environment, and the install that `--metered` allows."
version: 1.0.0.0
---

# BOT-294 -- A metered key in the scheduler's environment is refused

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `BOT-294`.

---

## 1. OVERVIEW

The operator installs a cron bot while the machine's scheduler holds a metered provider key in its own environment. Every job the scheduler starts would inherit that key, so the install is refused with `metered-key-in-unit` and exit 4, before anything is written. The operator then installs with `--metered`, which chooses metered billing on purpose. That install is held and exits 0.

### Why This Matters

A scheduled fire runs unattended. A metered key in its environment would bill an API budget on every fire, without the operator choosing it. The refusal must land before any file is written, and it must name the key so the operator can remove it or choose metered billing.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `BOT-294` and confirm the expected signals without contradictory evidence.

- Objective: Prove an install is refused `metered-key-in-unit` with exit 4 when the scheduler's environment names a metered provider key, that nothing is written, and that `--metered` installs held with exit 0.
- Real user request: `Install my bot while this machine's scheduler holds a metered API key.`
- Prompt: `Install my bot while this machine's scheduler holds a metered API key.`
- Expected execution process: build the world, write a stand-in intercept that answers the scheduler environment read with one metered key name, install the bot, check that nothing was written, install with `--metered`, read the logged scheduler calls, then remove the world.
- Expected signals: the first install prints `bots: metered-key-in-unit: the job's environment names MISTRAL_API_KEY, which bills an API budget; remove it from the scheduler's environment, or pass --metered to choose metered billing. Nothing changed` with exit 4, and no job file exists. The `--metered` install prints `bots: installed ...` and `bots: held disabled (first-install); nothing fires until: bots enable pb-key` with exit 0. The call log shows the scheduler environment read.
- Desired user-visible outcome: the operator sees the key name, the choice they have, and a held install once they choose metered billing.
- Pass/fail: PASS if the refusal names the key with exit 4 and nothing written, and the `--metered` install is held with exit 0. FAIL if the install proceeds without `--metered`, the refusal names another reason, or a file is written for the refused install.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Install my bot while this machine's scheduler holds a metered API key.`

> **Stand-in.** `mbots` loads a small intercept written inside the world. It loads the shipped intercept first, so every scheduler call is still answered inside the world and the account home is the world's own. It then answers the scheduler environment read with one metered key name. On Linux that read is `systemctl --user show-environment`. On macOS it is `launchctl getenv` for each metered name. The key value is a stand-in string. No real key exists anywhere.

### Commands

Run from the repository root in a POSIX shell. One block.

```bash
# 1. Build a throwaway world: a checkout, a home, a state root and a run tree, all under one temp folder.
REPO_ROOT="$(git rev-parse --show-toplevel)"
NODE="$(command -v node)"
BOTS_CLI="$REPO_ROOT/.skilled/bin/bots.cjs"
RT="$REPO_ROOT/.skilled/skills/system-skilled-bots/backend"
INTERCEPT="$RT/tests/fixtures/launchctl-intercept.cjs"
STUB_DIR="$RT/tests/fixtures/stub-executor"
W="$(d="$(mktemp -d)" && cd "$d" && pwd -P)" && test -n "$W" && echo "world: $W" || { echo "mktemp failed, no world made" >&2; exit 1; }
mkdir -p "$W/checkout/bots/pb-key" "$W/acct" "$W/state" "$W/skilled/.skilled/skills/.state"
git -C "$W/checkout" init -q && git -C "$W/skilled" init -q
printf '.skilled/skills/.state/*/*\n' > "$W/skilled/.gitignore"
ln -s "$REPO_ROOT/.skilled" "$W/checkout/.skilled"
printf '{"identity": "local/bots-playbook", "stateRoot": "%s"}\n' "$W/state" > "$W/checkout/bots/config.json"
printf -- '---\nid: pb-key\ntrigger: {kind: cron, expression: "0 9 * * 1-5"}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\nSummarize the commits merged since the last run.\n' > "$W/checkout/bots/pb-key/BOT.md"
# 2. Commit the world and write the metered stand-in. It wraps the shipped intercept and answers the scheduler environment read with one metered key name.
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "bot world"
cat > "$W/metered-intercept.cjs" <<'WRAP'
'use strict';
const path = require('node:path');
const fs = require('node:fs');
const childProcess = require('node:child_process');
require(process.env.BOTS_SHIPPED_INTERCEPT);
const shipped = childProcess.spawnSync;
const KEY = 'MISTRAL_API_KEY';
const answer = (args, stdout) => {
  fs.appendFileSync(process.env.BOTS_TEST_LAUNCHCTL_LOG, `${JSON.stringify(args)}\n`);
  return { pid: 0, output: [null, stdout, ''], stdout, stderr: '', status: 0, signal: null };
};
childProcess.spawnSync = function (file, args, options) {
  const base = path.basename(String(file));
  const list = args ?? [];
  if (base === 'systemctl' && list.includes('show-environment')) return answer(list, `${KEY}=stand-in-value\n`);
  if (base === 'launchctl' && list[0] === 'getenv' && list[1] === KEY) return answer(list, 'stand-in-value\n');
  return shipped.call(this, file, args, options);
};
require('node:module').syncBuiltinESMExports();
WRAP
mbots() { HOME="$W/acct" BOTS_SHIPPED_INTERCEPT="$INTERCEPT" BOTS_TEST_LAUNCHCTL_LOG="$W/calls.jsonl" BOTS_TEST_ACCOUNT_HOME="$W/acct" PATH="$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin" "$NODE" --require "$W/metered-intercept.cjs" "$BOTS_CLI" "$@" --repo "$W/checkout" --skilled-tree "$W/skilled"; }
# 3. Install without --metered. The scheduler's environment names a metered key, so the install is refused.
mbots schedule install pb-key; echo "exit=$?"
find "$W/acct" -name '*pb-key*' | wc -l
# 4. Install with --metered. The operator chose metered billing, so the install is held.
mbots schedule install pb-key --metered; echo "exit=$?"
# 5. Read the logged scheduler calls.
cat "$W/calls.jsonl"
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f mbots
```

### Expected

- `bots: metered-key-in-unit: the job's environment names MISTRAL_API_KEY, which bills an API budget; remove it from the scheduler's environment, or pass --metered to choose metered billing. Nothing changed` with `exit=4`.
- The job file count for `pb-key` is `0`. The refused install wrote nothing.
- The `--metered` install prints its steps, then `bots: installed com.skilled.bots.local_2fbots-playbook.pb-key.0 at <job file>`, then `bots: held disabled (first-install); nothing fires until: bots enable pb-key`, then `bots: next fire: UNKNOWN` and `bots: check: ok`. Then `exit=0`.
- The call log holds one line `["--user","show-environment"]` from the refused install. The `--metered` install skips the environment read. On macOS the log holds `["getenv","MISTRAL_API_KEY"]` lines instead.

### Evidence

The refusal line with its exit, the zero count, the `--metered` install output with its exit, and the call log.

### Pass / Fail

- **Pass**: the refusal names `MISTRAL_API_KEY` with exit 4 and nothing written, and the `--metered` install is held with exit 0.
- **Fail**: the install proceeds without `--metered`, the refusal names another reason or another key, an exit differs, or a job file exists for the refused install.
- **Skip**: only when node or git is unavailable, naming that blocker.

### Failure Triage

1. The install proceeds without `--metered`: read the metered key check in `installSchedule` in `.skilled/skills/system-skilled-bots/backend/lib/installer.ts` and `meteredKeysInJob` beside it.
2. The refusal names no key: read `METERED_KEYS` in `.skilled/skills/system-skilled-bots/backend/lib/dispatch.ts` and the environment read in `.skilled/skills/system-skilled-bots/backend/lib/systemd-seams.ts`.
3. The `--metered` install is refused: the consent flag is read in `scheduleVerb` in `.skilled/bin/bots.cjs`.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `schedule-lifecycle/metered-key-refusal.md` | Canonical per-feature execution contract |
| [../../feature-catalog/scheduling/launchd-installer.md](../../feature-catalog/scheduling/launchd-installer.md) | Feature-catalog source describing the implementation contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/installer.ts` | The metered key check, `meteredKeysInJob` and the refusal |
| `.skilled/skills/system-skilled-bots/backend/lib/dispatch.ts` | `METERED_KEYS`, the six metered provider key names |
| `.skilled/skills/system-skilled-bots/backend/lib/systemd-seams.ts` | The Linux scheduler environment read |
| `.skilled/skills/system-skilled-bots/backend/tests/installer.vitest.ts` | Automated coverage of the metered key refusal |
| `.skilled/skills/system-skilled-bots/backend/tests/systemd-backend.vitest.ts` | Automated coverage through the Linux seams |
| `.skilled/skills/system-skilled-bots/backend/tests/fixtures/launchctl-intercept.cjs` | The shipped stand-in the world's intercept wraps |

---

## 5. SOURCE METADATA

- Group: Schedule Lifecycle
- Playbook ID: BOT-294
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `schedule-lifecycle/metered-key-refusal.md`
