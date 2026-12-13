---
title: "Implementation Plan: Phase 6: windows-path-containment"
description: "Replace the forward-slash containment and absolute-path tests in spec-gate-core.mjs with path.relative, path.isAbsolute and separator-normalized classification, proven by win32 and posix table tests."
trigger_phrases:
  - "windows path containment plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 6: windows-path-containment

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
Add one containment helper on `pathApi.relative` and use it everywhere containment is decided, switch absolute tests to `path.isAbsolute`, and classify on a `/`-normalized relative path. Table tests drive `path.win32` and `path.posix`, and the existing suites prove POSIX behavior is unchanged.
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
- **Containment helper in `spec-gate-core.mjs`**: decides inside or outside with `path.relative`. Without it, a Windows child path reads as outside the project.

### Data Flow
A mutation path is resolved, canonicalized through realpath, checked for containment with the helper, then reduced to a relative path normalized to `/` and classified against the exempt roots.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `isPathWithin`, `isExemptTargetPath`, line counter, detection | Decide containment and exemption | update | Table tests and existing exemption tests |
| Stop bound-path rule | Accepts a bound path with a slash | update | Stop suite |
| Runtime enforce adapters | Pass the file path | unchanged | Existing adapter tests |

Required inventories:
- Same-class producers: `rg -n "startsWith\('/'\)|\+ '/'" spec-gate-core.mjs` lists every string containment test.
- Consumers of changed symbols: the new helper is module-private.
- Matrix axes: path API (win32, posix) by case (same, child, sibling prefix, parent escape, other drive, UNC, mixed separators).
- Algorithm invariant: a candidate is inside exactly when `relative(parent, candidate)` is empty or a non-absolute path not led by a `..` segment.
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
| Unit | Containment helper through `path.win32` and `path.posix` | `node --test` |
| Integration | Existing exemption and detection tests on POSIX | `node --test` |
| Manual | `rg -n "startsWith\('/'\)"` on the core | `rg` |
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

- **Trigger**: a write that was exempt is gated, or a gated write is exempt, on POSIX.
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
| Setup | Child 005 committed | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | Child 007 |
<!-- /ANCHOR:phase-deps -->
