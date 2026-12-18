# Bots runtime test architecture: analysis and slimming

Scope: `.skilled/skills/system-skilled-bots/runtime/tests/` (vitest) and `runtime/bots-tui` (Rust, analysis only).
Worktree: `worktrees/763-bots-test-architecture`. All changes uncommitted.

## 1. Status in one paragraph

Three conservative changes landed in test code only: (1) `botWorld` builds its git checkout and Skilled tree once per test file and copies it, which cut one world from 1497 ms to 266 ms at higher load; (2) a 48-row vocabulary table that ran a whole bot per row moved to the pure `action-kind` suite, with two rows kept end to end (that test went from 90.8 s to 8.5 s); (3) duplicated `deadPid` and `groupAlive` helpers moved into `runner-support.ts`, and two asserts that only checked arithmetic were removed. Typecheck passes. **The whole-suite after-run did NOT pass:** 10 tests failed, 8 of them with `ENOSPC` because the machine's data volume was at 100% (12 to 13 Gi free of 1.8 Ti, shared machine). The run also exposed a real leak in my first version of change 1, which I fixed. All 6 files that held a failure then passed in a targeted rerun. I did not run the whole suite a third time because the brief caps it at two. **A clean whole-suite run is still owed before this can be called done.**

## 2. Baseline (before any change)

Command: `cd .skilled/skills/system-skilled-bots/runtime && npx vitest run --no-coverage --reporter=default --reporter=json --outputFile.json=$TMPDIR/bots-ta/baseline.json`

| Measure | Value |
|---|---|
| Result | 137 files passed, 3323 tests passed, 1 skipped (3324), exit 0 |
| Wall time | 597.69 s (real 598.90 s) |
| Summed test time | 3507 s (6 process workers, 8 light workers) |
| Load average at start | 12.09 on 18 cores |
| Tests over 10 s / 3 s / 1 s | 22 / 266 / 640; tests over 3 s account for 1831 s |
| Test files / `it` calls | 136 `.vitest.ts` files, about 3,048 `it` sites, 81,244 lines |

Top files by summed test time: `runner` 299 s (98 tests), `pull-request` 140 s, `race` 133 s (6 tests), `cli-run` 120 s, `installer` 100 s, `channel-transports` 91 s, `answer` 86 s, `run-control` 77 s, `import-closure` 73 s, `queue-property` 72 s (2 tests).

Top tests: `race` 50 rounds 119.1 s; `runner` "leaves a question open that names a second kind beside the granted one" 90.8 s; `queue-property` laws 66.6 s; `cli-golden-output` 38.4 s.

Since wall time is about summed test time divided by the process project's 6 workers, the lever is summed time, not one file.

## 3. Findings ranked by payoff

### F1. `botWorld` spent most of a second in git per call (highest payoff, changed)

- Evidence: `tests/runner-support.ts:47-56` (before) ran `git init` twice, `git add`, `git commit` per world. Measured with a 20-call loop: **1497 ms per world** at load 14. A profile split it as `tempRepo` 221 ms, fixture copy 49 ms, `commitAll` 389 ms, `tempSkilledTree` 237 ms.
- Reach: 835 `botWorld(` call sites in 86 files, several inside per-case loops.
- Change: build the committed checkout and the Skilled tree once per test file (`worldTemplate()`), copy both per world with `cpSync`. After: **266 ms per world at load 31**.
- Equivalence checked: on two copied worlds, `git status --porcelain`, `git diff --shortstat` and `git diff-files --name-only` print nothing, `rev-parse HEAD` resolves, `check-ignore` still ignores `.skilled/skills/.state/x/y`. Production runs only porcelain git and `ls-files --error-unmatch` on the checkout (`lib/runner.ts:1289`, `bin/bots.cjs:4584`), none of which trusts copied index stat data.
- Behavior difference: every world in one test file now shares one HEAD sha (before, each commit had its own timestamp). No test failure traced to it; a test that compares HEAD across two worlds would notice.
- Load-adjusted effect across the two whole runs: files without `botWorld` slowed 2.18x between runs (machine load plus a near-full disk), files with it slowed 1.48x, about 32% better relative to that control. This is inference from two runs under different conditions; the per-call micro-measure is the direct evidence.

### F2. A vocabulary table driven through 48 whole runs (changed)

