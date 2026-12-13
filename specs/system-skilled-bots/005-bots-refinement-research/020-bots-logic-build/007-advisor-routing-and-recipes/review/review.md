---
title: "Review: 007-advisor-routing-and-recipes"
description: "Independent review of the built child before merge."
trigger_phrases:
  - "007-advisor-routing-and-recipes review"
importance_tier: "normal"
contextType: "general"
---
# Review: 007-advisor-routing-and-recipes

Reviewed `git diff 4507185e285..HEAD` (commits `9a32cced47f`, `dd5b5665a56`) in worktree `717-r020-007`, against `spec.md`, `tasks.md`, `acceptance-criteria.md`, `decision-record.md`, `implementation-summary.md` and research sections ranks 10, 21 and 25.

## Findings

| ID | Severity | File:line | What is wrong | Why it matters | Suggested fix |
|----|----------|-----------|---------------|----------------|---------------|
| F1 | P1 | `.skilled/skills/system-skilled-bots/assets/recipes/scheduled-deep-review/bot.txt:3-11`, `recipe.json` parameters | The recipe sets no `spec_folder` and passes no `--spec-folder`. A bot with no `spec_folder` gets the preamble "Bound spec folder: none. Write no spec documents." (`runtime/lib/dispatch.ts:633-635`). But `/deep:review` marks `spec_folder` REQUIRED (`.skilled/commands/deep/assets/deep-review.yaml:56`), its `:auto` directive assumes one is already bound (`.skilled/commands/deep/review.md:58-61`), and it writes its state under `{spec_folder}/review/`. The default target `src` is not a spec folder. | Every run of the shipped recipe gets two instructions that cannot both be followed. It stops, makes up a packet, or writes spec documents it was told not to write. The gate test only checks strings, so nothing catches this. | Add a `spec_folder` parameter. Write `spec_folder: {{spec_folder}}` in `bot.txt` and pass `--spec-folder={{spec_folder}}` in the body. Add a recipe-gate assertion that the filled BOT.md carries a non-null `spec_folder`. |
| F2 | P1 | `.skilled/skills/system-skilled-bots/assets/recipes/scheduled-deep-review/bot.txt:11` | The body says to follow the `:auto` route "as that workflow defines it" and then says "Dispatch no other agent". The workflow dispatches a fresh `deep-review` LEAF agent for each iteration (`review.md:63`, `review.md:176`). It also counts a run whose iteration records lack the route-proof fields as an incomplete delegation (`review.md:64`). | The child can follow only one of the two orders. If it obeys the ban, it runs the review inline, and the workflow counts that review as failed. | Drop the clause, or limit it to "dispatch nothing beyond the agents the workflow itself dispatches". |
| F3 | P2 | `.skilled/skills/system-skilled-bots/command-metadata.json:126`, `:15`, `:18` | The new and newly active signals also match other requests. On the HEAD scorer, `run my nightly bot` (a `/bots:run` hub keyword) puts `command-bots-schedule` second at 0.6067 because of `nightly bot`. `make a github actions workflow that runs on every commit` puts `command-bots-create` third at 0.58, behind sk-git and sk-code, through `make a workflow` and `on every commit`. `make a workflow for the onboarding docs` puts `command-bots-create` second. | These are wrong offers in the top 3. The slice's `false_offer` stays 0/57 because no corpus row covers these phrasings. | Narrow the phrases: `nightly bot` to `schedule a nightly bot`, and `on every commit` to `bot on every commit`. Also consider a negative golden case for a CI workflow prompt. |
| F4 | P2 | `.skilled/skills/system-skilled-advisor/runtime/scripts/fixtures/gate2-golden-prompts.jsonl:42`, `acceptance-criteria.md:60` | AC-007 says both prompts "lead with a bots command at top 1". The standing-approval case also accepts the hub `system-skilled-bots`, and it passed on the base before any change (`tasks.md` T003). | No test pins the new `standing approval` signal: reverting it keeps the suite green. The AC wording claims more than the test checks. | Set `expectedSkillAny` to `["command-bots-run"]`, which the live probe already gives, or reword AC-007. |
| F5 | P2 | `decision-record.md:77` and the alternatives table | ADR-001 says "vocabulary, phrase boosts and a scorer rule were each measured or weighed". It never weighs the hub row's own vocabulary (system-skilled-bots `graph-metadata.json`), which has the graph and derived lanes that a command row lacks. I measured the nearest existing hub phrase: `schedule a bot to run the deep review` gives the hub 0.6915 and system-deep-loop 0.7296. So the conclusion probably holds, but the record does not show it. | The waiver's reasoning is right on the numbers I checked: 0.42 + 0.28 = 0.70, minus 0.08, gives 0.62, under 0.728. But it leaves out the one cheap option that stays in vocabulary. | Add the hub-vocabulary row with this measurement. |
| F6 | P2 | `tasks.md:63` (T012) | The evidence says validate gave "Errors 0, Warnings 0". `validate.sh --strict` now prints Errors 0, Warnings 1 (`LEVEL_MATCH: decision-record.md present but Level 1 declared`), because the ADR was added after that run. | The evidence is stale. RESULT is still PASSED. | Update the evidence line, or raise the level. |
| F7 | P2 | `.skilled/skills/system-skilled-advisor/runtime/scripts/routing-accuracy/command-routing-baseline.json:4` | `capturedAtSha` names the base `4507185e285`, but the counts come from the changed tree. The tool writes HEAD at capture time, and the change was not yet committed then. | Someone tracing the baseline lands on a commit that does not reproduce it. The data itself is right (see below). | Re-capture after the commit, or accept it and note it in the summary. |
| F8 | P2 | `.skilled/skills/system-skilled-advisor/runtime/scripts/command-bridges/derive-command-bridges.cjs:775-779` | The refusal for a listed name with no `command-metadata.json` has no test. The drift guard tests only the standalone-skill branch (`sk-prompt`). | The README promises this refusal. A regression there would pass silently. | Add `expect(() => metadataBridgedHubs(['no-such-hub'], metadata)).toThrow('metadataBridgedHubs names no-such-hub')`. |

