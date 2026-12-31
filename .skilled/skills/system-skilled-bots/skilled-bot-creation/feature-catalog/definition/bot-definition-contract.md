---
title: "BOT.md definition contract"
description: "Parses one BOT.md into a typed bot definition and returns a named refusal for every field defect instead of throwing."
trigger_phrases:
  - "bot.md definition contract"
  - "bot definition fields"
  - "bot template"
  - "/bots:create"
version: 1.0.27.0
---

# BOT.md definition contract (/bots:create)

## 1. OVERVIEW

Parses one BOT.md into a typed bot definition and returns a named refusal for every field defect instead of throwing.

A bot is one `bots/<id>/BOT.md` file: YAML frontmatter for the machine fields and a body for the standing instructions. The checker, the runner and the installer all import the same predicates, so a field rule exists once and a file the checker passes is one the runtime accepts. The create mode writes the file from the shipped template, or copies a recipe from `assets/recipes/` with `/bots:create --recipe`, and hands the check to `/doctor:bots`.

---

## 2. HOW IT WORKS

### Fields

The frontmatter accepts `id`, `alias`, `trigger`, `routine`, `runtime`, `budget`, `enabled`, `memory`, `cursor`, `recovery`, `delivery`, `isolation`, `sandbox`, `secrets`, `secret_max_age`, `apps`, `skills`, `precheck`, `postcheck`, `stall_minutes`, `spec_folder`, `metered`, `locked_start`, `gateway`, `retry_timeout`, `live_steps`, `browser`, `catch_up`, `poll_catch_up`, `stuck_repeats`, `max_output_mib`, `spec_validate`, `deliver`, `base`, `delegate`, `executor`, `egress` and the document `version`, which is checked and dropped because it describes the file and not the bot. An unknown key is refused. `alias` is an optional nickname with the id's characters, at most 32, that the checker holds unique in the checkout and distinct from every id. A bot id is label-safe: lowercase letters, digits and hyphens, starting with a letter or digit. The body must not be empty, because it is the prompt the executor receives. `apps` lists the connector servers a run may reach by name from the checkout's `.utcp_config.json`. Absent means none, and a name the config does not hold is refused. `live_steps` is a boolean that defaults to true, and false keeps the plain command line and records no steps. `memory` is a boolean that defaults to true, and false keeps the shared memory file and the bot's own out of its prompt. `locked_start` is a boolean that defaults to true, and false starts the bot's runs with the operator's own CLI config, servers and web search, recorded as `lockedStart: false` in the run's posture. Any other value is refused `locked_start-invalid`. `skills` names skill folders whose `SKILL.md` the prompt carries whole in list order. Absent means none, a name outside the bot id grammar is refused `skills-name-invalid` and a repeated name is refused `skills-duplicate`. Each body is at most 16384 bytes and the list at most 20480, or the run is refused. An entry may instead be a reference, `{ref: sk-code/sk-code-review}`, of one or two folder names that resolves only under `.skilled/skills/`. The child reads it by path, no cap applies and the approval pins its digest. A path outside that folder is refused `skills-ref-outside` and a malformed entry `skills-ref-invalid`. A symbolic link below `.skilled/skills/` refuses the run `skill-ref-escapes`.

`poll_catch_up` opts a bot into the ClickUp poll's catch-up. It takes an object with `max_age_days`, a whole number of days from 1 to 365, and `max_tasks`, a whole number from 1 to 5000. A pass keeps the newest status moves within those limits for that bot and skips the rest with one fixed reason each, so a very large backlog drains over several passes. The key belongs to a bot whose cron start beside its clickup event start polls the intake. On any other bot it is refused `poll_catch_up-needs-poll`, and a missing, out of range or unknown value is refused `poll_catch_up-invalid`. Absent, the catch-up is off and a very large backlog is refused `intake-poll-backlog` as it always was.

### Triggers And Runtime

A bot declares when it runs with a `trigger` or with a `routine`. A `trigger` has one of five kinds: `cron` with an expression, `queue` with a name, `git-hook`, `manual` or `event` with a `source`, its `events` and an optional `field`, and each kind accepts only its own keys. A `routine` replaces the trigger and says what the bot is for, when it starts, whether it acts or only tells, and when it is done. Its six keys are `what`, `starts`, `does`, `until`, `until_check` and `continue`, the number of runs, from 1 to 10, queued in a row while the `until_check` still fails. `starts` holds one start, several cron starts or one cron start beside one event start, in the same five kinds. Several cron starts merge into the one job the installer writes, the first one is the trigger, and the 15-minute floor is read over their merged slots, while two or more cron starts beside any other start are refused `routine-starts-multiple-cron`. A cron start beside an event start is the poll start: the event start stays the trigger and the cron start is when the ClickUp intake polls for a status move it missed, with `bots intake listen clickup --team <id>`, and it never runs the bot by itself. `does` is `act` or `tell`, and `tell` sends nothing, so a `delivery` key beside it is refused `routine-tell-with-targets`. `until` is prose and never reaches a shell, so a shell metacharacter in it is refused `routine-until-shell-metacharacters`, and `until_check` needs the `until` it measures. A file that carries both a routine and a trigger is refused `routine-trigger-conflict`. A cron start fires at most every 15 minutes, with or without a routine block. A top-level `cursor: true` on a cron bot hands each run `SKILLED_BOT_CURSOR`, the value of the last `[CURSOR] <value>` line its last completed run printed, and a value other than true or false is refused `cursor-invalid`, with `cursor: true` on any trigger but cron refused `cursor-needs-cron`. The `runtime` block names a deep-loop executor kind and forwards its `model`, `reasoningEffort` and `serviceTier` keys to that executor. The budget uses the deep-loop vocabulary (`maxIterations`, `maxDurationMinutes` and `timeoutSeconds`), and a bound check refuses an executor kind the deep-loop runtime does not know or a timeout outside its schema. An event start names `clickup` as its source, and any other source is refused `routine-event-source-unknown`. It renders no schedule, because the queue feeds it.

