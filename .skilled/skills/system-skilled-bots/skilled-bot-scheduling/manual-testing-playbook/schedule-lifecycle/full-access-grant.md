---
title: "BOT-296 -- An install with and without --full-access"
description: "This scenario validates the full-access grant for `BOT-296`. It focuses on an install without the flag recording no grant, the refusal of the flag without a tty, and an install with the flag recording the grant and marking the job file."
version: 1.0.0.0
---

# BOT-296 -- An install with and without --full-access

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `BOT-296`.

---

## 1. OVERVIEW

The operator installs a bot that declares a `danger-full-access` sandbox. Without the flag, the install is held and the record carries no grant, so the declared sandbox is capped to `workspace-write`. The flag is refused without a tty, with exit 2 and nothing written. With the flag under a tty, the install is held and the record carries the grant, and the job file carries the full-access marker. A definition cannot grant itself full access. Only the operator's flag can.

### Why This Matters

Full access lets an unattended run write outside its workspace. A grant that a definition could claim for itself would defeat the sandbox. The grant must come from the operator's command line, must need a tty, and must be visible in the record and the job file so a later run reads exactly what was granted.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `BOT-296` and confirm the expected signals without contradictory evidence.

- Objective: Prove an install without `--full-access` records no grant, that the flag without a tty is refused with exit 2 and nothing written, and that an install with the flag under a tty records the grant and marks the job file.
- Real user request: `Install my bot with full access, and then without it.`
- Prompt: `Install my bot with full access, and then without it.`
- Expected execution process: build the world with a bot that declares `sandbox: danger-full-access`, install without the flag and read the record and the job file, uninstall, try the flag without a tty, install with the flag under a tty and read the record and the job file again, then remove the world.
- Expected signals: the first install exits 0 and is held, the record prints `"fullAccess": false`, and the job file has no full-access marker. The flag without a tty prints `bots: --full-access needs a tty` with exit 2 and writes no job file. The install under a tty exits 0 and is held, the record prints `"fullAccess": true`, and the job file marker count is 1.
- Desired user-visible outcome: the operator sees that full access is granted only by their own flag, and sees the grant recorded where a later run reads it.
- Pass/fail: PASS if the no-flag install records no grant, the no-tty flag is refused with exit 2 and nothing written, and the tty install records the grant and marks the job file. FAIL if a grant appears without the flag, the no-tty refusal is missing, or the tty install records no grant.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Install my bot with full access, and then without it.`

> **Stand-in.** `pbots` loads the shipped intercept with `--require`, so every launchctl, systemctl and loginctl call is answered inside the world and logged. The account home is the world's own. No real scheduler is reached.

> **The tty step.** The flag needs a tty. The block runs where stdin is not a tty, so the plain flag command is refused. The granted install runs under `script`, which gives the command a tty. Step 5 needs util-linux `script`. Where it is missing, run that one install from a real terminal instead. On macOS the `script` flags differ, so run that step from a real terminal there too.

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
mkdir -p "$W/checkout/bots/pb-full" "$W/acct" "$W/state" "$W/skilled/.skilled/skills/.state"
git -C "$W/checkout" init -q && git -C "$W/skilled" init -q
printf '.skilled/skills/.state/*/*\n' > "$W/skilled/.gitignore"
ln -s "$REPO_ROOT/.skilled" "$W/checkout/.skilled"
printf '{"identity": "local/bots-playbook", "stateRoot": "%s"}\n' "$W/state" > "$W/checkout/bots/config.json"
printf -- '---\nid: pb-full\ntrigger: {kind: cron, expression: "0 9 * * 1-5"}\nruntime: {kind: cli-codex}\nsandbox: danger-full-access\nisolation: shared\ndelivery: local-only\n---\nSummarize the commits merged since the last run.\n' > "$W/checkout/bots/pb-full/BOT.md"
# 2. Commit the world and define the helper. The intercept answers every scheduler call inside the world.
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "bot world"
PB_PATH="$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin"
pbots() { HOME="$W/acct" BOTS_TEST_LAUNCHCTL_LOG="$W/calls.jsonl" BOTS_TEST_ACCOUNT_HOME="$W/acct" PATH="$PB_PATH" "$NODE" --require "$INTERCEPT" "$BOTS_CLI" "$@" --repo "$W/checkout" --skilled-tree "$W/skilled"; }
record() { find "$W/state" -path '*installs/pb-full.json' -exec grep -o '"fullAccess": [a-z]*' {} \;; }
marker() { JOB="$(find "$W/acct" -name '*pb-full.0.plist' | head -1)"; grep -c SKILLED_BOTS_FULL_ACCESS "$JOB"; echo "grep-exit=$?"; }
# 3. Install without the flag. The record carries no grant and the job file carries no marker.
pbots schedule install pb-full; echo "exit=$?"
record
marker
# 4. Uninstall, then try the flag without a tty. The flag is refused and nothing is written.
pbots schedule uninstall pb-full; echo "exit=$?"
pbots schedule install pb-full --full-access; echo "exit=$?"
find "$W/acct" -name '*pb-full*' | wc -l
# 5. Install with the flag under a tty. The record carries the grant and the job file carries the marker.
cat > "$W/with-full-access.sh" <<EOF
#!/bin/sh
HOME="$W/acct" BOTS_TEST_LAUNCHCTL_LOG="$W/calls.jsonl" BOTS_TEST_ACCOUNT_HOME="$W/acct" PATH="$PB_PATH" "$NODE" --require "$INTERCEPT" "$BOTS_CLI" schedule install pb-full --full-access --repo "$W/checkout" --skilled-tree "$W/skilled"
EOF
chmod +x "$W/with-full-access.sh"
script -qec "$W/with-full-access.sh" /dev/null > "$W/tty.out" 2>&1; RC=$?
tr -d '\r' < "$W/tty.out"; echo "exit=$RC"
record
marker
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f pbots record marker
```

