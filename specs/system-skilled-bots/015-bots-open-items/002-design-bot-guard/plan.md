---
title: "Implementation Plan: Design bot guard"
description: "The gap text of AC-033 names the smallest repair. This phase does that and nothing more."
trigger_phrases:
  - "design bot guard plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Design bot guard

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript and Node |
| **Framework** | The bots runtime. No new npm package |
| **Storage** | None |
| **Testing** | vitest |

### Overview
The gap text of AC-033 names the smallest repair. This phase does that and nothing more.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified
- [x] The operator approved the build of this phase

### Definition of Done
- [x] All acceptance criteria met Evidence: every row of the criteria and every goal box stands proven.
- [x] `.skilled/bin/heavy-run run -- npx vitest run` in `.skilled/skills/system-skilled-bots/runtime` prints no failed test on macOS and Linux Evidence: GitHub run 52014112671 on commit dd2a3cf713b passed all six vitest shards, three on macOS and three on Linux.
- [x] Docs updated (spec/plan/tasks) Evidence: spec, plan, tasks and summary carry the closing state of 2026-12-27.
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
One more refusal where a design change is already judged.

### Key Components
- **The design change check**: gets the file list of the branch, because it judges content only

### Data Flow
The bot proposes, the check compares the touched files with the files of the branch and refuses the first one outside.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup writes the failing case. Implementation adds the check. Verification runs the design suites.

Follow the ordered tasks in `tasks.md`. It owns the checkboxes and the task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Refusal, new file and unchanged content | vitest on a small git repository |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| The design check of the factory | Internal | Green | None |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A right change is refused
- **Procedure**: Revert the one commit
<!-- /ANCHOR:rollback -->
