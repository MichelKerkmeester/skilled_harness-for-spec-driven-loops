---
title: "Feature Specification: Bots without the rest of Skilled"
description: "A trial showed that bots run outside Skilled, but a private worktree, a spec check, a goal and the skills of Skilled are missing there. Some of these fail only after a run has done its work. This phase plans what each of them does when Skilled is not there."
trigger_phrases:
  - "bots without skilled"
  - "bots without skilled spec"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Bots without the rest of Skilled

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|---|---|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | In Progress |
| **Created** | 2026-12-28 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 17 of 19 |
| **Predecessor** | 016-engine-package |
| **Successor** | 018-public-export |
| **Handoff Criteria** | In a copy without the rest of Skilled each feature works or refuses by name before the run starts |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 17** of the Bots server hosting specification, and part 2 of 4 of the public repository for the bots. The operator asked for the plan on 2026-12-28. The build waits for its own yes.

**Scope Boundary**: What the bots do when Skilled is not there. Inside Skilled nothing changes for a user.

**Dependencies**:
- Phase 016
- A yes to the build

**Deliverables**:
- Private worktrees on a computer that never had Skilled
- A refusal by name for each feature that needs Spec Kit or the factory
- Test files that run alone
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
In a cut copy a bot with `isolation: worktree` is refused until two scripts of Skilled come along and a git setting is made by hand. A bot with `spec_validate` starts, works and fails at the end, because `validate.sh` is not there. Someone who has only the bots cannot see beforehand what works.

### Purpose
A user who has only the bots gets each feature working or a clear refusal before the run starts.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n "validate.sh is missing at" .skilled/skills/system-skilled-bots/backend/lib/runner.ts
3850:          : { cause: 'precheck-failed' as const, detail: `validate.sh is missing at ${validator}` };
$ rg -n "'worktree-base-unconfigured'," .skilled/skills/system-skilled-bots/backend/lib/isolation.ts
382:      reason: 'worktree-base-unconfigured',
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Offer the folder for private worktrees in `bots setup`, so that no git setting is made by hand.
- Refuse `spec_validate` and a spec goal before the run when Spec Kit is not there.
- Say in the refusal of an unknown skill where the skills of the user belong. `.skilled/bot-skills/` exists for that already.
- Leave the factory out of help, setup and command list when its folder is not there.
- Give the backend its own TypeScript for the type check.
- Split the tests that need the factory or Skilled from the ones that travel.

### Out of Scope
- A rebuild of Spec Kit inside the bots. Who wants it installs Skilled.
- The factory. The operator chose "Leave it out at first" on 2026-12-28, and it gets a later phase once it is proven live.
- Another name for the folder `.skilled/`. It would change each import and each path in a user repository.

### Files to Change

| File Path | Change Type | Description |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/isolation.ts` | Modify | What a missing base folder tells the user |
| `.skilled/skills/system-skilled-bots/backend/lib/first-run-setup.ts`, `.skilled/skills/system-skilled-bots/backend/lib/setup-steps.ts` | Modify | The worktree folder and no factory rows |
| `.skilled/skills/system-skilled-bots/backend/lib/runner.ts`, `.skilled/skills/system-skilled-bots/backend/lib/dispatch.ts` | Modify | The refusal before the run |
| `.skilled/bin/bots.cjs` | Modify | Help and setup without the factory |
| `.skilled/skills/system-skilled-bots/backend/package.json` | Modify | Its own TypeScript |
| `.skilled/skills/system-skilled-bots/backend/tests/` | Modify | The split |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|---|---|---|
| REQ-001 | A run with a private worktree completes after `bots setup` alone | The trial in a container that never had Skilled |
| REQ-002 | No run starts that cannot finish for want of Skilled | One case for `spec_validate` and one for a goal |
| REQ-003 | Inside Skilled each of these works as before | Both whole suites pass |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|---|---|---|
| REQ-004 | Without the factory folder no help text and no setup step names it | The case searches the output |
| REQ-005 | The tests that travel pass alone | They run in the cut copy |
| REQ-006 | The type check needs no other skill | It exits 0 in the cut copy |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: A new user makes a bot with a private worktree with `bots setup` and one `BOT.md`.
- **SC-002**: No feature fails after the work is done because Skilled is not there.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|---|---|---|---|
| Risk | Two versions of the behavior drift apart | High | Each difference hangs on one question, is the folder there, and has a case for yes and no |
| Risk | A second TypeScript finds other errors than the shared one | Low | Pin the version that `system-spec-kit` uses |
| Dependency | `worktree-naming.sh`, the path list in `worktree-session.sh`, `repository-identity.cjs` and the goal hook | Without them no worktree, no repository name and no goal | They travel as they are. Phase 018 copies them |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- Which folder for worktrees does the setup propose? Taken: `~/.skilled-worktrees/<repository>`, outside the checkout, because a folder inside is refused.
- Does a goal travel with the hook file alone? `dispatch.ts` calls `.skilled/hooks/goal/bin/goal.cjs`, which the trial did not cover. T002 answers it.
<!-- /ANCHOR:questions -->
