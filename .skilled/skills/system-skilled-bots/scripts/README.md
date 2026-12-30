---
title: "system-skilled-bots scripts"
description: "Read-only BOT.md definition checker that audits a repository's bots folder with the backend's own predicates, plus its defect fixtures."
trigger_phrases:
  - "bot-check.cjs"
  - "bots definition checker"
version: 1.0.30.0
---

# system-skilled-bots / scripts

---

## 1. OVERVIEW

This folder holds `bot-check.cjs`, the audit a repository's bots folder passes before anything installs it. A bad BOT.md would otherwise fail only at its first unattended fire. The checker loads the backend's TypeScript modules through the backend's own `tsx` and calls the same parser, config reader, identity resolver, executor bounds, cron translator, routine floor, label grammar, worktree shared-path resolver, delivery channel list, apps resolver and skills loader the runner and installer use. It restates no field rule, so it cannot pass a file the backend would refuse.

The checker only reads. It writes no state, installs nothing and never dispatches a bot.

The scripts of the backend and of the app live beside their code. See [backend/scripts/README.md](../backend/scripts/README.md) and [app/scripts/README.md](../app/scripts/README.md).

---

## 2. DIRECTORY TREE

```text
scripts/
├── bot-check.cjs            # The definition checker CLI
├── factory.cjs              # Software factory front door, the verbs check, publish, approve, cycle, run, answer, status, parity and ui
├── recipe-instantiate.cjs   # Fills a recipe into a new bot, and its --check gate runs the checker on every shipped recipe
├── capability-report.cjs    # One row per catalog feature, joined to vitest and cargo results
└── fixtures/                # Four clean bots folders plus one folder per hard invariant
```

---

## 3. KEY FILES

| File | Responsibility |
|---|---|
| `bot-check.cjs` | Audits every BOT.md under the target checkout's bots folder and the repository config beside them. Exports `HARD_INVARIANTS` and `ADVISORY_INVARIANTS` for the test suite. The advisory list holds `workflow.quarantined-events` and `workflow.seen-folder-large`. It also checks the workflow files beside the bot folders. |
| `recipe-instantiate.cjs` | Copies one recipe from `../assets/recipes/` into `bots/<id>/BOT.md` with its parameters filled, runs `bot-check.cjs --bot <id>` on the file it wrote and prints those lines, then the recipe's operator commands once the check passes. A failed check keeps the file, prints `INFO: kept:` with how to fix or remove it, exits 1 and prints no commands. `--check` fills every shipped recipe with its samples in a temp checkout and runs `bot-check.cjs` on each. Exports `RECIPES_DIR`, `BOT_ID_PATTERN`, `loadRecipe`, `fillRecipe` and `checkRecipes`. |
| `factory.cjs` | Front door of the software factory. It parses one verb, bars every verb that acts from inside a bot run and hands the work to the TypeScript modules in [`backend/factory/`](../backend/factory/README.md), which hold every rule. Its verbs are check and publish and approve and cycle and run and answer and status and parity and ui. Exit 0 means success and exit 1 means a failure and exit 2 means wrong arguments and exit 4 means a refusal. |
| `capability-report.cjs` | Reads the hub catalog and the catalog of each mode, or only the one `--catalog` names. Joins each entry's "Validation And Tests" rows to a vitest JSON report (`--vitest`) and a cargo test log (`--cargo`) and prints one row per feature: `pass` only when every listed automated test passed, `fail` when one failed, `not run` otherwise. It runs no test, `--json` prints the rows with each test's status, and it exits 1 when a feature failed and 2 when an input does not read. |
| `public-export.mjs` | Builds the public bots repository from one commit under the rules in the file itself. It copies only travelling files from a git archive of that commit and never reads the working folder. It adds the files that exist only in the public tree and sets the release repository address in the bots command and its playbook. It rewrites links to files that stay to the source commit and stops on a secret, a private name from a names file outside the tree or a broken link. It pushes nothing and uses no network. |
| `fixtures/` | Defect fixtures, one per hard invariant, described in [`fixtures/README.md`](fixtures/README.md). |

---

## 4. ENTRYPOINT

```bash
node .skilled/skills/system-skilled-bots/scripts/bot-check.cjs <checkout-root> [--strict] [--bot <id>] [--json]
```

| Part | Contract |
|---|---|
| Output | One `PASS`, `FAIL`, `WARN` or `INFO` line per finding, in the form `<status>: <id>: <message>`. `WARN` marks an advisory finding. A BOT.md with several defects prints one `FAIL` line for each, not only the first. |
| Exit 0 | Every hard invariant passes. |
| Exit 1 | At least one hard invariant fails. |
| Exit 2 | The target or the bot `--bot` names is missing, or the audit cannot finish. |
| `--strict` | Turns an advisory `WARN` into `FAIL`. It never changes a hard failure. |
| `--bot <id>` | Keeps the findings of `bots/<id>/BOT.md`, the repository checks it depends on (the config and the identity), any id or alias clash it shares with another bot, and the workflow findings of steps that name it. Other bots and the queue folders are left out, and the exit status follows the kept findings. |
| `--json` | Prints one JSON document instead of the lines, a usage refusal included: `checkoutRoot`, `bot`, `exitCode`, `failed` (the count of `FAIL` findings) and `findings`, each with `status`, `id` and `message`. |

