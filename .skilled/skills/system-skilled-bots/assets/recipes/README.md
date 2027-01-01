---
title: Bot recipe gallery
description: BOT.md recipes, the software factory's included, each copied into a new bot by /bots:create --recipe and kept valid by a gate.
trigger_phrases:
  - "recipe gallery"
  - "bot recipes"
  - "bots create --recipe"
  - "scheduled deep review recipe"
importance_tier: normal
contextType: general
version: 1.0.18.0
---

# Bot recipe gallery

Start here when a ready-made bot may already do the job.

## 1. OVERVIEW

### Purpose

A recipe is one folder under this one holding exactly two files: `bot.txt`, a complete bot definition, and `recipe.json`, the parameters that fill it. The definition is kept as plain text, not markdown, because its `{{token}}` placeholders are not valid YAML until they are filled. The filled copy is installed as `BOT.md`. Every recipe here is a plain bot definition that starts on the same runner as a hand-written bot. The recipes whose name starts with `factory-` are the bots of the software factory. They take their work from the job file that the factory writes, so they do nothing useful without it. A copy of the bots that comes without the factory does not hold them.

### Usage

Pick a recipe in section 2 and create the bot with the command in section 4. A recipe is copied when a bot is created. The copy replaces every `{{token}}` with its value, so no `BOT.md` in a repository points back at a recipe, and a later change to a recipe never reaches a bot already made from it.

---

## 2. THE RECIPES

| Recipe | Starts | What it does | Operator commands |
|---|---|---|---|
| `artifact-hand-off` | queue `hand-off` | Reads the file an earlier step wrote and writes a short update from it, one line per item. | `bots run <bot-id>`, `bots enqueue <bot-id> --source hand-off --key "$(date +%F)"`, `bots drain` |
| `ci-queue-worker` | queue `ci` | Appends one triage paragraph per failed build event to `triage/notes.md`. | `bots run <bot-id>`, `bots enqueue <bot-id> --source ci --event-id <event-id> --prompt "<what failed>"`, `bots schedule install drain` |
| `clickup-code-review` | event `clickup` `taskStatusUpdated` | Reviews a ClickUp task once its status moves to the review status you name and writes one review. | `bots secret set clickup-webhook`, `bots enable <bot-id>`, `bots schedule install intake:clickup`, `bots schedule install drain` |
| `commit-reviewer` | cron `0 * * * *` | Writes one review file per new commit on a branch. | `bots secret set github-token`, `bots schedule install <bot-id>`, `bots enable <bot-id>` |
| `deep-loop-sweep` | cron `0 3 * * *` | Starts a fresh deep research or deep review run on a bound spec folder at every fire, with the iteration cap kept small so one fire never holds the next one. | `bots schedule install <bot-id>`, `bots enable <bot-id>`, `bots run <bot-id>` |
| `forgotten-promises` | cron `0 8 * * *` | Reads the `.txt` and `.md` threads of one folder and writes one row per open promise or buried request, with its exact sentence. | `bots run <bot-id>`, `bots schedule install <bot-id>`, `bots enable <bot-id>`, `bots status` |
| `meeting-tickets` | cron `*/15 * * * *` | Reads the meeting notes of one folder and proposes one ClickUp ticket per action they assign, with the exact sentence. It never posts anything itself. | `bots secret set clickup-api`, `bots tickets folder <bot-id> <folder> --list <list-id>`, `bots schedule install <bot-id>`, `bots enable <bot-id>`, `bots status` |
| `nightly-report` | cron `0 2 * * *` | Writes a nightly report of merged commits, open pull requests and failing checks. | `bots schedule install <bot-id>`, `bots enable <bot-id>`, `bots status` |
| `review-then-fix` | manual | Reviews a folder, asks before it fixes anything and applies the fixes after your answer. | `bots run <bot-id>`, `bots inbox`, `bots answer <item-id> yes --scope once`, `bots drain` |
| `scheduled-deep-review` | cron `0 3 * * *` | Runs one `/deep:review` loop on a folder into the spec folder you name, capped at a few iterations so it ends inside the 3,600 s executor ceiling. | `bots schedule install <bot-id>`, `bots enable <bot-id>`, `bots status` |
| `watch-check` | cron `*/15 * * * *` | Checks one numeric rule before a run. It starts in record-only mode. | `bots schedule install <bot-id>`, `bots enable <bot-id>`, `bots status` |
| `factory-fix` | queue `factory` | Repairs one open pull request that has a failed check or a blocking review finding, in a tree of its own. | `node .skilled/skills/system-skilled-bots/scripts/factory.cjs approve <bot-id> --repo <clone>` |
| `factory-parity` | queue `factory` | Edits code in a tree of its own until it matches its design, from differences another program measured. | `node .skilled/skills/system-skilled-bots/scripts/factory.cjs approve <bot-id> --repo <clone>` |
| `factory-review` | queue `factory` | Reads one pull request at its head with read-only tools and reports findings for another program to post. | `node .skilled/skills/system-skilled-bots/scripts/factory.cjs approve <bot-id> --repo <clone>` |
| `factory-standards` | queue `factory` | Compares one file of coding rules with the code it governs. It may fix code and never edits a rule. | `node .skilled/skills/system-skilled-bots/scripts/factory.cjs approve <bot-id> --repo <clone>` |
| `factory-ticket` | queue `factory` | Plans one ticket, waits for a person's approval and then builds it. | `node .skilled/skills/system-skilled-bots/scripts/factory.cjs approve <bot-id> --repo <clone>` |
| `factory-upkeep` | queue `factory` | Makes one small upkeep change with evidence, or none. | `node .skilled/skills/system-skilled-bots/scripts/factory.cjs approve <bot-id> --repo <clone>` |

