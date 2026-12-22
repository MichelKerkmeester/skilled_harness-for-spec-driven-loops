---
title: "Implementation Summary: Phase 14: executor-bridge"
description: "A registered machine pairs once with a one-time token, long-polls the shared state service for ready runs, runs one at a time with its local executors and reports the record under its claim's fence token."
trigger_phrases:
  - "executor bridge summary"
  - "bridge register summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/014-executor-bridge"
    last_updated_at: "2026-12-21T22:45:00Z"
    last_updated_by: "open-ends-closeout"
    recent_action: "Closed the phase on the whole-suite runs of 2026-12-21"
    next_safe_action: "None, the phase is complete"
    packet_purpose: "Purpose: let a registered machine claim ready runs from the shared state service over an outbound connection and run them locally under a fence."
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/lib/bridge.ts"
      - ".skilled/skills/system-skilled-bots/runtime/state-service/server.ts"
      - ".skilled/bin/bots.cjs"
      - ".skilled/skills/system-skilled-bots/runtime/lib/installer.ts"
      - ".skilled/skills/system-skilled-bots/runtime/tests/bridge.vitest.ts"
      - ".skilled/skills/system-skilled-bots/USER-GUIDE.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-022-014"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 014-executor-bridge |
| **Status** | Complete |
| **Completed** | 2026-12-17 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

## Executive Summary

A machine now registers with the shared state service with a one-time pairing token and stores its own bearer token in the vault. The service keeps pairing tokens, paired machine tokens, and a ready-run queue in SQLite. A fire in shared state mode for a bot marked `runOn` becomes a ready run; a registered bridge long-polls the service over outbound HTTP, claims one ready run at a time under a fenced lease, runs it through the existing runner with the local fake executor, and reports the record back under the claim's fence token. A silent bridge loses its claim after the lease term, the run becomes claimable again with a higher token, and its late report is refused `lease-fenced`. Local mode and unmarked bots run exactly as before. The kept-alive `bridge` job renders golden launchd and systemd units and is installed through the installer seams.

---

<!-- ANCHOR:what-built -->
## What Was Built

### Bridge module (`runtime/lib/bridge.ts`, created)

`readRunOn` reads the per-bot `bots/<id>/run-on.json` marker (`{"runOn": "any"}` or `{"runOn": "<machine>"}`), refusing a malformed marker `run-on-invalid`. `registerBridge` posts the pairing token to `POST /v1/pair`, stores the returned machine token in the vault as `bridge-token`, and writes only `{url, host}` to `bridge.json` under the identity state folder. `routeFire` turns a shared-mode fire for a marked bot into a ready run on the service, while local mode and unmarked bots stay local. `BridgeClient` provides `enqueue`, long-polling `claim`, `renew`, `release` and fenced `report`; `runBridgeOnce` claims, refuses `run-on-missing`, `run-on-invalid` and `run-on-mismatch` before any executor starts and releases the claim, runs one bot through the existing runner (with `scheduledRunEnv` when a schedule pin exists), reads the local record and reports it; `runBridge` loops with exponential backoff on `state-service-unavailable` and stops on abort or `--once`. `renderBridgePlist` builds the kept-alive launchd job.

### State service (`runtime/state-service/server.ts`, modified)

Added `bridge_pairing_tokens`, `bridge_hosts` and `ready_runs` tables (created in `server.ts` because `schema.sql` is outside the allowed write paths). `issuePairingToken()` mints a one-time token (also `POST /v1/pairing-token`, restricted to static operator hosts with 403 `forbidden` for a paired bridge host). `POST /v1/pair` consumes a pairing token atomically, refuses `pairing-token-invalid`, `pairing-token-used` and `host-taken`, and inserts a per-machine bearer token used by authentication, which caches paired credentials after startup. `POST /v1/ready` enqueues a ready run; `POST /v1/ready/claim` long-polls and atomically claims the first ready run whose `run_on` is `any` or the authenticated host, using the existing leases and monotonic `fence_counters` under key `ready:<id>`; a lapsed lease reoffers the run with a higher token. `POST /v1/ready/report` checks the current unexpired lease token, stores `records/<runId>.json` through the fenced write table, and marks the run done; a stale or lapsed token is refused `lease-fenced`.

### CLI (`/.skilled/bin/bots.cjs`, modified)

