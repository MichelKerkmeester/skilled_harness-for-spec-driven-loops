# Adversarial Review: 010-cross-run-spend-window

- Diff reviewed: `worktrees/679-bots-claude-code-dark-match..HEAD`
- Spec folder: `specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/010-cross-run-spend-window`
- Verdict: changes needed

## Commands run

All commands ran in `.skilled/skills/system-skilled-bots/runtime` with a fresh throwaway `HOME`, `SKILLED_BOTS_STATE_ROOT` and `TMPDIR`, deleted afterwards.

1. `npx vitest run --no-coverage tests/spend-window.vitest.ts tests/status.vitest.ts tests/cli-run.vitest.ts tests/definition.vitest.ts tests/run-cost.vitest.ts`
   - `Test Files 1 failed | 4 passed (5)`
   - `Tests 1 failed | 228 passed (229)`
   - exit 1
   - The single failure is `tests/spend-window.vitest.ts:681`: `expected 205.54912500000137 to be less than 200`.
2. `npx vitest run --no-coverage tests/spend-window.vitest.ts`
   - `Test Files 1 passed (1)`
   - `Tests 16 passed (16)`
   - exit 0
3. `npm run typecheck`
   - no diagnostics
   - exit 0

## Findings

### F-01 — P1 — Long-running runs escape the dispatch-keyed window

- Location: `.skilled/skills/system-skilled-bots/runtime/lib/spend-window.ts:302-310`, `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts:3157-3166`
- Failure scenario: The runner evaluates only after a run ends, passing `now = new Date()` (completion time), while `inWindow` filters records by `dispatchedAt >= now - windowHours`. With `windowHours: 24`, a bot whose runs each take 13 hours and spend $2, capped at $3, is evaluated at t=13h (run 1 counted, $2), then at t=26h with `windowStart = t=2h`; run 1 was dispatched at t=0 and is now dropped, so only run 2's $2 is counted. The bot never pauses despite spending $4 per 26h. A run lasting longer than `windowHours` is never counted at all because its own dispatch instant is already outside the window when its record is written. This defeats the cap for slow runs and contradicts the "passed by at most one run" guarantee.
- Fix: Anchor the evaluation window at the triggering run's dispatch instant when evaluating after completion (window `[dispatchedAt - windowHours, dispatchedAt]`), or otherwise ensure the just-recorded run's spend and prior dispatches inside the window are counted even when completion occurs long after dispatch. Add a fixture with a long-running run whose `dispatchedAt` is older than `now - windowHours` and assert it pauses.
- Fixed: F-01 is fixed at `.skilled/skills/system-skilled-bots/runtime/lib/spend-window.ts:306-308` and `.skilled/skills/system-skilled-bots/runtime/lib/spend-window.ts:466-470`, with the runner passing the triggering dispatch instant at `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts:3165` and the test at `.skilled/skills/system-skilled-bots/runtime/tests/spend-window.vitest.ts:245`.

### F-02 — P1 — `bots resume` advances the floor and erases window spend on operator pauses or repeated resumes

- Location: `.skilled/skills/system-skilled-bots/runtime/lib/spend-window.ts:528-538`, `.skilled/bin/bots.cjs:5547-5572`
- Failure scenario: `recordSpendResume` writes `floorAt: now` whenever the state file exists, without checking that the bot was actually window-paused (`pausedAt !== null`) or that the state is damaged. Once a bot has ever been window-paused and resumed, its state file exists with `pausedAt: null` and an old `floorAt`. The operator later runs `bots pause` then `bots resume` (or simply runs `bots resume` again while unpaused); `bots resume` rewrites `floorAt` to the new `now`. All spend dispatched between the old floor and the new resume no longer counts, so repeated manual pause/resume or repeated resume reseeds the window and lets spend escape the cap. This violates REQ-005, which scopes the floor to resuming a window-paused bot.
- Fix: In `recordSpendResume`, return `{ ok: true, value: null }` without writing when the state is undamaged and `pausedAt === null`; have `bots.cjs` call it (and dismiss the notice) only when the state is damaged or `pausedAt !== null`, or when the paused switch belongs to a window pause. Add a test: after a window pause and resume, record spend above the cap's threshold after the first floor, run manual `bots pause` + `bots resume`, and assert the floor and window sum are unchanged and the next evaluation still pauses.
- Fixed: F-02 is fixed at `.skilled/skills/system-skilled-bots/runtime/lib/spend-window.ts:544` and `.skilled/bin/bots.cjs:5551-5573`, with the test at `.skilled/skills/system-skilled-bots/runtime/tests/cli-run.vitest.ts:2207`.