- Evidence: `tests/runner.vitest.ts:1118` (before) built a full `botWorld` and ran `runBot` for each of 48 phrasings; 90.8 s, timeout 900 s.
- The runner's gate is a pure function of the question (`lib/runner.ts:2710-2719`: `named.length === 1` and four other conjuncts). The old test passed if any conjunct failed, so it never proved the stated reason.
- Change: the 48 rows moved to `tests/action-kind.vitest.ts`, new test "names a second kind beside the classified one in every phrasing a standing grant must not answer". It asserts `classifyAction` gives the granted kind and `mentionedKinds` names it plus another kind: stricter than before, and it costs about 1 ms. All 48 pass.
- The runner test keeps two rows (one pay, one send) to pin the wiring. The positive control right after it, "answers a question whose second word names the granted kind too", still proves a grant does answer, so the parked cases are not vacuous. After: 8.5 s, timeout 60 s.

### F3. Duplicated process helpers (changed)

- `deadPid` was in 8 files (`github-app:156`, `leftover-child:38`, `orphan-live-child:44`, `orphan-race:37`, `orphan-recovery:37`, `orphan-triage:33`, `queue-property:59`, `race:80`), 7 of them byte-identical. `groupAlive` was in 3 (`leftover-child:52`, `orphan-live-child:59`, `runner-kill:58`).
- Change: one copy of each exported from `runner-support.ts`, which all nine files already import. Unused `spawnSync` imports removed in 7 files.
- Not consolidated: `liveGroup` (2 copies, each pushes to its file's own cleanup list) and `exitOf` (2 copies). Two is not a pattern.

### F4. Asserts that re-check arithmetic (changed)

- `tests/skills.vitest.ts:119` `expect(10_240 + 10_241).toBe(20_481)` and `:142` `expect(10_240 + 10_240).toBe(20_480)`. They can only fail if JavaScript addition breaks. Removed; the cap tests around them still assert the loader's own byte counts (`detail: 'second takes the list to 20481 bytes, over 20480'`).

### F5. Sub-200 ms wall-clock asserts in the light project (measured, not changed)

- `action-kind:134,143` (100 ms), `conversation:760` (50 ms), `cron-translator:80` (50 ms), `run-cost:213` (50 ms), `slot-lister:117` (200 ms), `channel-imessage:547` (100 ms).
- They guard linear time and parse cost, so they are real bounds. Measured: the five light files ran 5 of 5 times green at load 26 (136 tests each run). No flake shown, so per measure-first nothing changed. If one does flake, the fix that keeps the bound is best of three tries (noise only adds time), not a looser limit.

### F6. Long stress and property tests (report only)

- `race.vitest.ts:106` 50 rounds, 119 s. A barrier forces contention and the test asserts lost claims in more than half the rounds (`:147`). Fewer rounds would weaken a real concurrency bound. Leave it.
- `queue-property.vitest.ts:201,311` `numRuns` 60 and 80 with fixed seeds, 67 s. Same reasoning. Leave it.

### F7. Golden files churn (report only, low-churn file)

- `tests/fixtures/golden/cli-plain-output.txt` (846 lines, 37 KB) changed in 23 commits, most of them merges, because every new verb's help lands in one file. It has a regenerate switch (`BOTS_GOLDEN_UPDATE=1`, `cli-golden-output.vitest.ts:14`). Recommendation for later: split it per verb so parallel builds stop conflicting. Not touched because the channel-list build is editing it.

### F8. Process-spawning end-to-end tests (report only)

- `cli-verb-aliases.vitest.ts` "print one notice on stderr..." made 14 CLI spawns (20.9 s at load 12). Measured CLI cost in a world: 160 to 700 ms per verb, so that time was load, not waste.
- `import-closure.vitest.ts` 37 tests, 73 s: each spawns a CLI with a module log. Its purpose is the spawn, so no change.
- `pull-request.vitest.ts`, `session-resume.vitest.ts`: individual tests from 12 to 23 s; each runs a real executor stub flow. No duplicate found.

### F9. Cross-file overlap (report only)

Duplicate titles across files are layered, not redundant: `bot-check:510,516` vs `skills:106,117` (checker surface vs loader), `installer:1724` vs `cli-run:1814` (seam unit vs real checker end to end), `answer:599` vs `approval-ladder:155`. Each fails for a different reason, so none was removed. `github-app:162` keeps its own `filesUnder` because it differs from `runner-support.ts:147` (files only, no missing-root guard).

### F10. Rust `bots-tui` (analysis only)

1,162 `#[test]` sites. Goldens (`tests/golden/*.txt`, 5 files, 39 commits) have a write switch (`golden.rs:532`). PTY waits (`pty_smoke.rs:41,560,1079`) are 10 to 15 s poll deadlines, not tight bounds. No clear win, so no change and no cargo run.

## 4. What changed, and what still covers each removed case

| Change | File | Still covered by |
|---|---|---|
| 46 of 48 runner rows removed | `runner.vitest.ts` | `action-kind.vitest.ts` "names a second kind beside the classified one in every phrasing..." (all 48 rows, stricter reason), plus the two kept runner rows and the positive control "answers a question whose second word names the granted kind too" |
| Per-case `cleanupTemp()` in that loop | `runner.vitest.ts` | Not needed at two worlds; `afterEach(cleanupTemp)` stays |
| `deadPid`, `groupAlive` local copies | 9 test files | Same code exported from `runner-support.ts` |
| Two arithmetic asserts | `skills.vitest.ts` | Nothing needed; the loader byte counts are asserted beside them |
| `botWorld` git per call | `runner-support.ts` | Same files, same commit content, copied per world |

No security, secret-leak, fail-closed or refusal test was removed. No production code under `runtime/lib` or `.skilled/bin` changed.

## 5. A defect I introduced and fixed

The first version removed the template on `process.once('exit')`. Vitest workers ended without that event, and the after-run left 96 template folders (384 KB each, about 36 MB) in the temp folder. I deleted them and replaced the handler with a file-level `afterAll` in `runner-support.ts`. After the 6-file rerun: 0 template folders left. 36 MB did not fill a 1.8 Ti volume; the volume was already at 100% from other work on the machine.

## 6. After numbers

Whole-suite after-run (second and last allowed whole run), same command with `after.json`:

| Measure | Baseline | After |
|---|---|---|
| Result | 3323 passed, 1 skipped, exit 0 | **3314 passed, 10 failed, 1 skipped (3325), exit 1** |
| Wall time | 597.69 s | 898.32 s |
| Summed test time | 3507 s | 5286 s |
| Control files (no `botWorld`) | 287 s | 627 s (2.18x slower: machine) |
| `botWorld` files (excluding runner) | 2921 s | 4331 s (1.48x slower) |
| Trimmed runner test | 90.8 s | 8.5 s |
| Test count | 3324 | 3325 (+1 unit test; the trimmed test stays) |

Failures in the after-run: `secrets` 6 (all `ENOSPC` in `mkdtemp` or `cpSync`), `event-intake` 1 (`ENOSPC`), `first-run-setup` 1 (`git init` failed in `tempRepo`, during the full-disk window), `chain` 1 (`chain.vitest.ts:543`, progress missing a step), `isolation` 1 (`isolation.vitest.ts:636`, empty stub receipt). The last two read files a child process should have written, which fits failed writes on a full disk, but the messages alone do not prove it. Neither reproduced in the rerun.

The wall times are not comparable: the machine was far busier and nearly out of disk during the after-run. I cannot claim a whole-suite wall-time gain from these runs.

## 7. Verification commands and results

| Command (from `runtime/`) | Result |
|---|---|
| `npm run typecheck` (final state) | exit 0, no errors |
| `npx vitest run --no-coverage tests/action-kind.vitest.ts` | 14 passed, exit 0 |
| Light timing files x5 (`action-kind`, `conversation`, `cron-translator`, `run-cost`, `slot-lister`) | 136 passed each time, 5 of 5 |
| 12 edited files (`action-kind`, `skills`, `runner`, `leftover-child`, `orphan-*` x4, `queue-property`, `race`, `runner-kill`, `github-app`) | 12 files, 199 passed, exit 0 |
| Whole suite after-run | 3314 passed, 10 failed, 1 skipped, exit 1 (see section 6) |
| Rerun of the 5 failed files plus `runner.vitest.ts`, after the leak fix | 6 files, 363 passed, 1 skipped, exit 0; 0 template folders left |

Evidence files: `$TMPDIR/bots-ta/baseline.json`, `baseline.log`, `after.json`, `after.log`, `targeted.log`, `rerun.log`.

## 8. Still open

1. A clean whole-suite run on a machine with free disk. Command: `cd .skilled/skills/system-skilled-bots/runtime && npx vitest run --no-coverage`. Expected: 3324 passed, 1 skipped.
2. A fair wall-time comparison needs both runs under similar load; the two here were not.
3. Report-only items F5 to F10 stay open by design.
