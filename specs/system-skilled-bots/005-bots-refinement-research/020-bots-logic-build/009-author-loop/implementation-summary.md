---
title: "Implementation Summary: Phase 9: author-loop"
description: "The checker now prints every refusal of one BOT.md in one run, takes --bot <id> and --json, and recipe instantiation runs that scoped check on the file it wrote. A bot with no runtime block is refused as runtime-undeclared, and a misspelt top-level key names its near key."
trigger_phrases:
  - "author loop summary"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/009-author-loop"
    last_updated_at: "2026-12-13T00:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Built the author loop and recorded the evidence"
    next_safe_action: "Review and merge the phase"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-020-009"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Implementation Summary

<!-- SPECKIT_LEVEL: 1 -->
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.2 -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 009-author-loop |
| **Completed** | 2026-12-13 |
| **Level** | 1 |

<!-- /ANCHOR:metadata -->
---

<!-- ANCHOR:what-built -->
## What Was Built

An author now sees every defect of one bot in one run. The parser runs one check list. `collectDefinition` keeps going past a defect and returns every refusal in the order the runtime meets them, and `parseDefinition` returns the first of that same list, so the runtime and the checker cannot name a different first defect. A check that needs an earlier field skips when that field was refused, so one line is never reported under two names. `bot-check.cjs` reads each file through the collecting parse and prints one `FAIL` line per refusal. It takes `--bot <id>`, which keeps that bot's findings and the repository checks it depends on (config and identity), and `--json`, which prints one document with `checkoutRoot`, `bot`, `exitCode`, `failed` and `findings`. `recipe-instantiate.cjs` runs `bot-check.cjs --bot <id>` on the file it wrote, prints those lines under `WROTE`, and prints the operator commands only when the check passes. A failed check exits 1. A bot with no runtime block is refused as `runtime-undeclared` instead of `executor-kind-native`, and a misspelt top-level key names its near key, such as `isolaton; did you mean isolation?`. `/doctor:bots` documents and passes both flags.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-skilled-bots/runtime/lib/definition.ts` | Modified | `collectDefinition`, `readDefinitionCollecting`, the exported `Refusal` and `DefinitionCheck` types, `parseDefinition` as the first refusal of the collecting parse, near-key hints on top-level keys, and the `runtimeUndeclared` mark on a definition with no runtime block |
| `.skilled/skills/system-skilled-bots/runtime/lib/posture.ts` | Modified | Refuses `runtime-undeclared` when the native kind was filled in, not written |
| `.skilled/skills/system-skilled-bots/scripts/bot-check.cjs` | Modified | Every refusal per file, scoped findings, `--bot`, `--json`, `runtime-undeclared` in the hard invariants |
| `.skilled/skills/system-skilled-bots/scripts/recipe-instantiate.cjs` | Modified | Runs the scoped check after writing and exits on its result |
| `.skilled/skills/system-skilled-bots/scripts/fixtures/three-defects/`, `.../fixtures/runtime-undeclared/` | Created | The three-defect yardstick and the fixture for the new hard invariant |
| `.skilled/skills/system-skilled-bots/scripts/README.md`, `.../scripts/fixtures/README.md` | Modified | The new flags, the instantiation check and the two fixtures |
| `.skilled/commands/doctor/bots.md`, `assets/doctor-bots-auto.yaml`, `assets/doctor-bots-confirm.yaml`, `assets/doctor-bots-presentation.txt`, `_routes.yaml` (under `.skilled/commands/doctor/`) | Modified | `--bot` and `--json` documented and passed to the checker. The runtime mirrors are links or generated stubs that point at `bots.md`, so none needed an edit |
| `runtime/tests/definition.vitest.ts` | Modified | Collecting, equality with the runtime's first refusal, near-key and runtime-undeclared cases |
| `runtime/tests/bot-check.vitest.ts` | Modified | Every refusal, the JSON and scope cases, the new fixtures |
| `runtime/tests/recipe-gate.vitest.ts` | Modified | Instantiate cases; four fills now write into a checkout with an identity |
| `runtime/tests/command-assets.vitest.ts` | Modified | The `/doctor:bots` hint and both workflows name the two flags |

No screen file changed, so no screenshot was retaken.

