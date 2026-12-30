---
title: "Implementation Plan: Watches and calm notices"
description: "How watches and calm notices would be built once the operator picks it."
trigger_phrases:
  - "watches and calm notices plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Watches and calm notices

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript on Node |
| **Framework** | The bots runtime, no new one |
| **Storage** | Files under the state root |
| **Testing** | Vitest |

### Overview
A draft at the level of the research. It is planned in full, against the code of that day, when the operator picks it.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] Problem statement clear and scope documented
- [ ] The operator picked this work
- [ ] The questions in `spec.md` are answered

### Definition of Done
- [ ] All acceptance criteria met
- [ ] `npx vitest run` in `.skilled/skills/system-skilled-bots/backend` exits 0 on macOS and Linux
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Extend what exists.

### Key Components
- **`.skilled/skills/system-skilled-bots/backend/lib/watch-rule.ts`**: state of one rule: armed, lasting, fired and cooling. Without it every operator writes this alone
- **`.skilled/skills/system-skilled-bots/backend/lib/delivery.ts`**: quiet window and repeat window
- **`.skilled/skills/system-skilled-bots/backend/lib/readiness.ts`**: row for old secrets
- **`.skilled/skills/system-skilled-bots/assets/recipes/`**: the watch recipe

### Data Flow
A bot definition starts a run through the paths of today. What is new reads and writes files under the state root.
<!-- /ANCHOR:architecture -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

One test per requirement in `spec.md`, then the whole bots runtime suite on macOS and Linux.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

No new package. The dependency of this phase stands in section 6 of `spec.md`.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

Revert the commit of this phase. New settings are off unless a bot names them, so bots of today do not change.
<!-- /ANCHOR:rollback -->

---

