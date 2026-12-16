# Review: 003-memory-proposal-sightings

Reviewed `git diff 76778e179c390fd8708dcc2373ee0b0efd9c16af..HEAD` (HEAD `91da6afc1a5`) against `spec.md` and `acceptance-criteria.md`. The change adds sighting counts to open memory proposals, a locked read-modify-write helper, the runner's repeat branch, CLI inbox output, tests and docs.

No P0 finding. No security hole found: the three new item fields carry an integer, a safe path segment and a pattern-checked source; the fact is never added to events or the item by this change; the conditional JSON keys leave the uncounted row shape unchanged. The new tests all fail on the base commit (they either import `recordProposalSighting` or write fields the old validator rejects) and pass at HEAD.

## Findings

### R-001 (P1) Unhandled write/acquire failure turns a completed run into a failed run
- **File:line**: `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2652` (call site, inside the `runSeeded` try), `.skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts:928-934` (helper does not catch `acquireItemLock` or `writeNeedsYouItem` throws)
- **Failure scenario**: A completing run's repeat proposal reaches `recordProposalSighting` after the run result event has already been sent. If the state folder cannot be written (read-only needs-you folder, full disk, permission change) or `acquireItemLock` throws on a non-ENOENT error, `writeNeedsYouItem` -> `ensureIdentityState`/`writeStateAtomic` throws. Nothing catches it in the helper or at the call site, so the throw reaches `runSeeded`'s outer catch (`runner.ts:2903`), which calls `closeFailedRun`/`closeThrownRun` and records the run as `failed` with reason `runner-error`. A sighting that could not be written therefore changes a completed run's outcome and exit code, and writes a failed record after a completed result event was already sent. This contradicts NFR-R01 ("A sighting that cannot be written, for a busy lock, a closed item or a failed write, never changes the run's outcome or exit code and never raises a second item"). I confirmed the helper throws directly: `writeNeedsYouItem` succeeded, `chmodSync` made the needs-you folder read-only, and `recordProposalSighting` threw `EACCES` instead of returning a `Result`.
- **Fix**: Catch exceptions inside `recordProposalSighting` (across `acquireItemLock` and `writeNeedsYouItem`) and return a named refusal such as `item-unwritable` with detail, and/or wrap the `recordProposalSighting` call in `runner.ts` in a try/catch that observes the refusal and returns `null` for the count without changing `result`/`exit`. Add a test that injects an unwritable state folder (or a throwing write) and asserts the run still completes and the event carries the refusal word instead of `runner-error`.

### R-002 (P2) Source shape is checked only at write time, and valid long queued sources silently prevent a count
- **File:line**: `.skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts:934` and `:330-332`, against `.skilled/skills/system-skilled-bots/runtime/lib/request-record.ts:291`
- **Failure scenario**: `recordProposalSighting` accepts `source` and passes it straight into `writeNeedsYouItem`; the only enforcement of `SIGHTING_SOURCE_PATTERN` and `SIGHTING_SOURCE_MAX` (64) is the item validator at write time. `validateRequest` in `request-record.ts` checks the same pattern on queued request sources but has no 64-character bound. A queued request whose source matches `/^[a-z][a-z0-9-]*$/` but is longer than 64 characters is a valid request, but when that run repeats an existing proposal the item write is refused `item-field-invalid`, the count is never recorded, and the runner's skip event `reason` becomes `item-field-invalid`, a word outside the set REQ-006 enumerates (`item-busy`, `item-closed`, `already-counted`). The failure is silent from the operator's point of view and is caused by a cross-module rule the helper does not own.
- **Fix**: Validate `source` against `SIGHTING_SOURCE_PATTERN` and `SIGHTING_SOURCE_MAX` at the top of `recordProposalSighting` and return a named refusal (for example `source-invalid`), or export the shared source shape and enforce the same bound in `request-record.ts`. Cover both a too-long pattern-valid source and a non-pattern source in a `needs-you` test.

### R-003 (P2) AC-005 text and its cited evidence disagree on the asserted output
- **File:line**: `specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/003-memory-proposal-sightings/acceptance-criteria.md:60`
- **Failure scenario**: AC-005's Given/When/Then requires `proposed 2 times, last by run <run-id> from manual`, while the Verification cell cites `cli-run.vitest.ts:518`, which asserts `proposed 3 times, last by run run-second from schedule` and uses `sightings: 3`. An auditor checking the closure criterion looks for output no test produces, and the criterion is not tied to the fixture it cites.
- **Fix**: Restate AC-005's Given/When/Then with the values the cited case actually writes/asserts (`sightings: 3`, `lastSightingRunId: run-second`, `lastSightingSource: schedule`, `proposed 3 times ...`), or change the fixture to the criterion's `2`/`manual` values; make one of the two authoritative.

### R-004 (P2) The frozen payload-contract gate never sees a counted inbox row
- **File:line**: `.skilled/skills/system-skilled-bots/runtime/tests/payload-contract.vitest.ts:82-110`, `.skilled/skills/system-skilled-bots/runtime/tests/fixtures/payload-shapes.json:81`, `.skilled/skills/system-skilled-bots/runtime/tests/cli-run.vitest.ts:518-545`
- **Failure scenario**: The payload-contract world builds only `park-bot` and `pick-bot`, so its inbox snapshot contains rows that never carry `sightings`, `lastSightingRunId` or `lastSightingSource`. The `cli-run` case asserts the three values with `toMatchObject`, which ignores additional keys. A future change that adds a fourth key, or changes the shape of a counted row only (not the uncounted row), would pass both the frozen contract and `cli-run`. `spec.md` names the payload-contract suite as the mitigation for the inbox-shape risk, so the gate should cover the only shape addition this phase makes.
- **Fix**: Add one open memory proposal carrying a count to the payload-contract world, regenerate `fixtures/payload-shapes.json` with the new keys, and record the crate sample lag the same way the suite already does; or add an exact-key assertion for the counted JSON row in `cli-run.vitest.ts`.