<!-- /ANCHOR:what-built -->
---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Built in worktree `722-r020-009`, fast-forwarded to `14e1815945d`. The baseline of the 17 affected test files was taken first. The three-defect fixture printed one refusal with the old checker, then three after the change.
<!-- /ANCHOR:how-delivered -->
---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Rationale |
|----------|-----------|
| `parseDefinition` returns the first refusal of `collectDefinition` | One check list with two stopping rules, so the risk that the two parses drift is gone by construction, and a test still asserts the equality on every parse fixture |
| `runtime-undeclared` is raised by the posture check on the parsed definition, not as a parse refusal | A parse refusal would make every bot without a runtime block unreadable to `bots status`, the list and first-run setup. The bot was already refused at posture, and only the reason misled, which is what the research names. The AC test parses the file and runs posture on it |
| `--bot` keeps the config and identity findings | The bot cannot install or run without them, so a scoped pass must not hide them |
| A clash between two bots is recorded under both | A duplicate id or alias, or an alias equal to another bot's id, used to land on whichever folder sorted second, so a scoped run of the other bot and a recipe fill passed |
| A scoped run keeps the workflow findings of steps that name its bot, and leaves out the queue folders | An edit to a bot's precheck can break a workflow step; the queue folders are no bot's findings |
| A failed post-write check keeps the file and says so | The author sees the path and how to fix or remove it, and a rerun's `bot-exists` says the same |
| The near-key hint skips candidates whose length differs past the hint distance and stops after three unknown keys | The runtime parse runs the whole check list, so a file of many long unknown keys must parse as fast as before |
| `--bot` is matched against the folder names read, never joined into a path | A value such as `../x` cannot reach outside `bots/`, and it exits 2 as `bot-missing` |
| Instantiation prints the operator commands only after a passing check | An install command for a bot the checker refuses would only fail later |
| The create mode keeps its tools | The goal's D2: the scoped check in instantiation closes the loop without Bash |

<!-- /ANCHOR:decisions -->
---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Baseline on `14e1815945d`, 17 affected files (apps, bot-check, bot-identity, definition, executor-login, first-run-setup, orphan-recovery, postcheck, posture, recipe-gate, routine, run-logic-review, secrets, until-continue, workflow, installer, command-assets) | 17 files, 571 passed, 0 failed |
| Same 17 files after the change | 17 files, 585 passed, 0 failed, +14 tests |
| Same 17 files after the review fixes | 17 files, 591 passed, 0 failed, +6 over the first build |
| `tests/recipe-gate.vitest.ts` after the quoting fix | 28 passed, 0 failed, +1 |
| Parse timing, 2000 unknown keys of 500 characters, and 2000 near misspellings, base `14e1815945d` against the fixed head (5-run mean) | 39.1 ms against 42.4 ms, and 29.6 ms against 29.6 ms |
| `tests/bot-check.vitest.ts -t 'every refusal'` / `-t 'json'` | 1 and 3 passed, 0 failed |
| `tests/recipe-gate.vitest.ts -t 'instantiate'` | 2 passed, 0 failed |
| `tests/definition.vitest.ts -t 'runtime-undeclared'` / `-t 'collect'` / `-t 'near key'` | 2, 4 and 1 passed, 0 failed |
| `tests/command-assets.vitest.ts` | 10 passed, 0 failed |
| `node bot-check.cjs <copy of three-defects> --bot three-defects --json` | one JSON document, `"failed": 3`, exit 1 |
| `npm run typecheck` | exit 0, before and after |
| `route-validate.sh` and its test, doctor-helper-contract, doctor-helper-match, doctor-phrase-reach, command-catalog-mirror-check | 32 routes OK (no bots warning); 23, 20, 31, 3 and 14 passed, 0 failed |
| `quality-gate.cjs` on the changed code | NO_BLOCKER_FOUND, 0 P0, 0 P1 |
| Whole runtime suite | Not run here: the build brief bars it in a build worktree and the coordinator runs it once on the integration branch at merge |

