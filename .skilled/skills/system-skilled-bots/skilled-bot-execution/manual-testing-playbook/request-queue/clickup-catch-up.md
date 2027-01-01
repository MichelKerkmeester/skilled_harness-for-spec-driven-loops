---
title: "BOT-366 -- The catch-up key checks and the status note reads without ClickUp"
description: "The catch-up key checks its refusals and the status note reads a catch-up report without ClickUp."
version: 1.0.1.0
---

# BOT-366 -- The catch-up key checks and the status note reads without ClickUp

This document records the command, expected output and pass rule for `BOT-366`.

---

## 1. OVERVIEW

A bot that expects a very large ClickUp backlog names `poll_catch_up` with `max_age_days` and `max_tasks`. The poll then drains the backlog over several passes instead of refusing it. This page checks what can be checked without a ClickUp account. The definition checker accepts the key on a poll bot. It refuses a bad value with `poll_catch_up-invalid`. It refuses the key on a bot with no poll start with `poll_catch_up-needs-poll`. The CLI refuses a bad team id before it reads anything. And `bots status` prints the catch-up note from a report file this page writes itself.

The preview with a valid team would read the vault token and call the real ClickUp address. This page never passes a valid team, so it needs no network and no secret.

### Why This Matters

A bad key would fail only at the first unattended poll, when nobody is watching. The status note is how the operator sees that a catch-up pass ran and where its read stopped.

---

## 2. SCENARIO CONTRACT

- Objective: Verify that the `poll_catch_up` key is accepted on a poll bot, that both of its refusals name their reason, that a bad team id is refused and that the status note reads a catch-up report file.
- Real user request: `Check my catch-up bot and show me what the last catch-up pass did.`
- Prompt: `Check my catch-up bot and show me what the last catch-up pass did.`
- Expected execution process: build a throwaway world with three bot files, run the definition checker on each, run the preview with a bad team and with no team, plant an install record and a report file, then read the status note twice.
- Expected signals: the checker exits 0 on the poll bot and prints no FAIL line. It exits 1 on each bad bot with one FAIL line that names the reason. The preview exits 2 with the team refusal line. The status exits 0 and prints the catch-up note, first plain and then with the summary row.
- Desired user-visible outcome: the operator sees the key accepted, each refusal named and the last pass noted, without a ClickUp account.
- Pass/fail: PASS if every exit code and every line matches. FAIL if a refusal is missing, a reason is wrong, the preview takes a bad team or the note does not print.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Check my catch-up bot and show me what the last catch-up pass did.`

> **No run and no network.** This page starts no bot run and calls no ClickUp address. The preview is only ever given a bad team, which the parser refuses before any read. The world is thrown away at the end.

> **Runtime dependencies.** The checker and the CLI load the skill backend through its own tsx, so the backend folder must hold its installed dependencies. A checkout that ran the setup has them.

### Commands

Run from the repository root in a POSIX shell. The page uses no GNU-only flag, so it runs on macOS and Linux.

```bash
# 1. Build a throwaway world: a checkout, a home, a state root and a skilled tree, all under one temp folder.
REPO_ROOT="$(pwd)"
NODE="$(command -v node)"
HUB="$REPO_ROOT/.skilled/skills/system-skilled-bots"
W="$(d="$(mktemp -d)" && cd "$d" && pwd -P)" && test -n "$W" && echo "world: $W" || { echo "mktemp failed, no world made" >&2; exit 1; }
mkdir -p "$W/checkout/bots/catchup-bot" "$W/checkout/bots/badvalue-bot" "$W/checkout/bots/plain-bot" "$W/home" "$W/state" "$W/skilled/.skilled/skills/.state"
git -C "$W/skilled" init -q
printf '.skilled/skills/.state/*/*\n' > "$W/skilled/.gitignore"
printf '{"identity": "acme/widgets", "stateRoot": "%s"}\n' "$W/state" > "$W/checkout/bots/config.json"
# 2. Write three bot files: one poll bot that opts in, one with a bad value and one with no poll start.
cat > "$W/checkout/bots/catchup-bot/BOT.md" <<'EOF'
---
id: catchup-bot
routine:
  what: review a task that reached code review
  starts:
    - {kind: event, source: clickup, events: [taskStatusUpdated], field: {path: history_items.0.after.status, equals: "code review"}}
    - {kind: cron, expression: "*/30 * * * *"}
  does: act
runtime: {kind: cli-codex}
budget: {maxIterations: 2, timeoutSeconds: 60}
isolation: shared
delivery: local-only
poll_catch_up: {max_age_days: 365, max_tasks: 5000}
version: 1.0.0.0
---
Review the task the event names and write nothing outside reviews/.
EOF
cat > "$W/checkout/bots/badvalue-bot/BOT.md" <<'EOF'
---
id: badvalue-bot
routine:
  what: review a task that reached code review
  starts:
    - {kind: event, source: clickup, events: [taskStatusUpdated], field: {path: history_items.0.after.status, equals: "code review"}}
    - {kind: cron, expression: "*/30 * * * *"}
  does: act
