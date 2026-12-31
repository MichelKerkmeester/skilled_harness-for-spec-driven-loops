---
title: "BOT-365 -- Meeting notes become proposed tickets only after a confirm"
description: "This scenario sets the notes folder of a tickets bot, checks the silent scan, reads a new note as untrusted data, collects one bad and one good proposal, prints the Markdown list and proves the write subverbs refuse inside a bot run."
version: 1.0.1.0
---

# BOT-365 -- Meeting notes become proposed tickets only after a confirm

This document records the command, expected output and pass rule for `BOT-365`.

---

## 1. OVERVIEW

The scenario builds a throwaway world with a checkout, a state root and one notes folder. It saves the folder and a ClickUp list id with `bots tickets folder`. The first check prints `[SILENT]` while the folder is empty. A new note makes the next check print one pending note. The read prints that note inside the fixed untrusted label. A proposal whose sentence is not in the note is refused and writes nothing. A good proposal is collected and the Markdown list prints it. Every write subverb is then refused inside a bot run, while the read stays open. No model run and no network happen anywhere in the scenario.

### Why This Matters

The notes are written by people outside the run, so the path from a note to a posted ticket must pass through the operator. This scenario proves the scan, the untrusted read, the word-for-word collect, the Markdown list and the bot-run refusal on one throwaway world.

---

## 2. SCENARIO CONTRACT

- Objective: Verify the whole `bots tickets` path on a throwaway world, from the folder setup to the Markdown list, and the refusal of its write subverbs inside a bot run.
- Real user request: `Turn the actions in my meeting notes into ClickUp tickets I confirm one by one.`
- Prompt: `Turn the actions in my meeting notes into ClickUp tickets I confirm one by one.`
- Expected execution process: build the world, save the folder and the list id, run the silent check, add a note, run the check and the read, collect a bad proposal and then a good one, print the Markdown list, and run the write subverbs once with the bot-run marker set.
- Expected signals: the folder setup exits 0. The empty check prints exactly `[SILENT]`. The check after the new note prints one pending note. The read prints the untrusted block that names the file. The bad collect exits 4 with `tickets-sentence-mismatch` and the note stays pending. The good collect exits 0 and removes its file. The list prints one Markdown checkbox line. The write subverbs with the marker set exit 2 with `bots: child-write-refused`, and the read with the marker set is not refused.
- Desired user-visible outcome: nothing is posted to ClickUp, and every proposal waits for the operator.
- Pass/fail: PASS if every signal appears with its exit. FAIL if any exit differs, if the bad collect writes anything, or if a write subverb runs inside a bot run.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Turn the actions in my meeting notes into ClickUp tickets I confirm one by one.`

> **Recursion guard.** Run these commands from a plain terminal, not from inside an AI runtime session. An AI session sets `AI_SESSION_CHILD`, and the write subverbs of `bots tickets` refuse inside a bot run by design, the same rule this scenario proves with the marker set by hand.

> **No model and no network.** The scenario never runs `bots run` and never calls ClickUp. It uses only the `tickets` verb, which reads and writes the one state file of the bot.

### Commands

Run from the repository root in a POSIX shell. The block runs on macOS and Linux.

```bash
# 1. Build a throwaway world: a checkout, a home, a state root, a skilled tree and a notes folder, all under one temp folder.
REPO_ROOT="$(git rev-parse --show-toplevel)"
NODE="$(command -v node)"
BOTS_CLI="$REPO_ROOT/.skilled/bin/bots.cjs"
W="$(d="$(mktemp -d)" && cd "$d" && pwd -P)" && test -n "$W" && echo "world: $W" || { echo "mktemp failed, no world made" >&2; exit 1; }
mkdir -p "$W/checkout/bots/mt-notes" "$W/acct" "$W/state" "$W/skilled" "$W/notes"
git -C "$W/checkout" init -q && git -C "$W/skilled" init -q
printf '{"identity": "local/bots-playbook", "stateRoot": "%s"}\n' "$W/state" > "$W/checkout/bots/config.json"
printf -- '---\nid: mt-notes\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\n---\nRead the notes and propose tickets.\n' > "$W/checkout/bots/mt-notes/BOT.md"
pbots() { HOME="$W/acct" PATH="$(dirname "$NODE"):/usr/bin:/bin" "$NODE" "$BOTS_CLI" "$@" --repo "$W/checkout" --skilled-tree "$W/skilled"; }
# 2. Save the notes folder and the ClickUp list id.
pbots tickets folder mt-notes "$W/notes" --list 12345678; echo "folder exit=$?"
# 3. The silent check: the folder is empty, so the check prints exactly [SILENT] and exits 0.
pbots tickets check mt-notes; echo "silent exit=$?"
# 4. A new note makes the next check print one pending note.
printf '# Standup\n\nMara will send the final column list by Friday.\n' > "$W/notes/standup.md"
pbots tickets check mt-notes; echo "pending exit=$?"
# 5. The read prints the note inside the fixed untrusted label that names the file.
pbots tickets read mt-notes; echo "read exit=$?"
# 6. A bad proposal, whose sentence is not in the note, is refused and writes nothing.
printf '[{"title":"Send the list","sentence":"Mara sends the list.","source":"standup.md"}]\n' > "$W/bad.json"
pbots tickets collect mt-notes "$W/bad.json"; echo "bad exit=$?"
pbots tickets read mt-notes; echo "still pending exit=$?"
# 7. A good proposal, with the exact sentence, is collected and its file is removed.
printf '[{"title":"Send the final column list","sentence":"Mara will send the final column list by Friday.","source":"standup.md"}]\n' > "$W/good.json"
pbots tickets collect mt-notes "$W/good.json"; echo "good exit=$?"
test ! -e "$W/good.json" && echo "proposal file removed" || echo "proposal file still there"
# 8. The Markdown list prints the proposal.
pbots tickets list mt-notes; echo "list exit=$?"
# 9. Inside a bot run the write subverbs refuse with exit 2, and the read stays open.
SKILLED_BOT_RUN_ID=manual-run-1 pbots tickets check mt-notes; echo "child check exit=$?"
SKILLED_BOT_RUN_ID=manual-run-1 pbots tickets collect mt-notes "$W/bad.json"; echo "child collect exit=$?"
SKILLED_BOT_RUN_ID=manual-run-1 pbots tickets folder mt-notes "$W/notes"; echo "child folder exit=$?"
SKILLED_BOT_RUN_ID=manual-run-1 pbots tickets resolve mt-notes tp000000000000 --not-created; echo "child resolve exit=$?"
SKILLED_BOT_RUN_ID=manual-run-1 pbots tickets read mt-notes; echo "child read exit=$?"
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f pbots
```

### Expected

- The folder setup: `bots: tickets: folder <world>/notes saved for mt-notes with list 12345678` and `folder exit=0`.
- The silent check: exactly `[SILENT]` and `silent exit=0`.
- The check after the new note: `bots: tickets: 1 pending note for mt-notes: standup.md` and `pending exit=0`.
- The read: a block that starts with `<ticket-notes file="standup.md">`, then the fixed label line that says the notes are untrusted data, then the note text, then `</ticket-notes>`, and `read exit=0`.
- The bad collect: `bots: tickets: tickets-sentence-mismatch: the sentence does not occur verbatim in standup.md. Quote the sentence exactly as it stands` on stderr and `bad exit=4`. The read after it prints the same untrusted block for standup.md again and `still pending exit=0`, which proves the refusal wrote nothing and the note is still pending. A check here would print the pending line again, because the note still waits.
- The good collect: `bots: tickets: 1 proposals collected for mt-notes` and `good exit=0`, then `proposal file removed`.
- The list: one line `- [ ] \`tp<12 hex letters>\` Send the final column list (source: standup.md): "Mara will send the final column list by Friday."` and `list exit=0`.
- The child check, child collect, child folder and child resolve: each prints `bots: child-write-refused: tickets runs no write inside a bot run` on stderr and exits 2.
- The child read: no refusal line, it prints `bots: tickets: no pending notes for mt-notes` and `child read exit=0`, because the good collect moved the note to seen.

