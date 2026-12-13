---
title: "Feature Specification: Phase 2: session-root-resolver"
description: "In a linked worktree the Claude Stop hook reads gate state and packets from the main checkout while the spec-gate hooks wrote them in the worktree, so queued answers are never auto-recorded. Stop should resolve the session root the way the gate hooks do."
trigger_phrases:
  - "session root resolver"
  - "phase 2 session root resolver"
  - "worktree auto-record skipped"
  - "not_bound_packet in worktree"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 2: session-root-resolver

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-13 |
| **Branch** | `worktrees/748-spec-gate-open-gaps-fixes` |
| **Parent Spec** | ../spec.md |
| **Phase** | 2 of 7 |
| **Predecessor** | 001-trigger-turn-placement-cue |
| **Successor** | 003-question-destination-intent |
| **Handoff Criteria** | `validate.sh --strict` passes on this child and the Stop hook suite passes with the linked-worktree test |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 2** of the Fix the open spec-gate gaps from the 005 research ranking specification. It fixes gap 1, ranked second in research section 11.

**Scope Boundary**: How the Claude Stop hook picks its project root, and its tests. The spec-gate hooks already put the payload `cwd` first and stay as they are.

**Dependencies**:
- Research section 4 of `../../005-open-gaps-research/research/research.md`.
- The capture queue root in `.skilled/hooks/decision-capture/lib/capture-core.mjs`, read but not changed.

**Deliverables**:
- An exported root resolver in `session-stop.ts` that puts the payload `cwd`, reduced to its checkout root, before `CLAUDE_PROJECT_DIR`.
- A test with a real linked worktree that records a queued answer into the worktree packet.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The Stop hook resolves its root as `CLAUDE_PROJECT_DIR || input.cwd || process.cwd()` (`session-stop.ts:878`), while the spec-gate classify and enforce hooks put `payload.cwd` first (`spec-gate-classify.mjs:19`, `spec-gate-enforce.mjs:30`). When a session moves into a linked worktree, the gate binds in the worktree and Stop reads the main checkout, so `isSessionBoundPacket` returns false, auto-record skips with `not_bound_packet`, and the operator's answers wait for a manual save.

### Purpose
Stop reads the same checkout the gate wrote, so a worktree session records its queued answers into its bound packet at the end of the turn.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n "CLAUDE_PROJECT_DIR" .skilled/skills/system-spec-kit/runtime/hooks/claude/session-stop.ts
878:    const projectDir = process.env.CLAUDE_PROJECT_DIR

$ node --input-type=module -e '<print queueDir(worktree) and queueDir(main)>'
worktree: /Users/michelkerkmeester/MEGA/Development/Skilled/.skilled/skills/.state/decision-capture/5c421355472b
main:     /Users/michelkerkmeester/MEGA/Development/Skilled/.skilled/skills/.state/decision-capture/5c421355472b
```
The second command shows the capture queue resolves both roots to the primary checkout (`canonicalRoot` in `capture-core.mjs`), so only the gate state and the packet path are split.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add and export `resolveStopProjectDir(input, env)` in `session-stop.ts`: the checkout root of `input.cwd` when it is set, then `CLAUDE_PROJECT_DIR`, then `process.cwd()`.
- Use it in the Stop entry point for auto-record and the nudge.
- Rebuild the compiled `dist/hooks/claude/session-stop.js`.
- Add a test with a real `git worktree add` fixture: the answer queued from the main root records into the worktree packet once Stop resolves the worktree root.

### Out of Scope
- The decision-capture writer - research section 4 proposed moving it, but the queue is canonicalized to the primary checkout for any root, so it cannot split. Verified by the Measured Behavior output.
- A migration of answers already queued in the main checkout - same reason: a worktree session reads the same queue directory.
- The spec-gate classify and enforce hooks - already `cwd` first.
- Cursor, Devin and DSH adapters - removed by another packet.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-spec-kit/runtime/hooks/claude/session-stop.ts` | Modify | Add and use the exported root resolver |
| `.skilled/skills/system-spec-kit/runtime/dist/hooks/claude/session-stop.js` | Modify | Rebuilt output |
| `.skilled/skills/system-spec-kit/runtime/tests/hook-session-stop.vitest.ts` | Modify | Resolver and linked-worktree tests |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | With `CLAUDE_PROJECT_DIR` set to a main checkout and `input.cwd` inside a linked worktree of it, `resolveStopProjectDir` returns the worktree's checkout root. |
| REQ-002 | In that fixture, an answer queued through the capture core and a gate bound in the worktree make `autoRecordDecisions(resolved root, ...)` return `recorded` with one row in the worktree packet's `decision-record.md`. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-003 | With no `input.cwd`, the resolver returns `CLAUDE_PROJECT_DIR`, and with neither it returns `process.cwd()`. |
| REQ-004 | The whole `hook-session-stop.vitest.ts` suite passes with no new failure against its baseline. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The linked-worktree test records one row in the worktree packet.
- **SC-002**: `npx vitest run tests/hook-session-stop.vitest.ts` reports no failure beyond the baseline.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Cursor sessionEnd, Devin Stop and Pi shutdown call the compiled Claude Stop adapter | They inherit the new precedence | Each passes its own payload `cwd`; Pi and the proxies are covered by the existing suite |
| Risk | `input.cwd` is a subdirectory, and `.skilled` paths joined to it miss | Med | The resolver reduces `cwd` to its Git top level and falls back to `cwd` outside Git |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: One `git rev-parse --show-toplevel` call per Stop, inside the existing hook timeout.

### Security
- **NFR-S01**: N/A: the change reads no credential and writes only where Stop already writes.

### Reliability
- **NFR-R01**: A failed Git call falls back to `input.cwd`, and every auto-record failure still leaves answers pending.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: no `cwd` in the payload falls back to `CLAUDE_PROJECT_DIR`.
- Maximum input: a `cwd` deep inside the worktree resolves to the worktree root.
- Failure path: a `cwd` outside any Git checkout is used as given.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 6/25 | One function in one TypeScript file, rebuilt output, tests |
| Risk | 10/25 | The compiled adapter is shared by three proxies |
| Research | 5/20 | Research done; the queue claim re-checked here |
| **Total** | **21/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- How are answers already queued in the main checkout found? Decision: no migration is needed, because `queueDir` returns the primary checkout's directory for both roots.
<!-- /ANCHOR:questions -->
