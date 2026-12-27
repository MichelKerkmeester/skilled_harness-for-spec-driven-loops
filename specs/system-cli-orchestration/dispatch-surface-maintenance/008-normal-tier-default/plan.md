---
title: "Implementation Plan: The fast service tier runs only on request in Codex, Pi and OpenCode"
description: "Change one default in each of three tools and the text that names it."
trigger_phrases:
  - "normal tier default plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: The fast service tier runs only on request in Codex, Pi and OpenCode

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Markdown, Node.js, TypeScript, Python |
| **Framework** | None |
| **Storage** | None |
| **Testing** | vitest |

### Overview
Replace the fast tier by the default tier wherever Skilled chooses one by itself. Keep fast for a request that names it.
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
- [x] The Pi extension tests and the Codex adapter tests pass
- [x] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Changed default value

### Key Components
- **cli-codex skill**: the text an agent copies its dispatch flags from.
- **Pi Fast Mode config**: the settings used when nothing is saved.

### Data Flow
The agent reads the skill and passes the tier to `codex exec`. The Pi extension reads its saved settings, or the default when none exist.
<!-- /ANCHOR:architecture -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

Run the Pi extension tests and `tests/stress/cli-adapter/cli-codex.vitest.ts`. Both must print no failed test.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

None.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

Revert the one commit.
<!-- /ANCHOR:rollback -->

---

