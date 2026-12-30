---
title: "Feature Specification: Phase 4: live-lookup-on-every-runtime"
description: "Prove the history lookup in a live handover on all five runtimes and repair what fails."
trigger_phrases:
  - "live lookup on every runtime"
  - "phase 4 live lookup on every runtime"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 4: live-lookup-on-every-runtime

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-30 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 4 of 4 |
| **Predecessor** | 003-single-recovery-instruction |
| **Successor** | None |
| **Handoff Criteria** | Three counted live handovers pass on each runtime |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 4** of the session handover changes. The first three phases were tested by suites and one live Claude handover. This phase tests the lookup live on every runtime.

**Scope Boundary**: only the files listed below.

**Dependencies**: phase 1, whose printed lookup command is what the test runs

**Deliverables**: the repairs, their tests, the live harness and the result per runtime
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The history lookup had been proven live on Claude Code only. On Pi a relaunch never came, and every Pi start in this repository opened further Pi processes without end. On Vibe the lookup answered without any tool call or tool result, so whatever a command had printed was lost. On Codex the lookup was not offered at all when the sender's note had no `cwd` line, and the carried operator instruction was the project's `AGENTS.md` instead of what the operator typed. A Codex sender could also prepare under a session id it had made up, and then no fresh session ever started and nothing said why.

### Purpose
On each of the five runtimes, a fresh session can look up what the earlier session's tools returned.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
N/A: the failures show only in a live handover between two real sessions, which `scratch/hop.sh` runs.

Since 2026-12-29 Pi is a compiled binary, so `process.execPath` names Pi itself. The load on the Mac reached 34 before the chain was stopped.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Start helper scripts with Node when the host is a compiled binary
- Report Vibe tool calls and their results to the lookup
- Offer the lookup when a note names no folder
- Leave the instruction file Codex injects out of the operator's messages
- Start the orphan sweep of OpenCode with Node
- Refuse a hand-over under an id that is not the running Codex session's
- Run three counted live handovers on each runtime
- Align the documents that name the handover with the code, and the code with the style rules
- Repair the older faults the alignment review found: two missed skill routes, an unused import and two test files that depended on machine load or on a worker's environment

### Out of Scope
- The "new release" dialog that can hold a relaunched Vibe session - Vibe has no supported way to skip it for one start

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/hooks/session-handover/pi/session-handover.ts` | Modify | Relaunch helper runs under Node |
| `.opencode/plugins/session-cleanup.js`, `.opencode/plugins/tests/session-cleanup.test.cjs` | Modify | The orphan sweep runs under Node, with its test |
| `.pi/types/node-globals.d.ts` | Modify | The type of `process.versions` for the Pi entry check |
| `.skilled/hooks/goal/pi/goal-context.ts` | Modify | Goal command runs under Node |
| `.skilled/skills/system-spec-kit/runtime/hooks/pi/lib/claude-hook-adapter.ts` | Modify | Session hooks run under Node |
| `.skilled/skills/system-skilled-advisor/hooks/lib/skill-advisor-cli-fallback.ts` | Modify | Advisor command runs under Node |
| `.skilled/hooks/session-handover/lib/relaunch-core.cjs`, `.skilled/hooks/session-handover/handoff-protocol.md` | Modify | The receiver's folder stands in for a missing `cwd` |
| `.skilled/hooks/session-handover/bin/session-handover.cjs` | Modify | Codex's own session id, and a refusal of any other |
| `.skilled/hooks/session-handover/runtime-behavior.md`, `.skilled/commands/speckit/handoff.md` | Modify | Where a Codex session finds its id |
| `.skilled/hooks/shared/session-readers/codex.mjs` and its declaration map | Modify | Injected instruction file |
| `.skilled/hooks/shared/session-readers/vibe.mjs`, its declaration map and `README.md` | Modify | Tool calls and results |
| `.skilled/hooks/session-handover/pi/session-handover.test.ts`, `.skilled/hooks/session-handover/tests/session-handover-cli.test.cjs`, `.skilled/hooks/shared/tests/session-readers/injected-text.test.mjs`, `.skilled/hooks/shared/tests/session-readers/vibe-reader.test.mjs`, `.skilled/skills/system-spec-kit/runtime/tests/session-start-context-pi-extension.vitest.ts` | Modify | Regression tests |
| `.skilled/hooks/session-handover/tests/skilled-loop-wrapper-harness.cjs`, `.skilled/hooks/session-handover/tests/relaunch-core.test.cjs` | Modify | A hang limit that a slow machine does not reach, and tests on the function that is in use |
| `README.md`, and documents under `.skilled/hooks/session-handover/`, `.skilled/hooks/session-lifecycle/`, `.skilled/skills/system-spec-kit/`, `.skilled/skills/system-skilled-advisor/` and `.skilled/skills/system-cli-orchestration/cli-mistral-vibe/` | Modify | Statements about the handover match the code |
| `.skilled/skills/system-spec-kit/graph-metadata.json`, `.skilled/skills/system-skilled-advisor/runtime/scripts/skill-graph.json` | Modify | Requests about an earlier session's output and about carried messages reach the spec-kit skill |
| `.skilled/bin/lib/compiled-routing/013-live-activation/activation/system-cli-orchestration/manifest.json` and its archived copy | Modify | The routing manifest matches the edited Vibe `SKILL.md` |
| `.opencode/plugins/tests/system-skilled-advisor.test.cjs`, `.opencode/plugins/tests/session-handover.test.cjs`, `.skilled/skills/system-spec-kit/runtime/cli/tests/upgrade-legacy-core-c.vitest.ts` | Modify | Wider time margin, no dependence on `AI_SESSION_CHILD`, no unused import |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | The receiver finds a fact that only the sender's tool output held, on Claude Code, Codex, OpenCode, Pi and Vibe | Given three counted runs per runtime, When `scratch/score.mjs` scores them, Then each prints `lookupReplyHasFact` true, `otherSources` 0, `sideInNote` false and `answered` true |
| REQ-002 | A compiled Pi starts no further Pi from a hook | Given `process.versions.bun` is set, When a hook starts a helper script, Then the command is `node` |
| REQ-003 | The Vibe reader pairs each finished tool call with its result | Given a journal with finished, skipped and running calls, When the reader projects it, Then finished and skipped calls carry a result and the running call has none |
| REQ-005 | A claim offers the lookup when the note names no folder | Given a note without `cwd`, When it is claimed in the sender's checkout, Then the output holds `## History Lookup` |
| REQ-006 | The Codex reader leaves out the injected instruction file | Given a session that opens with the injected `AGENTS.md` text, When it is read, Then the first user entry is the operator's message |
| REQ-007 | A Codex hand-over is prepared only under the running session's id | Given `CODEX_THREAD_ID` is set, When `prepare` gets another `--session`, Then it exits 2, names the right id and writes no record |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-004 | The printed lookup command answers from two other folders on every runtime | Given a counted run, When its command is replayed from the home folder and `/private/tmp`, Then both answer |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: Each of the five runtimes has three counted runs that pass.
- **SC-002**: The affected suites report no failure caused by this change.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | `node` on the PATH of a compiled host | The helper does not start | The OpenCode plugin already depends on it, and a failed start is logged |
| Risk | A model writes the fact into the note itself | The run proves nothing | The scorer reports it and the run is repeated |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- None that block this phase.
<!-- /ANCHOR:questions -->

---
