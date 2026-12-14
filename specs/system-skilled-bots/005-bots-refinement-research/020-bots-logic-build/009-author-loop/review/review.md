---
title: "Review: 009-author-loop"
description: "Independent review of the built child before merge."
trigger_phrases:
  - "009-author-loop review"
importance_tier: "normal"
contextType: "general"
---
# Review: 009-author-loop

Reviewed `git diff 14e1815945d..HEAD` (one commit, `c943722535f`) in worktree `722-r020-009`, against `spec.md`, `acceptance-criteria.md` and research rank 14 of `016-skilled-integration-research/research/research.md`. Paths below are relative to `.skilled/skills/system-skilled-bots/` unless they start with `.skilled/`.

## Findings

| ID | Severity | File:line | What is wrong | Why it matters | Suggested fix |
|----|----------|-----------|---------------|----------------|---------------|
| R-01 | P1 | `scripts/bot-check.cjs:456` (alias loop) and `:191` (scope filter) | A scoped run drops a pairwise alias finding when the finding is recorded under the other bot. Probe: bots `aaa-new` and `zzz-old` both declare `alias: shared-alias`. The full run exits 1 with `duplicate-alias: bots/zzz-old/BOT.md reuses alias shared-alias from bots/aaa-new/BOT.md`, and `--bot aaa-new` exits 0. Probe 2: `zzz-old` declares `alias: aaa-new`. The full run exits 1 with `alias-id-clash` on zzz-old, and `--bot aaa-new` exits 0. Which bot gets the line depends on folder sort order. | `--bot` is meant not to hide a shared check that the bot is part of. `recipe-instantiate.cjs` uses this same scoped run, so a fill whose new id or alias clashes with an existing bot prints PASS and the COMMAND lines and exits 0, and the repository check then fails on a bot the author never touched. The runtime then has two owners for `@shared-alias`. | Record each alias or id clash under both bots' scopes, or give a finding a list of scopes. Add a test that runs `--bot` on each side of a duplicate alias and of an alias-equals-id clash, and expects exit 1 both times. |
| R-02 | P2 | `scripts/bot-check.cjs:529` | Under `--json`, a usage error prints the text line `FAIL: usage: ...`, not a JSON document. Observed for `--json` with no root, `--json --bogus`, `--json <root> --bot` and `--bot x --bot y`, each exiting 2 with output that does not parse. `bot-missing`, `target-missing` and `checker-error` print valid JSON. | `scripts/README.md` documents `--json` as printing one JSON document. A script that parses stdout throws on a bad argument instead of reading a refusal. The bots CLI's own `--json` usage refusal is a sibling fix, rank 15. | Scan argv for `--json` before parsing, and on a usage error print `{checkoutRoot: null, bot: null, exitCode: 2, failed: 1, findings: [{status: 'FAIL', id: 'usage', message}]}`. Add one test. |
| R-03 | P2 | `scripts/bot-check.cjs:470` | A scoped run skips workflow files completely, including findings caused by the scoped bot's own fields. Probe: on the `workflow-step-precheck-mismatch` fixture, the full run exits 1 with `workflow.step-precheck-mismatch ... bots/review/BOT.md declares ...`, and `--bot review` exits 0. | This is a decision the docs record ("workflow findings: not checked for one bot"), but editing a bot's `precheck` can break a workflow, and the scoped check does not show that. | Run `auditWorkflows` in scoped mode too, and keep only the findings for steps whose `bot` is the scoped id. Otherwise, add one line to the scoped report saying the workflow files were not checked. |
| R-04 | P2 | `acceptance-criteria.md` AC-004 and `spec.md` REQ-004 | AC-004 says "When parsed, Then the refusal is runtime-undeclared". The build parses the file and then raises `runtime-undeclared` from `validatePosture`. The AC row is marked Met with only a parenthetical note, and no decision record backs it. | The code follows the research better than the AC wording does: rank 14 and line 51 of the research say the only harm is a misleading reason, because posture already refuses the bot. Refusing at parse time would make every bot with no runtime block unreadable to status, list and first-run setup. The AC text is what is wrong. | Amend the spec, not the code. Reword REQ-004 and AC-004 to "Given a definition with no runtime block, When it is checked or run, Then posture refuses it as runtime-undeclared", and keep the test as it is. |
| R-05 | P2 | `runtime/lib/definition.ts:504` (with `editDistance` at `:321`) | The near-key hint runs a full edit distance against every allowed key for every unknown top-level key, and it does so on the runtime's `parseDefinition` path too, which now always runs the whole check list. Measured with 2000 unknown keys of 500 characters: head 1675 ms, base 91 ms. YAML caps a key at 1024 characters, so a single huge key cannot inflate the cost. | Every runtime reader of a BOT.md pays this cost: status, listeners, the runner. The input is authored in the repository, so the risk is a slow parse, not an exploit. On secrets: the detail repeats only the key name (the base already did this) plus an allowed key name, never a value. Probe: `secrets: ghp_...` is refused as `secret-name-invalid` with a fixed detail. | In `nearestKey`, skip any candidate whose length differs by more than `NEAR_KEY_DISTANCE`, and stop hinting after the first few unknown keys. |
| R-06 | P2 | `USER-GUIDE.md:599-602`, `:2436-2440`, `:2856`; `assets/recipes/README.md:74`; `INSTALL-GUIDE.md:761` | The sample output of recipe instantiation still shows `WROTE` followed directly by `COMMAND`, and says nothing about the check lines between them or about the exit 1 that withholds the commands. The posture reason list and the hard-id list do not include `runtime-undeclared`. | The guides now describe behaviour the scripts no longer have. These files are outside this child's file list, and the summary notes the guide lists as a known limitation. | Fix the guides in a later docs pass, or add them to this phase's file list. |
| R-07 | P2 | `scripts/recipe-instantiate.cjs:419` | When the check fails, the written BOT.md stays on disk and the script exits 1, but nothing in the output says the file was kept. Running the fill again is then refused as `bot-exists`. In a checkout with no remote and no identity, every fill exits 1 and the operator commands are withheld, even though the bot itself is clean. | The author may conclude that nothing was written. | After a failed check, print one line such as `INFO: kept <path>; fix it and rerun bot-check.cjs --bot <id>`. |
| R-08 | P2 | `runtime/tests/definition.vitest.ts` ("collect: takes the runtime first refusal...") | The test that the first collected refusal equals the runtime refusal covers 7 fixtures only. | The equivalence holds by construction today. A property test would catch a future check that reads a field an earlier refusal left null. | Add a fast-check property, which is already a dev dependency: for generated frontmatter, `parseDefinition(text)` equals the first refusal of `collectDefinition(text)`, and neither throws. |

