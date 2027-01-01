---
title: "BOT-364 -- An old stored secret gets a readiness note and never its value"
description: "This scenario stores a fake secret in a throwaway world, ages its vault row, and proves that bots status --ready prints no note without the secret_max_age key, prints one secret-old note with the key, answers ready the same in both runs, and never prints the value."
version: 1.0.3.0
---

# BOT-364 -- An old stored secret gets a readiness note and never its value

This document records the command, expected output and pass rule for `BOT-364`.

---

## 1. OVERVIEW

The operator builds a throwaway world with one bot that names a vault secret, stores a fake value in the file store, and writes an old date into the vault index with node. The first readiness run has no `secret_max_age` key and prints no note. The key is added and the bot is approved again. The second run prints one note that starts with `secret-old` and names the secret, its age in whole days and the limit. The ready answer and the exit code are the same in both runs, and the fake value appears in no output.

### Why This Matters

An operator who relies on the readiness report should see that a stored secret has not changed for a long time. The note must never turn a working bot unready, and it must never carry the value, because the report prints to screens and logs.

---

## 2. SCENARIO CONTRACT

- Objective: Verify that an old stored secret gets one readiness note only when the bot opts in with `secret_max_age`, that ready and the exit code stay the same, and that the value appears nowhere.
- Real user request: `Tell me in the readiness report when my bot's stored secret is getting old, without showing me the secret.`
- Prompt: `Tell me in the readiness report when my bot's stored secret is getting old, without showing me the secret.`
- Expected execution process: build a throwaway world with one bot, store a fake value in the file store, age the vault index row with node, run the readiness report without the key, add the key, approve again, run the report again, then compare the two answers and search every output for the value.
- Expected signals: the first run prints no note line. The second run prints one note line that starts with `secret-old` and ends with `bots secret set pb-key`. The bot's own status line and the exit code are identical in both runs. The value count over all outputs is 0.
- Desired user-visible outcome: the operator sees the old secret named with its age and the limit, sees the same ready answer as before, and never sees the value.
- Pass/fail: PASS if the note appears only with the key, the status line and the exit code match in both runs, and the value count is 0. FAIL if a note appears without the key, the ready answer or the exit code changes, the note misses the name, the age or the limit, or the value prints anywhere.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Tell me in the readiness report when my bot's stored secret is getting old, without showing me the secret.`

> **File store.** The scenario passes `--store file`, so the value lands in a 0600 file under the throwaway state root rather than in a system keychain. It runs the same on macOS and Linux.

> **No paid run.** The scenario never runs the bot. It stores a value, edits one index file and reads the readiness report, which starts no executor and spends nothing.

> **Host gaps.** On a Linux host with an open host gap the bot's status line reads `host-blocked` instead of `ready`. The pass rule compares the two runs with each other, so either answer passes as long as both runs agree.

### Commands

Run from the repository root in a POSIX shell.

