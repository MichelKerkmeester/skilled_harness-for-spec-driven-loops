---
title: "Feature Specification: Phase 18: auto-record-bound-packet"
description: "The Claude Stop hook files queued operator answers under whichever single spec folder the transcript tail names, so a session that ends its turn in another packet files its answers there. This phase records the answers only when that folder is the one the spec gate bound the session to."
trigger_phrases:
  - "auto record bound packet"
  - "phase 18 auto record bound packet"
  - "stop hook misfiled answers"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 18: auto-record-bound-packet

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA
<!-- FILL: Fill every row: level, priority, status, date and branch. Use the real branch name. GOOD: Priority P1. Status Draft. Branch `feat/rotate-logs-keep`. WEAK: Priority TBD. Status maybe. -->

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-12 |
| **Branch** | `worktrees/696-answer-binding-provenance` |
| **Parent Spec** | ../spec.md |
| **Phase** | 18 of 18 |
| **Predecessor** | 017-orphan-session-adopt |
| **Successor** | None |
| **Handoff Criteria** | The Stop hook records queued answers only into the packet the spec gate bound the session to, and leaves them for a save otherwise |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 18** of the decision capture specification. Phase 016 made the Claude Stop hook record a session's queued answers when the transcript tail names one packet, and its README named the gap this phase closes: the tail cannot tell which packet an answer was about.

**Scope Boundary**: `autoRecordDecisions()` in the Claude Stop hook, its tests and the two READMEs that describe it. The spec gate's state format and the capture queue stay as they are.

**Dependencies**:
- `resolveGuardPaths()` and `readGateState()` exported by `spec-gate-core.mjs`, which own the gate state file

**Deliverables**:
- A bound-packet check before the hook writes any row
- Two tests that fail on the code before it
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE
<!-- FILL: State the problem in two sentences: what breaks, and for whom. GOOD: The rotate-logs script never deletes old archives, so a host that copies `logs/archive` fills its disk. WEAK: The script has issues with output. -->

### Problem Statement
`autoRecordDecisions()` files every queued answer under the one spec folder the last 50 KiB of the transcript names, and never asks which packet the session is bound to. On 12 December a session working in the spec-gate packets synced main and, along the way, touched the deep-loop `008-dynamic-loop-mode` decision record, so the Stop hook wrote three of its answers into that other session's packet as rows Q005 to Q007.

### Purpose
The Stop hook writes queued answers only into the packet the spec gate bound the session to. Any other case leaves them queued, so a save or a person places them.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
<!-- FILL: Run the command this change affects and paste the command and its verbatim output. Quote every number the spec states about current behavior from this block. Write `N/A:` and a reason when no command applies. GOOD: `bash scripts/rotate-logs.sh` with 10 archives, then `ls logs/archive | wc -l` prints 10. WEAK: The script deletes old logs. -->
```text
Stop hook notice in the session, 12 December:
Recorded 3 answer(s) automatically in specs/system-deep-loop/loop-architecture/002-graph-engineering/008-dynamic-loop-mode/decision-record.md.

$ git diff --stat -- <that decision-record.md>
 .../008-dynamic-loop-mode/decision-record.md       | 60 ++++++++++++++++++++++

$ npx vitest run tests/hook-session-stop.vitest.ts   # new tests, hook code before the fix
     × leaves the answers queued when the one named packet is not the one the session is bound to
     × leaves the answers queued when the spec gate never bound the session
      Tests  2 failed | 32 passed (34)
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE
<!-- FILL: List three to five things this change does, each starting with a verb. Before you list a new file, module, option, layer or dependency, name what fails today without it, or drop it. GOOD: Add a `--keep <n>` option that deletes all but the newest n archives in `logs/archive/`. WEAK: Update the script and docs. -->

### In Scope
- Read the session's gate state through the spec gate's own exported reader before writing any row.
- Skip with reason `not_bound_packet` unless the gate is satisfied and bound to the folder the tail names, comparing real paths.
- Add two tests and update the decision-capture and session-lifecycle READMEs.

### Out of Scope
- Stamping the bound packet on each answer at capture time - it fixes the cause for every runtime but touches the capture core and six adapters, and the operator chose the smaller guard.
- The Codex, Devin and other save-time sweeps - they only queue, and a save names its packet.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-spec-kit/runtime/hooks/claude/session-stop.ts` | Modify | Bound-packet check before the write |
| `.skilled/skills/system-spec-kit/runtime/tests/hook-session-stop.vitest.ts` | Modify | Bind fixture sessions, two new cases |
| `.skilled/hooks/decision-capture/README.md` | Modify | Describe the new condition |
| `.skilled/hooks/session-lifecycle/README.md` | Modify | Describe the new condition |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
<!-- FILL: Write one testable requirement per row. Name the exact command or output. GOOD: With 10 archives, `bash scripts/rotate-logs.sh --keep 3` exits 0 and `ls logs/archive | wc -l` prints 3. WEAK: The option should work well. -->
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | A tail naming a packet the session is not bound to writes nothing | The test `leaves the answers queued when the one named packet is not the one the session is bound to` passes: reason `not_bound_packet`, no record in either packet, the nudge still counts the answer |
| REQ-002 | A session the gate never bound writes nothing | The test `leaves the answers queued when the spec gate never bound the session` passes |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-003 | A session bound to the packet the tail names still records its answers | The existing `records queued answers into the one packet the transcript names` test passes |
| REQ-004 | A session bound by bare folder name still records when the project is reached through a symlink | The test `records through a symlinked project root when the session was bound by bare folder name` passes, and fails on the code that compared unresolved paths |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA
<!-- FILL: Write one measurable outcome per line. A command can prove it. GOOD: With 10 archives in `logs/archive`, `bash scripts/rotate-logs.sh --keep 3` leaves 3. WEAK: The feature is successful. -->

- **SC-001**: `npx vitest run tests/hook-session-stop.vitest.ts` from `system-spec-kit/runtime` reports 34 passed (34), against 32 of 32 before the two new tests.
- **SC-002**: The built hook `dist/hooks/claude/session-stop.js` contains the bound-packet check after `npm run build`.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES
<!-- FILL: Name one dependency and one risk. Give each a concrete mitigation. GOOD: A script that reads `--keep` with no value could delete every archive. Mitigation: reject a missing value with exit 2 and test it. WEAK: There may be some risk. -->

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The spec gate's exported `readGateState()` | A renamed export turns every auto-record off | A missing export reads as not bound, so answers wait for a save instead of misfiling |
| Risk | Sessions with the spec gate switched off lose the automatic record | Low | Their answers stay queued and the nudge asks for a save, as for any unbound session |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS
<!-- FILL: Write each open question as one line. Write `None` when nothing blocks. GOOD: Does a missing `--keep` value delete every archive? Decision: no, a missing value exits 2. WEAK: Edge cases are unclear. -->

None
<!-- /ANCHOR:questions -->

---