## What I verified and how

- **Generator correctness.** The `metadataBridgedHubs` refusal accepts only a hub with metadata. `assertNoBridgedHandRows` skips doctor rows and checks both the TypeScript and Python lists. The slash-command prefix is added only when `!record.standalone`. Bots metadata holds no slash string, so nothing is duplicated.
- **Other hubs unchanged.** The diff of `command-bridges.generated.json`, `projection.ts` and `skill_advisor.py` touches only the four `command-bots-*` entries.
- **Orders and counts unchanged.** Orders are the same as on the base: TypeScript 41-44, Python 52-55, no duplicates, and the active counts stay 51 and 57.
- **Generated files match the tool.** `derive-command-bridges.cjs --check` prints `"status": "fresh"`, `changed: []`, exit 0, and its freshness check covers the JSON, `projection.ts`, `skill_advisor.py` and `command-attach.ts`. `skill_graph_compiler.py --validate-only` prints VALIDATION PASSED, exit 0. The compiler reads only `graph-metadata.json`, which no skill changed. `ci-skill-root-metadata.cjs` gives checked=14 passed=14 failed=0.
- **Routing baseline: gains only.** I re-ran `capture-command-routing-baseline.mjs` to stdout. Its output equals the committed file except `capturedAtSha`. Against the base, exactly one row changed, `cmd-bots-create-plain-tune-02`, with top3 and offered going from false to true. `plain_reach_top3.tune` goes from 19 to 20. `agreement.total` goes from 10 to 11 with `correct` still 4: the new row is an offer that ranks below a skill other than its owner, not a lost prompt. Typed and holdout counts are unchanged, and false_offer is 0/57.
- **Advisor tests.** `npx vitest run tests/routing-golden-prompts.vitest.ts tests/command-bridges-drift-guard.vitest.ts tests/command-routing-slice.vitest.ts` gives 3 files, 62 passed, exit 0. The dist build matches HEAD: it contains the `nightly bot` signal.
- **Typechecks.** Advisor `npm run typecheck` exits 0. Bots `npm run typecheck` exits 0.
- **Bots tests.** `npx vitest run --no-coverage tests/recipe-gate.vitest.ts tests/first-run-setup.vitest.ts tests/capability-report.vitest.ts` gives 3 files, 125 passed, exit 0. `recipe-instantiate.cjs --check` prints PASS for all 7 recipes.
- **REQ greps.** `rg -c "name: '/bots:" projection.ts` exits 1 with no output. `rg -c 'isolation: shared'` over both recipes exits 1 with no output.
- **3,600 s ceiling.** It comes from `executor-config.ts:96` (`.max(3600)`), and `bot.txt` states it in its text.
- **Worktree isolation.** `isolation.ts` keeps a dirty tree, so the review files survive the run, and a resumed `review-then-fix` run takes back its parked tree.
- **ADR-001 numbers.** I scored the dist build in force-local mode on the HEAD scorer. `schedule a nightly bot to run the deep review` gives system-deep-loop 0.7285 (explicit 0.42, lexical 0.28, derived 0.028) and `command-bots-schedule` 0.56 (explicit 0.42, lexical 0.14). The 0.08 command penalty is at `fusion.ts:1424` and the PHRASE_BOOSTS bound [-1.0, 2.0] is at `explicit.ts:87`. The top-3 waiver is consistent with these numbers. AC-001 is superseded by AC-007 and AC-008 rather than marked met, and the scorer rule is written as a proposed operator follow-up with no code, so the AC split is honest. The open points are F4 and F5.
- **Flaky tests.** I ran `command-behaviour-guards` and `hooks/directive-lifecycle` together three times at HEAD: 78/78, 78/78, then 1 failed of 78. The failure was `arena builder > builds a source whose tracked listing passes the default buffer`, which took 126 s. That case builds a synthetic 6000-file git repo in a temp folder and reads no changed file. Neither test file nor anything it imports changed between base and HEAD. The only changed file reachable from these imports is `command-bridges.generated.json`, read for owners, and the owners did not change. `directive-lifecycle` passed 3/3 and imports only hook libraries. I did not run either test on base content. I conclude both are equally flaky on the base because their inputs are the same, and that the change does not make them worse.
- **Comment hygiene.** The added lines in the changed `.cjs`, `.ts` and `.py` files carry no spec paths, ids or phase numbers.
- **Spec validation.** `validate.sh --strict` on this child prints RESULT: PASSED, Errors 0, Warnings 1 (see F6).
- **Bots state.** No `bots` command was run. `recipe-instantiate.cjs --check` (and the recipe-gate test) run `bot-check.cjs` on temp checkouts. That checker only lists the gate identity's queue folders under the default state root; it does not write. I ran it without a throwaway `SKILLED_BOTS_STATE_ROOT`. My scorer probe temp folders are deleted.
- **Not run.** The whole bots suite and the whole advisor suite. Per the task, those run on the integration branch.

