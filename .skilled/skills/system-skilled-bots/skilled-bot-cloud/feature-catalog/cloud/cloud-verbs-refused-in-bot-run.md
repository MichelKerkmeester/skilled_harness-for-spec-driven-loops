---
title: "Cloud verbs refused in a bot run"
description: "Refuses every form of bots cloud inside a bot run before the parser, with one stderr line and exit 2."
trigger_phrases:
  - "Cloud verbs refused in a bot run"
  - "bots cloud inside a bot run"
  - "child-write-refused cloud"
  - "cloud verb refused in a bot run"
version: 1.0.0.0
---

# Cloud verbs refused in a bot run

## 1. OVERVIEW

Refuses every form of `bots cloud` inside a bot run before the parser, with one stderr line and exit 2.

A bot run must neither start server work nor read the server state its operator left behind. The bar sits in the CLI, so no cloud form reaches the parser or the cloud module from a bot child. Outside a bot run the same words run normally.

---

## 2. HOW IT WORKS

The bar runs in `.skilled/bin/bots.cjs` before the argument parser. It reads two markers from the environment. A non-empty `SKILLED_BOT_RUN_ID` marks a bot's own child. `AI_SESSION_CHILD=1` marks a dispatched session child. Either marker makes the process a bot child, because a child runs as the same OS user as the operator.

When the first word after the script name is `cloud`, the bar answers at once. The answer is one line on stderr, `bots: child-write-refused: cloud runs no command inside a bot run`, and exit 2. Every form is refused this way. Setup is refused. A made-up verb is refused. A valid verb with valid flags is refused. The parser never runs, so no option is checked and no settings file is read.

The bar is a guard against the ordinary case, not an authentication. A child that clears the marker is not stopped by it. Outside a bot run nothing changes. The same command reaches the parser and the cloud module and answers by its own rules.

```bash
# The bar needs no server and no stand-in. It runs before the parser.
# Run from the repository root.
BOTS=".skilled/bin/bots.cjs"
AI_SESSION_CHILD=1 node "$BOTS" cloud list
echo "exit=$?"
SKILLED_BOT_RUN_ID=run-1 node "$BOTS" cloud setup --check
echo "exit=$?"
AI_SESSION_CHILD=1 node "$BOTS" cloud bogus --weird
echo "exit=$?"
```

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/bin/bots.cjs` | CLI | The bot child markers, the cloud bar before the parser and the refusal line |
| `.skilled/skills/system-skilled-bots/backend/lib/cloud.ts` | Library | The verbs the bar keeps a bot run from reaching |
| `.skilled/skills/system-skilled-bots/skilled-bot-cloud/references/cloud-jobs.md` | Reference | The rule that every form is refused inside a bot run |
| `.skilled/skills/system-skilled-bots/skilled-bot-cloud/SKILL.md` | Handler | The cloud mode contract that names the refusal |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/tests/cloud.vitest.ts` | Vitest | The refusal of every form inside a bot run, before the parser |
| `.skilled/skills/system-skilled-bots/skilled-bot-cloud/manual-testing-playbook/cloud-work/cloud-verb-inside-bot-run.md` | Manual playbook | BOT-236 proves the refusal and the normal run beside it |

---

## 4. SOURCE METADATA

- Group: Cloud
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `cloud/cloud-verbs-refused-in-bot-run.md`

Related references:
- [cloud-agent-work.md](cloud-agent-work.md) - the full cloud surface the bar guards
- [connection-setup.md](connection-setup.md) - the setup verb the bar also refuses
- [../../references/cloud-jobs.md](../../references/cloud-jobs.md) - the verbs and states for the cloud mode
