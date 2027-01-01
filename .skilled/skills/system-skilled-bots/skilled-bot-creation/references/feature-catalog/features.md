---
title: "skilled-bot-creation: Definition"
description: "Feature catalog for the definition category of the skilled-bot-creation skill."
version: 1.0.12.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "bot.md definition contract"
  - "bot definition fields"
  - "bot template"
  - "/bots:create"
  - "definition checker"
  - "bot-check.cjs"
  - "check bot definitions"
  - "/doctor:bots"
  - "Recipe gallery"
  - "bot recipes"
  - "bots create --recipe"
  - "recipe-instantiate.cjs"
  - "acceptance stub"
  - "acceptance.json"
  - "bots run --acceptance"
  - "acceptance-invalid"
  - "workflow file"
  - "workflow.yaml"
  - "bots workflow approve"
  - "workflow.needs-cycle"
---

# skilled-bot-creation: Definition

[All features](feature-catalog.md) · [BOT.md definition contract](#botmd-definition-contract) · [Definition checker](#definition-checker) · [Recipe gallery](#recipe-gallery) · [Acceptance stub](#acceptance-stub) · [Workflow file](#workflow-file)

---

## BOT.md definition contract

Use this to define one bot as a single `bots/<id>/BOT.md` file. YAML frontmatter holds the machine fields and the body holds the standing instructions. The parser returns a typed bot definition and answers every field defect with a named refusal instead of throwing. The checker, the runner and the installer import the same predicates, so a field rule exists once and a file the checker passes is one the runtime accepts.

### How it works

- The create mode writes the file from the shipped template or copies a recipe from `assets/recipes/` with `/bots:create --recipe` and hands the check to `/doctor:bots`.

#### Fields

- The frontmatter accepts `id`, `alias`, `trigger`, `routine`, `runtime`, `budget`, `enabled`, `memory`, `cursor`, `recovery`, `delivery`, `isolation`, `sandbox`, `secrets`, `secret_max_age`, `apps`, `skills`, `precheck`, `postcheck`, `stall_minutes`, `spec_folder`, `metered`, `locked_start`, `gateway`, `retry_timeout`, `live_steps`, `browser`, `catch_up`, `poll_catch_up`, `stuck_repeats`, `max_output_mib`, `spec_validate`, `deliver`, `base`, `delegate`, `executor`, `egress` and the document `version`.
- `alias` is an optional nickname with the id's characters, at most 32, that the checker holds unique in the checkout and distinct from every id.
- A bot id is label-safe: lowercase letters, digits and hyphens, starting with a letter or digit.
- The body must not be empty, because it is the prompt the executor receives.
- `apps` lists the connector servers a run may reach by name from the checkout's `.utcp_config.json`. Absent means none. A name the config does not hold is refused.
- `live_steps` is a boolean that defaults to true. False keeps the plain command line and records no steps.
- `memory` is a boolean that defaults to true. False keeps the shared memory file and the bot's own out of its prompt.
- `locked_start` is a boolean that defaults to true. False starts the bot's runs with the operator's own CLI config, servers and web search, recorded as `lockedStart: false` in the run's posture. Any other value is refused `locked_start-invalid`.
- `skills` names skill folders whose `SKILL.md` the prompt carries whole in list order. Absent means none, a name outside the bot id grammar is refused `skills-name-invalid` and a repeated name is refused `skills-duplicate`.
- Each body is at most 16384 bytes and the list at most 20480, or the run is refused.
- An entry may instead be a reference, `{ref: sk-code/sk-code-review}`, of one or two folder names that resolves only under `.skilled/skills/`. The child reads it by path, no cap applies and the approval pins its digest.
- A path outside that folder is refused `skills-ref-outside` and a malformed entry `skills-ref-invalid`. A symbolic link below `.skilled/skills/` refuses the run `skill-ref-escapes`.
- `poll_catch_up` opts a bot into the ClickUp poll's catch-up. It takes an object with `max_age_days` and `max_tasks`. `max_age_days` is a whole number of days from 1 to 365. `max_tasks` is a whole number from 1 to 5000.
- A pass keeps the newest status moves within those limits for that bot and skips the rest with one fixed reason each, so a very large backlog drains over several passes.
- The key belongs to a bot whose cron start beside its clickup event start polls the intake. On any other bot it is refused `poll_catch_up-needs-poll`. A missing, out of range or unknown value is refused `poll_catch_up-invalid`.
- Absent, the catch-up is off and a very large backlog is refused `intake-poll-backlog` as it always was.

#### Triggers and runtime

- A bot declares when it runs with a `trigger` or with a `routine`.
- A `trigger` has one of five kinds: `cron` with an expression, `queue` with a name, `git-hook`, `manual` or `event` with a `source`, its `events` and an optional `field`. Each kind accepts only its own keys.
- A `routine` replaces the trigger and says what the bot is for, when it starts, whether it acts or only tells and when it is done.
- Its six keys are `what`, `starts`, `does`, `until`, `until_check` and `continue`, the number of runs, from 1 to 10, queued in a row while the `until_check` still fails.
- `starts` holds one start, several cron starts or one cron start beside one event start, in the same five kinds.
- Several cron starts merge into the one job the installer writes. The first one is the trigger. The 15-minute floor is read over their merged slots.
- Two or more cron starts beside any other start are refused `routine-starts-multiple-cron`.
- A cron start beside an event start is the poll start. The event start stays the trigger and the cron start is when the ClickUp intake polls for a status move it missed, with `bots intake listen clickup --team <id>`. It never runs the bot by itself.
- `does` is `act` or `tell`, so a `delivery` key beside `tell` is refused `routine-tell-with-targets`.
- A shell metacharacter in `until` is refused `routine-until-shell-metacharacters`. `until_check` needs the `until` it measures.
- A file that carries both a routine and a trigger is refused `routine-trigger-conflict`.
- A cron start fires at most every 15 minutes, with or without a routine block.
- A top-level `cursor: true` on a cron bot hands each run `SKILLED_BOT_CURSOR`, the value of the last `[CURSOR] <value>` line its last completed run printed. A value other than true or false is refused `cursor-invalid`, with `cursor: true` on any trigger but cron refused `cursor-needs-cron`.
- The `runtime` block names a deep-loop executor kind and forwards its `model`, `reasoningEffort` and `serviceTier` keys to that executor.
- The budget uses the deep-loop vocabulary (`maxIterations`, `maxDurationMinutes` and `timeoutSeconds`). A bound check refuses an executor kind the deep-loop runtime does not know or a timeout outside its schema.
- An event start names `clickup` as its source. Any other source is refused `routine-event-source-unknown`.

#### Delivery, posture and precheck

- `delivery` is either `local-only`, which sends nothing, or an object holding a `targets` list with an optional separate `onFailure` list and an optional `escalateAfter`.
- `escalateAfter` is a whole number of minutes or hours from `1m` to `24h` that reaches a parked question's later chat targets one at a time. Any other value is refused `delivery.escalateAfter-invalid`. See [Messaging Channels](../../../skilled-bot-execution/references/messaging-channels.md#escalation-to-more-chats).
- Any other `delivery` key is refused `unknown-key`.
- The posture fields declare isolation (`worktree` or `shared`) and a sandbox class.
- `secrets` names one vault entry in lowercase letters, digits and hyphens with at most 64 characters. The operator stores it with `bots secret set <name>`, a run gives the value to its child as `SKILLED_BOT_SECRET_<NAME>` and records only the name.
- A name outside the grammar is refused `secret-name-invalid` and a name the vault does not hold refuses the run `secret-unknown`.
- A missing isolation falls back to the repository default. With no default either it is refused as `isolation-undeclared`.
- `precheck` names a command whose non-zero exit or `[SILENT]` output skips the run. `spec_folder` binds a spec folder before dispatch.
- Three refusals catch a setting that would run nothing. A runtime key other than `kind`, `model`, `reasoningEffort`, `serviceTier` and `delegate` is refused `unknown-key` as `runtime.<key>` with a did-you-mean hint.
- A `spec_folder` that is absolute or holds a `..` segment or a control character is refused `spec_folder-invalid`. The checker fails `spec-folder-missing` unless the folder sits under `specs/` and holds `spec.md`.
- The checker also fails a `git-hook` bot `trigger.git-hook-disabled` while `bots/config.json` leaves `gitHookTrigger` false.

#### Delivery windows

- `quietHours` takes `from` and `to` as `HH:MM` values and an optional IANA `timeZone`.
- The start minute is inside the window. The end minute is outside it.
- Equal endpoints and invalid clock values are refused `delivery.quietHours-invalid`. An unknown zone is refused `delivery.timeZone-invalid`.
- The host zone counts when `timeZone` is absent.
- `repeatWindow` takes a whole number of minutes or hours from `1m` to `24h`. Any other value is refused `delivery.repeatWindow-invalid`.
- Both keys are optional. Their absence leaves the parsed delivery shape unchanged.

#### Template

- `assets/bot-template.txt` carries every field with its default in comments.
- Its `<your-bot-id>` placeholder is rejected as written, so a copied template cannot pass the check until the author names the bot.
- A recipe under `assets/recipes/` is a definition with `{{name}}` tokens in place of its values.
- `/bots:create --recipe` copies it and fills each token. `scripts/recipe-instantiate.cjs --check` runs this checker on every recipe filled with its sample values.

### Limits

- An unknown key is refused.
- The document `version` is checked and dropped, because it describes the file and not the bot.
- `tell` sends nothing.
- `until` is prose and never reaches a shell.
- An event start renders no schedule, because the queue feeds it.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/definition.ts` | Code | Frontmatter parser, field predicates, isolation resolution and executor bound check |
| `.skilled/skills/system-skilled-bots/backend/lib/routine.ts` | Code | Routine block parser, trigger render and the `does` to delivery mapping |
| `.skilled/skills/system-skilled-bots/backend/lib/skills.ts` | Code | Skill list shape check, body load, byte caps and digest pins |
| `.skilled/skills/system-skilled-bots/assets/bot-template.txt` | Code | The authoring template with every field and its default |
| `.skilled/skills/system-skilled-bots/skilled-bot-creation/SKILL.md` | Document | Create mode contract: write from the template or a recipe, hand the check to `/doctor:bots` |
| `.skilled/commands/bots/create.md` | Document | The `/bots:create` command router |
| `.skilled/skills/system-skilled-bots/backend/tests/definition.vitest.ts` | Test | Worked shapes, rejected definitions and isolation resolution |
| `.skilled/skills/system-skilled-bots/skilled-bot-creation/references/bot-definition.md` | Document | Layout, template fields and the check command for authors |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/hub-routing/author-new-bot.md` | Playbook | Routes a create request to the create mode |
| `.skilled/skills/system-skilled-bots/skilled-bot-creation/manual-testing-playbook/bot-authoring/create-writes-bot-and-names-doctor.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/skilled-bot-creation/manual-testing-playbook/bot-authoring/author-and-check-bot.md` | Playbook | Scenario that names this feature |

### Related

- [Definition checker](#definition-checker) - the read-only audit built on these predicates
- [Repository config and identity](../../../references/feature-catalog/features--foundations.md#repository-config-and-identity) - repository defaults the definition falls back to

---

## Definition checker

Use this to audit a repository's `bots/` folder before anything installs a bot. A bad definition would otherwise fail only at its first unattended fire, when nobody is watching. The checker reads each definition with the runtime's own predicates and names every failed invariant. It restates no field rule, so it cannot pass a file the runtime would refuse.

### How it works

#### The run

- Run `node .skilled/skills/system-skilled-bots/scripts/bot-check.cjs <checkout-root> [--strict] [--bot <id>] [--json]`.
- It prints one `PASS|FAIL|WARN|INFO: <id>: <message>` line per finding.
- It exits 0 when every hard invariant passes, 1 on any failure and 2 when the target is missing or the audit cannot finish.
- Two advisory findings, `workflow.quarantined-events` and `workflow.seen-folder-large`, print as `WARN`. `--strict` turns them into `FAIL`.

#### What it loads

- The checker loads the runtime's definition parser, config reader, identity resolver, executor bounds, posture check, cron translator, routine floor, label grammar, worktree shared-path resolver, delivery channel list, apps resolver, skills loader, workflow file reader, `AGENTS.md` reader and secret detector.

#### Hard invariants

- Hard invariants include a missing id or trigger, an invalid trigger kind, a duplicate or reserved id, an empty body, an unknown executor kind, the `native` kind, a sandbox the executor kind cannot honor, a `maxIterations` that is not a positive integer, a timeout out of bounds, an unknown identity, undeclared or invalid isolation, unresolved worktree shared paths, an unknown delivery channel and an `apps` name the checkout's `.utcp_config.json` does not hold, reported as `apps-unknown-server`.
- A routine block is held to its own rules, so a trigger key beside a routine, a `tell` with a delivery key, an empty `starts` list, a second start that is neither one more cron start nor the one event start beside a single cron start, a cron start that is not first, an `until_check` with no `until` and an `until` that carries a shell metacharacter each fail under a `definition.routine-*` id.
- A cron trigger that fires more often than every 15 minutes fails as `routine-floor-15-minutes`, with or without a routine block.
- A `skills` list fails as `skills-unknown`, `skills-unreadable`, `skills-too-large` or `skills-over-budget` when a named body is missing, unreadable, over 16,384 bytes or takes the list over 20,480 bytes.
- A bot's `AGENTS.md` is read with the runner's own reader, so a file that is not a regular file or cannot be read fails `agents-md-unreadable`, one over 8,192 bytes fails `agents-md-too-large` and one holding a token literal fails `agents-md-secret`.
- A checkout with no `.utcp_config.json` prints an `INFO` line for that id instead of failing, because a checkout defect is not a definition defect.
- A `.utcp_config.json` that does not parse fails `apps-unknown-server`, because the runner refuses every run of a bot that declares `apps` until the config reads.
- A parse or config refusal reports as `definition.<reason>` or `config.<reason>`. A cron refusal reports under the translator's own id, so every refusal the runtime can return gets a name.
- Three checks catch a setting that would run nothing. A runtime key other than `kind`, `model`, `reasoningEffort`, `serviceTier` and `delegate` fails `definition.unknown-key` with a did-you-mean hint.
- A `git-hook` bot fails `trigger.git-hook-disabled` while `bots/config.json` leaves `gitHookTrigger` false.
- A `spec_folder` that is not a folder under `specs/` holding `spec.md`, link targets included, fails `spec-folder-missing`.
- A folder name that differs from the bot id fails as `folder-id-mismatch`, because the runner and the installer refuse that definition.

#### Workflow files

- Workflow files print under `workflow`, `workflow-steps` and the seven `workflow.*` hard ids. `bots workflow check` prints only those lines.
- For each workflow file that parses, the checker also prints one `workflow-chain` line. A file the drain can follow prints `PASS: workflow-chain: <file>: the drain follows <n> step(s) from <first step> under the step cap of 8, once an operator approves the file's sha256`.
- An `INFO: workflow-chain:` line replaces it in two cases: the first step needs another step, or the workflow holds more than 8 steps. `bots workflow check` prints these lines too.

### Limits

- The checker only reads. `/doctor:bots` runs it and reports each failed invariant.
- The create mode grants no Bash, so it hands the check to that command instead of running it.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/scripts/bot-check.cjs` | Code | The read-only checker, its invariant lists and exit codes |
| `.skilled/commands/doctor/bots.md` | Document | The `/doctor:bots` command that runs the checker |
| `.skilled/skills/system-skilled-bots/backend/lib/definition.ts` | Code | The definition predicates the checker imports |
| `.skilled/skills/system-skilled-bots/backend/lib/routine.ts` | Code | The routine parser and the 15-minute floor the checker applies |
| `.skilled/skills/system-skilled-bots/backend/lib/skills.ts` | Code | The skills loader and the per-skill and list byte caps |
| `.skilled/skills/system-skilled-bots/backend/lib/workflow.ts` | Code | The workflow file reader and the cross-file step check the checker runs |
| `.skilled/skills/system-skilled-bots/backend/lib/chain.ts` | Code | The chain planner the checker asks how many steps the drain follows |
| `.skilled/skills/system-skilled-bots/backend/tests/bot-check.vitest.ts` | Test | One defect fixture per hard invariant, the four clean fixtures and a folder that differs from its id |
| `.skilled/skills/system-skilled-bots/backend/tests/workflow.vitest.ts` | Test | The workflow file shape, the step check and the `bots workflow check` verb |
| `.skilled/skills/system-skilled-bots/scripts/fixtures/clean` | Fixture | A repository whose bots pass every invariant |
| `.skilled/skills/system-skilled-bots/scripts/fixtures/routine-clean` | Fixture | A clean repository with two routine bots and one plain bot, the base each routine defect copies |
| `.skilled/skills/system-skilled-bots/scripts/fixtures/skills-clean` | Fixture | A clean repository with one `skills` line naming a real skill, the clean case the skills test runs |
| `.skilled/skills/system-skilled-bots/scripts/fixtures/workflow-clean` | Fixture | A clean repository with two bots and one workflow file, the base each workflow defect copies |
| `.skilled/skills/system-skilled-bots/scripts/fixtures/isolation-undeclared` | Fixture | A defect fixture for the undeclared isolation invariant |
| `.skilled/skills/system-skilled-bots/skilled-bot-creation/manual-testing-playbook/bot-authoring/checker-reports-defects.md` | Playbook | BOT-010 Definition checker fails each defect by name |

### Related

- [BOT.md definition contract](#botmd-definition-contract) - the field rules the checker applies
- [Cron translation](../../../skilled-bot-scheduling/references/feature-catalog/features--schedules.md#cron-translation) - the translator whose refusal ids the checker reports

---

## Recipe gallery

Use this to create a bot from a ready-made recipe with `/bots:create --recipe` instead of an empty template. A recipe is a bot definition with `{{name}}` tokens in place of its values. The route copies it when the bot is made, so no `BOT.md` points back at the recipe and a later change to a recipe never reaches a bot already made from it. A broken recipe would only fail in an operator's repository, so a gate fills every recipe and checks the result.

**Example:** `node scripts/recipe-instantiate.cjs --check`

### How it works

#### The recipes

Each folder under `assets/recipes/` holds a `bot.txt` and a `recipe.json`. The eleven general recipes are:

- `nightly-report` is a cron report.
- `commit-reviewer` is a cron review of new commits that reads a vault token.
- `ci-queue-worker` is a queue bot that CI feeds.
- `review-then-fix` is a manual bot that asks before it fixes.
- `artifact-hand-off` is a queue bot gated by a precheck on a file an earlier step writes.
- `clickup-code-review` is an event bot that the ClickUp intake feeds.
- `deep-loop-sweep` is a cron bot that starts a fresh deep research or deep review run on a bound spec folder at every fire, with a required topic or target and a small iteration cap.
- `scheduled-deep-review` is a cron bot that runs one bounded `/deep:review` loop inside the 3,600 s executor ceiling.
- `watch-check` is a cron bot gated by one numeric watch rule that starts in record-only mode.
- `forgotten-promises` is a cron bot that reads the `.txt` and `.md` threads of one folder with its subfolders and lists each open promise or buried request with its exact sentence. Its precheck stays silent when no thread file is newer than the report. Its three invented threads live under `backend/tests/fixtures/forgotten-promises/`.
- `meeting-tickets` is a cron bot that reads the plain text meeting notes of one folder and proposes one ClickUp ticket per action they assign, each with its exact source sentence. Each proposal waits as a `ticket-proposal` review item that the operator answers with confirm or reject.

The software factory has its own queue bots: `factory-ticket`, `factory-review`, `factory-upkeep`, `factory-fix`, `factory-parity` and `factory-standards`. `clickup-code-review`, `review-then-fix`, `scheduled-deep-review`, `factory-fix`, `factory-parity` and `factory-review` declare `isolation: worktree`. The others share the checkout they run in, so the shared factory bots belong in a factory clone only.

#### Recipe format

- `bot.txt` is plain text because its tokens are not valid YAML until they are filled.
- Its second line is an origin comment that names the recipe and its version.
- `recipe.json` holds exactly `name`, `version`, `summary`, `parameters`, `defaults`, `samples` and `commands`.
- Each parameter holds `name`, `prompt` and `required`. The first parameter is always a required `bot_id`.

#### Creating a bot

- `/bots:create <bot-id> --recipe <name>` copies `bot.txt` to `bots/<bot-id>/BOT.md` and fills each token.
- `:confirm` asks for each unnamed parameter with its prompt.
- `:auto` takes the value the request names or else the default and stops when a required parameter has no value.
- The route stops when the bot already exists or a value holds a line break, a double brace or a character outside letters, digits, space and `. _ / * , @ + -`.
- `--recipes-dir <path>` reads the recipe from a private folder.
- A skill that the recipe names and this copy does not hold is left out of the new file. The result names it.

#### The private recipe folder

- `--recipes-dir <path>` beside `--recipe <name>` reads the recipe from a private folder instead of the gallery.
- The route reads `<path>/<name>/bot.txt` and `recipe.json` from that folder and applies the same checks as a gallery recipe.
- A relative path starts at the current working directory.
- The route stops with STATUS=FAIL, naming the path, when the folder is missing or when the recipe folder is a link.
- The script takes the same flag for a fill and for the gate, so a private folder gets the same gate as the gallery: `node scripts/recipe-instantiate.cjs --check --recipes-dir <path>`.

#### The script

- `node scripts/recipe-instantiate.cjs <recipe> <checkout-root> [--param <name>=<value>]... [--samples] [--recipes-dir <path>]` makes the same kind of copy without the command.
- It refuses an invalid bot id, an existing bot, an unsafe value, a recipe folder or recipe file that is a link and a `bots` path that passes through a symbolic link.
- It leaves out a referenced skill whose whole skill the tree does not ship and prints an `INFO:` line for it.
- It then runs the definition checker on the new bot. A passing bot gets one `COMMAND:` line per operator command.
- A failing bot stays on disk with advice on how to fix or remove it and the exit is 1. A refusal exits 2.
- First-run setup loads the same module.

#### The gate

- `node scripts/recipe-instantiate.cjs --check` validates each recipe's files and keys, its tokens, its origin line and the start of each command.
- A command starts with `bots ` or with the factory program.
- The gate fills the recipe with its samples in a temp checkout, makes the sample spec folder when the recipe names one and runs the definition checker.
- It prints `PASS: <recipe>` or `FAIL: <recipe>: <reason>: <detail>`.
- It exits 1 when a recipe fails and 2 when it finds no recipe.

### Limits

- The route runs no shell command. It prints the recipe's operator commands, runs none of them and leaves the definition check to `/doctor:bots`.
- `meeting-tickets` never calls ClickUp itself.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/assets/recipes/README.md` | Document | The recipe list, the recipe format and the gate |
| `.skilled/skills/system-skilled-bots/scripts/recipe-instantiate.cjs` | Code | Fills one recipe for a new bot and runs the gate |
| `.skilled/commands/bots/create.md` | Document | The `/bots:create` router with `--recipe` and `--recipes-dir` |
| `.skilled/commands/bots/assets/bots-create-auto.yaml` | Config | The autonomous recipe copy steps |
| `.skilled/commands/bots/assets/bots-create-confirm.yaml` | Config | The recipe copy steps with prompts and one checkpoint |
| `.skilled/commands/bots/assets/bots-create-presentation.txt` | Code | The parameter prompt and the operator command block |
| `.skilled/skills/system-skilled-bots/backend/tests/recipe-gate.vitest.ts` | Test | The gate over the general recipes, the fill refusals and broken recipe copies |
| `.skilled/skills/system-skilled-bots/backend/tests/recipe-smoke.vitest.ts` | Test | Each recipe on disk filled and run once through the stub executor with the network denied |
| `.skilled/skills/system-skilled-bots/backend/tests/factory-recipes.vitest.ts` | Test | The posture, gate result and approve command of each factory recipe |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/factory/factory-recipes-pass-the-gate.md` | Playbook | BOT-207 every factory recipe passes the gate |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/factory/private-recipe-folder.md` | Playbook | BOT-206 a bot made from a recipe in a private folder |
| `.skilled/skills/system-skilled-bots/skilled-bot-creation/manual-testing-playbook/bot-authoring/forgotten-promises-recipe.md` | Playbook | Scenario that names this feature |

### Related

- [BOT.md definition contract](#botmd-definition-contract) - the fields every recipe fills
- [Definition checker](#definition-checker) - the checker the gate runs on each filled recipe

---

## Acceptance stub

Use this to state what one run of a bot should produce. The stub is the author's own words about a good run. It sits at `bots/<id>/acceptance.json`, an optional file next to the `BOT.md`. Only `bots run <id> --acceptance` turns it into a run. That happens only when an operator names that verb. The checker reads the same file and says whether it reads, so a broken stub fails before anyone asks for a run.

### How it works

#### The shape

- The file is one JSON object with at most two keys, `prompt` and `expect`. Any other key is refused.
- `expect` is required. It holds `outcome` and an optional `answerContains`.
- `outcome` is one of `completed`, `awaiting-decision` or `refused`, the ways a run can end that mean something to an author.
- `answerContains` is a list of strings the answer must hold.
- Only a `completed` run hands the judge an answer, so any other outcome with a non-empty list is refused with the cause `expect.answerContains needs expect.outcome completed`.
- `prompt` is optional. It is a string of at most 4,096 bytes. A run it is given carries the bot body followed by that text.

#### The checker

- The checker reads every stub it finds with the runtime's own reader.
- A stub that reads prints `PASS: acceptance: bots/<id>/acceptance.json states what one run of <id> should produce`.
- A stub that does not read fails as `FAIL: acceptance-invalid: bots/<id>/acceptance.json: <cause>`.
- The checker runs nothing, so this check costs no run.

#### The on-request run

- `bots run <id> --acceptance` is the one path that turns a stub into a run.
- It prints one `COST:` line naming the bot's executor kind and its billing basis, then stops with `REFUSED: acceptance-needs-yes` until `--yes` is added, so a run that could bill never starts by accident.
- With `--yes` it runs the bot once as a hand-typed run and prints `ACCEPTANCE: PASS <id>` with exit 0, or `ACCEPTANCE: FAIL <id>: <cause>` with exit 1, naming what it expected and what it saw.
- A stub that does not read is refused before any cost line.

### Limits

- A missing file reads `acceptance-missing`.
- A file that is not JSON, not an object, or holding an unknown key reads `acceptance-invalid` with the cause. So do a missing `expect`, an outcome outside the three, an `answerContains` that is not a list of strings and a prompt past the ceiling.
- Each refusal names the first thing that did not read. None of them starts a child.
- Reading the stub starts nothing. No schedule, drained request, chain or checker run reaches a stub.
- The create mode may write the stub. It runs nothing because it grants no Bash.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/acceptance.ts` | Code | The stub reader, the outcome list, the prompt ceiling and the judge |
| `.skilled/bin/bots.cjs` | Code | The `run --acceptance` verb, its COST line, its `--yes` gate and its verdict lines |
| `.skilled/skills/system-skilled-bots/scripts/bot-check.cjs` | Code | Reads each stub and prints `acceptance` or `acceptance-invalid` |
| `.skilled/skills/system-skilled-bots/skilled-bot-creation/references/bot-definition.md` | Document | The stub contract, which lets the create mode write the stub and never run it |
| `.skilled/skills/system-skilled-bots/backend/tests/acceptance.vitest.ts` | Test | Every stub shape the reader refuses and every verdict the judge reaches |
| `.skilled/skills/system-skilled-bots/backend/tests/bot-check.vitest.ts` | Test | The checker's `acceptance` pass line and its `acceptance-invalid` failure |
| `.skilled/skills/system-skilled-bots/scripts/fixtures/acceptance-invalid` | Fixture | A defect fixture for the stub refusal |
| `.skilled/skills/system-skilled-bots/skilled-bot-creation/manual-testing-playbook/bot-authoring/acceptance-bad-outcome-refused.md` | Playbook | BOT-260 An acceptance.json with a bad outcome is refused |

### Related

- [BOT.md definition contract](#botmd-definition-contract) - the BOT.md the stub sits beside
- [Definition checker](#definition-checker) - the read-only audit that reads the stub

---

## Workflow file

Use this to run several bots in order as one chain. A workflow names the bots and the order they run in. The checker reads the file with the runtime's own reader. The drain follows it only after an operator approves its exact bytes.

### How it works

#### The file

- The file is `bots/<workflow-id>.workflow.yaml`, directly in `bots/` next to the bot folders. The id is the file name without the suffix, in lowercase.
- A `.workflow.yml` name is listed too, so it is refused by name rather than skipped.
- A link or any file that is not a regular file is refused `file-invalid`.
- The keys are `what` (the purpose in prose), an optional `start` (one event start) and `steps` (a non-empty list).
- The checker prints each refusal under `workflow.<reason>`.

#### The steps

- Each step carries `id`, the `bot` it names, the `precheck` that bot's `BOT.md` declares and `needs`, the ids of the steps it waits for.
- Ids and bot names follow the bot id grammar.
- The precheck is written exactly as the bot declares it and left out when the bot declares none.
- A step id used twice is refused `duplicate-id`. A `needs` entry no step declares is refused `needs-unknown`.
- A loop in `needs` is refused `needs-cycle`. The refusal names the loop, such as `one -> two -> one`.
- An event start with an unknown source is refused `event-source-unknown`. Any other defect reads `file-invalid` with the key that did not read.

#### The checker

- The checker reads every workflow file after every bot, so a step sees each parsed bot.
- It prints `PASS: workflow: <file> parses as <id> with <n> step(s)`, then checks each step against the bots.
- A step naming no parsed bot fails `workflow.step-bot-unknown`. A precheck that differs from the bot's own fails `workflow.step-precheck-mismatch`.
- When every step matches it prints `PASS: workflow-steps`. It then prints one `workflow-chain` line.
- A file the drain can follow prints `PASS` with the number of steps the drain follows from the first step under the step cap of 8, once an operator approves the file's sha256.
- An `INFO` line replaces it when the first step needs another step, or when the file holds more than 8 steps.
- `bots workflow check` runs the same checker read-only and prints only these lines.

#### The chain

- A chain run starts only when the drain completes a queued run of the first step's bot, such as one from `bots enqueue`, a commit or an intake event.
- Once an operator approves the file with `bots workflow approve <workflow-id>`, which stores the file's sha256 under the state root, the drain queues each later step after every step it needs has completed.
- One chain run starts at most 8 steps and each step at most once.
- An edit to the file stops the chain until it is approved again.

### Limits

- Writing the file starts nothing.
- A `bots run` or a scheduled fire of the first step's bot starts no chain.
- No bot run can approve a workflow file.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/workflow.ts` | Code | The workflow file reader, the shape refusals and the cross-file step check |
| `.skilled/skills/system-skilled-bots/backend/lib/chain.ts` | Code | The chain planner, the step cap of 8 and the approval the drain follows |
| `.skilled/skills/system-skilled-bots/backend/lib/installer.ts` | Code | `approveWorkflow` stores the file's sha256 under the state root |
| `.skilled/skills/system-skilled-bots/scripts/bot-check.cjs` | Code | Prints the `workflow`, `workflow-steps` and `workflow-chain` lines |
| `.skilled/bin/bots.cjs` | Code | The `workflow check` and `workflow approve` verbs and the bot child refusal |
| `.skilled/skills/system-skilled-bots/backend/tests/workflow.vitest.ts` | Test | The file shape, the needs refusals and the `workflow check` verb |
| `.skilled/skills/system-skilled-bots/backend/tests/chain.vitest.ts` | Test | The drain following an approved chain under the step cap |
| `.skilled/skills/system-skilled-bots/backend/tests/bot-check.vitest.ts` | Test | One defect fixture per `workflow.*` invariant |
| `.skilled/skills/system-skilled-bots/scripts/fixtures/workflow-clean` | Fixture | A clean repository with two bots and one workflow file |
| `.skilled/skills/system-skilled-bots/scripts/fixtures/workflow-needs-cycle` | Fixture | A defect fixture for the cycle refusal |
| `.skilled/skills/system-skilled-bots/skilled-bot-creation/manual-testing-playbook/bot-authoring/workflow-file-check.md` | Playbook | BOT-261 A workflow file passes and a cycle is refused |

### Related

- [Definition checker](#definition-checker) - the read-only audit that prints the workflow lines
- [BOT.md definition contract](#botmd-definition-contract) - the BOT.md each step names