runtime: {kind: cli-codex}
budget: {maxIterations: 2, timeoutSeconds: 60}
isolation: shared
delivery: local-only
poll_catch_up: {max_age_days: 0, max_tasks: 5000}
version: 1.0.0.0
---
Review the task the event names and write nothing outside reviews/.
EOF
cat > "$W/checkout/bots/plain-bot/BOT.md" <<'EOF'
---
id: plain-bot
trigger: {kind: manual}
runtime: {kind: cli-codex}
isolation: shared
delivery: local-only
poll_catch_up: {max_age_days: 30, max_tasks: 10}
version: 1.0.0.0
---
Report on the notes folder.
EOF
# 3. Check each definition. The checker reads only.
"$NODE" "$HUB/scripts/bot-check.cjs" "$W/checkout" --bot catchup-bot > "$W/bc-good.log" 2>&1
echo "good exit=$?"
grep -c '^PASS' "$W/bc-good.log"
grep -c '^FAIL' "$W/bc-good.log"
"$NODE" "$HUB/scripts/bot-check.cjs" "$W/checkout" --bot badvalue-bot > "$W/bc-bad.log" 2>&1
echo "bad value exit=$?"
grep '^FAIL' "$W/bc-bad.log"
"$NODE" "$HUB/scripts/bot-check.cjs" "$W/checkout" --bot plain-bot > "$W/bc-plain.log" 2>&1
echo "no poll exit=$?"
grep '^FAIL' "$W/bc-plain.log"
# 4. Refuse a bad team and a missing team. The parser refuses both before any read.
pbots() { HOME="$W/home" "$NODE" "$REPO_ROOT/.skilled/bin/bots.cjs" "$@" --repo "$W/checkout" --skilled-tree "$W/skilled"; }
pbots intake preview clickup --team x > "$W/p-badteam.log" 2>&1
echo "bad team exit=$?"
grep -F 'bots: intake-poll-team-invalid: --team takes a ClickUp team id of 1 to 20 digits' "$W/p-badteam.log"
echo "bad team line=$?"
pbots intake preview clickup > "$W/p-noteam.log" 2>&1
echo "no team exit=$?"
grep -F 'bots: intake-poll-team-invalid: intake preview clickup needs --team <id>' "$W/p-noteam.log"
echo "no team line=$?"
# 5. Plant the install record of an intake:clickup job and a catch-up report, the way a pass writes them.
KEY="acme%2Fwidgets"
mkdir -p "$W/state/$KEY/installs" "$W/state/$KEY/intake-poll"
cat > "$W/state/$KEY/installs/intake.clickup.json" <<EOF
{
  "schemaVersion": 1,
  "agent": "intake",
  "botId": "intake:clickup",
  "identity": "acme/widgets",
  "labels": ["com.skilled.bots.acme_2fwidgets.intake-clickup"],
  "plistPaths": [],
  "checkoutRoot": "$W/checkout",
  "interpreter": "$NODE",
  "plistRunnerPath": "$REPO_ROOT/.skilled/bin/bots.cjs",
  "repoRunnerPath": "$REPO_ROOT/.skilled/bin/bots.cjs",
  "repoRunnerRealPath": "$REPO_ROOT/.skilled/bin/bots.cjs",
  "treeRoot": "$W/skilled",
  "skilledTree": "$W/skilled",
  "skilledKind": "vendored",
  "pinCommit": null,
  "schedule": null,
  "hold": "first-install",
  "installedAt": "2026-11-20T09:00:00.000Z",
  "enabledAt": null,
  "team": "9001"
}
EOF
cat > "$W/state/$KEY/intake-poll/clickup-9001-catch-up.json" <<'EOF'
{
  "schemaVersion": 1,
  "team": "9001",
  "at": "2026-12-01T12:00:00.000Z",
  "truncated": false,
  "readUpTo": null,
  "summary": null,
  "kept": 2,
  "skipped": 1,
  "rows": [
    {"taskId": "a", "enteredAt": 1796126400500, "status": "code review", "botId": "catchup-bot", "reason": "over-max-tasks"}
  ]
}
EOF
# 6. Read the status note of a pass that ended below the cap.
pbots status > "$W/status-1.log" 2>&1
echo "status one exit=$?"
grep -F 'note: intake:clickup last catch-up kept 2 skipped 1 at 2026-12-01T12:00:00.000Z' "$W/status-1.log"
echo "note one=$?"
# 7. Replace the report with one whose read stopped at the page cap, and read the note again.
cat > "$W/state/$KEY/intake-poll/clickup-9001-catch-up.json" <<'EOF'
{
  "schemaVersion": 1,
  "team": "9001",
  "at": "2026-12-01T12:00:00.000Z",
  "truncated": true,
  "readUpTo": "2026-12-01T12:00:05.000Z",
  "summary": "read stopped at the page cap, read up to 2026-12-01T12:00:05.000Z, the next pass goes on from there",
  "kept": 5,
  "skipped": 0,
  "rows": []
}
EOF
pbots status > "$W/status-2.log" 2>&1
echo "status two exit=$?"
grep -F 'note: intake:clickup last catch-up kept 5 skipped 0 at 2026-12-01T12:00:00.000Z: read stopped at the page cap, read up to 2026-12-01T12:00:05.000Z, the next pass goes on from there' "$W/status-2.log"
echo "note two=$?"
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f pbots
```

### Expected

- The checker on `catchup-bot`: `good exit=0`, a PASS count above zero and a FAIL count of 0.
- The checker on `badvalue-bot`: `bad value exit=1` and the line `FAIL: definition.poll_catch_up-invalid: bots/badvalue-bot/BOT.md: poll_catch_up-invalid (max_age_days: expected a whole number of days from 1 to 365)`.
- The checker on `plain-bot`: `no poll exit=1` and the line `FAIL: definition.poll_catch_up-needs-poll: bots/plain-bot/BOT.md: poll_catch_up-needs-poll (poll_catch_up belongs to a bot whose cron start beside its clickup event start polls the intake)`.
- The preview with `--team x`: `bad team exit=2`, the refusal line and `bad team line=0`.
- The preview with no team: `no team exit=2`, the refusal line and `no team line=0`.
- The first status: `status one exit=0`, the note `note: intake:clickup last catch-up kept 2 skipped 1 at 2026-12-01T12:00:00.000Z` and `note one=0`.
- The second status: `status two exit=0`, the note `note: intake:clickup last catch-up kept 5 skipped 0 at 2026-12-01T12:00:00.000Z: read stopped at the page cap, read up to 2026-12-01T12:00:05.000Z, the next pass goes on from there` and `note two=0`.

### Evidence

Every command's output with its exit code, the two FAIL lines, the two refusal lines and the two note lines.

### Pass / Fail

- **Pass**: the checker accepts the key on the poll bot, both refusals print with their reason, the preview refuses a bad team and a missing team with exit 2, and both status runs print the catch-up note with exit 0.
- **Fail**: the good bot draws a FAIL line, a refusal line is missing or names another reason, the preview exits 0 on a bad team, or a note line is missing.
- **Skip**: only when node, git or the backend's installed dependencies are missing, naming that blocker.

### Failure Triage

1. The checker exits 2: the checkout or the bot folder is missing. Check the world folders from step 1.
2. `definition.poll_catch_up-invalid` on the good bot: the key line moved or the bounds changed. Read `parsePollCatchUp` in `backend/lib/definition.ts`.
3. `definition.poll_catch_up-needs-poll` on the good bot: the routine lost its cron start beside the clickup event start. Read the needs-poll check in `backend/lib/definition.ts`.
4. The preview exits 0 on a bad team: the parser accepted it. Read the intake parse in `.skilled/bin/bots.cjs`.
5. The status prints no note: the install record or the report did not read. Check the identity key folder name and read `readPollCatchUpReport` in `backend/lib/event-poll-clickup.ts`.
6. The note prints without the summary row: the report was not truncated or its summary text differs. Read `catchUpSummary` in `backend/lib/event-poll-clickup.ts`.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| `manual-testing-playbook.md` | Scenario index |
| `request-queue/clickup-catch-up.md` | Focused execution contract |
| [Routine layer](../../../skilled-bot-scheduling/references/feature-catalog/features--routines.md#routine-layer) | Matching feature catalog entry |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/definition.ts` | Parses `poll_catch_up` and refuses `poll_catch_up-invalid` and `poll_catch_up-needs-poll` |
| `.skilled/skills/system-skilled-bots/scripts/bot-check.cjs` | The definition checker this page runs |
| `.skilled/bin/bots.cjs` | Parses `bots intake preview clickup --team <id>` and refuses a bad team |
| `.skilled/skills/system-skilled-bots/backend/lib/event-poll-clickup.ts` | Writes and reads the catch-up report file and its summary row |
| `.skilled/skills/system-skilled-bots/backend/lib/status.ts` | Adds the catch-up note to the status read |
| `.skilled/skills/system-skilled-bots/backend/tests/event-poll-clickup.vitest.ts` | Automated coverage of the catch-up pass and the report |
| `.skilled/skills/system-skilled-bots/backend/tests/status.vitest.ts` | Automated coverage of the catch-up note |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-intake.vitest.ts` | Automated coverage of the preview parse and its refusals |

---

## 5. SOURCE METADATA

- Group: Request Queue
- Playbook ID: BOT-366
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `request-queue/clickup-catch-up.md`
