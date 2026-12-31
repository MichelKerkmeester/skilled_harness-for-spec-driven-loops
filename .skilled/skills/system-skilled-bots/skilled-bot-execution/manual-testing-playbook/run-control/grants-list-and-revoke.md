---
title: BOT-221 -- bots grants list and revoke show and end a standing grant
description: This scenario validates run control and recovery for `BOT-221`. It focuses on `bots grants list` showing a live standing grant and on `bots grants revoke` ending it and reopening a question the grant answered.
version: 1.0.3.0
---

# BOT-221 -- bots grants list and revoke show and end a standing grant

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `BOT-221`.

---

## 1. OVERVIEW

A standing grant lets a bot do one exact action without asking again until its expiry. `bots grants list` prints each live grant with its bot and kind and expiry and the name of the operator who gave it. `bots grants revoke <grant-id>` ends one grant at once so its bot asks again. A later question for the same action is answered by the grant at once. The revoke opens every such question again while its resume request still waits. It drops the queued resume and prints one line for each question. The question you answered to give the grant stays answered. Both grant verbs refuse every form inside a bot run.

### Why This Matters

A grant the operator cannot see is a permission the operator cannot take back. The list is the only read that names every live grant in one place. The revoke matters because a grant given in a hurry must end in one command and not at its expiry. An answer the grant gave that has not run yet goes back to the operator.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `BOT-221` and confirm the expected signals without contradictory evidence.

