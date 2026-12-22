---
title: "Implementation Summary: Phase 15: own-run-sandboxes"
description: "Per-run sandboxes behind the default-off sandbox.provider switch: a provider interface, a local fake, E2B and Daytona adapters that read keys only from the vault, run-scoped token injection, commit download into the push step, and destroy on every path with retry and leak recording."
trigger_phrases:
  - "own run sandboxes summary"
  - "sandbox provider bots"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/015-own-run-sandboxes"
    last_updated_at: "2026-12-21T22:45:00Z"
    last_updated_by: "open-ends-closeout"
    recent_action: "Closed the phase on the whole-suite runs of 2026-12-21"
    next_safe_action: "None, the phase is complete"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/lib/sandbox.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/sandbox-fake.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/sandbox-e2b.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/sandbox-daytona.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts"
      - ".skilled/skills/system-skilled-bots/runtime/lib/repo-config.ts"
      - ".skilled/skills/system-skilled-bots/runtime/tests/sandbox.vitest.ts"
      - ".skilled/skills/system-skilled-bots/runtime/tests/sandbox-adapters.vitest.ts"
      - ".skilled/skills/system-skilled-bots/ARCHITECTURE.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-022-015"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Implementation Summary

<!-- SPECKIT_LEVEL: 3 -->
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core + level3-arch | v2.4 -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 015-own-run-sandboxes |
| **Completed** | 2026-12-17 |
| **Status** | Complete |
| **Level** | 3 |
<!-- /ANCHOR:metadata -->

---

## Executive Summary

Bots can now run a bot in a fresh per-run sandbox when `sandbox.provider` is set in `bots/config.json`; absent or `off` leaves dispatch exactly as before. `sandbox.ts` defines the `SandboxProvider` interface (`create`, `upload`, `exec`, `download`, `destroy`) and the sandboxed dispatch path: it bundles the run's base commit, clones it inside the sandbox, runs the executor there, downloads new commits back to the host worktree for the pull request step, and destroys the sandbox in a finally path. Only run-scoped credentials enter: the gateway's run token when the bot routes through the gateway, and the git credential helper with its run token when the repository names a GitHub App. The host state root, vault files, real model keys and App private key never do.

`sandbox-fake.ts` proves the path locally with a fresh temp directory and child process. `sandbox-e2b.ts` and `sandbox-daytona.ts` are thin request mappers tested against loopback fakes; both read their API keys only from the vault. Destroy is tried three times and a remaining sandbox is recorded `sandbox-leaked` with its id in the receipt folder and state log; a provider create failure returns `sandbox-unavailable` and starts no run.

---

<!-- ANCHOR:what-built -->
## What Was Built

### Provider interface and fake

- `runtime/lib/sandbox.ts`: `SandboxProvider`, `createSandboxProvider`, `buildSandboxEnv`, `destroyWithRetry`, and `runSandboxedDispatch`. The environment is built from a small allowlist (`PATH`, locale, `TERM`, `TZ`, `USER`, `LOGNAME`) with sandbox-local `HOME` and `TMPDIR`, run marker and commit trailer only; host environment secrets are not copied. It applies a git bundle back to the host worktree and lets the runner's existing 007 pull request step push/downloaded commits.
- `runtime/lib/sandbox-fake.ts`: `createFakeSandboxProvider` roots each sandbox under a temp folder, maps the virtual `/tmp/skilled-bot` root to that folder, runs children with the provided environment only, supports stdin, timeout and abort signals, and removes the folder on destroy.

### Routing, bounds and destroy

