---
title: "Implementation Plan: Phase 1: vendor-sandbox-spike"
description: "A standalone spike harness for the vendor cloud sandboxes, tested against fake CLIs and a loopback trigger."
trigger_phrases:
  - "vendor sandbox spike plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 1: vendor-sandbox-spike

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Node 22 CommonJS script beside the other bots scripts; vitest in the runtime for the test |
| **Framework** | None: node:child_process and node:http only |
| **Storage** | None: the harness prints its result and writes nothing |
| **Testing** | vitest in `$R`, spawning the script with fakes first on PATH |

### Overview
The harness wraps three vendor surfaces behind one `--vendor` switch and prints one result object. Fakes pin the documented shapes so phase 008 can be built before any account is used, and the operator runs it once with `--live` (OA6).
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] The documented shapes are copied into the fakes from the research synthesis, section 5, checked against the current Claude Code docs and the last Codex source that shipped `codex cloud`
- [x] The baseline vitest count is recorded in `goal.md`

### Definition of Done
- [x] Every success criterion in `spec.md` holds
- [x] `(cd $R && npx vitest run --no-coverage)` reports 0 failed. Evidence: whole bots suite 2026-12-21, on `82630f56658` plus the open-ends closeout edits: 3,558 passed, 10 skipped, 0 failed, 148 files.
- [x] The field mapping below is written
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Adapter per vendor behind one result shape, with a live switch that defaults to refusal.

### Key Components
- **`cloud-spike.cjs`**: Parses `--vendor`, `--task`, `--codex-env`, `--live`, `--poll-seconds` and `--max-seconds`; runs the adapter; prints one JSON line
- **Fake `claude`**: Prints `{ok, session_id, url}` for a `--cloud` call and, standing in for the session's Stop hook, writes `<session_id>.txt` into `BOTS_SPIKE_REPLY_DIR`. The Claude CLI has no status call, so there is no second poll to fake
- **Fake `codex`**: Answers `cloud exec` with the task URL on one line and `cloud status <id>` with `[PENDING]` first and `[READY]` (or `FAKE_CODEX_FINAL`) next, exiting 1 for every state but READY, as the real command did

### Data Flow
Harness to vendor CLI (or trigger URL) to result object. Mapping for phase 008: `id` becomes the run record evidence `vendorTaskId`, `url` becomes evidence `vendorUrl`, `finished: true` with `state: done` becomes exit `ok`, `state: failed` becomes exit `failed`, and a poll past `--max-seconds` (`state: timeout`) becomes exit `timeout`. `state: started` means the session began but no completion signal is configured, so 008 must leave the run open until intake sees its pull request or a reply file. `sent` says whether the start went out. 008 keys on `sent` and `state` together, per this table:

| `sent` | `state` | Exit | When | 008 records |
|--------|---------|------|------|-------------|
| `false` | `unavailable` | 3 | Nothing went out: the binary was missing or could not be spawned, the token holds a character a header cannot carry, fetch refused to build the request or blocked the port, DNS failed, the connection was refused or unreachable, or the TLS handshake failed | A refused dispatch |
| `true` | `unavailable` | 3 | A definite refusal that proves no task was created, with no session id or task URL in the output: an HTTP 4xx, a Claude `ok: false` line ("Session creation failed"), or a Codex exit 2 (a usage error before any network call) | A refused dispatch |
| `true` | `started-unknown` | 5 | The vendor may hold the task: any printed session id or task URL that did not lead to a clean start (whatever the exit code), an HTTP 5xx, a crash by any signal, any other nonzero exit, a start call killed at its `--call-seconds` bound, a trigger timeout or reset after sending, a 2xx that broke off mid-body or lacks a usable session id, a printed id or URL that does not parse, or a failed or unreadable `codex cloud status` | An open run, with whatever `id`, `url` and `raw` came back, so the operator or a later intake pass can find the task and stop it |

`sent` is set just before the start command spawns or the trigger request goes out, and even an unexpected internal error after that reports `started-unknown` with `sent: true`, so `sent: false` always means nothing went out. Which Claude error messages also prove a rejection (an organization policy that disables cloud sessions, a missing sign-in) is left to the operator's live run, OA6; until then they read `started-unknown`. `completion` names the signal used (`codex-status`, `reply-file` or `none`) and `raw` keeps the last vendor text for the record. `binary` and `fake` name the CLI that ran, and `live` says whether `--live` was set; 008 must never record a result with `fake: true` as live evidence. A refusal (exit 2, one stderr line, no JSON) covers bad usage, a fake under `--live`, a real binary or a non-loopback trigger without it, and any redirect from the trigger, which the harness never follows.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the baseline and copies the documented shapes into the fakes. Implementation adds the harness, the fakes and the test. Verification runs the test file, the whole bots suite and the live-switch refusal.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit and integration | Each vendor adapter against its fake, the live refusal, a missing binary, the trigger token kept out of output | vitest spawning the script |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Node 22 and the runtime's installed dependencies | Internal | Green | No test can run |
| The live vendor accounts | External | Operator action OA6 | Only the live answer to open question 5 waits; the build does not |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: The harness breaks the bots suite or calls a real binary in a test.
- **Procedure**: Revert the phase commit with `git revert <sha>`; nothing else imports the script.
<!-- /ANCHOR:rollback -->

---
