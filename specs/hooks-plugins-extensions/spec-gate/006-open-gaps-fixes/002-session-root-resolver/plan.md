---
title: "Implementation Plan: Phase 2: session-root-resolver"
description: "Add an exported Stop root resolver that puts the payload cwd's checkout root first, use it in the Stop entry point, rebuild the adapter, and prove it with a real linked-worktree test."
trigger_phrases:
  - "session root resolver plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 2: session-root-resolver

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript compiled to ES modules on Node.js |
| **Framework** | None |
| **Storage** | Gate state JSON, the decision-capture queue, packet `decision-record.md` |
| **Testing** | Vitest |

### Overview
Add `resolveStopProjectDir(input, env)` to `session-stop.ts` and call it in the Stop entry point instead of the inline env-first chain. Rebuild the runtime so the compiled adapter carries it. A linked-worktree fixture proves the queued answer lands in the worktree packet.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified

### Definition of Done
- [x] All acceptance criteria met
- [x] `npx vitest run tests/hook-session-stop.vitest.ts` from the runtime folder reports no new failure
- [x] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Single exported resolver.

### Key Components
- **`resolveStopProjectDir` in `session-stop.ts`**: picks the root Stop reads from. Without it Stop reads the launch checkout while the gate wrote the worktree.

### Data Flow
Stop parses the payload, resolves the root, then auto-record reads the queue (canonicalized by the capture core), the transcript tail, the packet under the root and the gate state under the root, and writes the decision row into that packet.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `session-stop.ts` entry point | Picks the root env-first | update | Resolver unit tests |
| `autoRecordDecisions`, `decisionCaptureNudge` | Read state under the root they get | unchanged | Linked-worktree test |
| `capture-core.mjs` `queueDir` | Canonicalizes any root to the primary checkout | unchanged, not a consumer | Measured Behavior output in `spec.md` |
| Cursor, Devin and Pi Stop proxies | Call the compiled adapter | unchanged | Existing suite |

Required inventories:
- Same-class producers: `rg -n "CLAUDE_PROJECT_DIR" .skilled/skills/system-spec-kit/runtime/hooks/claude` lists the env-first sites; the spec-gate hooks are already `cwd` first.
- Consumers of changed symbols: the new export is used by the entry point and the tests.
- Matrix axes: `cwd` set or unset, inside a linked worktree or the main checkout, `CLAUDE_PROJECT_DIR` set or unset.
- Algorithm invariant: Stop reads the checkout that holds the session's `cwd` whenever the payload names one.
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. Setup records the suite baseline, Implementation adds the resolver and rebuilds, Verification runs the suite and reviews the diff.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | `resolveStopProjectDir` precedence | Vitest |
| Integration | Queue an answer, bind in a linked worktree, auto-record | Vitest with `git worktree add` |
| Manual | None | N/A |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| `git` on the test host | External | Green | The linked-worktree fixture cannot be built |
| Runtime build (`npm run build`) | Internal | Green | The hook keeps the old precedence |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: Stop records answers into the wrong packet or stops recording in the main checkout.
- **Procedure**: revert this child's commit and rebuild the runtime.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | Child 001 committed | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | Child 003 and child 004 |
<!-- /ANCHOR:phase-deps -->
