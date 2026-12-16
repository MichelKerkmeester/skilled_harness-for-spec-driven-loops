---
title: "Review: 004-recipe-smoke-and-acceptance"
description: "Independent review of the built child before merge."
trigger_phrases:
  - "004-recipe-smoke-and-acceptance review"
importance_tier: "normal"
contextType: "general"
---
# Review: 004-recipe-smoke-and-acceptance

Reviewed `git diff 76778e179c3..HEAD` (one commit, `2ecea3f2297`) in the build worktree `741-r024-004`, against `spec.md`, `plan.md`, `tasks.md`, `acceptance-criteria.md`, `goal.md` and `implementation-summary.md`. Lenses: the review floor's correctness and failure-path checks, security (no secret on a written or printed surface, fakes only, no bypass mode), backward compatibility of the CLI surface and of the files other code reads, and whether each new case fails without the change.

Verdict: two P1s and three P2s, no P0. Every acceptance row is met as its Verification cell reads; AC-007's Given clause overstates what the cited run covers (R-04) and AC-009's quoted count is one line high (R-05). Both P1s are on paths this host never runs, which is why a green suite does not contradict them.

## Findings

| Id | Severity | File:line | What is wrong | Why it matters | Suggested fix | Status |
|----|----------|-----------|---------------|----------------|---------------|--------|
| R-01 | P1 | `.skilled/skills/system-skilled-bots/runtime/tests/recipe-smoke.vitest.ts:177` and `:349` | Both places that wrap a child build the argv as `[...mode.args, process.execPath, ...]`. That is right for `sandbox-exec` and `unshare -rn`, which are told the program to exec, and wrong for the `node-guard` mode, whose `command` is already `process.execPath`. Under the fallback the line becomes `node --require .../deny-net.cjs /path/to/node -e ...`, so Node reads the node binary as its entry script. Reproduced against the shipped fixture: that form printed `SyntaxError: Invalid or unexpected token`, while `node --require .../deny-net.cjs -e ...` printed `guard-ok`. | REQ-002 and decision D2 both promise the smoke never skips for want of a guard: when no whole-tree mode passes its probe it runs under the Node preload guard and prints `network-off: node-guard (node children only)`. On a host where `sandbox-exec` is absent and `unshare -rn` is refused (Linux without unprivileged user namespaces, a container, a later macOS), the probe records `error (...)` for the guard instead of `connected`, so the probe case fails both of its assertions, and every recipe case throws before the run child starts. The fallback is the one mode meant to make the file portable off this Mac, and no case reaches it here. The guard file itself is sound: run directly it refused a connect to `192.0.2.1:81` and a `dns.lookup` of `example.com`, both `ERR_NETWORK_DENIED`. | Give `NetworkMode` a flag such as `wrapsProgram` (true for the two OS sandboxes, false for the guard) and build `[...(mode.wrapsProgram ? [process.execPath] : []), ...]` in both places, or store the complete prefix per mode. Add one case that forces the fallback, for example an override read from the environment that narrows the mode list, so the branch is covered. | Open |
| R-02 | P1 | `.skilled/bin/bots.cjs:4849`, `.skilled/skills/system-skilled-bots/runtime/lib/acceptance.ts:158-166`, docs at `.skilled/skills/system-skilled-bots/skilled-bot-creation/references/bot-definition.md:72` and `.skilled/skills/system-skilled-bots/USER-GUIDE.md:632` | `answerContains` is judgeable only for a `completed` outcome, because the CLI hands the judge `answer: null` for every other kind (`.skilled/bin/bots.cjs:4849`) and `RunOutcome`'s `awaiting-decision` arm carries no answer at all (`runtime/lib/runner.ts:361`). A stub naming `outcome: awaiting-decision` or `refused` together with `answerContains` is accepted by the parser and described as legal in both docs, and can never pass. Reproduced by calling the judge directly: `judgeAcceptance({expect:{outcome:'awaiting-decision',answerContains:['[NEEDS-DECISION]']}}, {kind:'awaiting-decision',answer:null})` returned `{'ok':false,'cause':'expected the answer to hold "[NEEDS-DECISION]"'}`. The parser's own case at `runtime/tests/acceptance.vitest.ts:53-63` blesses exactly that shape. | The obvious stub for a review-and-decide bot pins the decision marker on a parked run, which is the thing its author wants held. That stub reports `ACCEPTANCE: FAIL` on a run that parked exactly as intended, with a cause that reads as the bot's fault, and no case covers the combination, so the gap is invisible. It fails in the safe direction (never a false pass), which is why it is not P0. | Either read the parked question or answer text and judge it, or refuse `answerContains` on any outcome but `completed` with a named cause and say so in `bot-definition.md` and `USER-GUIDE.md`. Add one case pinning whichever behaviour is chosen. | Open |
| R-03 | P2 | `.skilled/skills/system-skilled-bots/runtime/tests/recipe-smoke.vitest.ts:444` and `:468` | The deep-loop case and the fake-secret case each call `smoke(name)` again for recipes the `it.each` at `:426` already ran, so `scheduled-deep-review` and `commit-reviewer` each run twice in one file run. | Two extra stub runs are about a fifth of the file's cost and buy no new assertion. Measured here: the unfiltered file took 99.03 s on a quiet host against NFR-P01's 120 s, and 143.78 s while other work was running, so the headroom is thin. | Fold those two conditions into the per-recipe case, selecting the extra assertions from the recipe's own definition, so each recipe runs once. Do not cache `smoke()` across cases: `afterEach` deletes every temp world the previous case built. | Open |
| R-04 | P2 | `.skilled/skills/system-skilled-bots/runtime/tests/acceptance.vitest.ts:216-250` against `acceptance-criteria.md` AC-007 | The row's Given names five refusal inputs and says `--acceptance --yes` runs on each: no stub, not JSON, an unknown key, a bad `expect.outcome` and a 4097-byte prompt. Through the CLI the tests cover two of the five (missing, unknown key); the other three are covered only at the parser, which is where the row's Verification cell points. | The row is the closure gate, so its Given should not claim an end-to-end check the cited run did not make. The refusal after `readAcceptance` is one code path, so the coverage is adequate and only the wording is wrong. | Either narrow the Given to the two CLI cases plus the three parser cases, or loop the CLI case over the three stub texts and assert exit 2 and no receipt for each. | Open |
| R-05 | P2 | `acceptance-criteria.md` AC-009 | The row's evidence says the first search printed "four lines for `bot-definition.md` and one for `USER-GUIDE.md`". Run as written it prints three lines from `bot-definition.md` (`:42`, `:72`, `:85`, five occurrences of the string) and one from `USER-GUIDE.md`. | The criterion is met, so this is a quoted count rather than a behaviour, but a closure row is read as measured evidence and a number a reader can reproduce in one command should match that command's output. | Change "four lines" to "three lines, five occurrences", or quote the command's own line count. | Open |