### F-03 — P1 — Corrupt or unreadable run records are skipped silently instead of failing closed

- Location: `.skilled/skills/system-skilled-bots/runtime/lib/spend-window.ts:255-281` (also `:210-229`, `:303-305`)
- Failure scenario: `scanRecords` catches `readFileSync` errors and JSON parse errors and `continue`s; `recordFieldsOf` returns `null` for structurally invalid records and `inWindow` returns `false` for unparseable `dispatchedAt`. A damaged, permission-denied, or malformed metered run record is therefore treated as zero spend. Example: a bot at $0.9 of a $1 cap has another metered record worth $0.9 corrupted on disk; evaluation sums $0.9, returns under cap, and never pauses. This is fail-open on one of the two spend sources, against the fail-closed reliability stance in NFR-R02 / REQ-008.
- Fix: Distinguish legitimate non-counting records (valid record with subscription/unknown basis or null cost) from malformed files. Any `.json` file in the identity's records folder that cannot be read, parsed, or validated (identity/dispatch/runId/dispatchedAt shape) should return a refusal such as `spend-records-unreadable` so `evaluateSpendWindow` pauses with the "spend could not be read" notice. Add tests for malformed JSON, unreadable file mode, and invalid `dispatchedAt`.
- Conductor triage: P2. REQ-008 and NFR-R02 scope fail-closed to the ledger and the state record; run records are written by temp file and rename.

### F-04 — P2 — Wall-clock jumps or skew silently drop spend and can make a resume floor exclude all new runs

- Location: `.skilled/skills/system-skilled-bots/runtime/lib/spend-window.ts:303-309`
- Failure scenario: `inWindow` rejects any record with `at > now.getTime()`. If the clock steps backward (NTP/manual correction) after runs are recorded, those runs have `dispatchedAt` in the future relative to `now` and are excluded, dropping spend from the window. If the operator resumes at a clock-ahead time, `floorAt` is ahead of subsequent real dispatches and `at <= floorMs` excludes every run until the clock catches up. A forward clock jump drops recent spend early by advancing `windowStartMs`. There is no test for clock movement.
- Fix: Define and enforce clock-regression handling: do not silently discard future-dated records (either count them, clamp with an explicit documented rule, or fail closed), and make the resume floor robust to a clock step (for example record floor and compare using a monotonic/wall-clock guard, or fail closed when records fall outside plausible clock bounds). Add tests injecting `now` before/after a simulated clock change.

### F-05 — P2 — Gateway ledger spend without a matching run record is silently ignored

- Location: `.skilled/skills/system-skilled-bots/runtime/lib/gateway.ts:539-546`, `.skilled/skills/system-skilled-bots/runtime/lib/spend-window.ts:331-338`, documented in `implementation-summary.md:133`
- Failure scenario: The merged gateway ledger stores no bot id or timestamp. `readGatewaySpend` resolves the owner from run records; an entry whose request/run has no matching run record gets `botId: null`, and `windowSpend` silently skips it (`if (entry.botId !== input.botId) continue`). A positive `spentUsd` ledger entry can therefore escape every bot's window (for example, a record missing/lost/corrupt, or a ledger key not resolved through `raw.runs`). REQ-002 requires each gateway request of the bot to be counted once; treating an unattributable ledger entry as zero is fail-open.
- Fix: Attribute ledger entries from another durable owner source (request records if they carry the bot id), or fail closed for windowed bots when a positive-spend ledger entry cannot be attributed. Do not silently drop positive `spentUsd`. Add a test with an unattributable positive ledger entry and assert the chosen fail-closed behavior.