```bash
# 1. Build a throwaway world: a checkout, a home, a state root and a skilled tree, all under one temp folder.
REPO_ROOT="$(git rev-parse --show-toplevel)"
NODE="$(command -v node)"
BOTS_CLI="$REPO_ROOT/.skilled/bin/bots.cjs"
W="$(d="$(mktemp -d)" && cd "$d" && pwd -P)" && test -n "$W" && echo "world: $W" || { echo "mktemp failed, no world made" >&2; exit 1; }
mkdir -p "$W/checkout/bots/pb-old" "$W/acct" "$W/state" "$W/skilled/.skilled/skills/.state"
git -C "$W/checkout" init -q && git -C "$W/skilled" init -q
printf '.skilled/skills/.state/*/*\n' > "$W/skilled/.gitignore"
printf '{"identity": "local/bots-playbook", "stateRoot": "%s"}\n' "$W/state" > "$W/checkout/bots/config.json"
printf -- '---\nid: pb-old\ntrigger: {kind: manual}\nruntime: {kind: native}\nisolation: shared\ndelivery: local-only\nsecrets: pb-key\n---\nReport on the notes folder.\n' > "$W/checkout/bots/pb-old/BOT.md"
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "bot world"
pbots() { HOME="$W/acct" PATH="$(dirname "$NODE"):/usr/bin:/bin" "$NODE" "$BOTS_CLI" "$@" --repo "$W/checkout" --skilled-tree "$W/skilled"; }
# 2. Store a fake value in the file store and age its vault index row by 400 days with node.
printf 'pb-fake-value-7f3a\n' | pbots secret set pb-key --store file; echo "exit=$?"
INDEX="$(find "$W/state" -name index.json -path '*secrets*' | head -1)"
"$NODE" -e 'const fs=require("fs");const p=process.argv[1];const idx=JSON.parse(fs.readFileSync(p,"utf8"));const old=new Date(Date.now()-400*86400000).toISOString();for(const k of Object.keys(idx.entries)){idx.entries[k].createdAt=old;idx.entries[k].updatedAt=old;}fs.writeFileSync(p,JSON.stringify(idx,null,2));console.log("aged:",p);' "$INDEX"
# 3. Approve the bot and take the first readiness run, without the key.
pbots enable pb-old; echo "exit=$?"
OUT1="$(pbots status --ready)"; RC1=$?; printf '%s\n' "$OUT1"; echo "exit=$RC1"
# 4. Add the key, approve again and take the second readiness run.
printf -- '---\nid: pb-old\ntrigger: {kind: manual}\nruntime: {kind: native}\nisolation: shared\ndelivery: local-only\nsecrets: pb-key\nsecret_max_age: 365\n---\nReport on the notes folder.\n' > "$W/checkout/bots/pb-old/BOT.md"
pbots enable pb-old; echo "exit=$?"
OUT2="$(pbots status --ready)"; RC2=$?; printf '%s\n' "$OUT2"; echo "exit=$RC2"
OUT3="$(pbots status --ready --json)"; RC3=$?
# 5. Compare the two runs and search every output for the value.
TAB="$(printf '\t')"
STATUS1="$(printf '%s\n' "$OUT1" | grep '^pb-old' | grep -v "${TAB}note${TAB}")"
STATUS2="$(printf '%s\n' "$OUT2" | grep '^pb-old' | grep -v "${TAB}note${TAB}")"
NOTES1="$(printf '%s\n' "$OUT1" | grep -c "${TAB}note${TAB}")"
NOTES2="$(printf '%s\n' "$OUT2" | grep -c "${TAB}note${TAB}")"
NOTE="$(printf '%s\n' "$OUT2" | grep 'secret-old')"
echo "status without key: $STATUS1"
echo "status with key: $STATUS2"
echo "notes without key: $NOTES1"
echo "notes with key: $NOTES2"
echo "note: $NOTE"
test "$STATUS1" = "$STATUS2" && echo "same ready answer: yes" || echo "same ready answer: NO"
test "$RC1" = "$RC2" && echo "same exit: yes" || echo "same exit: NO"
printf '%s\n%s\n%s\n' "$OUT1" "$OUT2" "$OUT3" | grep -c 'pb-fake-value-7f3a'
printf '%s\n' "$OUT3" | grep -c 'secret-old'
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f pbots
```

### Expected

- The store: `bots: secret pb-key stored (file)` and `exit=0`.
- The aging line: `aged: <path to the throwaway index.json>`.
- The first run: the bot's status line, no note line, `notes without key: 0`.
- The second run: the same status line, one note line reading `pb-old	note	secret-old: pb-key is 400 days old, over the limit of 365 days, run bots secret set pb-key`, and `notes with key: 1`.
- `same ready answer: yes` and `same exit: yes`.
- The value count over the plain and JSON outputs of both runs: `0`.
- The JSON output holds the note: the last grep prints `1`.

### Evidence

Both readiness outputs with their exits, the four comparison lines, the note line, the value count and the JSON note count.

### Pass / Fail

- **Pass**: no note without the key, one `secret-old` note with the key that names `pb-key`, `400 days` and `365 days` and ends with `bots secret set pb-key`, the same status line and exit code in both runs, and a value count of 0.
- **Fail**: a note without the key, no note with the key, a changed status line or exit code, a note that misses the name, the age or the limit, or a value count above 0.
- **Skip**: only when node or git is unavailable, naming that blocker.

### Failure Triage

1. `bots: unknown verb: secret`: this version has no vault. Read the verb table in `.skilled/bin/bots.cjs`.
2. No note with the key: the key did not parse or the row is not older than the limit. Run `node .skilled/skills/system-skilled-bots/scripts/bot-check.cjs` on the world and read `secretAgeNotes` in `backend/lib/readiness.ts`.
3. A note without the key: the off default is broken. Read `parseSecretMaxAge` in `backend/lib/definition.ts`.
4. The status line or the exit code changed between the runs: the note was counted as a gap. Read the notes wiring in `botReadiness` in `backend/lib/readiness.ts`.
5. The value count is above 0: the note was built from the value. Read `secretAgeNotes` and keep it to the name and the dates.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Scenario index |
| `vault/old-secret-notice.md` | Focused execution contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/definition.ts` | Parses `secret_max_age` and refuses bad values |
| `.skilled/skills/system-skilled-bots/backend/lib/readiness.ts` | Builds the `secret-old` note from the vault index row |
| `.skilled/skills/system-skilled-bots/backend/lib/secrets.ts` | Owns the index row and its `updatedAt` date |
| `.skilled/skills/system-skilled-bots/backend/tests/definition.vitest.ts` | The key table: off, default, bounds and refusals |
| `.skilled/skills/system-skilled-bots/backend/tests/readiness.vitest.ts` | The note, the unchanged ready, no value and no write |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/references/feature-catalog/features--needs-you-and-vault.md` | Feature catalog entry for the vault and the note |

---

## 5. SOURCE METADATA

- Group: Vault
- Playbook ID: BOT-364
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `vault/old-secret-notice.md`
