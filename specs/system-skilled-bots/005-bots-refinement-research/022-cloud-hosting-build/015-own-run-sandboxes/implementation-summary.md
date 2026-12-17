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
    last_updated_at: "2026-12-17T00:00:00Z"
    last_updated_by: "codex-worker"
    recent_action: "Built the own-run sandbox path, fake provider, vendor adapters, tests and architecture section"
    next_safe_action: "Conductor runs the whole bots suite, runner suite and review, then closes the phase"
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
    completion_pct: 90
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
| **Status** | Implemented |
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

- `runtime/lib/dispatch.ts`: `dispatchHeadless` reads `bots/config.json` from the run working directory and routes a bot with `sandbox.provider` set (and not `off`) to `runSandboxedDispatch`; no new path runs when the key is absent.
- `runtime/lib/repo-config.ts`: `sandbox` block accepts `provider` (`off`, `fake`, `e2b`, `daytona`), optional loopback-or-https `apiBase`, `keySecret` and `template`, and refuses bad keys by name.
- Bounds: the bound timer aborts provider exec at the bot's duration bound and destroys the sandbox, returning `timeout`; the gateway route uses `prepareGatewayRun` for its `maxCostUsd` cap and run token and settles the token after destroy. An external abort signal returns `stopped-by-operator`. Destroy retries three times; three failures write `receiptDir/sandbox-leaked.json`, append `sandbox-leaked` with the id to the state log, and print the leak line.

### Vendor adapters

- `runtime/lib/sandbox-e2b.ts`: `POST /sandboxes`, `POST /sandboxes/{id}/files`, `POST /sandboxes/{id}/commands`, `GET /sandboxes/{id}/files?path=...`, `DELETE /sandboxes/{id}` with `X-API-Key` resolved from the vault.
- `runtime/lib/sandbox-daytona.ts`: the Daytona shapes with `Authorization: Bearer <vault key>`, `POST /sandboxes/{id}/process/execute`, and its create snapshot, labels and auto-stop interval.
- Both adapters refuse with `sandbox-key-missing` before any HTTP request when the vault secret is absent; environment variables never stand in for the vault.

### Documentation and tests

- `ARCHITECTURE.md` adds the `Own per-run sandboxes` section and its trust boundary.
- `tests/sandbox.vitest.ts` holds 17 cases: fake provider lifecycle and path escape, end-to-end runner clone/commit/007 push/destroy, empty input, absent provider, overhead bound, isolation files and env, gateway run token, every failure/destroy path, fake-clock bound, retry and leak recording, and executor setup refusals.
- `tests/sandbox-adapters.vitest.ts` holds 7 cases: config parsing, E2B and Daytona recorded request shapes with vault keys, missing-key refusal, and the provider factory.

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
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The failing tests in `tests/sandbox.vitest.ts` and `tests/sandbox-adapters.vitest.ts` were written first and run before the implementation existed; the run failed at import with both new test files reporting 0 tests. The implementation followed in the allowed runtime modules, and the named test command passed with 2 files, 24 tests, 0 failed, exit 0. `npm run typecheck` exited 0 on the final state. The packet docs were updated after the observed runs.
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
| `npx vitest run --no-coverage tests/sandbox.vitest.ts tests/sandbox-adapters.vitest.ts` in `$R` | 2 files passed, 24 tests passed, 0 failed, exit 0 (run on final state) |
| `npm run typecheck` in `$R` | exit 0 on the final state |
| `bash .../validate.sh specs/.../015-own-run-sandboxes --strict` | RESULT: PASSED after generated metadata repair and anchor fix |
| CHK-011 / CHK-013 / CHK-030 grep checks | printed nothing, exit 0 |
| Whole bots suite, runner suite, review file, USER-GUIDE update | pending: conductor / outside allowed write paths |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

- Whole bots suite, runner suite and rollback verification wait on the conductor; this worker ran only the two named sandbox test files and typecheck.
- `USER-GUIDE.md` is outside the worker's allowed write paths, so the user-facing `sandbox.provider` section is left to the conductor.
- The review phase (`review/review.md` ending `COUNTS p0=0 p1=0`) runs separately.
- Live E2B and Daytona adapters are not exercised; only the local fake and loopback vendor fakes run, and live adapters wait on operator actions OA8 and OA10.
<!-- /ANCHOR:limitations -->

---

## Deviations and Follow-Ups

- AC-004 (`tests/runner.vitest.ts` unchanged) and the whole bots suite rows stay pending because this worker is restricted to the named sandbox test files. The absent-provider case passed and the dispatch route only activates when `sandbox.provider` is present and not `off`.
- `CHK-041` / `CHK-142` (`USER-GUIDE.md`) are not done: `USER-GUIDE.md` is outside the allowed write paths; the conductor should add the user-facing `sandbox.provider` section.
- `CHK-130` waits on the separate review phase.
