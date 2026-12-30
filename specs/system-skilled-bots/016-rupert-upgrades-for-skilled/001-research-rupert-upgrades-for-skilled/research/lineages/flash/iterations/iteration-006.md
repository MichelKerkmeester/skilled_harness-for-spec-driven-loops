# Iteration 6: Test strategy, contract tests, failure handling, retries, idempotence, queues and schedules

## Focus
Flash area 6. Read Rupert's test strategy and failure-handling code: per-change check selection, weekly whole-swarm run, skipped-test warning, PM ClickUp catch-up with recency, cap and dry run, Otto ingest retry queue with bounded attempts and a quarantined outcome, and compare with our bots suite, CI workflows, request record idempotency, drain retry and quarantine rules, and ClickUp poll reconciliation.

## Actions Taken
- Read Rupert `docs/testing.md`, `scripts/affected.mjs`, `scripts/check-agent.sh`, `.github/workflows/whole-swarm.yml`, `agents/pm/functions/src/clickup/catchup.ts` and `sync.ts` calls, `agents/otto/functions/src/services/ingest.ts` retry queue.
- Read our `.github/workflows/bots-runtime.yml`, `backend/README.md`, `backend/lib/request-record.ts`, `backend/lib/request-drain.ts`, `backend/lib/event-intake.ts`, `backend/lib/event-poll-clickup.ts`, `backend/lib/channel-matrix.ts` retry-after handling and the 005 test-slimming summary.
- Searched prior plans for catch-up and skip policy to avoid repeating 005 findings.

## Findings

1. Adapt: a bounded catch-up scan for missed provider status events with recency, cap, dry run and per-item reasons. Rupert's PM catch-up scans tasks in a trigger status and fires only when: the status is a real trigger; the close time is within a recency window, else `stale-or-no-close-ts`; it has a linked message, else `no-linked-email`; no draft exists yet, else `draft-exists`; it was not closed before the status meanings were saved; it was not closed by the bot's own reply; and the run cap is not reached. A `dryRun` marks each would-be fire as `would-fire (dry-run)`, and the run logs scanned, eligible and fired lists. [SOURCE: specs/system-skilled-bots/context/Rupert/agents/pm/functions/src/clickup/catchup.ts:33] [SOURCE: specs/system-skilled-bots/context/Rupert/agents/pm/functions/src/clickup/catchup.ts:50] [SOURCE: specs/system-skilled-bots/context/Rupert/agents/pm/functions/src/clickup/catchup.ts:80] [SOURCE: specs/system-skilled-bots/context/Rupert/agents/pm/functions/src/clickup/catchup.ts:100] [SOURCE: specs/system-skilled-bots/context/Rupert/agents/pm/functions/src/clickup/catchup.ts:105] [SOURCE: specs/system-skilled-bots/context/Rupert/agents/pm/functions/src/clickup/catchup.ts:110] Ours today: `reconcileStatusEntries` queues every status entry after the cursor for every matching bot, skipping only disabled or paused bots; it has no age window, per-bot cap or dry-run reason. [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/event-intake.ts:702] [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/event-intake.ts:715] [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/event-intake.ts:747] Our poll has a page limit and refuses a too-large backlog as `intake-poll-backlog` rather than choosing a bounded recent set. [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/event-poll-clickup.ts:483] [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/event-poll-clickup.ts:484] Our idempotency key already prevents duplicate queueing of the same task and status entry time. [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/request-record.ts:7] Gain: after a long outage the bot catches the recent events worth acting on and skips stale or already-handled ones instead of failing the pass or queueing a flood. Smallest build: add an optional per-bot catch-up block (`recencyDays`, `cap`, `dryRun`) to a ClickUp event start and pass the clock and skip reason into `reconcileStatusEntries`; log outcome counts in the poll line. Extends execution/event intake, no new mode. Effort M. Risks: changing the default could drop events operators expected; make it opt-in and keep current behavior otherwise. Verdict: adapt.

