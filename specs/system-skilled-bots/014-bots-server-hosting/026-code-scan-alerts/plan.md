---
title: "Implementation Plan: Phase 26: code-scan-alerts"
description: "Small fixes at the flagged lines, three new tests, one export and four closed false alarms."
trigger_phrases:
  - "code scan alerts plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 26: code-scan-alerts

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript and Node.js |
| **Framework** | None |
| **Storage** | None |
| **Testing** | vitest and the Node test runner |

### Overview
Each alert is fixed at its own line in Skilled. The export carries the fixes to the public repository, where a new scan closes the alerts. Four alerts name code that is right as it is, and those are closed by hand.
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
- [ ] The command of Measured Behavior in `spec.md` prints 0
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Small fixes in place. No new file, module or option.

### Key Components
- **Discord gateway**: a wait above five minutes becomes five minutes
- **Goal slice**: one helper removes comments until none is left

### Data Flow
Skilled main feeds the export, the export feeds the public repository and its CodeQL job updates the alert list.
<!-- /ANCHOR:architecture -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup reads the 29 alerts. Implementation fixes 25 of them. Verification runs the suites, publishes the copy and reads the alert list. The task state is in `tasks.md`.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

Three new cases cover the heartbeat wait, the split comment and the two closing forms. The suites of all changed files run on the Linux server, and the GitHub jobs run everything on macOS and Linux.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

None. No new package.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

Trigger: a changed suite or a live bot fails because of a fix. Revert the one commit and export again. A closed alert can be opened again on GitHub.
<!-- /ANCHOR:rollback -->

---