## Acceptance rows

| AC | Verdict | Evidence |
|----|---------|----------|
| AC-001 | Met | Seven recipe folders on disk, read by `recipeFolders()`. The filtered command printed `Tests 7 passed \| 3 skipped (10)`, exit 0, so one case per folder ran. The case asserts `completed`, the record path exists, `posture.executorKind` is `cli-codex` and a stub receipt exists for the run id. |
| AC-002 | Met | Both smoke runs printed `network-off: sandbox-exec`, and the probe case asserts the control connects while the chosen mode refuses both the loopback and the documentation address. Met for this host; the fallback branch is R-01. |
| AC-003 | Met | The deep-loop case asserts the record, `posture.executorKind`, `posture.sandbox` and that the stub receipt's prompt holds the workflow token, and reads no answer. Passed in the unfiltered run. |
| AC-004 | Met | The secret case asserts `posture.secretsUsed` equals the declared name, then finds the fake value in no file under the run folder, no file under the state root outside the vault, no run record and no printed line. Passed. The stub's own receipt under the throwaway `HOME` does hold the value inside `env`, which is the fixture standing in for an executor's environment and is outside the three surfaces the row names. |
| AC-005 | Met | `npx vitest run tests/acceptance.vitest.ts -t 'preview'` printed `Tests 1 passed \| 19 skipped (20)`, exit 0. The case asserts the cost line, `REFUSED: acceptance-needs-yes`, exit 2 and a stub receipt count of 0. |
| AC-006 | Met | The pass and fail cases passed inside the three-file gate (111 passed). The fail cause is `expected completed, got awaiting-decision` and exit 1. |
| AC-007 | Met as its Verification cell reads, partially as its Given reads | The CLI cases cover a missing stub and one invalid shape; the checker covers a good stub and the `acceptance-invalid` fixture. R-04 records the wording gap. |
| AC-008 | Met | The guard case fires a schedule, drains a queued request and runs the checker for two scoped bots, then proves the marker reaches only the on-request run, at a stub count of 3. Passed. |
| AC-009 | Met | `rg` printed three `acceptance.json` lines from `bot-definition.md` (`:42`, `:72`, `:85`) and one from `USER-GUIDE.md`, plus the two README rows at `:73` and `:139`. The row's own count for `bot-definition.md` is one too high (R-05). The stub keys, both options, the cost line and the create mode's write-but-never-run rule are all stated in the two docs. |

