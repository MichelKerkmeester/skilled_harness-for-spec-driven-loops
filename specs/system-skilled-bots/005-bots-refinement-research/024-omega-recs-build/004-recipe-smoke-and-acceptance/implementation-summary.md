---
title: "Implementation Summary"
description: "Every shipped bots recipe now runs once through the codex stub with the network off, and an author can hold one bot to an optional expected outcome that runs only when they ask for it."
trigger_phrases:
  - "recipe smoke and acceptance implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/004-recipe-smoke-and-acceptance"
    last_updated_at: "2026-12-21T22:45:00Z"
    last_updated_by: "open-ends-closeout"
    recent_action: "Closed the phase on the whole-suite runs of 2026-12-21"
    next_safe_action: "None, the phase is complete"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/tests/recipe-smoke.vitest.ts"
      - ".skilled/skills/system-skilled-bots/runtime/tests/acceptance.vitest.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/acceptance.ts"
      - ".skilled/bin/bots.cjs"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "024-004-verification"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 004-recipe-smoke-and-acceptance |
| **Completed** | 2026-12-13 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A shipped recipe is now proven by a run, not only by its parse. Seven recipe folders are filled into temp checkouts and each one runs once through the codex stub inside a child whose network is denied, so a recipe that a missing secret, an unresolvable skill reference, a failing precheck or a worktree that will not start would refuse, fails in the suite instead of on the operator's first fire. Beside that, an author can leave an optional `acceptance.json` beside a bot's `BOT.md`, and `bots run <id> --acceptance --yes` runs that bot once and prints whether the run met the stated expectation.

### Phase 4: recipe-smoke-and-acceptance

The smoke reads `assets/recipes/` from disk, so a recipe added to the gallery is covered with no edit. It picks a network-off mode by measuring one: the same loopback connect that reaches a listener without a mode must be refused with it, and a connect to a documentation address must be refused too. `sandbox-exec` passes both on this host and the run prints `network-off: sandbox-exec`. When no whole-tree mode is available the Node preload guard runs and its label says how far it reaches, so the smoke never skips for want of a guard.