## Verified and how

All probes ran with `SKILLED_BOTS_STATE_ROOT` and `HOME` pointed at a fresh `mktemp -d` folder, which was removed afterwards. No code was edited.

- **The parse refuses everything the base refused, with the same first refusal.** I extracted the base (`14e1815945d`) and HEAD runtime libs into a scratch tree. I then ran both `parseDefinition`s, and the head `collectDefinition`, over 80,111 inputs:
  - the 111 corpus files: every BOT.md fixture, every test fixture `.md`, every recipe `bot.txt` and the bot template;
  - 60,000 fast-check definitions (seed 42), made from a valid bot that sets nearly every key, with keys dropped, up to 5 bad values from a 33-value pool, random JSON values and misspelt keys;
  - 20,000 line deletions, duplications, indents and truncations of the corpus (seed 7).

  Results:
  - mismatches: 0;
  - throws: 0 in base, 0 in head;
  - 4,334 accepted by both, with identical values once `runtimeUndeclared` is removed;
  - 75,777 refused by both with the same reason;
  - 50 distinct first-refusal reasons;
  - the only detail difference was the new `; did you mean X?` suffix on `unknown-key`, in 15,117 cases;
  - the head `parseDefinition` equals `collectDefinition(...).refusals[0]` in every case.
- **No later check runs on state an earlier refusal should have stopped.** Each derived check skips when its input was refused: `cursor-needs-cron` needs a trigger, `routineDelivery` needs a routine and a delivery, `stall_minutes-unsupported` needs a runtime, and `spec_folder` and `secret-name` need `optionalString` to have passed. Any refusal sets `definition: null`. In `bot-check.cjs`, a file with parse refusals `continue`s before any posture, path, apps, skills or schedule check. The filesystem checks (`checkSpecFolder`, `resolveApps`, `loadSkills`) run only on a fully parsed definition.
- **`runtime-undeclared` is fail-closed.** Every caller of `validatePosture` (runner, installer, first-run setup, checker) passes a parsed definition. A copy that drops the flag would still be refused as `executor-kind-native`. The playbook's native scenario declares `runtime: {kind: native}`, so its expected output still holds.
- **`--bot` and `--json`.** `--bot three-defects --json` on a copy of the fixture prints one document with `failed: 3`, findings `config`, `identity` and the three definition FAILs, and exit 1. stderr was empty. `--bot nope` and `--bot ../x` print valid JSON `bot-missing` with exit 2. The config, identity and shared-path findings carry repository scope and are kept. R-01 and R-03 are the gaps.
- **recipe-instantiate.**
  - With an identity, `nightly-report` prints WROTE, then the PASS lines, then three COMMAND lines, and exits 0.
  - With no identity, it prints `FAIL: identity-missing` and no COMMAND lines, and exits 1.
  - `ci-queue-worker` with `queue_name=ci, extra` exits 1 on `definition.trigger-name-invalid` with no COMMAND lines.
  - The COMMAND lines print only after a check exit of 0, and a checker exit other than 0 or 1 maps to 2.
