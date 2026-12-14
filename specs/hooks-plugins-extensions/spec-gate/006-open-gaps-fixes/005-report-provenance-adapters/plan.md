---
title: "Implementation Plan: Phase 5: report-provenance-adapters"
description: "Move the report-wrapper names out of the shared core into the Claude classify adapter, and strip only the wrappers a request names, proven by core and Claude adapter tests."
trigger_phrases:
  - "report provenance adapters plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 5: report-provenance-adapters

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | JavaScript ES modules on Node.js |
| **Framework** | None |
| **Storage** | Gate state JSON files under the session state directory |
| **Testing** | `node --test` |

### Overview
Give `operatorTextOf` a wrapper list and pass it through `classifyIntent` and `runClassifyGate` from the Claude adapter, which names `task-notification`. The core keeps the decision and loses the name. Core tests pass the list explicitly, and a Claude adapter test proves the strip still happens end to end.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified

### Definition of Done
- [ ] All acceptance criteria met
- [ ] `node --test .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs` prints `fail 0`
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Single guard on an existing branch.

### Key Components
- **Claude report-wrapper list in `spec-gate-classify.mjs`**: the one place that says which wrappers Claude sends. Without it, the shared core holds Claude's wrapper name and no adapter can add one.

### Data Flow
The Claude adapter passes the prompt and its wrapper list to `runClassifyGate`, which passes both to `classifyIntent`. The core drops the named blocks, returns early for a report-only turn, and classifies what remains.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `operatorTextOf` and `classifyIntent` | Strip report blocks before every decision | update | Core wrapper tests |
| Claude classify adapter | Passes the prompt | update | `spec-gate-claude.test.mjs` |
| Codex, Vibe and Pi classify adapters | Pass the prompt | unchanged, send no report wrapper | Existing adapter tests |

Required inventories:
- Same-class producers: `operatorTextOf` is the only report filter; `rg -n "operatorTextOf"` shows one caller.
- Consumers of changed symbols: the new helper is module-private.
- Matrix axes: wrapper list empty, one name or two; prompt report-only, mixed or prose naming the tag.
- Algorithm invariant: the core strips exactly the named wrappers and nothing else.
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. Setup records the baseline, Implementation adds the helper and the check, Verification runs the suite and the reproduction.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | `classifyIntent` with wrapper lists | `node --test` |
| Integration | Claude adapter with a report-only payload | `node --test` |
| Manual | `rg -n task-notification` on the core | `rg` |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Node.js test runner | Internal | Green | No proof of the change |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: a Claude agent report opens, answers or binds the gate again.
- **Procedure**: revert this child's commit on the worktree branch.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | Child 004 committed | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | Child 006 |
<!-- /ANCHOR:phase-deps -->
