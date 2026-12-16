---
title: "Implementation Plan: Phase 7: alignment-fixes"
description: "Fix each alignment finding with one short Mistral Vibe brief per file, then check every diff and rerun every gate by hand."
trigger_phrases:
  - "alignment fixes plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 7: alignment-fixes

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Markdown, JavaScript (ESM), YAML |
| **Framework** | None |
| **Storage** | None |
| **Testing** | `node --test`, vitest, the catalog validator, `check-gate-inputs.sh` |

### Overview
Each finding becomes one short, literal brief that a Mistral Vibe worker applies to one file. The worker runs headless from a scratch folder with the repository added as a working directory. Every diff is read and every verification command is run here, because a Vibe run reports `finished` even when it edited nothing.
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
- [x] The core suite prints `fail 0` with the switch unset and with it exported
- [x] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
One brief per file.

### Key Components
- **Dispatch helper**: builds the preamble, persona and task, renders the repository hooks into a fresh Vibe home and prints the `export.json` outcome.
- **Briefs**: one literal change each, with the exact old and new text.

### Data Flow
Finding fix text, then a brief, then a Vibe edit, then a diff review and the verification command run here.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `spec-gate-core.mjs` | Owns the switch behavior | Comment only | `node --check` exits 0 |
| READMEs, ENV-REFERENCE, env templates, release note, spec docs | Describe the switch | Update | `rg` for the old wording prints nothing |
| `spec-gate-core.test.mjs` | Reads process-wide state | Update | Suite passes with the switch unset and exported |
| CI workflows, surface map | Name test and script inputs | Update | `check-gate-inputs.sh` RESULT PASSED |
| Feature catalogs | Mirror root and leaf text | Update | Validator prints no `[fail]` |

Algorithm invariant: the gate code is unchanged, so behavior under every switch combination is what phases 001 and 005 tested.
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Spec gate core, adapters, OpenCode plugin, Vibe guard, dispatch suites | `node --test`, vitest |
| Integration | CI inputs, catalogs, AGENTS.md manifest | `check-gate-inputs.sh`, catalog validator, `agents-md-check.cjs` |
| Manual | Enforce playbook step 14 | Shell |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Mistral Vibe 3.2.4 | External | Green | Fall back to inline edits with the deviation recorded |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: a gate that passed before this phase fails after it.
- **Procedure**: `git checkout -- <file>` for the failing file before commit, or revert the phase commit after it.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | The alignment run folder | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | Close |
<!-- /ANCHOR:phase-deps -->

---