- **The /doctor:bots surface agrees with the CLI.** `bots.md` argument-hint and step 2, both YAMLs (inputs, the run step with `--bot "{bot}"` and `--json`, the STATUS=FAIL invocation), the presentation (the argument table, usage, setup, checkpoint and report wording) and `_routes.yaml` (`setup_vars`, `allowed_flags`, `script_invocations`) all name the same two flags with the same semantics.
- **Comment hygiene.** No spec paths, phase numbers or task, finding or REQ ids in the added code comments. No em dashes in the diff.
- **Gates run.**
  - The 17 affected test files: 17 files passed, 585 tests passed, 0 failed, exit 0. This matches the builder's 585.
  - `npm run typecheck` exited 0.
  - `route-validate.sh`: `OK: route-validate - 32 routes validated, 11 warnings`, none of them on bots, exit 0.
  - `tests/route-validate.test.sh`: 23 passed, 0 failed.
  - `doctor-helper-contract`: 20 passed, 0 failed.
  - `doctor-helper-match`: 31 passed, 0 failed.
  - `doctor-phrase-reach`: 3 passed, 0 failed.
  - `command-catalog-mirror-check`: 14 passed, 0 failed.
  - `validate.sh <child> --strict`: `RESULT: PASSED`, 0 errors and 0 warnings.
  - The whole suite was not run here. It belongs to the integration branch.
- **The tests would fail on a revert.** `every refusal` expects three FAIL lines, and the old checker printed one. The `json` cases need the flag. `instantiate` expects check lines and exit 1. The `runtime-undeclared` case expects the new reason.

The first pass ended with open counts p0=0 p1=1.

## Re-check of 7e364fbe356

I re-read `git diff c943722535f..7e364fbe356` and probed each fix. Every probe, recipe-instantiate included, ran with a fresh `mktemp -d` set as `SKILLED_BOTS_STATE_ROOT` and `HOME`, removed afterwards.