<!-- /ANCHOR:verification -->
---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Guides brought in scope by the review** - `USER-GUIDE.md` (two instantiation samples and the posture reason list), `INSTALL-GUIDE.md` (the hard ids) and `assets/recipes/README.md` now show the check lines, the kept-file line and `runtime-undeclared`.
2. **A parse refusal still hides the later checks** - when a file does not parse, the checker prints every parse refusal but runs no posture, schedule or skills check, because those need a definition.
3. **One recipe test changed meaning** - filling `ci-queue-worker` with `queue_name=ci, extra` now exits 1 with `trigger-name-invalid`, because the instantiation check refuses the queue name the runtime would refuse. The test still proves the comma stays inside one scalar.
4. **Seams for the merge** - `definition.ts` gains `collectDefinition`, `readDefinitionCollecting`, `Refusal`, `DefinitionCheck` and `BotDefinition.runtimeUndeclared?: true`; `validatePosture` takes `runtimeUndeclared` in its `Pick`. `runCheck` returns `findings` beside `lines` and takes a `bot` option; a finding's internal scope may be a list of bot paths. `recipe-instantiate.cjs` changed only its fill path in `main` and a new `checkWritten`; no recipe, no `command-metadata.json` and no skill loader file was touched.
5. **Likely conflicts** - `runtime/lib/definition.ts` with any sibling that adds a frontmatter key or changes `parseDefinition` (it was rewritten as the collecting core). `bot-check.cjs` with the skill-reference phase if it changes the skills block, which this phase left as it was. `recipe-gate.vitest.ts` with the advisor routing and recipes phase if it adds recipe fills that expect exit 0 in a checkout without an identity.


### Review fixes

| Finding | Fix |
|---------|-----|
| R-01 | A duplicate id, a duplicate alias and an alias equal to another bot's id are recorded under both bots. Tests run `--bot` on each side and a recipe fill whose id an existing bot uses as its alias, each exiting 1 |
| R-02 | A usage error under `--json` prints one document with a `usage` finding, exit 2 |
| R-03 | A scoped run keeps the lines of workflow files whose steps name the bot, and a step finding only for that step's bot |
| R-04 | REQ-004 and AC-004 now say posture refuses an omitted runtime block, and why the parse still reads it |
| R-05 | The near-key hint is length-filtered and capped at three keys; timing matches the base |
| R-06 | The guides and the recipes README show the new output and list `runtime-undeclared` |
| R-07 | `INFO: kept:` names the kept file and how to fix or remove it, and `bot-exists` gives the same advice |
| R-08 | A seeded fast-check property (2000 runs) checks the runtime parse equals the first collected refusal over generated valid and broken definitions |
| R-09 | Every path in the kept-file and `bot-exists` advice is single-quoted for a POSIX shell, an embedded quote escaped. A test fills into a checkout whose path holds a space and a single quote, pastes the advice into `/bin/sh` and checks the rerun reaches the kept file |


### Merge with the advisor routing and recipes phase

Merged the integration branch at `018b7a49cbb`, which adds the `executor-runtime-mismatch` posture refusal, its hard invariant, fixture and docs, and the `scheduled-deep-review` recipe. Both refusals stay. Posture order is deliberate: isolation, then an unknown kind, then `runtime-undeclared` or `executor-kind-native`, then a kind the repository does not allow, then `executor-runtime-mismatch`, then the sandbox. An omitted runtime block is named first, because the executor flag check needs a declared kind to compare against. The mismatch refusal reaches the checker through the same posture call, so it prints in a collecting run and under `--bot`. A test pins both. Three recipe tests from that phase filled into a bare temp folder and expected exit 0. They now fill into a checkout with an identity and the sample spec folder, as the gate does, because instantiation checks what it wrote.

| Check after the merge | Result |
|-------|--------|
| The 17 affected files plus `capability-report.vitest.ts` | 18 files, 606 passed, 0 failed |
| `npm run typecheck` | exit 0 |
| `recipe-instantiate.cjs --check` | 7 recipes PASS, exit 0 |
| Doctor route checks | route-validate OK (32 routes); route test 23, helper-contract 20, helper-match 31, phrase-reach 3, catalog mirror 14 passed, 0 failed. phrase-reach first failed on a stale advisor build left by the merge, and passed after `npm run build` in the advisor runtime, which writes only ignored files |

<!-- /ANCHOR:limitations -->
