---
title: "BOT-290 -- A schedule previews its next fire times and refuses a start that is not cron"
description: "This scenario validates the schedule preview for `BOT-290`. It focuses on the next five fire times of a cron bot and the refusal of a start that is not cron."
version: 1.0.0.0
---

# BOT-290 -- A schedule previews its next fire times and refuses a start that is not cron

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `BOT-290`.

---

## 1. OVERVIEW

The operator asks when a weekday bot would fire. The preview prints the phrase, the cron, the local zone and the next five fire times. It writes nothing and calls no scheduler. The operator then asks about a bot whose start is not cron. The preview refuses it with `schedule-not-cron` and exit 4. The reserved id `drain` is refused the same way.

### Why This Matters

A preview is the moment before an unattended agent gains a trigger. It must answer from the same translator the installer uses, and it must never touch the scheduler. A preview that wrote a job file, or that answered for a start it cannot schedule, would mislead the operator at exactly the wrong moment.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `BOT-290` and confirm the expected signals without contradictory evidence.

- Objective: Prove the preview prints the next five fire times of a cron bot, and refuses a start that is not cron and the id `drain` with `schedule-not-cron` at exit 4, while writing nothing.
- Real user request: `Show me when my weekday bot would fire, and why my manual bot cannot be scheduled.`
- Prompt: `Show me when my weekday bot would fire, and why my manual bot cannot be scheduled.`
- Expected execution process: build the world with one cron bot and one manual bot, preview both, preview `drain`, check that no scheduler call and no job file exists, then remove the world.
- Expected signals: the cron preview prints `bots: pb-weekday fires weekdays 09:00 (0 9 * * 1-5) in <zone>` and five `  <time>` lines with exit 0. The manual bot prints `bots: schedule-not-cron: pb-manual has a manual start, so it has no schedule to preview` with exit 4. `drain` prints `bots: schedule-not-cron: drain has no bot schedule` with exit 4. No scheduler call is logged and no job file exists.
- Desired user-visible outcome: the operator sees the fire times before anything is installed, and sees the exact reason a bot cannot be scheduled.
- Pass/fail: PASS if the preview lists five fire times, both refusals carry `schedule-not-cron` with exit 4, and nothing is written. FAIL if a refusal is missing, an exit differs, or a scheduler call or job file appears.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Show me when my weekday bot would fire, and why my manual bot cannot be scheduled.`

> **Stand-in.** `pbots` loads the shipped intercept with `--require`, so every launchctl, systemctl and loginctl call is answered inside the world and logged. The account home is the world's own. No real scheduler is reached. The preview calls no scheduler at all, so the log file is never created.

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
mkdir -p "$W/checkout/bots/pb-weekday" "$W/checkout/bots/pb-manual" "$W/acct" "$W/state" "$W/skilled/.skilled/skills/.state"
git -C "$W/checkout" init -q && git -C "$W/skilled" init -q
printf '.skilled/skills/.state/*/*\n' > "$W/skilled/.gitignore"
ln -s "$REPO_ROOT/.skilled" "$W/checkout/.skilled"
printf '{"identity": "local/bots-playbook", "stateRoot": "%s"}\n' "$W/state" > "$W/checkout/bots/config.json"
printf -- '---\nid: pb-weekday\ntrigger: {kind: cron, expression: "0 9 * * 1-5"}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\nSummarize the commits merged since the last run.\n' > "$W/checkout/bots/pb-weekday/BOT.md"
printf -- '---\nid: pb-manual\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\nTidy the notes folder.\n' > "$W/checkout/bots/pb-manual/BOT.md"
# 2. Commit the world and define the helper. The intercept answers every scheduler call inside the world.
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "bot world"
pbots() { HOME="$W/acct" BOTS_TEST_LAUNCHCTL_LOG="$W/calls.jsonl" BOTS_TEST_ACCOUNT_HOME="$W/acct" PATH="$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin" "$NODE" --require "$INTERCEPT" "$BOTS_CLI" "$@" --repo "$W/checkout" --skilled-tree "$W/skilled"; }
# 3. Preview the cron bot, the manual bot and the reserved drain id.
pbots schedule preview pb-weekday; echo "exit=$?"
pbots schedule preview pb-manual; echo "exit=$?"
pbots schedule preview drain; echo "exit=$?"
# 4. Prove the preview wrote nothing and called no scheduler.
test -e "$W/calls.jsonl" && echo "calls: present" || echo "calls: none"
find "$W/acct" -name '*.plist' | wc -l
find "$W/state" -type f | wc -l
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f pbots
```

### Expected

- `bots: pb-weekday fires weekdays 09:00 (0 9 * * 1-5) in <zone>`, then five lines `  <time>`, each a date, a weekday and 09:00 in the local zone. Then `exit=0`. The lane printed the zone as UTC.
- `bots: schedule-not-cron: pb-manual has a manual start, so it has no schedule to preview` with `exit=4`.
- `bots: schedule-not-cron: drain has no bot schedule` with `exit=4`.
- `calls: none`. The preview called no scheduler.
- The job file count is `0` and the state file count is `0`. The preview wrote nothing.

### Evidence

The three preview outputs with their exits, the `calls: none` line, and the two zero counts.

### Pass / Fail

- **Pass**: the cron preview lists five fire times with exit 0, both refusals name `schedule-not-cron` with exit 4, and no scheduler call, job file or state file exists.
- **Fail**: a refusal is missing or names another reason, an exit differs, the fire time count is not five, or any call, job file or state file appears.
- **Skip**: only when node or git is unavailable, naming that blocker.

### Failure Triage

1. The preview refuses the cron bot: read the translator refusal ids in `.skilled/skills/system-skilled-bots/backend/lib/cron-translator.ts`.
2. The manual bot previews fire times: the trigger kind check is in `schedulePreviewVerb` in `.skilled/bin/bots.cjs`.
3. A scheduler call appears: the preview must not build the installer seams. Read `schedulePreviewVerb` in `.skilled/bin/bots.cjs`.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `schedule-lifecycle/schedule-preview-and-not-cron-refusal.md` | Canonical per-feature execution contract |
| [../../feature-catalog/scheduling/launchd-installer.md](../../feature-catalog/scheduling/launchd-installer.md) | Feature-catalog source describing the implementation contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/bin/bots.cjs` | `schedulePreviewVerb`, the preview and its refusals |
| `.skilled/skills/system-skilled-bots/backend/lib/cron-translator.ts` | The fire times and the phrase |
| `.skilled/skills/system-skilled-bots/backend/tests/cron-translator.vitest.ts` | Automated coverage of the preview slots |
| `.skilled/skills/system-skilled-bots/backend/tests/fixtures/launchctl-intercept.cjs` | The stand-in that answers every scheduler call |

---

## 5. SOURCE METADATA

- Group: Schedule Lifecycle
- Playbook ID: BOT-290
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `schedule-lifecycle/schedule-preview-and-not-cron-refusal.md`