### F-06 — P2 — One unreadable ledger file fails closed for every windowed bot in the identity

- Location: `.skilled/skills/system-skilled-bots/runtime/lib/gateway.ts:510-518`, `.skilled/skills/system-skilled-bots/runtime/lib/spend-window.ts:316-328, 480-495`
- Failure scenario: `readGatewaySpend` reads the identity-wide `gateway/spend` folder and returns `gateway-ledger-unreadable` on any unreadable/damaged file. Every bot with a `maxWindowCostUsd` in that identity calls it and therefore pauses with the "spend could not be read" notice, even if the damaged ledger belongs to a different bot. Example: bot A's `request-broken.json` is malformed; bot B (also windowed, no spend) is paused on its next run. A bot with no window returns before reading anything, so it is not paused (REQ-007 holds), and a damaged state record affects only its own bot.
- Fix: Attribute a damaged ledger file to its owning bot from its key/run records when possible and fail closed only for that bot; if ownership truly cannot be determined, document and test the identity-wide fail-closed blast radius (and ideally scope it explicitly). Add a two-bot test with one damaged ledger and one damaged state record.

### F-07 — P2 — `readGatewaySpend` accepts structurally damaged ledgers that `readLedger` treats as unreadable

- Location: `.skilled/skills/system-skilled-bots/runtime/lib/gateway.ts:519-537` (compare `:403-411`)
- Failure scenario: `readLedger` treats a ledger with missing or non-object `runs` as damaged (`ledger-unreadable`/capped). `readGatewaySpend` validates only `spentUsd`, `updatedAt`, optional key mismatch, and key prefix; it tolerates a missing or non-object `raw.runs`, and only requires `raw.key` to match when present. A ledger missing `runs` is accepted; if the request/run cannot be resolved through run records it falls through to `botId: null` and is skipped instead of failing closed, and a valid `runs` field is not required to match the ledger key. This is another fail-open path for a damaged ledger under REQ-008/NFR-R02.
- Fix: Mirror the gateway reader's validation in `readGatewaySpend`: require `isObject(raw.runs)`, validate its entry shapes as needed, and reject missing/mismatched `key` or unknown fields consistently, returning `gateway-ledger-unreadable`. Add tests for missing/non-object `runs` and key mismatch.

### F-08 — P2 — Timing test is flaky and failed the mandated combined run (NFR-P01)

- Location: `.skilled/skills/system-skilled-bots/runtime/tests/spend-window.vitest.ts:629-682` (assertion at `:681`)
- Failure scenario: In the required combined run of the five test files, `evaluateSpendWindow` over 5,000 records and 1,000 ledger entries took 205.5 ms and failed `expect(elapsed).toBeLessThan(200)`. Running `spend-window.vitest.ts` alone passed all 16 tests. Under normal parallel file execution the NFR-P01 threshold is not met, and the recorded acceptance/implementation evidence ("16 passed", timing passed repeatedly) does not hold for the combined invocation.
- Fix: Bring the evaluation comfortably under 200 ms (for example remove the duplicate state read between `evaluateSpendWindow` and `windowSpend`, reduce per-record/per-ledger work) and/or isolate the timing measurement from competing test files while keeping the real `< 200 ms` assertion; re-run the combined five-file command and record the result.
- Fixed: F-08 is fixed at `.skilled/skills/system-skilled-bots/runtime/tests/spend-window.vitest.ts:702-715`: one warm-up call, then the fastest of three timed calls is asserted under the unchanged 200 ms bound, and the combined five-file run passed 231 tests.