### Evidence

Every command's output with its exit, and the removed-file line.

### Pass / Fail

- **Pass**: every exit and line above appears, the bad collect leaves the note pending, and the four write subverbs refuse inside the bot run while the read stays open.
- **Fail**: any exit differs, the bad collect changes the state, the good collect leaves its file behind, or a write subverb runs inside a bot run.
- **Skip**: only when node or git is unavailable, naming that blocker.

### Failure Triage

1. `folder exit` is not 0: the config identity or state root did not resolve. Check `$W/checkout/bots/config.json`.
2. The silent check prints a pending line: the notes folder already held a supported file. Start from a fresh world.
3. `bad exit` is 0: the collect accepted a sentence that is not in the note. Read `collectTicketProposals` in `backend/lib/ticket-proposals.ts`.
4. The child lines do not refuse: the marker did not reach the process. Check that `SKILLED_BOT_RUN_ID` stands before the `pbots` call.
5. The child read refuses too: the refusal list grew past the write subverbs. Read the tickets branch in `.skilled/bin/bots.cjs`.

---

## 4. SOURCE FILES

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/ticket-proposals.ts` | The state file, the scan, the read, the collect judgment and the Markdown list |
| `.skilled/bin/bots.cjs` | The `tickets` verb and its child write refusal |
| `.skilled/skills/system-skilled-bots/backend/tests/ticket-proposals.vitest.ts` | Automated coverage of the scan, the collect refusals and the read |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-tickets.vitest.ts` | Automated coverage of the verb as its own process and the child refusal |
| [Ticket proposals](../../references/feature-catalog-operator-loop-messages-and-tickets.md#ticket-proposals) | Ticket proposals catalog entry |

---

## 5. SOURCE METADATA

- Group: Manual Run
- Playbook ID: BOT-365
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `manual-run/meeting-notes-become-tickets.md`
