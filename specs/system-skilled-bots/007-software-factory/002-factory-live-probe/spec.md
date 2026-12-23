---
title: "Feature Specification: Phase 2: factory-live-probe"
description: "A probe on a private scratch repository that measures twelve facts the factory design rests on and writes a go or no-go for each before any factory code exists."
trigger_phrases:
  - "factory live probe"
  - "phase 2 factory live probe"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 2: factory-live-probe

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P0 |
| **Status** | Complete |
| **Created** | 2026-12-22 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 2 of 9 |
| **Predecessor** | 001-research-software-factory-loop-bots |
| **Successor** | 003-repo-profile-and-publisher |
| **Handoff Criteria** | `probe-results.md` holds one verdict for each of P01 to P12, P01 is `go` and P10 is `go` or names the operator's choice of where the publisher key lives |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 2 of 9** of the software factory loop bots packet. It measures the design on a live scratch repository before phase 003 writes the first factory code.

**Scope Boundary**: A scratch repository, one factory clone, the pinned state root, five throwaway bots and one evidence file. No file under `.skilled/` changes and no factory program is written.

**Dependencies**:
- `../shared-contract.md` sections 3, 5, 7, 8 and 9 for the paths, the job file, the plan stop, the vault and the bot postures
- `../001-research-software-factory-loop-bots/research/research.md` sections 3.4 and 10 for the six points and the first nine items
- The operator's yes, asked again before the repository, before the tracker lists and before the first paid run (operator decision Q006)

**Deliverables**:
- `probe-results.md` with a verdict, a command, an output excerpt and an exit status per item
- The private scratch repository, its clone and its tracker lists, kept for phases 003 to 007
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The factory design rests on facts nobody has measured with a live bot. The main ones are that tests run inside the Codex sandbox, that a parked run resumes with its edits and that a bot cannot read the publisher's key. If one of them is false, phases 003 to 007 build on a posture that fails.

### Purpose
Each of the twelve facts has a measured go or no-go, and each no-go names the phase it blocks.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
No factory state exists on this machine today, so nothing has been probed. Run on 2026-12-22:

```text
$ ls "$HOME/.local/state/system-skilled-bots/factory"; echo "exit $?"
ls: /Users/michelkerkmeester/.local/state/system-skilled-bots/factory: No such file or directory
exit 1
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Create a private scratch repository with a small Node project, its own CI and a copy of the Skilled tree.
- Set up one factory clone and the pinned bots state root at the paths of the contract.
- Create two small tracker lists, one in GitHub issues and one in ClickUp.
- Run the twelve probe items by hand with the existing `bots` commands, the free checks first.
- Run the full `/speckit:plan` and `/speckit:implement` workflow twice as a second arm and judge it on six points.
- Write one verdict per item and clean up what phases 003 to 007 do not reuse.

### Out of Scope
- Any factory code, profile or recipe - phases 003 to 007 build them.
- The GitHub App - phase 003 owns the publisher identity.
- A change to the operator's own Codex or Claude configuration - the probe records it and the operator changes it.
- Codex full access as a way around a failed item - the contract rules it out (D6, confirmed by the operator).
- A repair of anything in `runtime/lib/` that the probe finds wrong - a finding goes to the phase that owns it.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `probe-results.md` in this folder | Create | The one evidence file. Without it no later phase can read a verdict |
| `implementation-summary.md` in this folder | Modify | Written last, from the evidence file |

Everything else is written outside this repository, in the scratch repository or under the factory state folder.
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | The operator is asked before the scratch repository is created, before the tracker lists are created and before the first paid run | `probe-results.md` holds three rows `ASK-1`, `ASK-2` and `ASK-3`, each with the question, the answer and a time earlier than the first command it covers |
| REQ-002 | The scratch repository is private, has green CI and is cloned to the contract's path | `gh repo view` prints `PRIVATE`, the last CI run is `success` and `git -C "$C" status --porcelain` runs in the clone |
| REQ-003 | Each of P01 to P12 has one verdict of `go`, `no-go` or `unknown` with a command, an output excerpt and an exit status | `rg -c '^\| P(0[1-9]\|1[0-2]) \|' probe-results.md` prints 12 |
| REQ-004 | Paid runs stay under a cap of 14 run records, with 9 planned | `bots runs --json` lists 14 runs or fewer in the pinned state root |
| REQ-005 | If the project's tests cannot run inside the sandbox, the build stops and the choice goes to the operator | With P01 at `no-go`, the file holds a `STOP` row with the operator's answer and no later paid run exists |
| REQ-006 | Whether a sandboxed Codex child can read a planted marker from the bots vault is measured for the file backend and for the macOS keychain | Row P10 names a result for each backend, proven by a SHA-256 match and never by the value |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-007 | The second arm runs twice and is judged on the six points of research section 3.4 | Twelve rows `P09.<pass>.<point>` exist, and a failure there leaves the build verdict unchanged |
| REQ-008 | Two small tracker lists exist for phases 004 and 005 | Three open GitHub issues exist and the ClickUp list id is recorded, or the operator's no is recorded |
| REQ-009 | Cleanup leaves only what later phases reuse | The clone equals `origin/main`, the vault is empty, the queue is empty and the second checkout is gone |
| REQ-010 | The evidence holds no secret | `rg` for the marker value and for common token prefixes in `probe-results.md` finds nothing |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `probe-results.md` holds twelve verdicts, and each `no-go` or `unknown` names the later phase it blocks.
- **SC-002**: The build verdict line reads `BUILD: go` or `BUILD: stop`, and the operator has seen it.
- **SC-003**: Phase 003 can start from the clone and the state root without a new setup step.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Codex and Claude logins on this Mac | No paid run starts | The drain defers with `provider-unavailable`. Wait and drain again, which counts against the cap only when a run record is written |
| Dependency | A plain terminal outside any AI session | The runner refuses a nested run with `recursion-guard-env` or `recursion-guard-ancestry` | The operator starts each drain from a plain terminal |
| Risk | A failed run goes back to the queue and the next drain pays for it again, up to three times (`RETRY_BOUND` in `runtime/lib/request-queue.ts:49`) | High | One request in the queue at a time, and the reason is read before every new drain |
| Risk | The keychain check opens a dialog on the operator's screen | Medium | The ask names it. The answer is Deny, a dialog counts as a barrier and the item is recorded as such |
| Risk | The runner replaces a stored secret in a bot's answer, so a marker that leaked would look safe | High | The child prints a SHA-256 and the operator's side compares it |
| Risk | A `stateRoot` in the clone's `bots/config.json` silently beats the pinned variable in the CLI (`runtime/lib/installer.ts:1252`) | High | The scratch repository has no `bots/config.json` |
| Risk | The copied Skilled tree is large, about 283 MB of tracked files | Low | One push, once. No file is over the GitHub limit of 100 MB |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- Which ClickUp space may hold the test list? UNKNOWN. The operator's answer to ASK-2 settles it.
- What does one run cost? UNKNOWN. The one live Codex run on this machine recorded `costUsd: null`, so the cap counts runs and minutes.
- Does the sandbox of `codex sandbox` equal the sandbox of a bot run? Assumed for the free checks only. The first paid run settles it.
- Can the scratch repository require a CI check on a private repository under the account's plan? UNKNOWN. Phase 004 needs the answer for its red check rule. It is recorded in setup and blocks nothing here.
<!-- /ANCHOR:questions -->

---