- `runtime/lib/dispatch.ts`: `dispatchHeadless` reads `bots/config.json` from the run working directory and routes a bot with `sandbox.provider` set (and not `off`) to `runSandboxedDispatch`; no new path runs when the key is absent. The same egress enforcement decision is applied before the sandbox route: a sandboxed run with `egress.enforce` on is refused `egress-unavailable` rather than silently dropping the allowlist. The route forwards `stdoutLogPath`, `onSpawn` and `onActivity`.
- `runtime/lib/repo-config.ts`: `sandbox` block accepts `provider` (`off`, `fake`, `e2b`, `daytona`), optional loopback-or-https `apiBase`, `keySecret` and `template`, and refuses bad keys by name.
- Bounds: the bound timer aborts provider exec at the bot's duration bound and destroys the sandbox, returning `timeout` (or `maxDurationReached` with class `budget` when the bound is the bot's budget); the E2B and Daytona adapters map aborted/timed-out exec calls to result flags and create-time bounds end with the bound reason rather than `sandbox-unavailable`; the gateway route uses `prepareGatewayRun` for its `maxCostUsd` cap and run token and settles the token after destroy. An external abort signal returns `stopped-by-operator`. Destroy retries three times; three failures write `receiptDir/sandbox-leaked.json`, append `sandbox-leaked` with the id to the state log, and print the leak line. Executor stdout is streamed to `stdoutLogPath`, `onActivity` fires on output chunks, and `onSpawn` receives the fake provider child pid.
- Executor kinds: the sandboxed command builder handles every supported kind; Vibe's lineage folder is generated on the host, uploaded under the sandbox root and its paths rewritten, and read-only OpenCode resolves its agents inside the sandbox after the clone and refuses `read-only-unconfined` when the gap check fails.

### Vendor adapters

- `runtime/lib/sandbox-e2b.ts`: `POST /sandboxes`, `POST /sandboxes/{id}/files`, `POST /sandboxes/{id}/commands`, `GET /sandboxes/{id}/files?path=...`, `DELETE /sandboxes/{id}` with `X-API-Key` resolved from the vault.
- `runtime/lib/sandbox-daytona.ts`: the Daytona shapes with `Authorization: Bearer <vault key>`, `POST /sandboxes/{id}/process/execute`, and its create snapshot, labels and auto-stop interval.
- Both adapters refuse with `sandbox-key-missing` before any HTTP request when the vault secret is absent; environment variables never stand in for the vault. Every request carries a deadline joined to the caller signal (30 s ordinary, 10 s destroy by default), aborted/timed-out exec returns `{ aborted: true }` or `{ timedOut: true }` instead of rejecting, and stalled upload/download/destroy requests are bounded so destroy retries and leak recording still run.

### Documentation and tests