### Expected

- The first install prints `bots: installed com.skilled.bots.local_2fbots-playbook.pb-full.0 at <job file>` and `bots: held disabled (first-install); nothing fires until: bots enable pb-full`, with `exit=0`.
- `record` prints `"fullAccess": false`. `marker` prints `0` with `grep-exit=1`. No grant and no marker without the flag.
- The uninstall prints `bots: removed com.skilled.bots.local_2fbots-playbook.pb-full.0` with `exit=0`.
- The flag without a tty prints `bots: --full-access needs a tty`, then the usage text, with `exit=2`. The job file count for `pb-full` is `0`. Nothing was written.
- The install under the tty prints the same held install lines with `exit=0`. `record` prints `"fullAccess": true`. `marker` prints `1` with `grep-exit=0`.

### Evidence

Both install outputs with their exits, the two `record` lines, the two `marker` counts with their grep exits, the no-tty refusal with its exit, and the zero job file count.

### Pass / Fail

- **Pass**: the no-flag install records `"fullAccess": false` with no marker, the no-tty flag is refused with exit 2 and nothing written, and the tty install records `"fullAccess": true` with a marker count of 1.
- **Fail**: a grant or marker appears without the flag, the no-tty refusal is missing or exits otherwise, the tty install records no grant, or a refused command writes a file.
- **Skip**: only when node or git is unavailable, or when `script` is missing and no real terminal is available for step 5, naming that blocker.

### Failure Triage

1. The no-flag install records a grant: read the grant assignment in `installSchedule` in `.skilled/skills/system-skilled-bots/backend/lib/installer.ts`.
2. The flag works without a tty: read the tty check in `.skilled/bin/bots.cjs`.
3. The tty install records no grant: read `environmentValue` in `.skilled/skills/system-skilled-bots/backend/lib/plist-render.ts` and the record write in `.skilled/skills/system-skilled-bots/backend/lib/installer.ts`.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `schedule-lifecycle/full-access-grant.md` | Canonical per-feature execution contract |
| [../../feature-catalog/scheduling/launchd-installer.md](../../feature-catalog/scheduling/launchd-installer.md) | Feature-catalog source describing the implementation contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/bin/bots.cjs` | The `--full-access` option and its tty check |
| `.skilled/skills/system-skilled-bots/backend/lib/installer.ts` | The grant in the install record |
| `.skilled/skills/system-skilled-bots/backend/lib/plist-render.ts` | The `SKILLED_BOTS_FULL_ACCESS` marker in the job file |
| `.skilled/skills/system-skilled-bots/backend/lib/posture.ts` | The sandbox cap without the grant |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-run.vitest.ts` | Automated coverage of the no-tty refusal |
| `.skilled/skills/system-skilled-bots/backend/tests/installer.vitest.ts` | Automated coverage of the grant |
| `.skilled/skills/system-skilled-bots/backend/tests/fixtures/launchctl-intercept.cjs` | The stand-in that answers every scheduler call |

---

## 5. SOURCE METADATA

- Group: Schedule Lifecycle
- Playbook ID: BOT-296
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `schedule-lifecycle/full-access-grant.md`