An acceptance stub states what one run should produce. Reading it and judging a finished run are kept apart, and neither starts anything: the checker only reads the file, and the only path that runs a bot against its stub is a hand-typed `bots run <id> --acceptance --yes`. The cost line prints before the `--yes` gate, so a run that could bill never starts by accident.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-skilled-bots/runtime/tests/recipe-smoke.vitest.ts` | Created | The mode probe, one stub run per recipe folder, the deep-loop admission rule and the fake-secret scan |
| `.skilled/skills/system-skilled-bots/runtime/tests/fixtures/network-off/deny-net.cjs` | Created | The fallback Node preload guard that refuses every socket and lookup that is not loopback |
| `.skilled/skills/system-skilled-bots/runtime/tests/acceptance.vitest.ts` | Created | The stub reader, the judge, the manual prompt, the CLI cases and the never-automatic guard |
| `.skilled/skills/system-skilled-bots/runtime/lib/acceptance.ts` | Created | Reads and validates `acceptance.json`, then compares a finished run with its expectation |
| `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts` | Modified | An optional `prompt` on a manual request, fed in at the queued-prompt seam |
| `.skilled/bin/bots.cjs` | Modified | `--acceptance` and `--yes` on `run`, the cost line, the verdict line and the usage text |
| `.skilled/skills/system-skilled-bots/runtime/tests/fixtures/golden/cli-plain-output.txt` | Modified | The run usage line gains the two options |
| `.skilled/skills/system-skilled-bots/scripts/bot-check.cjs` | Modified | Loads `acceptance`, prints `PASS: acceptance` or `FAIL: acceptance-invalid` and runs nothing |
| `.skilled/skills/system-skilled-bots/scripts/fixtures/acceptance-invalid/` | Created | One defect fixture: a stub with an unknown key, plus the bot and repo config that carry it |
| `.skilled/skills/system-skilled-bots/runtime/tests/bot-check.vitest.ts` | Modified | Registers the new defect fixture |
| `.skilled/skills/system-skilled-bots/skilled-bot-creation/references/bot-definition.md` | Modified | The `acceptance.json` shape, who runs it, and the one outcome `answerContains` can be held to |
| `.skilled/skills/system-skilled-bots/USER-GUIDE.md` | Modified | The acceptance run, its cost line, the one outcome `answerContains` can be held to and the paths that never run a stub |
| `.skilled/skills/system-skilled-bots/runtime/tests/README.md` | Modified | Rows for the two new test files |
| `acceptance-criteria.md` | Modified | Every row `Met`, and AC-009's verification search rewritten as two `-e` patterns because the pipe it held broke the table's column count |
| `tasks.md` | Modified | The verification phase, the checklist and the completion criteria closed with their results |
| `spec.md` | Modified | Status `Implemented` |
| `goal.md` | Modified | The verification log: the before-change counts, the ten smoke runs and the mode |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The smoke ran first, then the acceptance, checker and golden files, then all five targeted files together, then typecheck. The smoke then ran ten times in a row to find out whether it is stable or merely lucky. The before-change comparison came last: a `git archive HEAD` tree in a temp folder, with the two new test files copied in and the dependency roots linked, run against the unmodified CLI and runner.

Every bots path in these runs used a throwaway `HOME` and `SKILLED_BOTS_STATE_ROOT` under `$TMPDIR`, and the tests build their own temp worlds inside that. Nothing touched a real state root, a real credential, a real message, a real host or a paid API.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| A new `recipe-smoke.vitest.ts` rather than an addition to `recipe-gate.vitest.ts` | The deep-loop track also edits the gate's shipped list, and a shared file would have made both tracks rebase against each other for no gain |
| The network-off mode is measured, not detected | A mode that is present can still let a socket out, so the probe compares one connect with the mode and one without it, and prints the mode that really denied |
| The deep-loop recipe is smoked for admission only | A `/deep:*` run is not reproducible, so comparing its answer with a recording would fail for reasons the smoke does not control |
| A stub runs only through `bots run <id> --acceptance --yes` | A schedule, drain, chain, checker or create path that could reach a stub would turn a paid run into a side effect of something else |
| The cost line prints before the `--yes` gate | The operator sees what the run bills as before deciding, and a refusal names the missing flag rather than running first |
| Loopback stays open under the Node guard | The guard's job is the off-host address; closing loopback as well would break a child's own local ports for no security gain, so its label says it covers the one process it wraps only |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

Read from the worktree root and from `$R`, which is `.skilled/skills/system-skilled-bots/runtime`.

| Check | Result |
|-------|--------|
| `(cd $R && npx vitest run tests/recipe-smoke.vitest.ts)` | 12 passed, 0 failed, exit 0, `network-off: sandbox-exec`, 56.77 s on the final tree, against 99.96 s and 97.79 s on busier runs |
| `(cd $R && npx vitest run tests/recipe-smoke.vitest.ts -t 'runs every recipe')` | 7 passed, 5 skipped (12), 0 failed, exit 0, one case per recipe folder, 84.84 s |
| `(cd $R && npx vitest run tests/acceptance.vitest.ts tests/bot-check.vitest.ts tests/cli-golden-output.vitest.ts)` | 3 files passed, 113 passed, 0 failed, exit 0, 222.74 s |
| `(cd $R && npx vitest run tests/recipe-smoke.vitest.ts tests/acceptance.vitest.ts tests/bot-check.vitest.ts tests/cli-golden-output.vitest.ts tests/recipe-gate.vitest.ts)` | 5 files passed, 156 passed, 0 failed, exit 0, read before the review fixes and not re-run after them |
| `(cd $R && npx vitest run tests/acceptance.vitest.ts -t 'preview')` | 1 passed, 21 skipped (22), 0 failed, exit 0 |
| Ten consecutive smoke runs | 10 passed and 0 failed each, exit 0 each, durations 33.14 s to 99.62 s, every one under 120 s, read before the review fixes |
| `npm --prefix $R run typecheck` | exit 0, no diagnostics |
| Base commit, both files absent | `tests/recipe-smoke.vitest.ts` exit 1 and `tests/acceptance.vitest.ts` exit 1, each with no test file to run |
| Base commit, both files copied in | `tests/acceptance.vitest.ts` 7 failed and 13 passed, exit 1, the failures being the CLI cases whose `--acceptance` the unmodified `bots.cjs` refuses as an unknown option |
| Base commit, the smoke copied in | 10 passed, 0 failed, exit 0: the smoke proves shipped behaviour the base commit already had, so its before-change failure is the file's absence, not an assertion |
| `rg -c '^\| REQ-' spec.md` | 9 |
| `git diff -U0 -- .skilled` under the ephemeral-label pattern | nothing |
| The seven new source files under the ephemeral-label, bypass and secret patterns | nothing |
| `git diff` under the bypass and secret patterns | nothing |
| `find scratch -type f` | `.gitkeep`, `deny-net-guard.cjs`, `network-off-probe.mjs` and `network-off-probe.txt`, which are the probe the goal log names |
| `(cd $R && npx vitest run tests/recipe-smoke.vitest.ts -t 'Node guard')` with the wrapper restored to the HEAD shape | 3 failed, exit 1: the shape case saw the extra program, the connect printed `error (Node.js v26.13.0)`, and the recipe run ended `the run child printed no outcome` |
| `(cd $R && npx vitest run tests/acceptance.vitest.ts -t 'answerContains')` before the parser fix | 1 failed, exit 1, `Error: the read accepted the stub` |
| `(cd $R && npx vitest run tests/acceptance.vitest.ts -t 'malformed stub')` before the parser fix | 1 failed, exit 1, exit 1 where 2 was expected: the stub ran and failed its verdict instead of being refused |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:review-response -->
## Review Response

`review/review.md` raised two P1s and three P2s. Each fix carries a case that fails without it, and the before-change result is the row above that names the failure it printed.

| Id | Was | Fix | Case that pins it |
|----|-----|-----|-------------------|
| R-01 | Both places that wrapped a child built `[...mode.args, process.execPath, ...]`, which is right for the two OS sandboxes and wrong for the Node guard, whose command is already the interpreter. Under the fallback the line read `node --require deny-net.cjs /path/to/node -e ...`, so Node parsed the binary as a script. | `NetworkMode` gains `wrapsProgram`, false for the guard and true for the two sandboxes, and one `wrapped()` helper builds every wrapped command line for both the probe and the run child. | `wraps a program only for a mode that is told which program to exec`, `refuses a remote connect and still reaches loopback, so the fallback really runs` and `runs a recipe to completion under the guard, so the fallback path is not only shaped` |
| R-02 | `answerContains` was accepted on `awaiting-decision` and `refused`, where the judge is handed no answer, so the stub could never pass and failed with a cause that read as the bot's fault. Both docs described the shape as legal. | `readAcceptance` refuses it as `acceptance-invalid` with the cause `expect.answerContains needs expect.outcome completed`. An empty list still passes, because it pins nothing. Both docs state the rule and that a parked run is pinned by its `outcome` alone. | `refuses answerContains on an outcome that carries no answer to hold`, and the same stub through the CLI in `refuses every malformed stub before the cost line, starting nothing` |
| R-03 | The deep-loop case and the fake-secret case each called `smoke()` again for a recipe the per-recipe case had already run, so two recipes ran twice and bought no new assertion. | Both conditions became claims selected from the recipe's own filled definition inside the single per-recipe case, and a `claimsOf` comparison refuses a fill that changed which conditions apply. Two extra full runs became one fallback run, so the file carries three more cases than it did while taking 99.96 s against the 99.03 s its ten cases took. | `runs every recipe once as a manual run with the network off: <recipe>` and `ships a recipe that starts a deep-loop workflow and one that declares a secret` |
| R-04 | AC-007's Given named five refusal inputs, and only two of them ran through `--acceptance --yes`. | The three parser-level inputs run through the CLI as well, each asserting exit 2, an empty stdout and no stub receipt. The row keeps the Given it had. | `refuses every malformed stub before the cost line, starting nothing` |
| R-05 | AC-009 quoted four `bot-definition.md` lines for a search that prints three. | The row quotes the command's own output: three lines at `:42`, `:72` and `:85`, and one at `USER-GUIDE.md:632`. | the `rg -n 'acceptance.json'` row in `acceptance-criteria.md` |
<!-- /ANCHOR:review-response -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **A stub compares text, not intent.** A stub that names only an outcome passes a run whose answer is unrelated. Add `answerContains` lines when the answer's content matters.
2. **The fallback guard wraps only the one process it is loaded into.** On a host with neither `sandbox-exec` nor `unshare -rn`, the executor the smoke dispatches and any subprocess it starts keep their network, because `--require` patches only the process it is loaded into and the dispatch env does not pass it on. The label the smoke prints says so, so a run is never claimed to be more contained than it was. The fallback itself is now executed on every run of the file rather than only on a host that needs it: one case runs a recipe to completion under the guard.
3. **The smoke proves admission and completion.** A recipe that runs and ends `completed` with its posture and receipt in place is not proven to have done anything useful, and the `/deep:*` recipe is not compared with any recording.
4. **One spec edge case has no counterpart.** The spec expects a recipe whose trigger kind refuses a manual run to be driven as a queued request. Every shipped recipe runs as a manual run and none is refused by its trigger kind, so no such case exists here.
<!-- /ANCHOR:limitations -->

---
