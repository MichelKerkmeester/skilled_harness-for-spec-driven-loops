---
title: "Implementation Plan: Phase 3: rate-limit-signal-research"
description: "Researches whether the five runtimes expose a machine-readable rate-limit signal a hook or wrapper can read and whether a defer-the-hop grace is worth building, producing research.md with no code."
trigger_phrases:
  - "rate limit signal research plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 3: rate-limit-signal-research

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Markdown research document; no code |
| **Framework** | None |
| **Storage** | None |
| **Testing** | `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/hooks-plugins-extensions/session-handover/002-session-handover-loop/061-hapimatic-lessons/003-rate-limit-signal-research --strict` |

### Overview
This research packet answers whether any of the five runtimes (claude, codex, opencode, pi, vibe) exposes a machine-readable rate-limit signal a hook or wrapper can read, and whether a "defer the hop while rate-limited" grace is worth building given the old session is equally rate-limited. It produces `research.md` with a per-runtime table and a build or drop verdict, and writes no code. Hapimatic's grace is a design reference only: it exists because its reset message starts a turn (`server/src/contextReset/policy.ts:33-37`, `173-178`).
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] Problem statement clear and scope documented
- [ ] Success criteria measurable
- [ ] Dependencies identified

### Definition of Done
- [ ] All acceptance criteria met
- [ ] `research.md` holds a per-runtime table covering claude, codex, opencode, pi and vibe and a build or drop verdict, and strict validation prints `RESULT: PASSED`
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Research record.

### Key Components
- **`research.md`**: the single deliverable; records the question, method, per-runtime table and build or drop verdict.
- **Packet documents**: `spec.md`, `plan.md`, `tasks.md`, `acceptance-criteria.md` and `implementation-summary.md` plan the research and record closure, with no code changes.

### Data Flow
Question from the Hapimatic review feeds the per-runtime inspection of claude, codex, opencode, pi and vibe, which feeds the table and the build or drop verdict in `research.md`. The research fills the table and verdict.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

N/A: the packet is a research child with no fix surface. It changes no code, so no producer, consumer, matrix axis or algorithm invariant applies.
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. Setup confirms the question and the `research.md` scaffold; Implementation inspects the five runtimes and writes the per-runtime table and verdict; Verification checks the table, the verdict and strict validation.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | N/A - no code is written | N/A |
| Integration | N/A - no runtime is changed | N/A |
| Manual | `research.md` per-runtime table and build or drop verdict | `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/hooks-plugins-extensions/session-handover/002-session-handover-loop/061-hapimatic-lessons/003-rate-limit-signal-research --strict` |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Five runtime interfaces (claude, codex, opencode, pi, vibe) | External | Yellow | Record UNKNOWN for an uninspected runtime and state what would resolve it |
| Spec validator | Internal | Green | Strict validation cannot run |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: Not applicable: the packet changes no code and no runtime state.
- **Procedure**: Delete `research.md` and revert the packet document edits; there is no code or runtime change to undo.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | None | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | Packet closure |
<!-- /ANCHOR:phase-deps -->

---