| ID | Status | Evidence |
|----|--------|----------|
| R-01 | fixed | A finding about two bots now carries both bots' paths: a duplicate id (`[shown, first owner]`), an alias equal to another bot's id (`[shown, id owner]`) and a duplicate alias (`[shown, alias owner]`). The scoped filter keeps a finding when its scope list holds the scoped bot. **Checker probe: 30 of 30 passed, in both text and `--json`, with each side's folder sorting first and last.** Each case expected `--bot <side>` to exit 1 with the right FAIL id, on every side. The cases: (a) a shared alias; (b) an alias equal to another bot's id; (c) a duplicate id, with the strict pattern requiring `duplicate-id` itself and not only `folder-id-mismatch`; (d) case variants, where `Shared-Alias`, and `AAA-new` as an alias, are refused at parse as `definition.alias-invalid` because the alias grammar is lowercase only, so no case-variant clash can reach the alias loop; (e) three bots sharing one alias; (f) two aliases equal to a third bot's id; (g) mixed, where bot `xx` plus two bots alias `xx`; (h) three bots with one id. A bot that is not part of a clash, beside a clashing pair, still exits 0 with `--bot`. **recipe-instantiate probe: 5 of 5 clash cases exited 1 with no COMMAND lines**, and printed `alias-id-clash` or `duplicate-id` and the `INFO: kept:` line. The cases were a new id equal to an existing alias, with the alias owner sorting first and last; a new id already declared by another folder, sorting first and last; and one clash among three bots. A clean control exited 0 with 3 COMMAND lines. New tests: `scope: reports a shared alias under both bots...`, `scope: reports an alias equal to another bot id under both bots`, `instantiate: fails a fill whose id an existing bot already uses as its alias`. |
| R-02 | fixed | When argv holds `--json`, a usage error now prints `{checkoutRoot: null, bot: null, exitCode: 2, failed: 1, findings: [{status: FAIL, id: usage, message}]}`. It parsed as JSON with exit 2 and an empty stderr for: `--json` alone; `--json --bogus`; `--json <root> --bot`; `<root> --bot --json`; a doubled `--bot`; and an extra positional argument. `bot-missing` and `target-missing` stay JSON too. Without `--json`, the text line is unchanged. A test covers three of these. |
| R-03 | fixed | Workflow files are now checked in a scoped run. A step finding carries only the bot its step names (from `finding.step`). The `workflow` and `workflow-chain` lines carry every bot the workflow's steps name. Probes: on `workflow-step-precheck-mismatch`, `--bot review` exits 1 with the mismatch and `--bot triage` exits 0 with the PASS workflow lines. When the review BOT.md is broken, `--bot review` shows its parse refusals plus `workflow.step-bot-unknown`, and `--bot triage` exits 0. On `workflow-step-bot-unknown`, the step names the missing bot `reviewer`, so no existing bot is involved and neither scoped run fails. That is correct. Residual, not counted: a workflow file that does not parse, such as `workflow.file-invalid`, has no steps to name a bot, so every scoped run leaves it out, and only the full run or `/doctor:bots` without `--bot` reports it. None of those refusals depends on a bot's fields. |
| R-04 | fixed | REQ-004, the in-scope bullet and AC-004 now say that posture refuses the bot when it is checked or run, and that the parse still reads it. The code is unchanged, which is right. |
| R-05 | fixed | The length filter loses nothing, because edit distance is at least the length gap. The first three unknown keys get a hint, and later ones are named bare. **Hints:** 28 common misspellings (for example `isolaton`, `triger`, `spec-folder`, `retry-timeout`, `stall_minute`, `enable`, `skill`, `deliever`, `bas`, `ids`, `stallminutes`) give the same hint as before the fix, 28 of 28. A fourth unknown key is named bare. **Parse time per parse, base / previous / fixed:** 2000 unknown keys of 500 characters took 128 / 737 / 47 ms. 2000 short unknown keys took 17.2 / 33.6 / 19.4 ms. The clean fixture took 0.06 / 0.06 / 0.05 ms. Parse time is back at base or below it. |
| R-06 | fixed | `USER-GUIDE.md` instantiation samples now show the check lines and the `INFO: kept:` failure path. The posture reason list and `INSTALL-GUIDE.md` hard ids name `runtime-undeclared`. `assets/recipes/README.md` and `scripts/README.md` describe the check, the kept file and the JSON usage refusal. The presentation and both YAMLs describe the new `--bot` scope. |
| R-07 | fixed | A failed check now prints `INFO: kept: <path> was written and kept; fix it and rerun node <checker> <root> --bot <id>, or remove <folder> to fill the recipe again`. A second fill is refused as `bot-exists` with the same advice, and the probe confirmed both. |
| R-08 | fixed | The new property test, `collect: agrees with the runtime parse on generated definitions, valid and broken`, runs with `seed: 42` and 2,000 runs over 18 slots of valid, invalid or absent values. Mutation check in a scratch copy of the runtime: unmutated, it passed. It **failed** on each of three mutants: `parseDefinition` returning the last collected refusal (counterexample after 1 run); the runtime skipping `unknown-key` (after 1 run); and the `cursor-needs-cron` check reading a trigger that an earlier refusal left null (after 8 runs, on a routine plus `cursor: true`). |

### New finding

| ID | Severity | File:line | What is wrong | Why it matters | Suggested fix |
|----|----------|-----------|---------------|----------------|---------------|
| R-09 | P2 | `scripts/recipe-instantiate.cjs` (`keptAdvice`) | The advice prints the checker path, the checkout root and the bot folder without shell quoting. | A checkout path with a space gives a rerun command that breaks when pasted. The advice is display text only, so nothing executes it. | Quote each path, for example with `JSON.stringify`, or print the command as the relative `node .skilled/.../bot-check.cjs . --bot <id>`. |

### Gates on 7e364fbe356

- The 17 affected test files: 17 files passed, 591 tests passed, 0 failed, exit 0. That is 585 plus the 6 new tests.
- `npm run typecheck` exited 0.
- `route-validate.sh`: `OK: route-validate - 32 routes validated, 11 warnings`, none on `/doctor:bots`, exit 0.
- `tests/route-validate.test.sh`: 23 passed, 0 failed.
- `doctor-helper-contract`: 20 passed, 0 failed.
- `doctor-helper-match`: 31 passed, 0 failed.
- `doctor-phrase-reach`: 3 passed, 0 failed.
- `command-catalog-mirror-check`: 14 passed, 0 failed.
- `validate.sh <child> --strict`: `RESULT: PASSED`.
- The whole suite was not run here.

Open after the re-check: P2 R-09 only.

COUNTS p0=0 p1=0