Initial review counts: p0=0, p1=2.

## Re-check after d3de9437a4e, c96cec8aa00 and the merge 5aeaf4de7aa

Every probe and test below ran with a fresh `SKILLED_BOTS_STATE_ROOT` and `HOME` under the session scratchpad, deleted afterwards. I ran no `bots` command, no codex and no paid model call.

### Finding status

| ID | Status | Evidence |
|----|--------|----------|
| F1 | Fixed | `recipe.json` declares `spec_folder` as required. `bot.txt` binds `spec_folder: {{spec_folder}}` and the body passes `--spec-folder={{spec_folder}}`. The new test `refuses a scheduled deep review with no spec folder` checks the `parameter-missing` refusal and that no BOT.md is written. The gate makes the sample `specs/nightly-review/spec.md` only inside its temp checkout (`recipe-instantiate.cjs:296-302`), with `..` and absolute paths refused. |
| F2 | Fixed for the shipped `runtime: {kind: cli-codex}`, with a residual (N1, N2) | The dispatch ban is gone. The body routes iterations through the cli-codex branch's PRE-DISPATCH RULE (`deep-review.yaml:1889`). The adversarial trace is below. |
| F3 | Partly fixed (P2 open) | `on every commit` became `bot on every commit` and `nightly bot` became `schedule a nightly bot`. On the HEAD dist, `run my nightly bot` and `make a github actions workflow that runs on every commit` no longer offer a bots command. `make a workflow for the onboarding docs` still puts `command-bots-create` second at 0.56 behind sk-doc, through `make a workflow`, which this change activated. |
| F4 | Fixed | `golden-bots-standing-approval` now expects only `command-bots-run`. |
| F5 | Fixed | ADR-001 adds the hub-vocabulary row with the 0.6915 / 0.7296 measurement, and the five-checks text says what was measured and what was weighed. |
| F6 | Fixed | The T012 evidence now says Warnings 1 (`LEVEL_MATCH`), which matches `validate.sh --strict`: Errors 0, Warnings 1, RESULT: PASSED. |
| F7 | Fixed | `capturedAtSha` is `d3de9437a4e`. A fresh capture at the merge HEAD equals the committed file except that sha. Against `4507185e285` the only diffs are still the gains: plain tune top3 19 to 20, and agreement total 10 to 11 with correct still 4. |
| F8 | Fixed | The drift guard asserts `metadataBridgedHubs(['no-such-hub'], ...)` throws. |

