---
title: "BOT-360 -- A chat searches its own older lines with --conversation"
description: "This scenario proves that `bots chat --search <text> --conversation <name>` searches one conversation only, so two chats of one bot that hold the same word give one line naming the first, and the cut note of a long chat is present in the prompt the run received."
version: 1.0.0.0
---

# BOT-360 -- A chat searches its own older lines with --conversation

This document is the execution contract for `BOT-360`. It names the verb, the record and the requirement it proves, and it gives one bash block an operator runs from a plain terminal.

---

## 1. OVERVIEW

The operator builds a world with one bot that holds two conversations. Both conversations store a message with the same word. `bots chat <bot> --search <word> --conversation <name>` prints one line naming only the named conversation. The operator then stores 45 messages in one conversation, sends one more, and reads the prompt the run received from the stub executor's receipt. The cut note says how many older lines fall off. A bot that runs cli-pi or cli-opencode at sandbox workspace-write with no delegate gets a note that names the limited search command with its bot id and this chat's id filled in. Every other bot keeps the sentence that says it can no longer see the lines.

### Why This Matters

A chat run sees the newest 40 messages within 8,000 characters. When older lines fall off, the lines are still on disk. A bot that runs cli-pi or cli-opencode at sandbox workspace-write with no delegate can run the limited search and find them again without reading another chat of the same bot. Every other bot says it can no longer see the lines.

---

## 2. SCENARIO CONTRACT