2. Adapt: a weekly clean-machine end-to-end run that needs no keys and asks no model. Rupert runs its whole swarm with `test:local` on a clean GitHub runner every Monday when an actions variable is on, and by hand before a big change; it needs no keys and asks no model, and its report states what passed, every agent's scheduled jobs and what the run never used. [SOURCE: specs/system-skilled-bots/context/Rupert/docs/testing.md:64] [SOURCE: specs/system-skilled-bots/context/Rupert/docs/testing.md:67] [SOURCE: specs/system-skilled-bots/context/Rupert/docs/testing.md:71] [SOURCE: specs/system-skilled-bots/context/Rupert/.github/workflows/whole-swarm.yml:3] [SOURCE: specs/system-skilled-bots/context/Rupert/.github/workflows/whole-swarm.yml:9] [SOURCE: specs/system-skilled-bots/context/Rupert/.github/workflows/whole-swarm.yml:47] Ours today: the bots runtime workflow runs on pull requests and pushes only, split into three shards, and has no schedule; the bots image workflow is manual only. [SOURCE: .github/workflows/bots-runtime.yml:8] [SOURCE: .github/workflows/bots-runtime.yml:29] [SOURCE: .github/workflows/bots-image.yml:71] We have `test:stress` for high-repetition races and wall-clock budgets. [SOURCE: .skilled/skills/system-skilled-bots/backend/README.md:79] Gain: flaky races and cross-process timing faults that pass in shard isolation are caught on a clean machine weekly. Smallest build: a weekly workflow that runs the full bots backend `test:stress` suite unsharded on both macOS and Linux with no keys, plus the recipe `--check` and a stub-executor local run, gated by a repository variable like Rupert's, and writes one summary. Effort S-M. Risks: CI minutes; keep the weekly gate opt-in and the job timeout bounded. Verdict: adapt.

3. Adapt: fail on new unexpected skips in the main runtime suite by name allowlist. Rupert's rule is "Read the skipped count as well as the result. A skipped test checked nothing", and its weekly report names what the run never used. [SOURCE: specs/system-skilled-bots/context/Rupert/docs/testing.md:60] Ours already fails on any skip in four dedicated jobs (vault, pictures, live browser, drill) where every case must run. [SOURCE: .github/workflows/bots-runtime.yml:215] [SOURCE: .github/workflows/bots-runtime.yml:257] [SOURCE: .github/workflows/bots-runtime.yml:267] [SOURCE: .github/workflows/bots-runtime.yml:390] The main sharded runtime suite still allows skipped tests: the 005 slimming summary recorded 9 skipped in the default run, three of them stress tests moved on purpose. [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/029-test-suite-slimming-pass-2/implementation-summary.md:109] Gain: a test that starts skipping because a tool or fixture is missing on one OS no longer passes silently. Smallest build: record the expected skip titles per suite and OS in a tiny allowlist file; in the sharded job parse the verbose report and fail when a skipped test is not on the list or a listed one starts passing? Only the first is needed. Effort S. Risks: platform differences need one allowlist per OS; keep it visible and dated. Verdict: adapt.

4. Adapt: a changed-file to check selector so a PR runs only the affected bots suites. Rupert's `affected.mjs` compares HEAD with its first parent, maps changed paths to agent checks with ordered rules, runs every check when no rule names a path or git cannot compare, and treats docs-only paths as needing none. [SOURCE: specs/system-skilled-bots/context/Rupert/scripts/affected.mjs:2] [SOURCE: specs/system-skilled-bots/context/Rupert/scripts/affected.mjs:3] [SOURCE: specs/system-skilled-bots/context/Rupert/scripts/affected.mjs:42] Ours today: the workflow has a path list at the whole-job level, so any change under the bots skill runs all three shards of the 233-file suite; there is no per-area test selection inside the job. [SOURCE: .github/workflows/bots-runtime.yml:10] [SOURCE: .github/workflows/bots-runtime.yml:14] [SOURCE: .github/workflows/bots-runtime.yml:29] Gain: faster PR feedback and less CI time, with the same safety when a path is unknown. Smallest build: a small `scripts/affected-bots.cjs` that maps changed paths to vitest files (channels to channel plus conformance suites, installer to installer and schedule suites, app/src to the Rust tests, docs to none) and prints a file list or `ALL`; default to all on unknown paths, with a test that every source file maps to something or all. Effort S-M. Risks: a wrong mapping hides a break; default-all and a test over the file tree reduce it. Verdict: adapt.