### AC-007 wins kept and the contradiction test

- **AC-007 wins kept.** HEAD dist, force-local: `make my bot post to slack when the commit lands` gives `command-bots-create` 0.70 first, then sk-git 0.596. `grant the bot standing approval to send` gives `command-bots-run` 0.588 first. The nightly prompt still has `command-bots-schedule` second at 0.56, inside its top3 pin. Golden, drift guard and slice give 3 files, 62 passed, exit 0.
- **The contradiction test fails on the old text.** I lifted `SPEC_FOLDER_WORKFLOW`, `DISPATCH_BAN` and `workflowContradictions` verbatim from `recipe-gate.vitest.ts` and ran them on the `dd5b5665a56` `bot.txt`: `["spec-folder-unbound","dispatch-banned"]`. On the HEAD `bot.txt` they return `[]`. So the test `never pairs a workflow with an order the workflow cannot follow` would have failed on the old recipe.

### Adversarial trace of the F2 fix

**(1) Can a non-codex bot spawn codex or select a GPT model through another provider?**

- **`native` bots never run.** A `native` runtime is refused at run time as `executor-kind-native` (`posture.ts:95-96`). The template says the same.
- **Every other bot kind gets a dispatch stack.** Each `cli-*` bot child starts through `runAuditedExecutorCommandAsync`, whose env is `buildExecutorDispatchEnv(kind, ...)`. That env sets `SPECKIT_CLI_DISPATCH_STACK` to the bot's own kind (`executor-audit.ts:1188`) and keeps only that kind's key prefixes.
- **Guard verdicts measured (no spawn).** I called `buildExecutorDispatchEnv` and `validateExecutorDispatchAllowed` through tsx, with a nested `cli-codex` dispatch:
  - From a `cli-codex` bot child, the dispatch is refused (`recursion-guard-stack`).
  - From a `cli-claude-code`, `cli-opencode` or `cli-pi` bot child, the dispatch is ALLOWED, and no `OPENAI_API_KEY` reaches that child.
- **What would spawn codex.** On a bot whose runtime an operator changed to a non-codex kind, nothing in code stops `dispatch-iteration.cjs --executor cli-codex`. Only the YAML prose rule does: it says to work in-process when `SPECKIT_CLI_DISPATCH_STACK` is present, and that variable is present for every `cli-*` bot. If the child skips that rule and runs the script, it starts `codex exec` per iteration with `CODEX_DEFAULT_MODEL` `gpt-6-luna` (`fanout-run.cjs:4197`). It runs on the operator's own codex login, since the child env carries no OpenAI key.
- **Provider.** That path goes through the codex CLI, the GPT provider's own client. Nothing in the bots or deep-loop code routes a GPT model through DevPass or any other non-GPT provider. Which provider the operator's codex config selects is UNKNOWN: I did not read the real `~/.codex`.
- **On the shipped recipe.** With its `cli-codex` runtime, the script is refused before any spawn or receipt, so no codex or GPT call can start from the iteration step.