## What I verified and how

### Commands run, in the worktree's runtime, with a throwaway `HOME` and `SKILLED_BOTS_STATE_ROOT` under `$TMPDIR`

| Command | Result | Exit |
|---------|--------|------|
| `npx vitest run tests/recipe-smoke.vitest.ts` | 1 file, `Tests 10 passed (10)`, `network-off: sandbox-exec`, 99.03 s | 0 |
| `npx vitest run tests/recipe-smoke.vitest.ts -t 'runs every recipe'` | `Tests 7 passed \| 3 skipped (10)`, `network-off: sandbox-exec`, 73.71 s | 0 |
| `npx vitest run tests/acceptance.vitest.ts tests/bot-check.vitest.ts tests/cli-golden-output.vitest.ts` | 3 files, `Tests 111 passed (111)` | 0 |
| `npx vitest run tests/acceptance.vitest.ts -t 'preview'` | `Tests 1 passed \| 19 skipped (20)` | 0 |
| `npm --prefix $R run typecheck` | `tsc --noEmit` printed no diagnostics | 0 |

An earlier unfiltered smoke run with other work in flight printed the same 10 passed at 143.78 s, so the file's own duration varies with the machine; the quiet number is the one above.

### Does each new case fail without the change

Built a base tree from `76778e179c3` with `git archive`, linked the dependency roots, copied in the two new test files, `runtime/lib/acceptance.ts` and the network fixture, and left `bots.cjs` and `runner.ts` at base.

- `tests/acceptance.vitest.ts` printed `Tests 7 failed | 13 passed (20)`, exit 1. The seven are the two manual-prompt cases, the four `bots run --acceptance` cases and the never-automatic case. The base CLI answers `bots: unknown option: --acceptance` and exits 2, checked directly against the base file. Without `lib/acceptance.ts` the file cannot import at all, which is the same statement from the other side.
- `tests/recipe-smoke.vitest.ts` is a different case and the packet says so: it is a test-only artifact that proves behaviour the base commit already has, so its before-change failure is its own absence, which `acceptance-criteria.md` records rather than claiming an assertion. I did not re-run it on the base tree.

### Security

- No secret literal in the diff (`token|secret|password|api_key` followed by a 12-character value found nothing), and no bypass or skip-permission flag anywhere in it.
- The manual prompt joins the same `texts` scan as a queued prompt (`runner.ts:2065-2074`), so a stored secret's literal is refused `body-secret` before a child starts. The acceptance case pins that, and the seam is one line rather than a second path.
- `--acceptance` cannot be combined with `--json` or `--schedule-index`, and `--yes` without `--acceptance` is a usage refusal. `run` stays in `CHILD_REFUSED_VERBS`, so a bot's own child cannot start an acceptance run.
- The preview refuses before any dispatch and the case asserts a stub receipt count of 0, so a run that could bill cannot start by accident.
- An acceptance stub is not approved or injection-scanned, which `spec.md` puts out of scope on the grounds that the operator types the run. No posture or permission is widened for it: the run goes through the ordinary manual path.

### Compatibility

- The run record gains no field, and an acceptance run records as an ordinary manual run.
- `RunRequest`'s manual arm gains an optional `prompt`; the other producers (`request-drain`, `answer`, `chain`, `bots.cjs`) are unchanged and typecheck proves no site narrows on it.
- The rewritten `requestPrompt` expression is equivalent for queued requests: the same string, the same `trim() !== ''` test.
- The usage text changed in the one place the golden pins and both golden lines were regenerated, so `cli-golden-output.vitest.ts` passes.
- The checker adds a line only for a folder that holds the file; the added invariant id sits in `HARD_INVARIANTS`, and `bot-check.vitest.ts` asserts the defect map equals that list, so the id and its fixture cannot drift apart.
- Comment hygiene holds: no spec path, phase number, task id, REQ or AC id in any added code comment (`git diff -U0 -- .skilled` under that pattern is empty). The only hit in the whole diff is the CHK-013 row in `tasks.md`, which quotes the check itself.

### Not verified here