5. Already have, no new finding: our idempotency, retry and failure handling already cover the Rupert patterns. The request record takes an idempotency key from the event source and event id, never a hash of the body, so a re-sent event names the queued request. [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/request-record.ts:5] [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/request-record.ts:11] The drain retries with a growing delay to the retry bound, then quarantines; it quarantines no-retry classes at once (a run already run, malformed args, output capped, cost capped, seatbelt nested, lease fenced) so a run is never dispatched twice, and a busy bot waits with a not-before time without spending an attempt. [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/request-drain.ts:12] [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/request-drain.ts:230] [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/request-drain.ts:240] Channel adapters honour Retry-After on 429 and our poll fetches retry within a limit. [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/channel-matrix.ts:785] Rupert's Otto ingest retry queue gives up after max attempts with a durable quarantined outcome, which is the same shape as our quarantine. [SOURCE: specs/system-skilled-bots/context/Rupert/agents/otto/functions/src/services/ingest.ts:242] Rupert's retry queue patterns add nothing our drain lacks.

## Ruled Out
- Copying Rupert's `npm run build` per-agent check script: our single backend vitest suite plus typecheck already covers the runtime.
- A separate Firebase emulator database suite: our backend is file-based under the state root, a fixed rule, so there is no database to emulate.

## Dead Ends
- None. The ClickUp catch-up gap is real and bounded; the other Rupert patterns either fit CI or are already present.

## Edge Cases
- Ambiguous input: "contract tests" in our stack are covered by channel conformance and golden CLI tests; iteration 5 covered generated contract frames, so this iteration focused on test selection, skips and catch-up.
- Contradictory evidence: none.
- Missing dependencies: none.
- Partial success: none.

## Sources Consulted
- specs/system-skilled-bots/context/Rupert/docs/testing.md
- specs/system-skilled-bots/context/Rupert/scripts/affected.mjs
- specs/system-skilled-bots/context/Rupert/scripts/check-agent.sh
- specs/system-skilled-bots/context/Rupert/.github/workflows/whole-swarm.yml
- specs/system-skilled-bots/context/Rupert/agents/pm/functions/src/clickup/catchup.ts
- specs/system-skilled-bots/context/Rupert/agents/pm/functions/src/clickup/sync.ts
- specs/system-skilled-bots/context/Rupert/agents/otto/functions/src/services/ingest.ts
- .github/workflows/bots-runtime.yml
- .github/workflows/bots-image.yml
- .skilled/skills/system-skilled-bots/backend/README.md
- .skilled/skills/system-skilled-bots/backend/lib/request-record.ts
- .skilled/skills/system-skilled-bots/backend/lib/request-drain.ts
- .skilled/skills/system-skilled-bots/backend/lib/event-intake.ts
- .skilled/skills/system-skilled-bots/backend/lib/event-poll-clickup.ts
- .skilled/skills/system-skilled-bots/backend/lib/channel-matrix.ts
- specs/system-skilled-bots/005-bots-refinement-research/029-test-suite-slimming-pass-2/implementation-summary.md

## Assessment
- New information ratio: 0.7
- Questions addressed: test strategy, contract tests, failure handling, retries, idempotence, queues and schedules
- Questions answered: Test strategy, contract tests, failure handling, retries, idempotence, queues and schedules - what transfers?

## Reflection
- What worked and why: checking our request record and drain first showed retry, quarantine and idempotency were already solid, so the iteration spent its budget on the genuinely missing ClickUp catch-up and CI practices.
- What did not work and why: most Rupert failure-handling code maps to Firestore transactions and emulator tests that our file-based state root does not need.
- What I would do differently: read `sync.ts` to see how often the catch-up runs in Rupert and whether it runs on a schedule, so the smallest build could copy the trigger cadence exactly.

## Recommended Next Focus
Attack own findings: re-open cited lines both sides, drop what already exists or is planned, rank the rest.
