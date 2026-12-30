---
title: "Implementation Plan: Phase 1: lookup-reach"
description: "Make the printed history lookup work from any folder and for 24 hours after the claim."
trigger_phrases:
  - "lookup reach plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 1: lookup-reach

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Node.js CommonJS for the handover, TypeScript for the history engine and spec-kit hooks |
| **Framework** | None |
| **Storage** | Handoff note frontmatter and the existing hook state files |
| **Testing** | `node:test` for the handover, Vitest for the history engine and spec-kit hooks |

### Overview
Make the printed history lookup work from any folder and for 24 hours after the claim. About 30 source lines, in one commit.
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
- [ ] The history engine and handover CLI suites report 0 failures against a baseline taken before the first edit
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Extend existing paths. No new module, command, switch or dependency.

### Key Components
- **Lookup command** (`.skilled/hooks/session-handover/history/lib/lookup-offer.ts:84`): replace `$(git rev-parse --show-toplevel)` with the shell-quoted `locator.workspace`. The CLI already checks that same folder. `HISTORY_LOOKUP_MAX_CHARS` has no code consumer, so the limit moves to the text without the path.
- **Lifetime** (`.skilled/hooks/session-handover/history/lib/cli.ts:37`): 24 hours. Session stop removes hook state at the same age (`.skilled/skills/system-spec-kit/runtime/hooks/claude/session-stop.ts:38`).

### Data Flow
A receiver can look up the earlier session for a full day from any folder.
<!-- /ANCHOR:architecture -->

---



---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`: baseline, change, then verification.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit and integration | history engine and handover CLI suites | `node --test` or Vitest, on the server |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

None outside the repository.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: a requirement fails in live use.
- **Procedure**: revert this phase's one commit.
<!-- /ANCHOR:rollback -->

---


---