- Objective: Prove the limited search prints one line naming the first of two chats that hold the same word, and the cut note of a 45-message chat is present in the prompt the run received.
- Real user request: `Search only this chat for the deploy word, and show me the note the bot got when older lines fell off.`
- Prompt: `Search only this chat for the deploy word, and show me the note the bot got when older lines fell off.`
- Expected execution process: build the world with one plain bot, store the same word in two conversations, run the limited search in text and JSON, store 45 messages in one conversation, send one more, read the prompt the run received from the stub executor's receipt, then remove the world.
- Expected signals: the limited search prints one line naming `standup`, the JSON document holds one hit with `conversationId` `standup`, and the prompt the run received holds a cut note that says the bot can no longer see the lines.
- Desired user-visible outcome: the operator sees that a bot can search its own chat without reading another chat of the same bot.
- Pass/fail: PASS if the limited search prints one line, the JSON holds one hit, and the prompt the run received holds a cut note. FAIL if the search prints lines from both chats, the JSON holds more than one hit, or the cut note is missing.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Search only this chat for the deploy word, and show me the note the bot got when older lines fell off.`

> **Recursion guard.** The command line of `bots run` and `bots drain` must never contain an executor word: `claude`, `codex`, `opencode`, `pi`, `vibe`, `vibe-rs` or `vibe-app-server`. The runner's recursion guard reads the command lines of every ancestor process and fails the run on a match; `bots run` reports that with exit 3, while `bots drain` and `bots chat` report it as a failed run and never exit 3. Keep those words out of bot ids, temp paths and arguments, and start the commands from a plain terminal, not from inside an AI runtime session.

> **Executor stand-in.** `pbots` puts the shipped test executor first on PATH, so `runtime: {kind: cli-codex}` resolves to a stub that never calls a model. The stub prints `stub done` and leaves one receipt under the world's account folder. The receipt holds the prompt the run got. No paid run is needed.

### Commands

Run from the repository root in a POSIX shell. One block.

```bash
# 1. Build a throwaway world: a checkout, an account, a state root and a run tree, all under one temp folder.
REPO_ROOT="$(git rev-parse --show-toplevel)"
NODE="$(command -v node)"
BOTS_CLI="$REPO_ROOT/.skilled/bin/bots.cjs"
STUB_DIR="$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/fixtures/stub-executor"
W="$(d="$(mktemp -d)" && cd "$d" && pwd -P)" && test -n "$W" && echo "world: $W" || { echo "mktemp failed, no world made" >&2; exit 1; }
mkdir -p "$W/checkout/bots/pb-chat" "$W/acct" "$W/state" "$W/skilled/.skilled/skills/.state"
git -C "$W/checkout" init -q && git -C "$W/skilled" init -q
printf '.skilled/skills/.state/*/*\n' > "$W/skilled/.gitignore"
printf '{"identity": "local/bots-playbook", "stateRoot": "%s"}\n' "$W/state" > "$W/checkout/bots/config.json"
printf -- '---\nid: pb-chat\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\nAnswer the newest chat message in one short sentence.\n' > "$W/checkout/bots/pb-chat/BOT.md"
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "bot world"
pbots() { HOME="$W/acct" PATH="$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin" "$NODE" "$BOTS_CLI" "$@" --repo "$W/checkout" --skilled-tree "$W/skilled"; }
pbots enable pb-chat >/dev/null 2>&1
# 2. Turn 1: store the same word in two conversations of the bot.
CONV="$W/state/local%2Fbots-playbook/conversations"
mkdir -p "$CONV"
"$NODE" -e '
const fs = require("fs");
const path = require("path");
const dir = process.argv[1];
const msg = (id, conv, text, at) => JSON.stringify({ schemaVersion: 1, id, conversationId: conv, botId: "pb-chat", role: "human", text, at, runId: null, by: "ada" }) + "\n";
fs.writeFileSync(path.join(dir, "standup.jsonl"), msg("msg-s1", "standup", "the deploy went fine", "2026-12-05T11:00:00.000Z"));
fs.writeFileSync(path.join(dir, "pb-chat.jsonl"), msg("msg-m1", "pb-chat", "Deploy the docs at noon", "2026-12-05T10:00:00.000Z"));
' "$CONV"
# 3. Turn 2: the limited search prints one line naming the first chat.
pbots chat pb-chat --search deploy --conversation standup; echo "exit=$?"
# 4. Turn 3: the same search with --json prints one document with one hit.
pbots chat pb-chat --search deploy --conversation standup --json; echo "exit=$?"
# 5. Turn 4: an unknown conversation gives no hit and exits 0.
pbots chat pb-chat --search deploy --conversation never-was; echo "exit=$?"
# 6. Turn 5: a hostile conversation name is refused.
pbots chat pb-chat --search deploy --conversation '../x'; echo "exit=$?"
# 7. Turn 6: store 45 messages in one conversation and send one more, so the bound cuts older lines.
"$NODE" -e '
const fs = require("fs");
const path = require("path");
const dir = process.argv[1];
const lines = [];
for (let i = 0; i < 45; i++) {
  const text = i === 1 ? "the deploy word is here" : "message " + i;
  lines.push(JSON.stringify({ schemaVersion: 1, id: "h" + i, conversationId: "long-chat", botId: "pb-chat", role: "human", text, at: new Date(Date.UTC(2026, 11, 5, 10, i)).toISOString(), runId: null, by: "ada" }));
}
fs.writeFileSync(path.join(dir, "long-chat.jsonl"), lines.join("\n") + "\n");
' "$CONV"
pbots chat pb-chat --message "what was the deploy word?" --conversation long-chat; echo "exit=$?"
# 8. Turn 7: read the prompt the run got from the stub executor's receipt and print the cut note.
"$NODE" -e '
const fs = require("fs");
const path = require("path");
const dir = process.argv[1];
for (const f of fs.readdirSync(dir).filter((name) => name.endsWith(".json"))) {
  const receipt = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
  const note = String(receipt.prompt ?? "").split("\n").find((line) => line.includes("earlier message"));
  if (note) console.log("note: " + note);
}
' "$W/acct/stub-receipts"
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f pbots
```

### Turn 1 -- two conversations hold the same word

- Expected: the node script writes two conversation files, `standup.jsonl` and `pb-chat.jsonl`, each holding one human message with the word `deploy`.

### Turn 2 -- the limited search prints one line

- Expected: one line of the form `standup [the deploy went fine]  2026-12-05T11:00:00Z  human  the deploy went fine`, then `exit=0`. The line from `pb-chat` is not printed.

### Turn 3 -- the JSON document holds one hit

- Expected: one JSON object carrying `"version":1` and a `hits` array of one entry whose `conversationId` is `standup`, then `exit=0`.

### Turn 4 -- an unknown conversation gives no hit

- Expected: no output line, then `exit=0`. The same exit as a search with no hit.

### Turn 5 -- a hostile name is refused

- Expected: `bots: --conversation takes a safe name` on stderr, then `exit=2`.

### Turn 6 -- a 45-message chat cuts older lines

- Expected: the send prints `pb-chat › stub done` and `exit=0`. The conversation `long-chat` now holds 46 messages.

### Turn 7 -- the cut note is in the prompt the run received

- Expected: one `note:` line that reads `[6 earlier messages not shown. If asked about one, say you can no longer see it.]`.
- Note: the world's bot runs cli-codex. Only a bot that runs cli-pi or cli-opencode at sandbox workspace-write with no delegate gets a note that names the limited search command. Every other bot says it can no longer see the line, so this note keeps that sentence. The automated drain test in `backend/tests/queued-run.vitest.ts` covers the note that names the command. The limited search itself (turns 2 to 5) works for every operator.

### Expected

- One line from the limited search naming `standup`.
- One JSON hit with `conversationId` `standup`.
- No hit and `exit=0` for an unknown conversation.
- `exit=2` for a hostile name.
- A cut note in the prompt the run received, naming how many older lines fall off.

### Evidence

The two search lines, the JSON document, the unknown-conversation exit, the hostile-name refusal, the send line and the `note:` line.

### Pass / Fail

- **Pass**: the limited search prints one line naming `standup`, the JSON holds one hit, the unknown conversation exits 0 with no hit, the hostile name exits 2, and the prompt the run received holds the cut note.
- **Fail**: the search prints lines from both chats, the JSON holds more than one hit, the unknown conversation exits non-zero, the hostile name is accepted, or the cut note is missing.
- **Skip**: only when `node` or `git` is unavailable, or when the `chat` verb is absent from the CLI's verb table.

### Failure Triage

1. The search prints lines from both chats: `--conversation` is not passed to `searchConversations` in `.skilled/bin/bots.cjs`.
2. The JSON holds more than one hit: the conversation id is not narrowing the search in `backend/lib/conversation.ts`.
3. The hostile name is accepted: the safe-name check at the top of `chatVerb` in `.skilled/bin/bots.cjs` is missing.
4. No `note:` line: the conversation holds 40 messages or fewer, so the bound cut nothing, or the stub left no receipt under the account folder.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `conversations/chat-searches-its-own-older-lines.md` | Canonical per-feature execution contract |
| [../../feature-catalog/conversations/bot-conversations.md](../../feature-catalog/conversations/bot-conversations.md) | Feature-catalog source describing the implementation contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/bin/bots.cjs` | The `chat` verb, the `--search` and `--conversation` flags and their refusals |
| `.skilled/skills/system-skilled-bots/backend/lib/conversation.ts` | `searchConversations` with its optional conversation id, `cutNote` and `renderDispatchBlock` |
| `.skilled/skills/system-skilled-bots/backend/lib/request-drain.ts` | The per-bot decision that passes the search command to the block |
| `.skilled/skills/system-skilled-bots/backend/tests/conversation.vitest.ts` | Automated coverage of the limited search and the cut note |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-chat.vitest.ts` | Automated coverage of the CLI flags |

---

## 5. SOURCE METADATA

- Group: Conversations
- Playbook ID: BOT-360
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `conversations/chat-searches-its-own-older-lines.md`
