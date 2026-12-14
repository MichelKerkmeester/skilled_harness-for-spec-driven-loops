---
title: "Feature Specification: Phase 1: vendor-sandbox-spike"
description: "Nobody knows whether a bots run can start a vendor cloud sandbox task, get its id back and learn when it finished, and bots has no code that calls either vendor surface. This phase builds a spike harness that answers that against fake CLIs now and against the real ones in one operator run."
trigger_phrases:
  - "vendor sandbox spike"
  - "phase 1 vendor sandbox spike"
  - "vendor cloud sandbox spike"
  - "claude cloud codex cloud harness"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 1: vendor-sandbox-spike

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | In Review |
| **Created** | 2026-12-12 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | ../spec.md |
| **Phase** | 1 of 15 |
| **Predecessor** | None |
| **Successor** | 002-headless-executor-logins |
| **Handoff Criteria** | The spike harness answers open question 5 against fake vendor CLIs, and its result fields map onto run record fields |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 1** of the cloud hosting build, which moves system-skilled-bots onto one always-on Linux VM and gives it the push-and-PR output of the hosted coding agents. It plans recommendation rank 7 (the spike half) of the cloud hosting research (wave 0, effort S, risk Medium).

**Scope Boundary**: A standalone spike script with fake vendor CLIs and one test file. No runner, dispatch or definition code changes.

**Dependencies**:
- None in code. The live run of the harness is operator action OA6 in the parent spec, because it uses plan usage on the operator's accounts.

**Deliverables**:
- `scripts/cloud-spike.cjs`, which starts one task per vendor and reports id, url and completion
- Fake `claude` and `codex` executables printing the documented shapes, in `scripts/cloud-spike-fakes/`
- A vitest file that runs the harness against the fakes and a loopback fake of the scheduled-task API trigger
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The cloud hosting research ranks handing PR-producing bots to the vendors' cloud sandboxes (`claude --cloud`, a Claude Code cloud scheduled task fired through its API trigger, and `codex cloud exec`) as the cheap isolation path, but its open question 5 is still open: can a bots run start one, get a session or task id, and learn when the work finished? Bots has no code that calls any of these surfaces, so phase 008 cannot be designed against a known contract.

### Purpose
A harness that starts one task per vendor surface, records the id, url and completion signal it gets back, and runs against fake CLIs so the contract is pinned before any account is used.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ grep -n "codex cloud" .skilled/skills/system-cli-orchestration/cli-codex/references/cli-reference.md
532:| `codex cloud` | Manage cloud operations such as `exec`, `status`, `list`, `apply`, and `diff`; use `codex login status` for shared authentication |
$ rg -c -e "--cloud" -e "cloud exec" .skilled/skills/system-skilled-bots/runtime/lib
exit 1
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add `scripts/cloud-spike.cjs` with `--vendor claude|codex|routine`, which starts one task, records the returned id and url, polls status on a bounded interval and prints one JSON result.
- Parse the documented shapes: `claude -p "<msg>" --cloud <session-id> --output-format json` returns `{ok, session_id, url}`, and `codex cloud exec` then `codex cloud status <id>` report a task id and state.
- Learn when a Claude cloud session or a fired scheduled task finished from the reply file its Stop hook writes into `BOTS_SPIKE_REPLY_DIR`, because the Claude CLI has no status call for a cloud session.
- Post to a Claude Code cloud scheduled task API trigger for `--vendor routine`, with the URL and bearer token read from `BOTS_SPIKE_ROUTINE_URL` and `BOTS_SPIKE_ROUTINE_TOKEN`, never from an argument.
- Add fake `claude` and `codex` executables under `scripts/cloud-spike-fakes/` and a vitest file that runs the harness against them and a loopback fake trigger.
- Refuse to call a real vendor binary unless `--live` is passed, so a test or a stray run never spends plan usage.

