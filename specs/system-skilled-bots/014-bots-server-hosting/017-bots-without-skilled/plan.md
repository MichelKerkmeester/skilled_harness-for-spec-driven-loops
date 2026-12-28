---
title: "Implementation Plan: Bots without the rest of Skilled"
description: "Each feature that leans on Skilled asks once whether its part is there. It then works or refuses before the run."
trigger_phrases:
  - "bots without skilled plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Bots without the rest of Skilled

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|---|---|
| **Language/Stack** | TypeScript, bash and plain JavaScript |
| **Framework** | The bots backend. One new development package, `typescript` |
| **Storage** | None new |
| **Testing** | vitest and a container that never had Skilled |

### Overview
Most of the work is saying no early and clearly. The files that make worktrees possible are small and travel with the bots. Nothing is written twice for the public version.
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
One check per missing part, made before a run starts.

### Key Components
- **The worktree folder in setup**: today a new user meets a refusal and has to find a git setting
- **The early refusal**: today `spec_validate` fails after the work is done
- **The split of the tests**: today 33 test files belong to the factory and would fail in a copy without it

### Data Flow
`bots setup` proposes the folder and stores it as the git setting that is read today. Before each run the backend checks that the parts the bot asks for are there. A missing part gives a refusal with its name and the way to get it.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup lists each reach outside the skill in a cut copy. Implementation writes the early refusals, the setup step and the split. Verification runs it all where Skilled never was.

Follow the ordered tasks in `tasks.md`. It owns the checkboxes and the task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|---|---|---|
| Unit | Each missing part, once there and once not | vitest |
| Trial | Setup, a worktree run and a refusal | A Linux container without Skilled |
| Regression | All of Skilled | Both whole suites |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|---|---|---|---|
| Phase 016 | Internal | Red | The engine files of the cut copy are not known |
| A yes to the build | External | Green | Nothing is built |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A bot inside Skilled is refused that ran before
- **Procedure**: Revert the commit. No data changes its form
<!-- /ANCHOR:rollback -->