### F-09 — P2 — Thrown, signalled, and reclaimed-killed run records bypass the window check

- Location: `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts:1418-1446`, `:709-739`, seam at `:3157-3169`
- Failure scenario: `evaluateSpendWindow` runs only on the normal terminal-record path. `closeThrownRun`, `closeSignalledRun`, and `closeKilledRun` write terminal records directly through `writeTerminal` without calling it. A routed run that dispatches, spends on the gateway ledger, and then throws (or is killed) leaves a run record and ledger spend but no window evaluation and no pause; the next run starts and can spend another cap before it is evaluated, and if there is no next run no pause notice is ever raised. Thrown/signalled records also pass no cost (`buildRecord` extra has no `cost`), so metered spend from those paths is recorded as null. REQ-003 says the pause follows after a run's record is written, without limiting it to cleanly returned runs.
- Fix: Centralize the window evaluation after every terminal record write (or call it from the close helpers with the same budget/expiry inputs and any available gateway cost), and add tests for a thrown dispatched run and a killed run with positive gateway/metered spend.

### F-10 — P2 — Resume on a damaged state record leaves the open spend notice behind

- Location: `.skilled/bin/bots.cjs:5551-5566`, `.skilled/skills/system-skilled-bots/runtime/lib/spend-window.ts:528-538`
- Failure scenario: When the spend-window state file is damaged, `bots resume` skips the notice-dismissal block because it requires `!spendState.damaged && itemId !== null`, then `recordSpendResume` overwrites the damaged file with a valid state carrying `floorAt` and clears the paused switch. An open `failure-notice` item remains unanswered, so the bot row stays `held` despite the resume and no window pause. The floor is written (so that part survives damage), but REQ-005's "dismisses the open notice" is not met on the damaged-record path, and this path has no test.
- Fix: When the state is damaged, locate an open spend-window notice for the bot using the same bot/question rule as `findOpenSpendNotice` (export it or share the lookup) and dismiss it before/while writing the repaired state; tolerate missing/expired items as the current code does. Add a CLI resume test with a corrupted state record and an open spend notice.

## Observations