- `ARCHITECTURE.md` adds the `Own per-run sandboxes` section and its trust boundary.
- `USER-GUIDE.md` adds section 9.8 (9.7 before the merge beside the bridge section) on `sandbox.provider` (providers, isolation, choosing it, off by default).
- `tests/sandbox.vitest.ts` holds 23 cases: fake provider lifecycle and path escape, end-to-end runner clone/commit/007 push/destroy, empty input, absent provider, overhead bound, isolation files and env, gateway run token, every failure/destroy path, fake-clock bound, retry and leak recording, executor setup refusals, every supported executor kind, stdout/callback wiring, egress refusal, adapter bound aborts and budget-bound routing.
- `tests/sandbox-adapters.vitest.ts` holds 9 cases: config parsing, E2B and Daytona recorded request shapes with vault keys, missing-key refusal, aborted/timed-out exec flags, bounded stalled requests, and the provider factory.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-skilled-bots/runtime/lib/sandbox.ts` | Created | Provider interface, sandboxed dispatch, env allowlist, destroy retry/leak |
| `.skilled/skills/system-skilled-bots/runtime/lib/sandbox-fake.ts` | Created | Local fake provider on temp dir and child process |
| `.skilled/skills/system-skilled-bots/runtime/lib/sandbox-e2b.ts` | Created | E2B request mapper, vault-only key |
| `.skilled/skills/system-skilled-bots/runtime/lib/sandbox-daytona.ts` | Created | Daytona request mapper, vault-only key |
| `.skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts` | Modified | Route a configured sandboxed bot |
| `.skilled/skills/system-skilled-bots/runtime/lib/repo-config.ts` | Modified | The `sandbox` config block |
| `.skilled/skills/system-skilled-bots/runtime/tests/sandbox.vitest.ts` | Created | End-to-end, isolation, destroy, bound, retry and edge cases |
| `.skilled/skills/system-skilled-bots/runtime/tests/sandbox-adapters.vitest.ts` | Created | Config and loopback-fake adapter request shapes |
| `.skilled/skills/system-skilled-bots/ARCHITECTURE.md` | Modified | Sandboxed path and trust boundary |
| `.skilled/skills/system-skilled-bots/USER-GUIDE.md` | Modified | `sandbox.provider` section 9.8 |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The failing tests in `tests/sandbox.vitest.ts` and `tests/sandbox-adapters.vitest.ts` were written first and run before the implementation existed; the run failed at import with both new test files reporting 0 tests. The implementation followed in the allowed runtime modules, and the named test command passed with 2 files, 32 tests, 0 failed, exit 0. `npm run typecheck` exited 0. The review findings F-001 through F-007 were fixed test-first, the runner/dispatch/repo-config suite passed 3 files, 185 tests, 0 failed, exit 0, and the packet docs were updated after the observed runs.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Clone inside the sandbox from an uploaded git bundle | Works on the fake and vendor providers without exposing a host checkout path or needing clone credentials |
| Download commits and apply them to the host worktree | Keeps the existing 007 push step as the only push path and never puts a host push credential inside the sandbox |
| Build the sandbox environment from an allowlist | Only run-scoped gateway and git helper tokens can enter; host model keys and App private key cannot |
| Vendor API keys are resolved from the vault on every call | No environment variable fallback, and key rotation needs no restart |
| Destroy is retried three times and a leak is recorded with its id | Avoids forgotten billing and gives the operator the id to find a surviving sandbox |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `npx vitest run --no-coverage tests/sandbox.vitest.ts tests/sandbox-adapters.vitest.ts` in `$R` | 2 files passed, 32 tests passed, 0 failed, exit 0 (run on final state) |
| `npm run typecheck` in `$R` | exit 0 on the final state |
| `npx vitest run --no-coverage tests/runner.vitest.ts tests/dispatch.vitest.ts tests/repo-config.vitest.ts` in `$R` | 3 files passed, 185 tests passed, 0 failed, exit 0 |
| `bash .../validate.sh specs/.../015-own-run-sandboxes --strict` | RESULT: PASSED after generated metadata repair and anchor fix |
| CHK-011 / CHK-013 / CHK-030 grep checks | printed nothing, exit 0 |
| Whole bots suite, review phase | The whole bots suite passed on 2026-12-21, on `82630f56658` plus the open-ends closeout edits: 3,558 passed, 10 skipped, 0 failed, typecheck exit 0. The review ends `COUNTS p0=0 p1=0 p2=3` |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

- The whole bots suite passed on 2026-12-21, on `82630f56658` plus the open-ends closeout edits: 3,558 passed, 10 skipped, 0 failed, typecheck exit 0. No provider is configured by default, so that run also covers the rollback state.
- The review file records `Review status: clean` with `COUNTS p0=0 p1=0 p2=3`; P2 findings F-008, F-009 and F-010 remain open. None blocks closure.
- Live E2B and Daytona adapters are not exercised; only the local fake and loopback vendor fakes run, and live adapters wait on operator actions OA8 and OA10.
<!-- /ANCHOR:limitations -->

---

## Deviations and Follow-Ups

- AC-004 was verified on the changed `dispatch.ts` and `repo-config.ts` with `tests/runner.vitest.ts tests/dispatch.vitest.ts tests/repo-config.vitest.ts` passing 3 files, 185 tests, 0 failed, exit 0; the whole bots suite passed later, on 2026-12-21.
- `CHK-041` and `CHK-142` are done: `USER-GUIDE.md:2955` carries the `sandbox.provider` section.
- `CHK-130` is met by `review/review.md`, which leaves three P2 findings open.
