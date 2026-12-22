---
title: "Implementation Summary: Phase 13: shared-state-lease"
description: "An optional SQLite-backed shared state service holds bot leases by compare-and-swap with monotonic fence tokens, and the runner uses it only behind state.mode: shared while local pid leases stay the default."
trigger_phrases:
  - "shared state lease summary"
  - "shared state service lease fencing summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/013-shared-state-lease"
    last_updated_at: "2026-12-21T22:45:00Z"
    last_updated_by: "open-ends-closeout"
    recent_action: "Closed the phase on the whole-suite runs of 2026-12-21"
    next_safe_action: "None, the phase is complete"
    packet_purpose: "Purpose: let two hosts share a bot's runs with one active run and no stale write, without changing local mode."
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/state-service/server.ts"
      - ".skilled/skills/system-skilled-bots/runtime/state-service/schema.sql"
      - ".skilled/skills/system-skilled-bots/runtime/lib/shared-lease.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/runner.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/state-root.ts"
      - ".skilled/skills/system-skilled-bots/runtime/tests/shared-lease.vitest.ts"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-022-013"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Implementation Summary

<!-- SPECKIT_LEVEL: 3 -->
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 013-shared-state-lease |
| **Status** | Complete |
| **Completed** | 2026-12-17 |
| **Level** | 3 |
<!-- /ANCHOR:metadata -->

---

## Executive Summary

The optional shared state service now lives under `runtime/state-service/` over the existing `better-sqlite3` dependency. It holds one lease row per bot key and one monotonic fence counter per key in SQLite with WAL; acquire is one transaction that answers `lease-held` with the holder's host name while a lapsed 90 s lease can be taken with a strictly higher fence token. Every request authenticates a host by its own bearer token (401 otherwise), and every fenced run state write carries the current token, so a stale holder's write or renew is refused `lease-fenced`.

The runner client in `runtime/lib/shared-lease.ts` acquires, renews on a timer, releases, performs fenced writes and maps an unreachable service to `state-service-unavailable`. The host file gains an optional `state.mode` (`local` or `shared` with `state.url` and `state.token`); absent or `local` keeps today's pid lease unchanged, while shared mode picks the service lease, refuses an unreachable fire before anything runs, routes lease side files and the terminal record through the fenced service write, closes a run `lease-fenced` when the service refuses that write, and awaits release before a signalled process re-raises the signal. ARCHITECTURE.md documents shared mode and the fence rule.

---

<!-- ANCHOR:what-built -->
## What Was Built

### Schema and service

`runtime/state-service/schema.sql` creates `leases`, `fence_counters` and `run_state_writes`. `runtime/state-service/server.ts` opens the SQLite file with `busy_timeout`, WAL and `synchronous = FULL`, then serves HTTP on loopback by default with `POST /v1/acquire`, `POST /v1/renew`, `POST /v1/release`, `POST /v1/write`, `GET /v1/lease` and `GET /v1/state`. Each mutation runs in one `BEGIN IMMEDIATE` transaction on the service clock. The host name always comes from the bearer token lookup using a timing-safe comparison, never from the request body. Term is `SHARED_LEASE_TERM_MS` = 90,000 ms. `close()` closes connections and the database so a restart reads the same rows and counters back.

### Runner client and renewal

`runtime/lib/shared-lease.ts` exports `SharedLeaseClient` (`acquire`, `renew`, `release`, `writeState`, `getLease`, `getState`) and `startSharedLeaseRenewal`. Network failures, timeouts, 5xx and malformed replies map to `state-service-unavailable`; 401 maps to `unauthorized`; `lease-held` carries the holder host in `detail`; `lease-fenced` maps directly. The renewal timer uses the run's heartbeat interval, retries while the service is unavailable, and stops with one `onLost` call when the service refuses the token.

### Host state mode and runner wiring

`runtime/lib/state-root.ts` adds `HOST_STATE_MODES`, `HostStateConfig` and optional `state` on `HostRecord`. `readHostResult` validates it (`host-file-invalid` when malformed, missing `url` or missing `token` in shared mode), `writeHost` preserves and validates it, and `setHostRole` keeps the existing state section and refuses a malformed state section with `host-state-invalid` naming the bad field instead of erasing it. `runtime/lib/runner.ts` reads the host record for every run: unattended runs keep the existing role and invalid-file refusals, manual runs with an invalid file still run on the local lease, and `state.mode: shared` acquires through the service before the precheck. An unreachable service refuses the fire `state-service-unavailable` with no child started; a held lease refuses `lease-held` naming the holder host; the timer renews through the service; lease side files and the terminal record route through `SharedLeaseClient.writeState`, and a `lease-fenced` reply closes the run with reason `lease-fenced` (or stops the child when the fence lapses mid-dispatch); release runs through the service on every exit path, awaited before a signalled process re-raises the signal within the close bound. The refusal taxonomy exported by the runner adds `state-service-unavailable` (class `environment`).

