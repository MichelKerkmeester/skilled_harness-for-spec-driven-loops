---
title: "BOT-332 -- bots show --follow is refused inside a bot run"
description: "This scenario validates the follow refusal for `BOT-332`. It focuses on `bots show <bot> --follow` being refused with `child-read-refused` and exit 2 inside a bot run, while the plain timeline read stays open."
version: 1.0.0.0
---

# BOT-332 -- bots show --follow is refused inside a bot run

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `BOT-332`.

---

## 1. OVERVIEW

`bots show <bot> --follow` prints the steps of one run as they are written. Inside a bot run it is refused with `bots: child-read-refused: show --follow prints the steps of a run and runs no form inside a bot run` and exit 2, because a run's steps may come from another repository's bot. The marker is `SKILLED_BOT_RUN_ID` or `AI_SESSION_CHILD=1`. The plain `bots show <bot>` read stays open inside a bot run. The follow ending with its run at exit 0 is proven by [BOT-220](bots-show-timeline.md). This page proves the refusal only.

### Why This Matters

A bot that followed another bot's run would read steps that may hold another repository's answers. The refusal keeps that read with the operator. The plain timeline stays open, because a bot may read its own story.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `BOT-332` and confirm the expected signals without contradictory evidence.

- Objective: Prove the follow is refused inside a bot run under both markers, that the same call outside a bot run reaches run selection, and that the plain timeline read stays open inside a bot run.
- Real user request: `Show me what happens when a bot run tries to follow a run's steps.`
- Prompt: `Show me what happens when a bot run tries to follow a run's steps.`
- Expected execution process: Build one bot that has never run. Follow it outside a bot run. Follow it with the run marker set. Follow it with the session child marker set. Read its plain timeline with the run marker set.
- Expected signals: The unmarked follow exits 4 with `bots: no-runs: pb-calm`. Both marked follows exit 2 with the `child-read-refused` line. The marked plain read exits 0 with `bots: nothing yet for pb-calm`.
- Desired user-visible outcome: The operator sees the follow refused inside a bot run with one exact line, and sees the plain read answer normally there.
- Pass/fail: PASS if both marked follows exit 2 with the exact refusal line and the unmarked follow and the plain read answer as expected. FAIL if a marked follow exits 0 or the plain read is refused too. SKIP only when node or git is unavailable, naming that blocker.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Show me what happens when a bot run tries to follow a run's steps.`

> **Recursion guard.** The command line of `bots run` and `bots drain` and `bots chat` must never contain an executor word such as `claude`, `codex`, `opencode` or `vibe`. The runner guard reads the command lines of every ancestor process. It fails the run on a match. Start the block in bash from a plain terminal with a clean environment. Never start it from inside an AI runtime session. Record a refusal as a SKIP with its blocker. This block sets the bot-run markers by hand to stand in for a bot run. It runs no bot.

> **Executor stand-in.** `pbots` puts the shipped test executor first on PATH. No step in this block runs a bot, so no model is called.

### Commands

Run from the repository root in a POSIX shell. One block. The block builds a throwaway world and removes it in its last step.

```bash
REPO_ROOT="$(git rev-parse --show-toplevel)"
NODE="$(command -v node)"
BOTS_CLI="$REPO_ROOT/.skilled/bin/bots.cjs"
STUB_DIR="$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/fixtures/stub-executor"
W="$(d="$(mktemp -d)" && cd "$d" && pwd -P)" && test -n "$W" && echo "world: $W" || { echo "mktemp failed, no world made" >&2; exit 1; }
mkdir -p "$W/checkout/bots/pb-calm" "$W/acct" "$W/state" "$W/skilled/.skilled/skills/.state"
git -C "$W/checkout" init -q && git -C "$W/skilled" init -q
printf '.skilled/skills/.state/*/*\n' > "$W/skilled/.gitignore"
printf '{"identity": "local/bots-playbook", "stateRoot": "%s"}\n' "$W/state" > "$W/checkout/bots/config.json"
printf -- '---\nid: pb-calm\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\nFile the notes.\n' > "$W/checkout/bots/pb-calm/BOT.md"
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "bot world"
pbots() { HOME="$W/acct" PATH="$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin" "$NODE" "$BOTS_CLI" "$@" --repo "$W/checkout" --skilled-tree "$W/skilled"; }
pbots show pb-calm --follow; echo "exit=$?"
SKILLED_BOT_RUN_ID=r-child pbots show pb-calm --follow; echo "exit=$?"
AI_SESSION_CHILD=1 pbots show pb-calm --follow; echo "exit=$?"
SKILLED_BOT_RUN_ID=r-child pbots show pb-calm; echo "exit=$?"
rm -rf "$W" && unset -f pbots
```

### Expected

- The unmarked follow prints `bots: no-runs: pb-calm` with `exit=4`. The bot has never run, so run selection answers no runs.
- The follow with `SKILLED_BOT_RUN_ID=r-child` prints `bots: child-read-refused: show --follow prints the steps of a run and runs no form inside a bot run` with `exit=2`.
- The follow with `AI_SESSION_CHILD=1` prints the same refusal line with `exit=2`.
- The plain read with `SKILLED_BOT_RUN_ID=r-child` prints `bots: nothing yet for pb-calm` with `exit=0`.

### Evidence

The four command lines with their output and exits.

### Pass / Fail

- **Pass**: Both marked follows exit 2 with the exact refusal line, the unmarked follow exits 4 with `no-runs`, and the marked plain read exits 0.
- **Fail**: A marked follow exits 0 or prints another line, or the plain read is refused inside a bot run.
- **Skip**: Only when node or git is unavailable or mktemp fails, naming that blocker.

### Failure Triage

1. A marked follow reaches run selection: the child check is missing. Reread the `show` and `follow` branch in `main` in `.skilled/bin/bots.cjs`.
2. The refusal names another verb: the wrong check fired. Reread the `runs show` and `show --follow` refusals in `main`.
3. The plain read is refused too: the check got the verb wrong. Reread the condition on `parsed.options.follow` in `main`.
4. The unmarked follow exits 2 instead of 4: the marker leaked into the environment. Check that the block sets it only on the marked commands.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `status-and-inbox/follow-refused-in-bot-run.md` | Canonical per-feature execution contract |
| [../../feature-catalog/status/bot-list-and-timeline.md](../../feature-catalog/status/bot-list-and-timeline.md) | Feature-catalog source describing the implementation contract, in its follow section |
| [bots-show-timeline.md](bots-show-timeline.md) | BOT-220, which proves the follow ending with its run |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/bin/bots.cjs` | The `show --follow` child refusal in `main` and `isBotChild`, which reads both markers |
| `.skilled/skills/system-skilled-bots/backend/lib/run-follow.ts` | `followRun` prints the cleaned steps file, reached only outside a bot run |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-follow.vitest.ts` | Automated coverage for the follow forms and their refusals |

---

## 5. SOURCE METADATA

- Group: Status And Inbox
- Playbook ID: BOT-332
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `status-and-inbox/follow-refused-in-bot-run.md`