A factory bot is approved with `factory.cjs approve` and the path of the factory clone, not with the `bots` commands of the other recipes. `bots setup factory` writes the ticket, review, fix and upkeep bots and asks for the approvals. `bots setup factory <bot-id>` adds one more bot, such as a parity or a standards bot.

`factory-ticket`, `factory-upkeep` and `factory-standards` declare `isolation: shared`, so they edit the checkout they run in. Run them only in a factory clone that nobody else works in, never in your own checkout.

A design check starts when a ClickUp task with the tag of `parity` arrives in its status, or through `factory.cjs parity <task id>`. A check of the coding rules files a GitHub issue for a rule that is stale or unclear. In a repository that owns its `sk-code` rules and set `ruleChanges`, a person approves a proposed change by setting the trigger label of the GitHub tracker on the issue. Closing the issue says no. `factory-standards` has no network, so it compares a rule only with this repository and never with practice outside the repository.

Each cron expression is that recipe's default. A create run that supplies its own `schedule` value replaces it.

`watch-check` starts with `record: true`. Save the rule block from the filled `BOT.md` as `bots/<bot-id>/watch.json` before the first run. Every check stays silent while `record` is true. Read a few recorded samples, then set `record` to false when the thresholds are right. Its default schedule is 15 minutes, which is the shortest schedule the runner allows.

`meeting-tickets` needs two setup steps before its first run. Store the ClickUp token with `bots secret set clickup-api`. Save the notes folder and the list id with `bots tickets folder <bot-id> <folder> --list <list-id>`. The notes are plain text files in one folder. The bot only proposes a ticket. It never calls ClickUp. After a completed run, answer each proposal with `bots answer <item-id> confirm` or `bots answer <item-id> reject`. A confirm posts the task from your own process. Read the proposals any time with `bots tickets list <bot-id>`. When a post ends uncertain, settle it with `bots tickets resolve <bot-id> <proposal-id> --created <task-id>` or `--not-created`.

`clickup-code-review`, `review-then-fix`, `scheduled-deep-review`, `factory-fix`, `factory-parity` and `factory-review` declare `isolation: worktree`, and the others declare `isolation: shared`. `clickup-code-review` acts on ClickUp text it does not control, `review-then-fix` edits code and `scheduled-deep-review` writes a whole review packet, so each runs in a numbered worktree of its own instead of your checkout. `factory-fix`, `factory-parity` and `factory-review` run in a tree made at the commit the factory names in the request. What such a run writes stays in that tree, and the run record names the tree's path and branch when the run keeps it.

`scheduled-deep-review` requires `spec_folder`, a folder under `specs/` that already holds `spec.md`, because `/deep:review` keeps its state under `<spec_folder>/review/`. The copy refuses `parameter-missing` without one, the bot binds it as its `spec_folder` and the body passes it as `--spec-folder`. The body also passes `--executor=cli-codex`: the bot is already the codex executor, so the workflow runs each iteration in that same process rather than starting a codex inside a codex run, which its recursion guard refuses. The recipe supports `cli-codex` only: the checker refuses a bot whose body passes `--executor=<kind>` to a deep-loop command while its `runtime.kind` is another kind, as `executor-runtime-mismatch`. The gate makes the sample's spec folder in its temp checkout.