- Objective: Prove `bots grants list` shows a live grant and `bots grants revoke` ends it and reopens the question the grant answered while its resume request still waits.
- Real user request: `Show me the standing grants my bots hold and take the delete grant back.`
- Prompt: `Show me the standing grants my bots hold and take the delete grant back.`
- Expected execution process: Build one bot that asks to delete drafts. Park its question. Read the empty grant list. Answer with `--scope always --expires 2`. Read the grant list in text and in JSON. Run the bot again so it parks a second question that the grant answers at once. Read the inbox. Revoke the grant. Read the inbox and the grant list again.
- Expected signals: `bots: no live grants` before the answer and one grant row after it and an inbox with no open items after the second run and `bots: grant <grant id> revoked; its bot asks again` with `bots: item <second item id> is open again` on revoke and `grant-unknown` with exit 4 on a second revoke.
- Desired user-visible outcome: The operator sees the live grant and ends it with one command and sees the question the grant answered open again.
- Pass/fail: PASS if the grant lists with kind `delete` and the revoke reopens the second item and a second revoke exits 4. FAIL if the revoke exits 0 with the grant still live or the second item stays answered. SKIP only when node or git is missing or the recursion guard refuses a command with exit 3, naming that blocker.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Show me the standing grants my bots hold and take the delete grant back.`

> **Recursion guard.** The command line of `bots run` and `bots drain` and `bots chat` must never contain an executor word such as `claude`, `codex`, `opencode` or `vibe`. The runner guard reads the command lines of every ancestor process. It fails the run on a match. `bots run` reports that refusal with exit 3. `bots drain` and `bots chat` report it as a failed run and never exit 3. Start the block in bash from a plain terminal with a clean environment. Never start it from inside an AI runtime session. Record a refusal as a SKIP with its blocker.

> **Executor stand-in.** `pbots` puts the shipped test executor first on PATH. A bot with `runtime: {kind: cli-codex}` runs the stub and never calls a model. `STUB:decide=` parks the question and `STUB:args=` shows the exact command. No step in this block needs a login or spends model credit. The grant lives only in the throwaway world state root.

> **The world sits under `$HOME`, not in the temp folder.** A state root inside the temp folder or the checkout is writable by a confined run, so no standing grant is given or read from it and the answer is refused `grant-item-unsupported: unsafe-state-folder`. The block therefore builds its world with `mktemp -d "$HOME/.bots-playbook.XXXXXX"` and removes it in its last step.

### Commands

Run from the repository root in a POSIX shell. One block. The answer step writes one grant in the world and the revoke step ends it there.

```bash
REPO_ROOT="$(git rev-parse --show-toplevel)"
NODE="$(command -v node)"
BOTS_CLI="$REPO_ROOT/.skilled/bin/bots.cjs"
STUB_DIR="$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/fixtures/stub-executor"
W="$(d="$(mktemp -d "$HOME/.bots-playbook.XXXXXX")" && cd "$d" && pwd -P)" && test -n "$W" && echo "world: $W" || { echo "mktemp failed, no world made" >&2; exit 1; }
mkdir -p "$W/checkout/bots/pb-ask" "$W/acct" "$W/state" "$W/skilled/.skilled/skills/.state"
git -C "$W/checkout" init -q && git -C "$W/skilled" init -q
printf '.skilled/skills/.state/*/*\n' > "$W/skilled/.gitignore"
printf '{"identity": "local/bots-playbook", "stateRoot": "%s"}\n' "$W/state" > "$W/checkout/bots/config.json"
printf -- '---\nid: pb-ask\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\nDelete the old drafts.\nSTUB:decide=Delete the old drafts?\nSTUB:args={"command":"rm -r drafts"}\n' > "$W/checkout/bots/pb-ask/BOT.md"
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "bot world"
pbots() { HOME="$W/acct" PATH="$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin" "$NODE" "$BOTS_CLI" "$@" --repo "$W/checkout" --skilled-tree "$W/skilled"; }
pbots enable pb-ask >/dev/null 2>&1
pbots grants list; echo "exit=$?"
pbots run pb-ask; echo "exit=$?"
ITEM="$(ls -tr "$W"/state/*/needs-you | tail -1 | sed 's/\.json$//')"; echo "item: $ITEM"
OUT="$(pbots answer "$ITEM" approve --scope always --expires 2)"; echo "$OUT exit=$?"
GRANT="$(printf '%s\n' "$OUT" | sed -n 's/^bots: grant \([^ ]*\) lets .*/\1/p')"; echo "grant: $GRANT"
pbots grants list; echo "exit=$?"
pbots grants list --json > "$W/grants.json"; echo "exit=$?"
$NODE -e "const j=JSON.parse(require('fs').readFileSync(process.argv[1],'utf8'));const g=j.grants[0];console.log([j.version,g.grantId,g.botId,g.kind,g.state,g.covers,g.action].join(' | '))" "$W/grants.json"
pbots run pb-ask; echo "exit=$?"
SECOND="$(ls -tr "$W"/state/*/needs-you | tail -1 | sed 's/\.json$//')"; echo "second item: $SECOND"
pbots inbox; echo "exit=$?"
pbots grants revoke "$GRANT"; echo "exit=$?"
pbots inbox; echo "exit=$?"
pbots grants list; echo "exit=$?"
pbots grants list --all; echo "exit=$?"
pbots grants revoke "$GRANT"; echo "exit=$?"
SKILLED_BOT_RUN_ID=r-child pbots grants list; echo "exit=$?"
rm -rf "$W" && unset -f pbots
```

### Expected

- The first list prints `bots: no live grants` and the teaching line that names `--scope always` and `--expires <hours>` with `exit=0`.
- The run parks a delete question with `exit=5` and `item: <item id>` names the parked item.
- The answer prints `bots: grant <grant id> lets pb-ask delete without asking until <instant>` and `bots: it covers this one action and no other: {"command":"rm -r drafts"}` and `bots: item <item id> answered; resume request <request id> enqueued` with `exit=0` and `grant: <same grant id>`.
- The text list prints one row with the grant id and `pb-ask` and `delete` and `until <instant>` and `by <operator name>` and `for {"command":"rm -r drafts"}` separated by tabs.
- The JSON summary prints version 1 with the same grant id and bot id and kind `delete` and state `active` and covers `action` and the same action text.
- The second run prints `bots: pb-ask run <run id> is waiting on a decision: item <second item id>. See bots inbox.` with `exit=5` and `second item: <second item id>`. The grant answers that item at once.
- The inbox then prints `bots: no open or expired needs-you items` and `A bot that needs an answer appears here.` and `bots: 'inbox' is now 'bots list'; the old name keeps working` with `exit=0`.
- The revoke prints `bots: grant <grant id> revoked; its bot asks again` and `bots: item <second item id> is open again` with `exit=0`.
- The inbox then lists the second item as `open` with bot `pb-ask` and kind `delete` and the question `Delete the old drafts?` with `exit=0`. It does not list the first item.
- The next list prints `bots: no live grants` again. The `--all` list prints the same grant row ending with `ended taken-back`.
- The second revoke prints `bots: grant-unknown: <grant id>` with `exit=4`. The child list prints `bots: child-write-refused: grants is refused inside a bot run` with `exit=2`.

### Evidence

The empty list and the park exit and the answer lines with the grant id capture and the text row and the JSON summary and the second park exit and the empty inbox and the revoke lines and the inbox row and the `--all` row and both refusals with their exits.

### Pass / Fail

- **Pass**: The grant lists as one live delete grant for the exact command and the revoke ends it and reopens the second item and the second revoke and the child list refuse as shown.
- **Fail**: The answer prints no grant line or the list stays empty or the second item stays answered after the revoke or a refusal exits 0.
- **Skip**: Only when node or git is unavailable or mktemp fails or the recursion guard refused a command with exit 3, naming that blocker.

### Failure Triage

1. `grant-item-unsupported` on the answer: the parked question offered no standing grant. Reread `checkPermissionAsk` in standing-permission.ts for the shown action rule.
2. The grant id capture stays empty: the answer printed no `bots: grant` line. Reread the grant print in the answer verb in bots.cjs.
3. The revoke prints no open again line: the grant did not answer the second item or its resume request had already started or its request file was gone. Check that the inbox before the revoke listed no open item. Reread `takeBackPermission` in standing-permission.ts.
4. The second revoke exits 0: an ended grant still reads as live. Reread `listPermissions` in standing-permission.ts.
5. The child list exits 0: the grants bar is missing. Reread `grantsBarRefusal` in bots.cjs.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `run-control/grants-list-and-revoke.md` | Canonical per-feature execution contract |
| [../../feature-catalog/operator-loop/needs-you-answer.md](../../feature-catalog/operator-loop/needs-you-answer.md) | Feature-catalog source describing the implementation contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/bin/bots.cjs` | `grantsVerb` prints the list and the revoke lines and `grantsBarRefusal` refuses a bot child |
| `.skilled/skills/system-skilled-bots/backend/lib/standing-permission.ts` | `listPermissions` builds the rows and `takeBackPermission` revokes and reopens the question |
| `.skilled/skills/system-skilled-bots/backend/tests/approval-ladder.vitest.ts` | Automated coverage for the revoke line and the empty list after it |
| `.skilled/skills/system-skilled-bots/backend/tests/standing-permission.vitest.ts` | Automated coverage for a revoke that opens one or more queued questions again |
| `.skilled/skills/system-skilled-bots/backend/tests/answer.vitest.ts` | Automated coverage for giving a grant with `--scope always` |

---

## 5. SOURCE METADATA

- Group: Run Control
- Playbook ID: BOT-221
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `run-control/grants-list-and-revoke.md`