### Out of Scope
- Wiring the harness into the runner or BOT.md - phase 008 owns the delegated executor.
- Running the real vendor CLIs - operator action OA6, because it uses the operator's plan usage and accounts.
- Any bypass or skip-permission mode for any executor - the operator ruled them out for every executor.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| .skilled/skills/system-skilled-bots/scripts/cloud-spike.cjs | Create | The spike harness |
| .skilled/skills/system-skilled-bots/scripts/cloud-spike-fakes/claude | Create | Fake claude that prints the documented cloud JSON |
| .skilled/skills/system-skilled-bots/scripts/cloud-spike-fakes/codex | Create | Fake codex with `cloud exec` and `cloud status` |
| .skilled/skills/system-skilled-bots/runtime/tests/cloud-spike.vitest.ts | Create | Runs the harness against the fakes and a loopback trigger |
| .skilled/skills/system-skilled-bots/scripts/README.md | Modify | One entry for the harness and its `--live` switch |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | With the fakes first on PATH and `BOTS_SPIKE_REPLY_DIR` set, `node $S/scripts/cloud-spike.cjs --vendor claude --task noop` exits 0 and prints one JSON object with `vendor`, `id`, `url`, `state` and `finished` keys. |
| REQ-002 | The same command with `--vendor codex` starts the task with `codex cloud exec`, polls `codex cloud status <id>` and prints the same keys. |
| REQ-003 | Without `--live`, the harness refuses any vendor binary outside `scripts/cloud-spike-fakes/` with exit 2 and a one-line reason. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-004 | `--vendor routine` posts to `BOTS_SPIKE_ROUTINE_URL` with the bearer from `BOTS_SPIKE_ROUTINE_TOKEN`, and the token string never appears in stdout or stderr. |
| REQ-005 | A vendor binary that is missing yields `state: "unavailable"` with the reason and exit 3, and a nonzero exit yields a JSON result with its reason (exit 3 only with proof of rejection per REQ-006, otherwise exit 5), never an uncaught exception. |
| REQ-006 | `state: "unavailable"` means no vendor task exists: nothing went out (`sent: false`), or the answer proves no task was created (`sent: true`: an HTTP 4xx, a Claude `ok: false` line, a Codex usage error with exit 2). Once the start went out, every other failure, including an HTTP 5xx, a crash by a signal, any other nonzero exit and any output that names a session id or task URL, gives `state: "started-unknown"` with exit 5 and keeps the id, URL and raw text that came back. |
| REQ-007 | The `--live` guard holds end to end: the trigger request never follows a redirect (any 3xx is refused with exit 2), loopback is trusted by address (127.0.0.0/8, ::1), never by the name `localhost`, `--live` refuses a fake first on PATH, the result names the `binary`, `fake` and `live`, the trigger token is never passed to a vendor CLI and is scrubbed in its raw and encoded forms, and task text that starts with `-` can never be read as a vendor flag. |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `(cd $R && npx vitest run tests/cloud-spike.vitest.ts)` prints 0 failed, with one case per vendor, the `--live` refusal and the missing-binary case.
- **SC-002**: plan.md's Data Flow names which harness field becomes which run record field, so phase 008 starts from a written mapping.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The real CLI output may differ from the documented shapes, since both surfaces are research previews | Phase 008 builds on a wrong contract | The fakes print exactly the documented shapes, and OA6 records every difference in this phase's goal.md log before 008 starts |
| Risk | A test or a stray run calls a real vendor binary and spends plan usage | Med | The `--live` switch (REQ-003) and a test that asserts the refusal |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- Answered from the Codex source: `codex cloud status <id>` prints `[PENDING]`, `[READY]`, `[APPLIED]` or `[ERROR]` before the task title and exits 1 for every state but READY. The fake prints that text and the parser keeps the raw text beside the state. Codex removed `codex cloud` upstream on 2026-12-02, so OA6 needs a Codex release from before that change, and phase 008 should target `codex exec --cloud` instead.
- Answered from the Claude Code docs: the Claude CLI has no status call for a cloud session. The one published completion signal is a Stop hook that writes `<session_id>.txt` when a turn ends, so the harness polls for that file and reports `started` and unfinished without it.
- Does a real `claude --cloud <task> --output-format json` print `{ok, session_id, url}` on start? UNKNOWN; the docs publish that JSON for a follow-up send and for `--environment`. The harness also reads the `Session ID:` and `View:` text lines, and OA6 records what the real CLI prints.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Goal**: See `goal.md`