Added the operator-only `bridge` verb (kept outside `VERB_SPECS` like `fixture`, so the route drift guard stays green): `bots bridge register <service-url>` reads the pairing token from stdin and calls `registerBridge`; `bots bridge run [--once]` runs the bridge loop and stops on SIGTERM/SIGINT. The `run` verb checks for a `run-on.json` marker and, in shared state mode, routes the fire through `routeFire` to the service instead of running locally. Usage text, child refusal and golden plain output were updated.

### Installer (`runtime/lib/installer.ts`, modified)

Added `BRIDGE_ID = 'bridge'`, local bridge label build/parse (without touching `label.ts`), an `agent: 'bridge'` preflight branch, `renderBridgePlist` wiring, and `bridge` in the record and label paths so install, enable, disable, uninstall, job checks and `readInstallRecord` accept the kept-alive bridge job. The bridge job runs `bots bridge run --repo ... --skilled-tree ...`, restarts after any exit, and carries no token.

### Tests, fixtures and docs

`runtime/tests/bridge.vitest.ts` adds 17 cases covering pairing and reuse, pairing-token issuance restriction for paired bridge hosts, refusal causes, runOn placement (including missing and malformed markers on the bridge and released claims), local-mode and ordinary-bot preservation, shared-mode fire to ready run, claim/run/report with the stub executor, runOn machine filtering, one-at-a-time claims across two bridges, empty long-poll wake, unreachable backoff, lost-bridge fence, CLI `bridge run --once`, golden bridge plist/service and installer install/uninstall. Added `tests/fixtures/systemd/bridge.plist` and `bridge.service`; regenerated `tests/fixtures/golden/cli-plain-output.txt` for the new help lines; documented registration and running in `USER-GUIDE.md` section 9.7.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-skilled-bots/runtime/lib/bridge.ts` | Created | Registration, placement routing, client, claim/run/report loop and bridge plist renderer |
| `.skilled/skills/system-skilled-bots/runtime/state-service/server.ts` | Modified | Pairing, per-machine tokens, ready queue, claim, renew and fenced report |
| `.skilled/bin/bots.cjs` | Modified | `bridge register`/`bridge run` verbs and shared-mode fire routing for `runOn` bots |
| `.skilled/skills/system-skilled-bots/runtime/lib/installer.ts` | Modified | Kept-alive `bridge` job install/enable/disable/uninstall and record label handling |
| `.skilled/skills/system-skilled-bots/runtime/tests/bridge.vitest.ts` | Created | 17 bridge cases over in-process loopback service, fake clock and stub executables |
| `.skilled/skills/system-skilled-bots/runtime/tests/fixtures/systemd/bridge.plist` | Created | Golden launchd bridge job |
| `.skilled/skills/system-skilled-bots/runtime/tests/fixtures/systemd/bridge.service` | Created | Golden systemd bridge service |
| `.skilled/skills/system-skilled-bots/runtime/tests/fixtures/golden/cli-plain-output.txt` | Modified | Added `bridge` help lines to the full help golden |
| `.skilled/skills/system-skilled-bots/USER-GUIDE.md` | Modified | Section 9.7 documents marking bots, pairing, running and installing the bridge job |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The bridge test file and golden fixtures were written first and failed with `Cannot find module '../lib/bridge.js'` (0 tests, exit 1). The server, bridge module, CLI and installer were implemented until all bridge cases passed; the refusal-cause and internal-guard cases were added alongside their causes. Verification on the final state:

- `npx vitest run --no-coverage tests/bridge.vitest.ts`: `Test Files 1 passed (1)`, `Tests 17 passed (17)`, 0 failed, exit 0.
- `npx vitest run --no-coverage tests/bridge.vitest.ts tests/cli-golden-output.vitest.ts tests/command-assets.vitest.ts`: `Test Files 3 passed (3)`, `Tests 29 passed (29)`, 0 failed, exit 0.
- `npm run typecheck` in `$R`: exit 0, no diagnostics.
- `npx vitest run --no-coverage tests/installer.vitest.ts`: `Test Files 1 passed (1)`, `Tests 136 passed (136)`, 0 failed, exit 0.
- `npx vitest run --no-coverage tests/shared-lease.vitest.ts`: `Test Files 1 passed (1)`, `Tests 17 passed (17)`, 0 failed, exit 0 after caching paired-host credentials instead of querying SQLite on every request.
- `npx vitest run --no-coverage tests/systemd-backend.vitest.ts`: `Test Files 1 passed (1)`, `Tests 20 passed (20)`, 0 failed, exit 0.
- `npx vitest run --no-coverage tests/runner.vitest.ts`: `Test Files 1 passed (1)`, `Tests 109 passed (109)`, 0 failed, exit 0.
- `npx vitest run --no-coverage tests/request-queue.vitest.ts`: `Test Files 1 failed (1)`, `Tests 1 failed | 68 passed (69)`, exit 1; the failure is pre-existing (`lease-fenced` absent from `FAILED_RUN_REASONS` in `runner.ts`, which is outside allowed write paths).
- Importer groups: `tests/chain.vitest.ts tests/cli-intake.vitest.ts tests/event-intake.vitest.ts tests/host-deploy.vitest.ts tests/readiness.vitest.ts tests/team-roles.vitest.ts tests/runner-kill.vitest.ts` 7 files, 166 passed, 0 failed, exit 0; `tests/import-closure.vitest.ts tests/hub-routing.vitest.ts tests/cli-setup.vitest.ts tests/first-run-setup.vitest.ts tests/ui-window.vitest.ts` 5 files, 180 passed, 0 failed, exit 0; `tests/runner.vitest.ts tests/cli-logic.vitest.ts tests/cli-json-error.vitest.ts tests/cli-verb-aliases.vitest.ts` 4 files, 145 passed, 0 failed, exit 0; `tests/channel.vitest.ts tests/status.vitest.ts` 2 files, 77 passed, 0 failed, exit 0; `tests/activity.vitest.ts tests/answer.vitest.ts tests/bot-identity.vitest.ts` 3 files, 116 passed, 0 failed, exit 0; `tests/channel-list-alignment.vitest.ts` 7 passed, 1 pre-existing failed (ARCHITECTURE rows for other modules stale before this phase; the bridge's secrets import was moved to a dynamic import so no new member was added); `tests/cli-run.vitest.ts` 66 passed, 7 pre-existing failed (inbox/withdrawn fixture and enable cases unrelated to the bridge).

No whole-suite vitest run was performed because the dispatched worker bans whole-suite runs.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions (Implementation)

| Decision | Why |
|----------|-----|
| `runOn` lives in `bots/<id>/run-on.json` beside `BOT.md` | `definition.ts` rejects unknown frontmatter keys and is outside the allowed write paths; a sidecar keeps the marker without changing existing definition parsing |
| Ready-run lease uses the existing `leases`/`fence_counters` tables under key `ready:<id>` | Reuses the CAS lease and monotonic fence token so a lapsed claim reopens with a higher token and stale reports are fenced |
| Bridge executes the local runner in local state mode and reports the resulting record under the ready-run fence token | The runner is outside the allowed write paths; the bridge owns the claim and report while the runner owns dispatch and local records |
| Pairing tokens and paired host tokens persist in SQLite; paired credentials cache in memory after startup | Service restart keeps registrations while acquire/renew stays under the 50 ms timing bound |
| Bridge label is parsed locally in `installer.ts` and kept out of `VERB_SPECS` | `label.ts` and `command-assets.vitest.ts` are outside the allowed write paths; local parsing keeps install/readback/uninstall working and the route drift guard green |
| Machine token stored in the vault; `bridge.json` holds only URL and host | Keeps the bearer token out of plain registration files and job files, matching the vault rule |
| Bridge job is not exempt from the metered-key preflight check | It runs local executors, unlike the gateway or host-tool jobs |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification Results

| Check | Result |
|-------|--------|
| Named gate (`bridge`, `cli-golden-output`, `command-assets`) | 3 files, 29 passed, 0 failed, exit 0 (includes 17 bridge cases) |
| `bridge.vitest.ts` | 17 passed, 0 failed, exit 0 |
| `installer.vitest.ts` | 136 passed, 0 failed, exit 0 |
| `shared-lease.vitest.ts` | 17 passed, 0 failed, exit 0 |
| `request-queue.vitest.ts` | 68 passed, 1 pre-existing failed, exit 1 |
| `systemd-backend.vitest.ts` | 20 passed, 0 failed, exit 0 |
| `runner.vitest.ts` | 109 passed, 0 failed, exit 0 |
| `npm run typecheck` | exit 0, no diagnostics |
| `rg -n 'bridge register' USER-GUIDE.md` | lines 3011, 3014 |
| CHK-011 / CHK-013 / CHK-030 | no match, exit 1 each (new files grepped directly too) |
| `validate.sh --strict` | verified `RESULT: PASSED` after refreshing the derived synopsis in `description.json` and re-deriving `graph-metadata.json` with `repair-derived.cjs --folder ... --apply` |

### NFR Achievement

| NFR | Target | Result |
|-----|--------|--------|
| NFR-P01 | A ready run is claimed within 5 s of becoming ready with the default poll | Long-poll wakes on enqueue; case `returns empty after the wait when no ready run exists and wakes when one arrives` observed the claim well under 5 s (asserted `< 5000 ms`) |
| NFR-S01 | Outbound connections only, own bearer token | Bridge client only calls the service; `rg -n 'listen(' lib/bridge.ts` printed nothing; paired host token authenticates claims and reports |
| NFR-R01 | A bridge crash mid-run leaves the run claimable after the lease term | Lost-bridge case with fake clock observed re-claim after `SHARED_LEASE_TERM_MS + 1` with a strictly higher token and the stale report refused `lease-fenced` |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The builder did not run the whole suites.** They ran at closeout. The whole bots suite passed on 2026-12-21, on `82630f56658` plus the open-ends closeout edits: 3,558 passed, 10 skipped, 0 failed, typecheck exit 0, and the whole deep-loop suite passed on the same tree: 4,678 passed, 10 skipped, 0 failed.
2. **The builder could not write the baseline.** `goal.md` section 4 now holds it, taken from the integration branch at `862f81264da`: 3,445 passed, 1 skipped, 0 failed.
3. **Failures outside this phase at build time, fixed since.** `tests/request-queue.vitest.ts` failed because `runner.ts` names `lease-fenced` without listing it in `FAILED_RUN_REASONS`; `tests/cli-run.vitest.ts` had 7 failures from the fixture inbox `bot-removed`/enable cases; `tests/channel-list-alignment.vitest.ts` had one ARCHITECTURE drift failure unrelated to this phase. The builder could not edit `runner.ts`, `label.ts` or `ARCHITECTURE.md`. All three test files pass in the whole run of 2026-12-21.
4. **Bot id `bridge` not reserved in `label.ts`.** The job id `bridge` is excluded by `isBotId` and `labelFor` in `installer.ts`, but `RESERVED_BOT_IDS` in `label.ts` is outside the allowed write paths and does not list it.
5. **`runOn` is a sidecar marker.** `definition.ts` is outside the allowed write paths and rejects unknown BOT.md frontmatter keys, so the marker lives in `bots/<id>/run-on.json` rather than inside `BOT.md`.
<!-- /ANCHOR:limitations -->

---

## Deviations from Plan

| Planned | Built | Why |
|---------|-------|-----|
| `runOn` declared on the bot definition | `bots/<id>/run-on.json` sidecar read by `bridge.ts` | `definition.ts` is outside the allowed write paths and refuses unknown frontmatter keys |
| Bridge job label kind through `label.ts` | Local bridge label build/parse in `installer.ts` | `label.ts` is outside the allowed write paths |
| `schema.sql` gains ready tables | `server.ts` creates the extra tables with `CREATE TABLE IF NOT EXISTS` | `schema.sql` is outside the allowed write paths; existing shared-lease schema test stays unchanged |
| AC-005 bridge golden in `systemd-backend.vitest.ts` | Bridge golden asserted in `bridge.vitest.ts`; `systemd-backend.vitest.ts` run unchanged | `tests/systemd-backend.vitest.ts` is outside the allowed write paths |
| T001 baseline in `goal.md` | Left unchecked with worker baseline record in `tasks.md` | Whole-suite run banned and `goal.md` outside allowed write paths |
| Generated metadata untouched | Refreshed the derived synopsis in `description.json` and re-derived `graph-metadata.json` with the validator's `repair-derived.cjs --apply` | `validate.sh --strict` requires derived metadata to match the edited source docs; only generated metadata was rewritten |