**(2) Supported contract, or an accident of the recursion guard?**

- **What the contract says.** The in-process route is written into the cli-codex branch's PRE-DISPATCH RULE, and its trigger list names `SPECKIT_CLI_DISPATCH_STACK` explicitly. `loop-protocol.md:301` states the same rule, "the lineage is the executor, so it works in-process". So the bot child meets a documented trigger rather than slipping through a guard gap.
- **Where it falls short.** Both texts are framed for fan-out lineages. A bot child is not one: it has no `SPECKIT_FANOUT_LINEAGE_ID` and no fanout write containment.
- **Only the codex branch has the rule.** The claude-code and opencode branches have no PRE-DISPATCH rule. For them the own-kind dispatch is refused by the stack layer with exit 3, a route error. So the route is supported for codex only, by the env clause, and no run has shown it end to end. The spec's open question still covers that run.
- **Honest alternatives.** `--executor=cli-codex` already is the bot's own kind, which is the honest value for this recipe. `--executor=native` dispatches a `deep-review` agent with `model: opus` (`deep-review.yaml:1817-1820`), which a codex child cannot do. `review.md` and its YAML document no other inline option. So the current value is the most honest one available. What remains is that nothing ties it to the runtime (N1).

**(3) Does the recipe text tell the truth about who runs the iterations?**

- **For the shipped runtime: yes.** "You are already the cli-codex executor" holds. "The workflow's cli-codex branch has you run each iteration in this process" matches the PRE-DISPATCH RULE, whose trigger holds. "Its recursion guard refuses a codex started from inside a codex run" holds: I measured `recursion-guard-stack`. The recipes README says the same.
- **If an operator changes `runtime.kind`: no.** All three sentences become false, and the stated reason, that the guard refuses, no longer applies. That pushes the child toward the script and an unchosen codex spawn.

### New findings

| ID | Severity | File:line | What is wrong | Why it matters | Suggested fix |
|----|----------|-----------|---------------|----------------|---------------|
| N1 | P2 | `.skilled/skills/system-skilled-bots/assets/recipes/scheduled-deep-review/bot.txt:5`, `:12` | `--executor=cli-codex` and "You are already the cli-codex executor" are fixed text. Nothing checks them against `runtime.kind`. | After a runtime edit, the measured guard lets a nested codex start, and only prose stops it (see (1)). The shipped recipe is safe. | Add a recipe-gate assertion that the body's `--executor=` value equals `runtime.kind`. Add one line to the recipes README: the recipe supports `cli-codex` only, and changing the runtime breaks it. |
| N2 | P2 | `.skilled/commands/deep/assets/deep-review.yaml:1889` (owned by deep-loop) | The bot route depends on a rule written for fan-out lineages and present only in the cli-codex branch. | If deep-loop narrows that rule to true lineages (for example, by checking `SPECKIT_FANOUT_LINEAGE_ID` only), the recipe silently starts running into the stack refusal. | Ask the deep-loop owner to name a non-lineage executor child in the rule's contract, or keep N1's test plus the open question's manual run as the guard. |

### Checks run on the re-check

- Bots tests: `vitest run --no-coverage` on recipe-gate, first-run-setup and capability-report gives 3 files, 128 passed, exit 0.
- `recipe-instantiate.cjs --check` prints PASS for all 7 recipes, exit 0.
- Bots typecheck: exit 0.
- Advisor tests: golden, drift guard and command-routing-slice give 62 passed, exit 0. The dist build contains `schedule a nightly bot`.
- Advisor typecheck: exit 0.
- `derive-command-bridges.cjs --check` reports fresh, with nothing changed.
- `validate.sh --strict` prints RESULT: PASSED, Errors 0, Warnings 1.
- The throwaway state root stayed empty after every run. Only `.npm` appeared under the throwaway HOME.

COUNTS p0=0 p1=0
