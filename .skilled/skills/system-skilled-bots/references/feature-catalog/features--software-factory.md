---
title: "system-skilled-bots: Software factory"
description: "Takes tickets and pull requests of one GitHub repository, runs one bot at a time in a factory clone and publishes what a second program has checked as a pull request."
version: 1.0.9.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "software factory"
  - "bots setup factory"
  - "factory cycle"
  - "factory publisher"
  - "design parity check"
---

# system-skilled-bots: Software factory

[All features](feature-catalog.md) · [Software factory](#software-factory)

---

## Software factory

Use this when you want the bots of one GitHub repository to work through its tickets and pull requests. One bot runs at a time inside a factory clone, and a second program checks the result before it becomes a pull request.

**Example:** `factory.cjs cycle`

### How it works

The host code asks no model. A bot edits code and ends its run. The factory then checks the exact tree and commits, pushes and opens or updates the pull request as your GitHub App.

#### Setup

`bots setup factory [<bot-id>]` walks these steps, each safe to repeat:

1. The settings file `bots/factory.json`, proposed from the repository.
2. The bots.
3. The secrets in the login keychain.
4. The merge of both into the base branch.
5. The factory clone in your state folder.
6. An old profile put away.
7. The approvals.
8. The `factory` scheduler job.

`--check` reads only and `--json` prints one document. Every change is shown and waits for a typed yes. With a bot id it adds one more bot, from a shipped recipe or from the absolute path of your own recipe folder.

#### Settings and approvals

- The settings are read from the HEAD commit of the factory clone and never from a working file, because a bot can edit a working file.
- A person approves the settings with `factory.cjs approve --profile` and each bot with `factory.cjs approve <bot>`.
- The setup command of the settings is run only after their approval.

#### The cycle

- `factory.cjs cycle` finishes old work and then starts at most one new run.
- `factory.cjs run` repeats it on the interval of the profile, and the `factory` job runs that.
- `factory.cjs answer <item> <text>` answers an open question.
- `factory.cjs status` prints the heartbeat, the hold, every open item and the checked rule files.
- The fix rule repairs a pull request with a failed check or a blocking finding, with a limit of attempts.
- The review rule reviews a head once its checks have ended.
- The ticket rule builds a ticket from GitHub issues or ClickUp after a person approves its plan.
- The upkeep rule runs the chores of the upkeep bot.

#### Publishing and safety

- The publisher checks the diff first: allowed and protected paths, size limits, submodules, links, secrets and weakened tests among them.
- The tree that passed is the tree of the commit that is pushed.

#### Design and coding rules

- With a `design` block in the settings, `factory.cjs parity <entry or Figma link> --branch <name>` compares a branch with its design and prints the path of a local page.
- `factory.cjs parity components --branch <name>` does the same for the use of the approved components.
- They read Figma with the token that `bots setup factory` stored.
- The `factory-parity` and `factory-standards` recipes and their rules exist.
- A full design check of a ClickUp task starts when the task arrives with the tag of `parity` in its status, or through `factory.cjs parity <task id>`.
- The check needs one open pull request that names the task.
- It tells the task that it is queued, repairs in a separate pull request and closes with a comment and the page.
- The feeder files an issue for a rule that is stale or unclear.
- In a repository that owns its `sk-code` rules and set `ruleChanges`, a proposed change starts work only after a person with write access set the trigger label of the GitHub tracker.

### Limits

- Without a terminal, `bots setup factory` prints the commands, writes nothing and exits 4.
- Inside a bot run, setup is refused.
- A factory bot gets no token and no secret.
- Factory commits are unsigned and a person merges.
- The parity commands with `--branch` start no bot and write no pull request.
- `factory-standards` has no network, so it compares a rule only with this repository and never with practice outside the repository.
- Only a creator in `allowedAuthors` may start a full design check.
- A full design check never changes the status or the tag.
- The feeder files at most 3 issues from one check and none while 5 are open.
- Closing the issue says no.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/scripts/factory.cjs` | Code | The verbs of the factory |
| `.skilled/bin/bots.cjs` | Code | `setup factory` |
| `.skilled/skills/system-skilled-bots/backend/factory/setup.ts` | Code | The setup steps |
| `.skilled/skills/system-skilled-bots/backend/factory/profile.ts` | Code | The settings, their parser and the approval |
| `.skilled/skills/system-skilled-bots/backend/factory/feeder.ts` | Code | The cycle |
| `.skilled/skills/system-skilled-bots/backend/factory/rules/` | Code | One rule for each kind of work |
| `.skilled/skills/system-skilled-bots/backend/factory/diff-guard.ts` | Code | What a bot's change may not do |
| `.skilled/skills/system-skilled-bots/backend/factory/publisher.ts` | Code | Checks, commits, pushes and opens the pull request |
| `.skilled/skills/system-skilled-bots/backend/factory/person-verbs.ts` | Code | `approve`, `status`, `answer` and `parity` |
| `.skilled/skills/system-skilled-bots/backend/factory/outgoing-text.ts` | Code | The comments and the rule issues |
| `.skilled/skills/system-skilled-bots/backend/tests/factory-setup.vitest.ts` | Test | The setup steps, a stopped run and a second repository |
| `.skilled/skills/system-skilled-bots/backend/tests/factory-feeder.vitest.ts` | Test | Whole cycles with a stub bot and a fake GitHub |
| `.skilled/skills/system-skilled-bots/backend/tests/factory-publisher.vitest.ts` | Test | The publish path and its refusals |
| `.skilled/skills/system-skilled-bots/backend/tests/factory-diff-guard.vitest.ts` | Test | The rules on a change |
| `.skilled/skills/system-skilled-bots/backend/tests/factory-verbs.vitest.ts` | Test | The verbs of a person |
| `.skilled/skills/system-skilled-bots/backend/tests/factory-parity-rule.vitest.ts` | Test | A design check from its arrival to its ending |
| `.skilled/skills/system-skilled-bots/backend/tests/factory-standards.vitest.ts` | Test | The check of a rule file and its issues |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/factory/declined-proposal-python.md` | Playbook | BOT-204 A declined factory proposal in a Python checkout writes nothing |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/factory/wrong-settings-field.md` | Playbook | BOT-205 A wrong field in the factory settings is named and left alone |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/factory/private-recipe-folder.md` | Playbook | BOT-206 A bot is made from a recipe in a private folder |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/factory/factory-recipes-pass-the-gate.md` | Playbook | Scenario that names this feature |

### Related

- [Worktree isolation](../../skilled-bot-execution/references/feature-catalog/features--running-a-bot.md#worktree-isolation) - the tree a factory bot gets at the commit the request names
- [Secret vault](../../skilled-bot-execution/references/feature-catalog/features--needs-you-and-vault.md#secret-vault) - the store the factory's secrets live in