The hard invariants are `definition.missing-id`, `duplicate-id`, `definition.missing-trigger`, `definition.trigger-kind-invalid`, `definition.empty-body`, `runtime-kind-unknown`, `definition.budget.maxIterations-invalid`, `budget.timeoutSeconds-out-of-bounds`, `cron-reboot`, `identity-missing`, `config.identity-invalid`, `isolation-undeclared`, `definition.isolation-invalid`, `worktree-shared-paths-unresolved`, `delivery-channel-unknown`, `reserved-id`, `executor-kind-native`, `runtime-undeclared`, `executor-runtime-mismatch`, `posture-unhonorable`, `apps-unknown-server`, `definition.routine-trigger-conflict`, `definition.routine-tell-with-targets`, `definition.routine-starts-empty`, `definition.routine-starts-multiple-cron`, `definition.routine-starts-cron-not-first`, `definition.routine-starts-multiple`, `definition.routine-until-check-without-outcome`, `definition.routine-until-shell-metacharacters`, `routine-floor-15-minutes`, `skills-unknown`, `skills-too-large`, `skills-over-budget`, `workflow.file-invalid`, `workflow.duplicate-id`, `workflow.step-bot-unknown`, `workflow.step-precheck-mismatch`, `workflow.needs-unknown`, `workflow.needs-cycle`, `workflow.event-source-unknown`, `definition.unknown-key`, `trigger.git-hook-disabled`, `spec-folder-missing`, `deliver-github-unconfigured` and `acceptance-invalid`. `executor-kind-native`, `runtime-undeclared`, `executor-runtime-mismatch` and `posture-unhonorable` come from the runner's own posture check, so a bot the runner would refuse before dispatch never passes here. `runtime-undeclared` names a BOT.md with no runtime block, which the parse fills with the `native` kind, so the author is not sent looking for a `native` they never wrote. `executor-runtime-mismatch` fails a body that passes `--executor=<kind>` to a deep-loop command (`.skilled/commands/deep/` or `/deep:review`, `/deep:research` or `/deep:loop`) while `runtime.kind` is another kind, because the workflow would start that other CLI from inside the run. A refusal outside this list still reports under its own named reason, such as `definition.<reason>` for a parse refusal, `config.<reason>` for a config refusal or the translator's own id for a cron refusal. An unreadable skill file reports as `skills-unreadable`. A folder whose name differs from its bot id fails as `folder-id-mismatch`, because the runner and the installer refuse that definition.

---

## 5. BOUNDARIES

| Boundary | Rule |
|---|---|
| Imports | Loads `../backend/lib/` modules through the `tsx` in `../backend/`. Holds no field rule of its own. |
| Writes | None. The checker writes nothing to the state root or the checkout. |
| Identity | Resolves from the target checkout's remote or its declared config identity. Run it on a copy outside this repository to keep this checkout's remote out of the answer. |

---

## 6. VALIDATION

Run from the repository root. This example copies the clean fixture into a temp repository with no remote, then checks it.

```bash
tmp="$(mktemp -d)" && cp -R .skilled/skills/system-skilled-bots/scripts/fixtures/clean/bots "$tmp/" && git -C "$tmp" init -q && node .skilled/skills/system-skilled-bots/scripts/bot-check.cjs "$tmp"
```

Expected result, exit 0:

```text
PASS: config: bots/config.json reads cleanly
PASS: identity: local/tool (from config)
PASS: definition: bots/nightly-digest/BOT.md parses as nightly-digest
PASS: executor-bounds: bots/nightly-digest/BOT.md: runtime cli-codex within the executor's bounds
PASS: isolation: bots/nightly-digest/BOT.md: shared
PASS: posture: bots/nightly-digest/BOT.md: cli-codex honors sandbox workspace-write
PASS: schedule: bots/nightly-digest/BOT.md: "0 9 * * *" translates to 1 calendar dictionaries
PASS: routine-floor-15-minutes: bots/nightly-digest/BOT.md: "0 9 * * *" fires at most every 15 minutes
PASS: label: bots/nightly-digest/BOT.md: com.skilled.bots.local_2ftool.nightly-digest.0
```

`../backend/tests/bot-check.vitest.ts` runs the checker on every fixture and is part of the backend suite.

---

## 7. RELATED

- [Skill README](../README.md)
- [Checker fixtures](fixtures/README.md)
- [Backend library](../backend/lib/README.md)
- [Backend tests](../backend/tests/README.md)
- [Backend scripts](../backend/scripts/README.md)
- [App scripts](../app/scripts/README.md)
- [Bot definition reference](../skilled-bot-creation/references/bot-definition.md)