### R-005 (P2) Existing `reason: fact-proposed` event contract changed for failed counts and REQ-006 was rewritten in the implement commit
- **File:line**: `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2659-2666`, `specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/003-memory-proposal-sightings/spec.md:151`
- **Failure scenario**: The base-commit REQ-006 said the `memory-proposal` `skipped` event keeps `reason: fact-proposed` and adds `itemId`/`sightings`; the implementation instead emits `reason: item-busy|item-closed|already-counted` when the count does not land, using `detail` for the item id and `count` for the count because the shared sink's allowlist drops `itemId`/`sightings`. The commit rewrote REQ-006 to match the implementation, with no `decision-record.md` in the packet recording the amendment. Any existing or future consumer that filters repeat-skip rows by `reason === 'fact-proposed'` now misses every repeat whose count failed. No in-tree consumer was found (`rg` over `.skilled/bin/bots.cjs` and `runtime/lib` finds none), so nothing is broken today; the risk is contract drift hidden by an amended requirement.
- **Fix**: Record the sink-allowlist constraint and the narrowed event contract in a decision record (and make REQ-006's wording non-contradictory), or preserve `reason: 'fact-proposed'` on the row and carry the stop word in another sink-allowed field so repeat-skip consumers keep matching.

## Verification run

All commands were run from `/Users/michelkerkmeester/worktrees/public/740-r024-003` with a throwaway state folder only for the direct helper probe.

| Command | Result |
|---|---|
| `npx vitest run --no-coverage tests/needs-you.vitest.ts tests/answer.vitest.ts tests/payload-contract.vitest.ts tests/cli-run.vitest.ts` (cwd `runtime`) | 4 files passed, 162 passed, 0 failed, exit 0 |
| `npx vitest run --no-coverage tests/runner.vitest.ts` (cwd `runtime`) | 1 file passed, 96 passed, 0 failed, exit 0 |
| `npm --prefix .skilled/skills/system-skilled-bots/runtime run typecheck` | exit 0, no output from `tsc` |
| Direct helper probe with an open proposal and read-only needs-you folder (inline `tsx`, temp root under `$TMPDIR`, removed after) | `recordProposalSighting` threw `EACCES` (confirms R-001) |

**Comment hygiene**: added comments under `.skilled/` contain no spec path, phase number or task id; the only new section labels are the file's existing numbered template headers.

**Scope check**: all nine source/test/doc paths in `spec.md` "Files to Change" are the only `.skilled/` paths changed (three source files, four test files, two docs), plus the packet's own spec/plan/tasks/goal/acceptance/summary/graph files. No file under `.skilled/skills/system-deep-loop` changed. No promotion path or memory write was added.

**Tests that would pass on the old code**: none found. Each new case either calls the new export (absent on the base commit) or writes an item with the new fields, which the base validator rejects as `unknown-key`, or asserts the new item/stream/CLI fields.

**Findings summary**: P0=0, P1=1, P2=4.

Review status: changes-needed
COUNTS p0=0 p1=1 p2=4

## Fix round

- **R-001 (P1)**: fixed. `recordProposalSighting` catches lock and write exceptions and returns `item-unwritable` with detail (`.skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts:928-956`), and the runner call site catches any remaining throw so the event carries the refusal without changing the completed outcome or exit (`.skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2651-2658`). Tests: `returns item-unwritable when the item folder cannot be written instead of throwing` (`.skilled/skills/system-skilled-bots/runtime/tests/needs-you.vitest.ts:535`) and `memory proposal: an unwritable needs-you folder skips the count and the run still completes` (`.skilled/skills/system-skilled-bots/runtime/tests/runner.vitest.ts:1654`).
- **R-002 (P2)**: fixed. `recordProposalSighting` validates `source` against `SIGHTING_SOURCE_PATTERN` and `SIGHTING_SOURCE_MAX` first and returns `source-invalid` (`.skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts:923-927`). Test: `refuses a source that is too long or not the lower-case word shape` (`.skilled/skills/system-skilled-bots/runtime/tests/needs-you.vitest.ts:520`).
- **R-003 (P2)**: fixed. AC-005 now states the cited case's values: `sightings` 3, `lastSightingRunId` `run-second`, `lastSightingSource` `schedule`, and `proposed 3 times, last by run run-second from schedule` (`.skilled/skills/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/003-memory-proposal-sightings/acceptance-criteria.md:60`).
- **R-004 (P2)**: fixed. Added an exact-key assertion for the counted JSON inbox row without regenerating the payload-shapes fixture (`.skilled/skills/system-skilled-bots/runtime/tests/cli-run.vitest.ts:534-549`).
- **R-005 (P2)**: fixed. ADR-001 records the sink allowlist constraint and the narrowed repeat event contract (`.skilled/skills/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/003-memory-proposal-sightings/decision-record.md:34-66`), and REQ-006 lists every refusal word the helper can emit, including `source-invalid` and `item-unwritable` (`.skilled/skills/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/003-memory-proposal-sightings/spec.md:151`).

Fix-round verification: `npx vitest run tests/needs-you.vitest.ts tests/answer.vitest.ts tests/payload-contract.vitest.ts tests/cli-run.vitest.ts tests/runner.vitest.ts` with a throwaway HOME and state root printed `Test Files 5 passed (5)`, `Tests 261 passed (261)`, 0 failed, exit 0; `npm run typecheck` in the runtime folder exited 0 with no output.

Review status: clean
COUNTS p0=0 p1=0 p2=0
