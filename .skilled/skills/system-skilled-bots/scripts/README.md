---
title: "system-skilled-bots scripts"
description: "Read-only BOT.md definition checker that audits a repository's bots folder with the runtime's own predicates, plus its defect fixtures."
trigger_phrases:
  - "bot-check.cjs"
  - "bots definition checker"
version: 1.0.26.0
---

# system-skilled-bots / scripts

---

## 1. OVERVIEW

This folder holds `bot-check.cjs`, the audit a repository's bots folder passes before anything installs it. A bad BOT.md would otherwise fail only at its first unattended fire. The checker loads the runtime's TypeScript modules through the runtime's own `tsx` and calls the same parser, config reader, identity resolver, executor bounds, cron translator, routine floor, label grammar, worktree shared-path resolver, delivery channel list, apps resolver and skills loader the runner and installer use. It restates no field rule, so it cannot pass a file the runtime would refuse.

The checker only reads. It writes no state, installs nothing and never dispatches a bot.

The same folder holds `upgrade-drill.cjs`, the drill that proves a host with open work survives an update and the way back. It fills a temp state root with seven kinds of data through the old version's own commands, checks every kind through the new version, then walks back twice: once with old code on the new data and once with old code on the backup copy. It writes only inside its own temp workspace and it never repairs what it finds. The new side always comes from the needed paths of HEAD.

---

## 2. DIRECTORY TREE

```text
scripts/
├── bot-check.cjs            # The definition checker CLI
├── factory.cjs              # Software factory front door, the verbs check and publish
├── recipe-instantiate.cjs   # Fills a recipe into a new bot, and its --check gate runs the checker on every shipped recipe
├── bots-ui-release.cjs      # Writes and verifies the prebuilt screen's release manifest, and downloads a verified binary
├── capability-report.cjs    # One row per catalog feature, joined to vitest and cargo results
├── setup-bootstrap.cjs      # The dependency check the CLI loads before the runtime
├── contact_sheet.py         # Draws the tracked picture of the whole terminal screen from a capture run
├── component_pictures.py    # Draws the pictures of the parts and the pages from the frames of two tests
├── cloud-spike.cjs          # Starts one vendor cloud sandbox task and reports its id, URL and completion
├── cloud-spike-fakes/       # Fake claude and codex that print the vendors' documented cloud output
├── upgrade-drill.cjs        # Seven-kind upgrade and rollback drill over one temp state root
└── fixtures/                # Four clean bots folders plus one folder per hard invariant
```

---

## 3. KEY FILES