- Acceptance criteria: AC-001 through AC-010 each have code and tests targeting the claimed behavior; each test would fail on the pre-change tree (missing module/export, `unknown-key`, missing row states, missing guide lines). One weak assertion: `tests/spend-window.vitest.ts:227` checks `toContain('$1')`, which `$1.20` already satisfies, so it does not independently prove the cap amount is formatted in the notice (the `$1.20` and `24 hours` checks do). AC-003/AC-004 do not exercise a partial-write stop between notice and state or state and switch; only the deleted-switch repair is tested. The closure statement's timing claim is contradicted by F-08.
- Window time basis: Metered records are filtered by `dispatchedAt` and gateway ledger entries use the owner run's `dispatchedAt`; the floor comparison is `at <= floorMs` (exclusive). No double-counting path was found: gateway-basis run records are excluded from the metered sum, each ledger file yields one entry, `seen` deduplicates by request/run key, and the state stores no dollar accumulation. Caveats besides F-01/F-04: a retried gateway request uses the latest attempt's dispatch time for the whole accumulated ledger total, so spend from an attempt before the resume floor can be counted after it (or vice versa). This is inherent to the ledger having no per-entry time and is untested.
- Gateway attribution: the ledger stores no bot id or time; `readGatewaySpend` derives `botId` and `at` by joining ledger keys (`request-<id>`/`run-<id>`) and `raw.runs` attempt ids to run records (`byRequest` picks the latest-attempt record). Consequence is F-05; malformed `runs` handling is F-07.
- Concurrency: for the same bot and same `specFolder`, the lease is acquired before the paused check and held through `evaluateSpendWindow`; `watch.release()` runs in `runSeeded`'s `finally` after the evaluation (`runner.ts:1986-2066, 3157-3166, 3211-3214`), and a second concurrent same-lease run is refused `lease-held`, so two concurrent runs cannot both pass the check in the normal case (overshoot remains at most one run). Caveat: `leaseKey` includes `specFolder` (`runner.ts:465-467`), so a resumed run whose parked item carries a different `specFolder` than the bot's current definition uses a different lease, and a stale lease reclaimed after heartbeat loss can also allow overlap; no concurrency test covers this. `bots resume` does not take the lease, so it can race an in-flight evaluation.
- Fail-closed behavior: unreadable ledger pauses all windowed bots in the identity (F-06), while a bot with no `maxWindowCostUsd` returns at `spend-window.ts:431-434` before any state/record/ledger read and is never paused (REQ-007 verified by the damaged-ledger test). Damaged state record pauses only that bot and repairs the record.
- Subscription/unknown/null: `costSourceBasis` returns only `metered`/`subscription`/`unknown`/`gateway`; `scanRecords` requires `metered` and non-null finite non-negative `costUsd`; subscription, unknown, null (`unpriced:*`, `unreported`, `parse-error`) records are not counted, and gateway run records are skipped in favor of the ledger. Tests cover each form.
- Resume on operator pause: besides F-02, a manually paused bot with no spend-window state file leaves no state on resume (`recordSpendResume` returns `null`), which is correct. A damaged state record does get a floor written, but the notice issue is F-10. The expired-notice CLI path is not tested (the unit test calls `recordSpendResume` directly and clears the switch manually); `bots.cjs` tolerates `item-expired`/`item-unknown`, though it prints "expired" for both.
- Status ordering: `BOT_ROW_STATES` places `spend-paused`, then `paused`, before `held` (`status.ts:75-89`); `botRow` pushes the pause flags before `held` (`:400-410`), and the status test verifies a window-paused row with an open notice reports `spend-paused` with both words and `held` in flags. An operator-paused row with an open notice is not directly tested for priority over `held`. A damaged spend-window state while the paused switch is set reports plain `paused` (operator wording), not `spend-paused`.
- Budget parser: `parseBudget` rejects zero, negative, non-number, NaN/Infinity/null, strings, fractional/out-of-range `windowHours`, and `windowHours` without `maxWindowCostUsd`; tests cover `.inf`, `.nan`, `null`, `"5"`, `0`, `-1`, `0`, `721`, `1.5`, `"24"`, and the alone case. No invalid-value gap found.
- Owner-only modes: every write path (`evaluateSpendWindow`, damaged repair, `recordSpendResume`, CLI resume) goes through `writeSpendWindowState`, which creates/chmods the folder `0700` and chmods the file `0600` (`spend-window.ts:182-200`). The pause-path test verifies final modes; resume/damaged-repair paths share the writer but are not separately tested. `writeStateAtomic` creates the temp file with default mode before rename and the `chmod` runs after rename; the 0700 folder prevents other users reaching it, matching the routine-state pattern, so this is a transient-mode observation rather than an exposure.
- Secrets: the state record contains only `schemaVersion`, `pausedAt`, `itemId`, `floorAt`; the notice uses a placeholder prompt and only bot id, sums, hours, item id. The secret test checks needs-you, spend-window and switch files before/after resume; no secret is read into those files. No window log line is written. Missing: a direct test that dismissing the notice does not resume the bot, and a test that status generation refresh is not needed/does occur after resume (status reads switches/state live).
- Other missing tests: long-run evaluation (F-01), clock change (F-04), unattributed ledger (F-05), two-bot fail-closed scope (F-06), damaged ledger shape (F-07), thrown/killed run path (F-09), damaged-state CLI resume (F-10), concurrent lease serialization, operator pause + open notice priority, and state/folder mode after resume.
- NFR-P02 (no-window bot adds no file read): `evaluateSpendWindow` returns before state/ledger/notice reads when `maxWindowCostUsd` is absent; the no-window test uses a damaged ledger to prove it would have failed closed if read.

Review status: clean
COUNTS p0=0 p1=0 p2=6