### Delivery, Posture And Precheck

`delivery` is either `local-only`, which sends nothing, or an object holding a `targets` list with an optional separate `onFailure` list and an optional `escalateAfter`, a whole number of minutes or hours from `1m` to `24h` that reaches a parked question's later chat targets one at a time (any other value is refused `delivery.escalateAfter-invalid`; see [Messaging Channels](../../../skilled-bot-execution/references/messaging-channels.md#escalation-to-more-chats)). Any other `delivery` key is refused `unknown-key`. The posture fields declare isolation (`worktree` or `shared`) and a sandbox class. `secrets` names one vault entry in lowercase letters, digits and hyphens with at most 64 characters: the operator stores it with `bots secret set <name>`, a run gives the value to its child as `SKILLED_BOT_SECRET_<NAME>` and records only the name, a name outside the grammar is refused `secret-name-invalid` and a name the vault does not hold refuses the run `secret-unknown`. A missing isolation falls back to the repository default, and with no default either it is refused as `isolation-undeclared`. `precheck` names a command whose non-zero exit or `[SILENT]` output skips the run, and `spec_folder` binds a spec folder before dispatch. Three refusals catch a setting that would run nothing: a runtime key other than `kind`, `model`, `reasoningEffort`, `serviceTier` and `delegate` is refused `unknown-key` as `runtime.<key>` with a did-you-mean hint, a `spec_folder` that is absolute or holds a `..` segment or a control character is refused `spec_folder-invalid`, and the checker fails `spec-folder-missing` unless the folder sits under `specs/` and holds `spec.md`. The checker also fails a `git-hook` bot `trigger.git-hook-disabled` while `bots/config.json` leaves `gitHookTrigger` false.

### Delivery Windows

`quietHours` takes `from` and `to` as `HH:MM` values and an optional IANA `timeZone`. The start minute is inside the window. The end minute is outside it. Equal endpoints and invalid clock values are refused `delivery.quietHours-invalid`. An unknown zone is refused `delivery.timeZone-invalid`. The host zone counts when `timeZone` is absent.

`repeatWindow` takes a whole number of minutes or hours from `1m` to `24h`. Any other value is refused `delivery.repeatWindow-invalid`. Both keys are optional. Their absence leaves the parsed delivery shape unchanged.

### Template

`assets/bot-template.txt` carries every field with its default in comments. Its `<your-bot-id>` placeholder is rejected as written, so a copied template cannot pass the check until the author names the bot. A recipe under `assets/recipes/` is a definition with `{{name}}` tokens in place of its values. `/bots:create --recipe` copies it and fills each token, and `scripts/recipe-instantiate.cjs --check` runs this checker on every recipe filled with its sample values.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/definition.ts` | Shared | Frontmatter parser, field predicates, isolation resolution and executor bound check |
| `.skilled/skills/system-skilled-bots/backend/lib/routine.ts` | Shared | Routine block parser, trigger render and the `does` to delivery mapping |
| `.skilled/skills/system-skilled-bots/backend/lib/skills.ts` | Shared | Skill list shape check, body load, byte caps and digest pins |
| `.skilled/skills/system-skilled-bots/assets/bot-template.txt` | Shared | The authoring template with every field and its default |
| `.skilled/skills/system-skilled-bots/skilled-bot-creation/SKILL.md` | Handler | Create mode contract: write from the template or a recipe, hand the check to `/doctor:bots` |
| `.skilled/commands/bots/create.md` | Handler | The `/bots:create` command router |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/tests/definition.vitest.ts` | Vitest | Worked shapes, rejected definitions and isolation resolution |
| `.skilled/skills/system-skilled-bots/skilled-bot-creation/references/bot-definition.md` | Reference | Layout, template fields and the check command for authors |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/hub-routing/author-new-bot.md` | Manual playbook | Routes a create request to the create mode |

---

## 4. SOURCE METADATA

- Group: Definition
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `definition/bot-definition-contract.md`

Related references:
- [definition-checker.md](definition-checker.md) - the read-only audit built on these predicates
- [../../../feature-catalog/foundations/repository-config-and-identity.md](../../../feature-catalog/foundations/repository-config-and-identity.md) - repository defaults the definition falls back to