- The whole suite, and the five-file gate that adds `recipe-gate.vitest.ts` (the coordinator's merge gate, and that file is untouched here).
- The `unshare -rn` and `node-guard` paths as the *chosen* mode: `unshare` is not installed on this host and `sandbox-exec` passed its probe, so R-01 rests on the argv reproduction and the code, not on a full fallback run.

COUNTS p0=0 p1=2

## Re-check

Re-checked `git diff 95516e4d575~1..HEAD` (one fix commit, `95516e4d575`, on top of `2ecea3f2297`) in this worktree against `spec.md` and `acceptance-criteria.md`. Every changed source, test and doc file was read in full, not from the diff alone. Lenses: whether each fix closes its finding, whether the new cases fail without the fix, new correctness and security issues, scope creep, and comment hygiene.

Verdict: R-01 through R-05 are fixed. Two new P2 findings remain (R-06, R-07). Both are latent on the shipped recipes and on this host, so neither contradicts the green targeted runs, but both are false-failure or false-assurance paths the fix introduced or left behind.

### Finding status

| Id | Severity | Verdict | Evidence |
|----|----------|---------|----------|
| R-01 | P1 | Fixed | `recipe-smoke.vitest.ts:127` adds `wrapsProgram`; `:130-147` sets it true for `sandbox-exec` and `unshare -rn` and false for `node-guard`; `:196-198` is the single `wrapped()` helper. The probe at `:205` and the run child at `:380` both go through it, so the guard argv is `[--require, deny-net.cjs, ...argv]` with no repeated interpreter. Three cases at `:503-537` exercise the guard: the argv shape, a connect refused off-host while loopback answers, and a recipe run to completion. Passed in the targeted run. |
| R-02 | P1 | Fixed | `acceptance.ts:129-135` refuses `answerContains` on any outcome but `completed` with cause `expect.answerContains needs expect.outcome completed`, after the list-of-strings check and before the prompt checks. `acceptance.vitest.ts:65-78` pins both non-completed outcomes and keeps an empty list legal; the same stub is refused through the CLI at `:281-301`. Both docs state the rule (`bot-definition.md:72`, `USER-GUIDE.md:632`) and say a parked run is pinned by its `outcome` alone. The parser case the finding cited now expects `completed`. |
| R-03 | P2 | Fixed | The two extra `smoke()` calls are gone. `admissionClaim` (`:460-474`), `claimsOf` (`:477-482`) and `noLeakClaim` (`:485-501`) run inside the single per-recipe case (`:540-556`); the only other recipe run is the guard case at `:528-536`, which uses a different mode. Cases went from 10 to 12 while recipe runs per file fell from 9 to 8. |
| R-04 | P2 | Fixed as its suggested fix reads | `acceptance.vitest.ts:281-301` loops four malformed stub texts through `bots run <id> --acceptance --yes`, each asserting exit 2, an empty stdout (no cost line) and a stub receipt count of 0. With the missing-stub and unknown-key cases at `:244-279` that covers all five inputs AC-007's Given names, and `acceptance-criteria.md:60` now says so. The three inputs other than `answerContains` were already refused at base, so this case is coverage; it fails on the base parser only through the `answerContains` iteration, which the fix commit's summary also states. |
| R-05 | P2 | Fixed | `acceptance-criteria.md:62` now quotes the command's own output. Ran the row's `rg -n 'acceptance.json' ...` and it printed three lines from `bot-definition.md` (`:42`, `:72`, `:85`) and one from `USER-GUIDE.md` (`:632`), exit 0; the README search printed `:73` and `:139`. |

### New findings

| Id | Severity | File:line | Failure scenario | Fix |
|----|----------|-----------|------------------|-----|
| R-06 | P2 | `.skilled/skills/system-skilled-bots/runtime/tests/recipe-smoke.vitest.ts:550-553` | The per-recipe case compares the claims read from the filled `BOT.md` two ways against the claims read from the shipped `bot.txt` (`expect(claims).toEqual(claimsOf(shipped))`). The fill replaces `{{token}}` placeholders with `recipe.json` sample values, and `VALUE_PATTERN` allows `/`, `.` and spaces, so a valid recipe whose sample supplies the workflow path or secret name (for example `Read {{workflow}} in full` with `workflow: .skilled/commands/deep/review.md`) matches a rule only after the fill; its per-recipe case then fails on the equality even though the recipe gate accepts it and every filled claim would be asserted correctly. No shipped recipe hits this because all seven write `.skilled/commands/deep/review.md` and `secrets: github-token` literally. | Compare one way to guard against a claim disappearing during the fill, `for (const claim of claimsOf(shipped)) expect(claims, name).toContain(claim)`, then assert every claim the filled body carries. An added claim is then exercised instead of failing the recipe. |
| R-07 | P2 | `.skilled/skills/system-skilled-bots/runtime/tests/recipe-smoke.vitest.ts:141` and `:448`, `spec.md:157`, `implementation-summary.md` Known Limitations item 2 | The fallback prints `node-guard (node children only)` and the risk and limitation notes say a Node executor is covered, but `--require deny-net.cjs` patches only the one Node process it is loaded into. Measured directly: from a `node --require deny-net.cjs` parent (`net.Socket.prototype.connect.name === 'guardedConnect'`), a child spawned with `process.execPath` reports `NODE_OPTIONS` null and an unpatched `connect` (`''`). The runner spawns the executor through the audited dispatch path with `buildExecutorDispatchEnv` (`executor-audit.ts:1166-1190`), whose allowlist for `cli-codex` excludes `NODE_OPTIONS`, so neither the executor nor any subprocess it starts inherits the guard. Under the fallback the printed proof (and the new test `runs a recipe to completion under the guard`) therefore claims network denial that the executor does not have: its network stays open while the smoke passes. This is fallback-only; this host and other `sandbox-exec` hosts take the whole-tree mode. | Relabel to `node-guard (the process it wraps only)`, update the label assertion at `recipe-smoke.vitest.ts:448`, `spec.md` REQ-002 (`:157`) and limitation 2 to match. Simply setting `NODE_OPTIONS` in the smoke child env is not enough: `buildExecutorDispatchEnv` filters it out, so propagating the guard to the executor would need that allowlist path and is wider than this packet. |

R-06 is fixed at `recipe-smoke.vitest.ts:554-555`; R-07 is fixed at `recipe-smoke.vitest.ts:141`, `recipe-smoke.vitest.ts:448`, `spec.md:157` and `implementation-summary.md:159`.

### Commands run on the final tree, with throwaway `HOME` and `SKILLED_BOTS_STATE_ROOT` under `$TMPDIR`, deleted after each run

| Command | Result | Exit |
|---------|--------|------|
| `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run tests/acceptance.vitest.ts)` | 22 passed (22), 0 failed | 0 |
| `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run tests/recipe-smoke.vitest.ts)` | 12 passed (12), 0 failed, `network-off: sandbox-exec` | 0 |
| `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run tests/bot-check.vitest.ts -t 'acceptance')` | 3 passed, 87 skipped (90), 0 failed | 0 |
| `(cd .skilled/skills/system-skilled-bots/runtime && npm run typecheck)` | `tsc --noEmit --composite false -p tsconfig.json`, no diagnostics | 0 |
| `rg -n 'acceptance.json' .../bot-definition.md .../USER-GUIDE.md` and the README `rg` | three lines from `bot-definition.md` (`:42`, `:72`, `:85`), one from `USER-GUIDE.md` (`:632`); README rows at `:73`, `:139` | 0 |

### Other checks

- **Tests versus the old code.** The new `refuses answerContains on an outcome that carries no answer to hold` case (`acceptance.vitest.ts:65-78`) and the CLI malformed-stub case (`:281-301`) fail against `2ecea3f2297` by inspection, because `readAcceptance` there has no refusal and accepts the `awaiting-decision` + `answerContains` stub, which throws in `refused()` and lets the CLI print a cost line and exit 1 instead of 2. The Node-guard cases fail against the old wrapper by construction: `wrapped` did not exist, and with the old `[...mode.args, process.execPath, ...argv]` argv the guard process tries to parse the node binary, as the original review reproduced.
- **Comment hygiene.** `git show 95516e4d575 -U0 -- .skilled | grep '^+'` over `REQ-`, `AC-0`, `R-0`, `phase [0-9]`, `specs/`, `finding`, `todo`, `fixme`, `004-recipe` prints nothing. No spec path, phase number or task/finding id appears in any added code comment.
- **Secrets and bypass flags.** The added lines under the secret-literal pattern print nothing; no added executor flag or skip-permission option appears in the diff.
- **Scope.** The code changes are `acceptance.ts` (R-02 refusal), `acceptance.vitest.ts` (R-02/R-04 cases and the raw-stub helper), `recipe-smoke.vitest.ts` (R-01/R-03 refactor and guard cases), and the two docs describing `answerContains`. Spec-folder docs (`acceptance-criteria.md`, `tasks.md`, `implementation-summary.md`, `graph-metadata.json`) carry the evidence updates for the same five findings. No unrelated source change.
- **Behaviour preserved.** A stub with `answerContains` on `completed` still reads and judges as before; an empty list remains legal on every outcome; the docs' quoted detail matches the parser's string. The only refusal-order change is for a stub that is wrong twice (over-long prompt plus non-completed `answerContains`), which now reports the `answerContains` cause; no test or doc depends on the old order.
- **Not checked:** the five-file gate with `recipe-gate.vitest.ts`, the whole suite, and the base-tree before-change runs were not repeated; the verdicts on old-code failure above come from the old code read directly, not a fresh base-tree run.

Review status: clean
COUNTS p0=0 p1=0 p2=0