A `scheduled-deep-review` run is one executor call, and deep-loop caps one executor call at 3,600 s. The loop, its synthesis and its report all have to finish inside that hour, so keep `max_iterations` small. Whether a full loop fits in one bot run has not been measured yet: one manual run of the bot settles it.

The [user guide](../../USER-GUIDE.md) says what `forgotten-promises` reads and writes, when its precheck stays silent and how to keep the threads and the report out of git.

---

## 3. RECIPE FORMAT

`recipe.json` is a JSON object with exactly seven keys, in this order: `name`, `version`, `summary`, `parameters`, `defaults`, `samples` and `commands`. `name` is the folder name and `version` is `1.0.0.0`. `summary` is one sentence.

`parameters` is an array of objects with exactly the keys `name`, `prompt` and `required`. The first parameter is always `bot_id`, because every recipe names the bot it creates. One entry looks like this:

```json
{"name": "branch", "prompt": "The branch whose new commits it reviews", "required": false}
```

`defaults` holds one string value for each parameter whose `required` is false, and no other key. `samples` holds one string value for every parameter, and it is what the gate fills. `commands` is the array of operator commands the create route prints at the end, and the route never runs one of them.

`bot.txt` is a complete bot definition whose values may hold parameter tokens written `{{parameter_name}}`. The first line inside its frontmatter, directly under the opening `---`, is the origin comment:

```text
# Origin: recipe <recipe-name> 1.0.0.0 from the system-skilled-bots recipe gallery. This file is a copy made when the bot was created, so a later change to the recipe never reaches it.
```

Every `{{token}}` in `bot.txt` or in `commands` names a declared parameter, and every declared parameter appears in one of the two at least once. A placeholder the operator fills by hand in a printed command is written in angle brackets, such as `<item-id>`, never in double braces. `recipe.json` is written with two-space indentation and a final newline.

---

## 4. CREATE A BOT FROM A RECIPE

```text
/bots:create <bot-id> --recipe <name>
```

The route copies the recipe's `bot.txt` to `bots/<bot-id>/BOT.md` and fills each parameter. `:confirm` asks with the parameter's prompt. `:auto` uses the value the request names or else the parameter's default when it has one, stopping when a required parameter has no value. The copy keeps the origin comment, so the new file still says which recipe it came from. A skill that the recipe names and this copy does not hold is left out, and the result names it. The route ends by printing the recipe's operator commands and runs none of them.

A script can make the same copy without the command:

```bash
node .skilled/skills/system-skilled-bots/scripts/recipe-instantiate.cjs commit-reviewer . --param bot_id=review-bot
```

It prints one `WROTE:` line for the file it wrote, then one `INFO:` line for each skill that the recipe names and this copy does not ship, because the bot is written without it. Then come the lines of `bot-check.cjs --bot <id>` on that file and one `COMMAND:` line for each operator command once that check passes. When the check fails, it prints `INFO: kept: <path>` with how to fix the file or remove it, prints no commands and exits 1. It refuses a bot that already exists. It also refuses a value that holds anything but letters, digits, space and `. _ / * , @ + -`, and a `bots` path that passes through a symbolic link. `/doctor:bots` then checks the new file.

---

## 5. THE GATE

```bash
node .skilled/skills/system-skilled-bots/scripts/recipe-instantiate.cjs --check
```

The gate fills every recipe with its `samples` in a temp checkout and runs the definition checker on each copy. It prints `PASS: <recipe>` for a recipe that passes and `FAIL: <recipe>: <reason>` for one that does not. A recipe with an unknown frontmatter key fails, and the line names the recipe. The test `backend/tests/recipe-gate.vitest.ts` runs the gate in the runtime suite.

---

## 6. ADD A RECIPE

1. Make the folder `assets/recipes/<recipe-name>/`.
2. Write `bot.txt` with the origin comment as its first frontmatter line and a `{{name}}` token for each parameter.
3. Write `recipe.json` with the seven keys, the parameters, the defaults, the samples and the operator commands.
4. Run the gate and fix what it names.

---

## 7. RELATED RESOURCES

- [Bot template](../bot-template.txt): the blank definition a hand-written bot starts from.
- [Bot definition reference](../../skilled-bot-creation/references/bot-definition.md): every field a `BOT.md` may carry and what the runtime does with it.
- [Scripts README](../../scripts/README.md): the definition checker the gate runs on each filled recipe.
- [Feature catalog](../../references/feature-catalog/feature-catalog.md): where the recipe gallery sits among the skill's features.
