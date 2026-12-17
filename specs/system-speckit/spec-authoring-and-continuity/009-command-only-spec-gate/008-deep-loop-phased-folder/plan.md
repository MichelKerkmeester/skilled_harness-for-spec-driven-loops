---
title: "Implementation Plan: Phase 8: deep-loop-phased-folder"
description: "One CommonJS resolver decides where a deep-loop run lives and scaffolds it with create.sh. The three deep commands call it from setup, from a guard at the top of their workflow and from a follow-up step at completion."
trigger_phrases:
  - "deep loop phased folder plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 8: deep-loop-phased-folder

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Node.js CommonJS script, YAML workflow assets, Markdown command docs |
| **Framework** | Deep-loop runtime under `.skilled/skills/system-deep-loop/runtime/` |
| **Storage** | Spec folders on disk, created through `create.sh` |
| **Testing** | vitest in the deep-loop runtime |

### Overview
Add `phased-folder.cjs` beside the other deep-loop runtime scripts. The deep command setups call `resolve --apply` to bind a run child, each workflow's first step calls `resolve` read-only as a guard, and each completion calls `followups --apply`. A vitest file proves every classification, the created paths and parity with the spec-kit phase-parent rule.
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
- [ ] `npx vitest run tests/unit/phased-folder.vitest.ts` passes, and the contract drift and compile tests still pass
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Shared resolver script

### Key Components
- **`phased-folder.cjs resolve`**: classifies a candidate folder and decides the run child. Without it each command would restate the rule in prose and drift.
- **`phased-folder.cjs followups`**: appends follow-up children to the phase parent. Without it the completion step would hand-roll `create.sh` calls with numbering.

### Data Flow
The setup answer or `--spec-folder` value goes to `resolve --apply`, which prints JSON naming the run child and creates it. That path binds `spec_folder`. The workflow guard re-runs `resolve` on it and continues only on `use`. At completion the agent names zero to four follow-up phases from the conclusion and passes them to `followups --apply`.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `create.sh` | Scaffolds phase parents and children | unchanged, called by the resolver | the apply test asserts the created path |
| `is-phase-parent.ts` | Phase-parent detection for the validator | unchanged, mirrored by the resolver | the parity test compares both on fixtures |
| Deep command setups, workflows and compiled contracts | Bind and use `spec_folder` | update | `rg -n "phased-folder.cjs" .skilled/commands/deep` |
| Fan-out lineage children | Inherit an artifact dir from the root run | not a consumer, the guard skips them | the guard step's skip condition names `config.fanout_lineage_artifact_dir` |
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup reads the deep command setups, workflows and `create.sh` phase flags. Implementation adds `phased-folder.cjs` with its tests, then wires setup, guard and follow-up steps into the three commands. Verification runs the new tests, the contract compile and drift tests, and strict validation. Follow the ordered tasks in `tasks.md`.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Every `resolve` decision, `followups` caps and numbering | vitest |
| Integration | `--apply` creating folders through the real `create.sh` in a temp repo | vitest |
| Manual | `resolve` against real packets in this repository | node CLI |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| `create.sh` phase mode | Internal | Green | `--apply` cannot scaffold folders |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: a deep run that should start is refused by the guard.
- **Procedure**: revert the commit. The resolver is new and the command edits are additive, so a revert restores the old folder question.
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
| Verification | Implementation | Close |
<!-- /ANCHOR:phase-deps -->

---