| File | Responsibility |
|---|---|
| `bot-check.cjs` | Audits every BOT.md under the target checkout's bots folder and the repository config beside them. Exports `HARD_INVARIANTS` and `ADVISORY_INVARIANTS` for the test suite. The advisory list holds `workflow.quarantined-events` and `workflow.seen-folder-large`. It also checks the workflow files beside the bot folders. |
| `recipe-instantiate.cjs` | Copies one recipe from `../assets/recipes/` into `bots/<id>/BOT.md` with its parameters filled, runs `bot-check.cjs --bot <id>` on the file it wrote and prints those lines, then the recipe's operator commands once the check passes. A failed check keeps the file, prints `INFO: kept:` with how to fix or remove it, exits 1 and prints no commands. `--check` fills every shipped recipe with its samples in a temp checkout and runs `bot-check.cjs` on each. Exports `RECIPES_DIR`, `BOT_ID_PATTERN`, `loadRecipe`, `fillRecipe` and `checkRecipes`. |
| `bots-ui-release.cjs` | The release manifest of the prebuilt terminal screen: each macOS and Linux target's file, size and SHA-256 beside the version and the payload contract. `manifest` writes it and `verify` checks one asset against it, exiting 4 on `ui-checksum-mismatch`, `ui-release-target-missing`, `ui-manifest-invalid` or `ui-contract-mismatch`. The `Bots UI Release` workflow runs both, and `bots ui --download` calls `downloadAndVerify`, which installs a binary only after the contract, the SHA-256 and the build attestation pass. The checksum catches corruption; the attestation, `ghAttestationVerifier` running `gh attestation verify` against the release workflow and `refs/heads/main` with a 60-second timeout, catches a replaced release. Exports `MANIFEST_NAME`, `releaseTarget`, `assetName`, `buildManifest`, `verifyAsset`, `downloadAndVerify` and `ghAttestationVerifier`. Needs Node, and `gh` for a download. |
| `capability-report.cjs` | Joins each feature catalog entry's "Validation And Tests" rows to a vitest JSON report (`--vitest`) and a cargo test log (`--cargo`) and prints one row per feature: `pass` only when every listed automated test passed, `fail` when one failed, `not run` otherwise. It runs no test, `--json` prints the rows with each test's status, and it exits 1 when a feature failed and 2 when an input does not read. |
| `setup-bootstrap.cjs` | The CLI's first step, in plain CommonJS because every other verb needs tsx: it reads the runtime's Node range, finds npm on PATH and checks that tsx resolves from both runtime roots. `.skilled/bin/bots.cjs` requires it for `bots setup` before any runtime module loads. |
| `contact_sheet.py` | Draws `../assets/screenshots/contact-sheet.png` from the folders a capture run wrote. It finds twelve captures by name, needs Pillow and exits 1 naming any capture that is missing. The run that feeds it is in [`terminal-screen/index.md`](../assets/screenshots/terminal-screen/index.md). |
| `component_pictures.py` | Takes the `tmp` folder of the build target. Draws one picture for each visual part and each page of the terminal app into `../runtime/bots-tui/design-system/`, from the `.ans` files that the `gallery` and `golden` tests write. Each picture carries a sum of its frames, which those tests compare. It needs Pillow and no browser, and exits 1 naming any sign no font of the machine holds. |
| `cloud-spike.cjs` | A spike harness for handing a run to a vendor's cloud sandbox. `--vendor claude` starts a Claude Code cloud session, `--vendor codex` runs `codex cloud exec` and polls `codex cloud status`, and `--vendor routine` fires a Claude Code scheduled task's API trigger from `BOTS_SPIKE_ROUTINE_URL` and `BOTS_SPIKE_ROUTINE_TOKEN`. It prints one JSON line with `vendor`, `id`, `url`, `state` and `finished`. A Claude session finishes when its Stop-hook reply file appears in `BOTS_SPIKE_REPLY_DIR`, since the Claude CLI has no status call. The line also says whether the start was `sent`, names the `binary` that ran, whether it is a `fake`, and whether `--live` was set. `--call-seconds` (default 60) bounds each vendor call. Without `--live` it refuses any vendor binary outside `cloud-spike-fakes/` and any trigger URL whose host is not a loopback address, and it never follows a redirect, so a test never spends plan usage; with `--live` it refuses a fake first on PATH. The trigger token never reaches a vendor CLI and is scrubbed from output in its raw and encoded forms. Exits 0 done, 1 failed, 2 refused, 3 unavailable (nothing went out, or the answer proves no task was created: an HTTP 4xx, a Claude `ok: false` line or a Codex usage error), 4 unfinished and 5 started-unknown (the start went out and then something failed, so the vendor may hold the task and the line carries what came back for stopping it). Wired into nothing else. |
| `cloud-spike-fakes/` | Fake `claude` and `codex` executables for the harness and its test, printing the output shapes the vendors document. |
| `upgrade-drill.cjs` | Fills a temp state root with one open question, one waiting message, one conversation, one memory fact, one stored secret, one schedule plus two run records. It uses only operator commands on each side. `node upgrade-drill.cjs --from v4.2.2.2` writes the needed files of that ref and of HEAD into the temp workspace and checks the update plus both ways back. `--plant-fault <kind>` raises one schema number (or the matching field for kinds without one) in the scratch state and must exit 1 naming the kind. `--image <old> <new>` runs the same arc in two images over the same `sw-drill-` volumes at `/srv/bots/state` and `/srv/bots/checkout` plus `/home/bots`, as user `10001:10001`, with `node /srv/bots/checkout/.skilled/bin/bots.cjs` as the CLI. The checkout volume is staged with the bot definitions plus the stand-in CLI fixture at that path. Exit 0 passes, exit 1 fails a row or finds a silent skip, exit 2 means the drill could not run. A way-back row reads REFUSED only when the reader names the kind or the item or carries a full refusal reason code. Needs the runtime packages installed in the checkout that hosts the script. `UPGRADE_DRILL_KEEP=1` keeps the temp workspace for inspection. Exports `KINDS`, `parseArgs` and `checkKind`. |
| `server-vault.sh` | On Ubuntu 24.04 and newer as root it makes the LUKS2 vault file and opens it from a key on stdin. Its verbs are setup and pair and status and unlock and lock and remove-mac-key. Setup refuses readable swap. It installs a narrow SSH door user whose key can only ask for status or unlock. Exit codes run 0 done and 1 wrong use and 2 a wrong key and 3 vault open with the container not started and 4 a refusal or a fault that says nothing about the key. No key reaches a disk or an argument or the environment or a message. |
| `mac-unlock.sh` | On macOS it makes both keys once and never overwrites them. Its verbs are init and pair and add-address and unlock and status and install-job and remove-job. The unlock job runs each minute through launchd. It sends the key only to the stored server over Tailscale on a direct way. It checks the stored host key and the stored public address before each send. It writes one log line per change of the situation. It notifies once per unlock. Exit codes run 0 done and 1 wrong use and 2 a refusal or a server out of reach. No key reaches an argument or the environment or a message. |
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
| Imports | Loads `../runtime/lib/` modules through the `tsx` in `../runtime/`. Holds no field rule of its own. |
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

`../runtime/tests/bot-check.vitest.ts` runs the checker on every fixture and is part of the runtime suite.

---

## 7. RELATED

- [Skill README](../README.md)
- [Checker fixtures](fixtures/README.md)
- [Runtime library](../runtime/lib/README.md)
- [Runtime tests](../runtime/tests/README.md)
- [Bot definition reference](../skilled-bot-creation/references/bot-definition.md)
