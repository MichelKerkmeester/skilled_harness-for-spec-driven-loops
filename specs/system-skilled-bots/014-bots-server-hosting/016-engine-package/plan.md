---
title: "Implementation Plan: The engine as a package"
description: "The engine names its entry points, the bots import by name, a test guards it and a script lists the files."
trigger_phrases:
  - "bots engine package plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: The engine as a package

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|---|---|
| **Language/Stack** | TypeScript and plain JavaScript on Node |
| **Framework** | The package rules of Node. No new npm package |
| **Storage** | None |
| **Testing** | vitest and a cut copy with stub executors |

### Overview
A linked npm package failed its trial. So the front door is a folder of forwarding files in the bots, and a test refuses a way around it. The list comes from the same import graph that Node follows, plus the files that are loaded at run time.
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
- [ ] All acceptance criteria met
- [ ] `npx vitest run` in `.skilled/skills/system-skilled-bots/backend` prints no failed test on macOS and Linux
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
One folder with a file for each entry point. Everything else is private to the engine.

### Key Components
- **`backend/engine/`**: today every engine file is named from anywhere
- **The check**: today nothing notices a new direct path
- **`engine-files.mjs`**: today the trial script misses the `.cjs` files, so an export would lack them

### Data Flow
The bots import `backend/engine/<entry>`. The list script starts at the bots, follows static imports, `require` calls and run time imports, and prints sorted paths. Phase 018 copies exactly those files.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup tries the `file:` dependency in the three places it can fail. Implementation adds the front door, moves the imports and writes the check and the list. Verification runs a cut copy and both whole suites.

Follow the ordered tasks in `tasks.md`. It owns the checkboxes and the task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|---|---|---|
| Unit | The front door and the list | vitest |
| Trial | A cut copy with only the listed files | Docker and stub executors |
| Drill | An update without a new install | `upgrade-drill.cjs` |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|---|---|---|---|
| A yes to the build | External | Green | Nothing is built |
| Phase 022 of packet 010 on `main` | Internal | Yellow | Both touch files of the backend |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A bot does not start after an update, or the front door hides a needed file
- **Procedure**: Revert the commit. The paths are back and no data is touched
<!-- /ANCHOR:rollback -->
