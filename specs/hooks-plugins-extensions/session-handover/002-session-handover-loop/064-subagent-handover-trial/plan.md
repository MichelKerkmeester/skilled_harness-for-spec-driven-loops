---
title: "Implementation Plan: Phase 64: subagent-handover-trial"
description: "Ask a full sub-agent for a note, let the hook tell the parent to continue, and prove it with tests and live runs."
trigger_phrases:
  - "subagent handover trial plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 64: subagent-handover-trial

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | JavaScript and TypeScript |
| **Framework** | The repository's hook adapters |
| **Storage** | One request file per sub-agent in the relaunch state folder |
| **Testing** | `node --test` and live runs |

### Overview
The parent starts the replacement, so the link between them holds without a process restart.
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
- [x] Affected suites pass
- [x] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
One shared rule, read by two thin adapters.

### Key Components
- **`subagent-handover.cjs`**: decides, builds the request and builds the parent instruction.
- **Claude adapter**: reads the sub-agent's own log for its fill.
- **OpenCode plugin**: reads the child session's usage and refuses late tool calls.

### Data Flow
Fill passes the point, the sub-agent returns a note, the hook checks that it asked that sub-agent and tells the parent to continue.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

Unit tests cover the switch, the limits and quoted notes. Live runs let a sub-agent read eight files with a token point that falls about halfway. The benchmark lets one agent read 26 reports of about 10000 tokens and answer 26 closing questions, with no limit, with compaction and with handover. A script scores the answers and reads tokens from the runtime's own logs.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

None beyond the installed runtimes.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

Leave `SYSTEM_SUBAGENT_HANDOVER_ENABLED` unset. Revert the change to remove the code.
<!-- /ANCHOR:rollback -->

---
