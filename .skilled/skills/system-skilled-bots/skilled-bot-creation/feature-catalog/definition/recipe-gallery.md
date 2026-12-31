---
title: "Recipe gallery"
description: "Ships BOT.md recipes that /bots:create copies into a new bot with --recipe."
trigger_phrases:
  - "Recipe gallery"
  - "bot recipes"
  - "bots create --recipe"
  - "recipe-instantiate.cjs"
version: 1.0.7.0
---

# Recipe gallery (/bots:create --recipe)

## 1. OVERVIEW

Ships BOT.md recipes that /bots:create copies into a new bot with --recipe.

A recipe is a ready bot definition with `{{name}}` tokens in place of its values. It is copied when a bot is created, so no `BOT.md` points back at it and a later change to a recipe never reaches a bot already made from it. A broken recipe would only fail in an operator's repository, so a gate fills every recipe and checks the result.

---

## 2. HOW IT WORKS

### The recipes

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
- `forgotten-promises` is a cron bot that reads the `.txt` and `.md` threads of one folder with its subfolders and lists each open promise or buried request with its exact sentence. Its precheck stays silent when no thread file is newer than the report, and its three invented threads live under `backend/tests/fixtures/forgotten-promises/`.
- `meeting-tickets` is a cron bot that reads the plain text meeting notes of one folder and proposes one ClickUp ticket per action they assign, each with its exact source sentence. It never calls ClickUp itself. Each proposal waits as a `ticket-proposal` review item that the operator answers with confirm or reject.

The software factory has its own queue bots: `factory-ticket`, `factory-review`, `factory-upkeep`, `factory-fix`, `factory-parity` and `factory-standards`. `clickup-code-review`, `review-then-fix`, `scheduled-deep-review`, `factory-fix`, `factory-parity` and `factory-review` declare `isolation: worktree`. The others share the checkout they run in, so the shared factory bots belong in a factory clone only.

### Recipe format

`bot.txt` is plain text because its tokens are not valid YAML until they are filled. Its second line is an origin comment that names the recipe and its version. `recipe.json` holds exactly `name`, `version`, `summary`, `parameters`, `defaults`, `samples` and `commands`. Each parameter holds `name`, `prompt` and `required`. The first parameter is always a required `bot_id`.

### Creating a bot

`/bots:create <bot-id> --recipe <name>` copies `bot.txt` to `bots/<bot-id>/BOT.md` and fills each token. `:confirm` asks for each unnamed parameter with its prompt. `:auto` takes the value the request names or else the default and stops when a required parameter has no value. The route stops when the bot already exists or a value holds a line break, a double brace or a character outside letters, digits, space and `. _ / * , @ + -`. `--recipes-dir <path>` reads the recipe from a private folder. A skill that the recipe names and this copy does not hold is left out of the new file, and the result names it. The route runs no shell command. It prints the recipe's operator commands, runs none of them and leaves the definition check to `/doctor:bots`.

### The private recipe folder

`--recipes-dir <path>` beside `--recipe <name>` reads the recipe from a private folder instead of the gallery. The route reads `<path>/<name>/bot.txt` and `recipe.json` from that folder and applies the same checks as a gallery recipe. A relative path starts at the current working directory. The route stops with STATUS=FAIL, naming the path, when the folder is missing or when the recipe folder is a link. The script takes the same flag for a fill and for the gate, so a private folder gets the same gate as the gallery: `node scripts/recipe-instantiate.cjs --check --recipes-dir <path>`.

### The script

`node scripts/recipe-instantiate.cjs <recipe> <checkout-root> [--param <name>=<value>]... [--samples] [--recipes-dir <path>]` makes the same kind of copy without the command. It refuses an invalid bot id, an existing bot, an unsafe value, a recipe folder or recipe file that is a link and a `bots` path that passes through a symbolic link. It leaves out a referenced skill whose whole skill the tree does not ship and prints an `INFO:` line for it. It then runs the definition checker on the new bot. A passing bot gets one `COMMAND:` line per operator command. A failing bot stays on disk with advice on how to fix or remove it and the exit is 1. A refusal exits 2. First-run setup loads the same module.

### The gate

`node scripts/recipe-instantiate.cjs --check` validates each recipe's files and keys, its tokens, its origin line and the start of each command. A command starts with `bots ` or with the factory program. The gate fills the recipe with its samples in a temp checkout, makes the sample spec folder when the recipe names one and runs the definition checker. It prints `PASS: <recipe>` or `FAIL: <recipe>: <reason>: <detail>`. It exits 1 when a recipe fails and 2 when it finds no recipe.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/assets/recipes/README.md` | Shared | The recipe list, the recipe format and the gate |
| `.skilled/skills/system-skilled-bots/scripts/recipe-instantiate.cjs` | Script | Fills one recipe for a new bot and runs the gate |
| `.skilled/commands/bots/create.md` | Handler | The `/bots:create` router with `--recipe` and `--recipes-dir` |
| `.skilled/commands/bots/assets/bots-create-auto.yaml` | Handler | The autonomous recipe copy steps |
| `.skilled/commands/bots/assets/bots-create-confirm.yaml` | Handler | The recipe copy steps with prompts and one checkpoint |
| `.skilled/commands/bots/assets/bots-create-presentation.txt` | Handler | The parameter prompt and the operator command block |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/tests/recipe-gate.vitest.ts` | Vitest | The gate over the general recipes, the fill refusals and broken recipe copies |
| `.skilled/skills/system-skilled-bots/backend/tests/recipe-smoke.vitest.ts` | Vitest | Each recipe on disk filled and run once through the stub executor with the network denied |
| `.skilled/skills/system-skilled-bots/backend/tests/factory-recipes.vitest.ts` | Vitest | The posture, gate result and approve command of each factory recipe |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/factory/factory-recipes-pass-the-gate.md` | Manual playbook | BOT-207 every factory recipe passes the gate |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/factory/private-recipe-folder.md` | Manual playbook | BOT-206 a bot made from a recipe in a private folder |

---

## 4. SOURCE METADATA

- Group: Definition
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `definition/recipe-gallery.md`

Related references:
- [bot-definition-contract.md](bot-definition-contract.md) - the fields every recipe fills
- [definition-checker.md](definition-checker.md) - the checker the gate runs on each filled recipe
