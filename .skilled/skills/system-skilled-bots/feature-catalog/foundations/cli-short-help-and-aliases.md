---
title: "CLI short help and verb aliases"
description: "Shows the daily verbs first in the CLI's help and keeps every replaced verb name working with one stderr notice."
trigger_phrases:
  - "bots short help"
  - "bots help all"
  - "bots verb aliases"
  - "bots setup channel"
  - "bare bots command"
version: 1.0.4.0
---

# CLI short help and verb aliases

## 1. OVERVIEW

The bots CLI's help shows the daily verbs first, its replaced names keep working with one stderr notice, bare bots opens the screen or prints the list, and setup channel is channel setup's new name.

The full help was one flat list of every verb, so the ten an operator reaches for each day were hard to find. Four reads, `status`, `activity`, `routines` and `inbox`, described one picture that `bots list` now draws, and channel setup lived under two verbs. The short help names the daily verbs, the old names stay as working aliases, and nothing an installed job runs changes.

---

## 2. HOW IT WORKS

`bots --help` and `bots help` print the short help: `list`, `show`, `run`, `stop`, `chat`, `answer`, `schedule`, the switches `enable`, `disable`, `pause` and `resume` as one line, `setup` and `ui`, in under 40 lines. `bots help all` prints the full list with every verb's options and the exit codes. `bots help <verb>` and `bots <verb> --help` print only that verb's lines of the full list, and `bots help <word>` for a word that is no verb exits 2. A usage refusal, such as an unknown verb, exits 2 with the short help on stderr.

An old name runs its own read and prints the same stdout with the same exit code as before. When a person types it, one line on stderr, after the verb's own output, names the new verb, for example `bots: 'activity' is now 'bots list'; the old name keeps working`. `status`, `activity`, `routines` and `inbox` point at `bots list`, `activity --explain` and `runs show` at `bots show <bot>`, and `channel setup` at `setup channel`. No notice prints under `--json` or `--with`, so the screen's reads and every JSON consumer stay clean, and none prints when `SKILLED_BOTS_SCHEDULED_FIRE` is set. None prints inside a bot run either, where `SKILLED_BOT_RUN_ID` is set or `AI_SESSION_CHILD` is 1, because a bot's own child writes that stderr to a log. The forms installed jobs and the git hook run, `run --schedule-index`, `drain --scheduled`, `channel listen`, `intake listen` and `enqueue --git-commit`, are current names and never print one.

Bare `bots` opens the screen, as `bots ui` does, when both stdin and stdout are a terminal, and otherwise prints what `bots list` prints. `bots setup channel <channel>` takes the options of the old `bots channel setup <channel>` and does the same work, and a bot run is refused both forms. The payload contract is 2, so `bots ui` refuses a screen binary built for contract 1 and `bots ui --download` refuses a contract-1 release manifest.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/bin/bots.cjs` | CLI | The short help, the alias table and its notice, bare `bots` and `setup channel` |
| `.skilled/skills/system-skilled-bots/runtime/lib/contract.ts` | Runtime | The payload contract number every read prints and the screen must speak |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/runtime/tests/cli-verb-aliases.vitest.ts` | Vitest | The short help and help all, the one notice and its silences, the job forms, bare `bots` and `setup channel` |
| `.skilled/skills/system-skilled-bots/runtime/tests/cli-logic.vitest.ts` | Vitest | `bots help <verb>` and `bots <verb> --help` print that verb's lines |
| `.skilled/skills/system-skilled-bots/runtime/tests/cli-ui.vitest.ts` | Vitest | A screen binary of another contract is refused |
| `.skilled/skills/system-skilled-bots/runtime/tests/ui-release.vitest.ts` | Vitest | A release manifest of another contract is refused |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/foundations/short-help-and-help-all.md` | Manual playbook | The short help and help all from a terminal |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/foundations/old-verb-names-notice.md` | Manual playbook | An old read name and its notice, and its silence under `--json` |

---

## 4. SOURCE METADATA

- Group: Foundations
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `foundations/cli-short-help-and-aliases.md`

Related references:
- [first-run-setup.md](first-run-setup.md) - the setup verb that `setup channel` joins
- [../hub-routing/four-mode-hub-routing.md](../hub-routing/four-mode-hub-routing.md) - the commands that name the new verbs