### Documentation and tests

`ARCHITECTURE.md` adds the `### Shared mode and the fence rule` section covering `state.mode`, `state.url`, `state.token`, the 90 s term, `lease-held`, `lease-fenced`, `state-service-unavailable` and restart survival. `runtime/tests/shared-lease.vitest.ts` holds 17 cases: schema tables, empty input, 1,000-bot maximum input, clock skew, 100 two-host races, lapse and fence, 401 auth, restart persistence, renewal timer, 1,000-call timing bound, host-file `state.mode` parsing, malformed-state role-write refusal, unreachable shared fire, runner shared-lease acquire/hold/release, fenced runner state writes, stale-lease mid-run close `lease-fenced`, and signalled shared-mode lease release.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-skilled-bots/runtime/state-service/schema.sql` | Created | Lease, fence counter and fenced run state write tables |
| `.skilled/skills/system-skilled-bots/runtime/state-service/server.ts` | Created | HTTP lease service with bearer auth, compare-and-swap and fenced writes |
| `.skilled/skills/system-skilled-bots/runtime/lib/shared-lease.ts` | Created | Runner HTTP client and renewal timer |
| `.skilled/skills/system-skilled-bots/runtime/lib/state-root.ts` | Modified | `state.mode`, `state.url`, `state.token` in the host file; `setHostRole` refuses a malformed state section |
| `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts` | Modified | Pick the local pid lease or the shared service lease by `state.mode`; renewal and release wiring; fenced run state writes closed `lease-fenced`; signalled release awaited before re-raise; `state-service-unavailable` refusal |
| `.skilled/skills/system-skilled-bots/runtime/tests/shared-lease.vitest.ts` | Created | 17 cases covering strict acceptance cases, edge cases, timer, timing, runner wiring, fenced state writes, stale-lease close and signalled release |
| `.skilled/skills/system-skilled-bots/ARCHITECTURE.md` | Modified | Shared mode and fence rule section |
| `specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/013-shared-state-lease/review/review.md` | Modified | F-01, F-02 and F-07 marked fixed; review status clean with 5 P2 findings remaining |
| `specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/013-shared-state-lease/graph-metadata.json` | Modified | Re-derived by the validator's `repair-derived.cjs` so `validate.sh --strict` passes after the packet docs changed |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How Was It Delivered

The new test file was written first and failed before implementation (`Cannot find module '../lib/shared-lease.js'`, 0 tests, exit 1). Schema, server, client and runner/state-root changes followed until the 13 cases passed. The review repair run added four failing cases first for F-01, F-02 and F-07 (4 failed, 13 passed on the reviewed HEAD), then fixed the runner and `state-root` paths until all 17 passed. The pre-edit baseline for the named runner suite was 109 passed; the final run was the same 109 passed.

Verification on the final state:

- `npx vitest run --no-coverage tests/shared-lease.vitest.ts` in `$R`: `Test Files 1 passed (1)`, `Tests 17 passed (17)`, 0 failed, exit 0.
- `npx vitest run --no-coverage tests/runner.vitest.ts` in `$R`: `Test Files 1 passed (1)`, `Tests 109 passed (109)`, 0 failed, exit 0, equal to the pre-edit baseline.
- `npx vitest run --no-coverage tests/host-deploy.vitest.ts` in `$R`: `Test Files 1 passed (1)`, `Tests 22 passed (22)`, 0 failed, exit 0, covering the host-file parsing change.
- `npm run typecheck` in `$R`: exit 0, no diagnostics.
- `rg -n -i 'state\.mode' .skilled/skills/system-skilled-bots/ARCHITECTURE.md`: line 646; `rg -n -i 'shared mode' ...`: heading line 644.
- Runtime/ARCHITECTURE diffs and new files grepped for ephemeral labels, bypass flags and hardcoded secrets: no matches, exit 1 each.

No whole-suite vitest run was performed because the dispatched worker bans whole-suite runs.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions (Implementation)

| Decision | Why |
|----------|-----|
| Lease key is the runner's existing `leaseKey(identity, botId, specFolder)` | Two hosts coordinate on the same bot and spec target regardless of checkout path |
| One `fence_counters` row per lease key outlives each lease row | A taken-over or re-acquired lease always gets a strictly higher token, including after release and restart |
| Expiry is judged only by the service clock (`now` injectable for tests) | Host clock skew cannot extend or cut a lease |
| Host identity comes from the bearer token table, never the body | A client cannot claim another host's name |
| Fenced writes persist in `run_state_writes` keyed by `(lease_key, path)` | Only leases and run state writes go through the service, never the whole state root |
| `state` section on `host.json` with `mode`, `url`, `token`; absent or `local` keeps the pid lease | Local mode remains the byte-for-byte default and shared mode is opt-in through the host file |
| Shared mode refuses `state-service-unavailable` before prechecks and dispatch | An unreachable service must run nothing rather than fall back to a local lease |
| Runner re-exports a merged `REFUSAL_CAUSES` with `state-service-unavailable` in `runner.ts` | Keeps `run-context.ts` untouched per the allowed write paths while giving the new refusal a class |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification Results

| Check | Result |
|-------|--------|
| Baseline before edits (`tests/runner.vitest.ts`) | 109 passed, 0 failed, exit 0 |
| `tests/shared-lease.vitest.ts` | 17 passed, 0 failed, exit 0 |
| `tests/runner.vitest.ts` | 109 passed, 0 failed, exit 0 |
| `tests/host-deploy.vitest.ts` | 22 passed, 0 failed, exit 0 |
| `npm run typecheck` | exit 0 |
| `ARCHITECTURE.md` state.mode / shared mode grep | lines 646 / 644 |
| CHK-011 / CHK-013 / CHK-030 on runtime and new files | no match, exit 1 each |
| `validate.sh --strict` | verified after this summary was written |

### NFR Achievement

| NFR | Target | Result |
|-----|--------|--------|
| NFR-P01 | Acquire and renew under 50 ms on loopback over 1,000 calls | `answers acquire and renew in under 50 ms at the 99th percentile over 1,000 loopback calls` measures 1,000 calls (500 acquire, 500 renew) and asserts the 99th percentile under 50 ms, read so on the operator's answer of 2026-12-17 after the maximum failed under whole-suite load; passed |
| NFR-S01 | Per-host bearer token, loopback bind by default | Missing or wrong bearer token returns 401; server binds `127.0.0.1` unless `host` is configured; auth case passed |
| NFR-R01 | SQLite with WAL and restart preserves leases and counters | Server sets WAL and `synchronous = FULL`; restart case closed and reopened the same file and read holder, token, state write and higher next token back |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The builder did not run the whole suites.** They ran at closeout. The whole bots suite passed on 2026-12-21, on `82630f56658` plus the open-ends closeout edits: 3,558 passed, 10 skipped, 0 failed, typecheck exit 0, and the whole deep-loop suite passed on the same tree: 4,678 passed, 10 skipped, 0 failed.
2. **Review leaves five P2 findings open.** F-01 (P1), F-02 (P2) and F-07 (P2) are fixed and the review ends `Review status: clean` with `COUNTS p0=0 p1=0 p2=5`; F-03, F-04, F-05, F-06 and F-08 remain as the reviewer left them.
3. **The builder ran no whole-suite baseline.** `goal.md` section 4 now holds one, taken at closeout from the suite recorded at `5c64308c0ec`, which lacks this phase: 3,294 passed, 1 skipped, 0 failed. The builder's own baseline covers the named runner suite and is in `tasks.md` and above.
<!-- /ANCHOR:limitations -->

---

## Deviations from Plan

| Planned | Built | Why |
|---------|-------|-----|
| `run-context.ts` owns every refusal cause | Merged `REFUSAL_CAUSES` with `state-service-unavailable` in `runner.ts` | `run-context.ts` is outside the allowed write paths; the runner adds the cause with class `environment` while keeping the base taxonomy intact |
| Runner and host-deploy suites only | Also ran `tests/host-deploy.vitest.ts` | Plan's affected-surfaces table names the host-deploy suite because `state-root.ts` host-file parsing changed |
| Whole-suite baseline in `goal.md` (T001) | Left T001 pending at build time, closed on 2026-12-21 from a recorded earlier commit | Whole-suite runs are banned for the worker and `goal.md` is not writable by the worker |
| Generated metadata untouched | Re-derived `graph-metadata.json` with `repair-derived.cjs --apply` | `validate.sh --strict` requires derived metadata to match the edited source docs; the tool was the validator's own offered repair |
| Review follow-up fixes scoped to F-01, F-02, F-07 | Runner state writes now route through `SharedLeaseClient.writeState` with `lease-fenced` close; signalled close awaits bounded release; `setHostRole` refuses malformed state | Each fix matches its review finding; other findings stay untouched |
