---
title: "Feature Specification: Phase 7: push-and-pr-step"
description: "A bot run ends with commits on its branch and nothing else: there is no push or pull-request step anywhere in the runtime. This phase adds a post-run step that pushes the bot's branch with the App token and opens one App-authored pull request for review."
trigger_phrases:
  - "push and pr step"
  - "phase 7 push and pr step"
  - "bots push and pull request"
  - "app authored pull request"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 7: push-and-pr-step

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P0 |
| **Status** | Complete |
| **Created** | 2026-12-12 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | ../spec.md |
| **Phase** | 7 of 15 |
| **Predecessor** | 006-github-app-tokens |
| **Successor** | 008-vendor-sandbox-delegate |
| **Handoff Criteria** | An opted-in fixture bot's run pushes its branch to a local bare remote and opens one App-authored pull request on the fake API |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 7** of the cloud hosting build, which moves system-skilled-bots onto one always-on Linux VM and gives it the push-and-PR output of the hosted coding agents. It plans recommendation rank 2 (the push and PR half) of the cloud hosting research (wave 2, effort M, risk Low to medium).

**Scope Boundary**: The post-run push and pull-request step for bots that opt in. No merge and no vendor delegation.

**Dependencies**:
- 006-github-app-tokens

**Deliverables**:
- A `deliver: pull-request` opt-in in BOT.md with a base branch
- A post-run step that pushes the bot's own branch with the App token and opens or updates one pull request
- The pull request link in the run record and the delivery message
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
A bot run ends with commits on its sk-git branch in its worktree, and the runtime has no push or pull-request step at all. So no unattended run produces the reviewable pull request that every hosted coding agent delivers, and the operator has to push by hand from the machine the bot ran on.

### Purpose
An opted-in bot's run ends by pushing its own branch with the App token and opening, or updating, one App-authored pull request, which branch rules and review then gate.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -c -e 'git push' -e "'push'" -e 'gh pr' -e 'pulls' .skilled/skills/system-skilled-bots/runtime/lib
exit 1
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add `deliver: pull-request` with a `base` branch to BOT.md, covered by the definition approval digest.
- After a run that left new commits on its own branch, push that branch with `-c credential.helper=` set to the bots helper and `-c credential.useHttpPath=true` for that one command, refusing the base and default branches.
- Open a pull request through `POST /repos/{owner}/{repo}/pulls` as the App, or update the open one for that branch, and record its number and URL in the run record.
- Put the pull request link in the run's delivery message, so a chat-linked operator can review and merge from GitHub Mobile.

### Out of Scope
- Merging - always a person, through GitHub or GitHub Mobile.
- Pull requests from vendor sandboxes - phase 008.
- Approval binding for ungated actions - phase 009.
- Any bypass or skip-permission mode for any executor - the operator ruled them out for every executor.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| .skilled/skills/system-skilled-bots/runtime/lib/pull-request.ts | Create | Push and open or update the pull request |
| .skilled/skills/system-skilled-bots/runtime/lib/runner.ts | Modify | Call the step after a run that made commits |
| .skilled/skills/system-skilled-bots/runtime/lib/definition.ts | Modify | The `deliver: pull-request` field |
| .skilled/skills/system-skilled-bots/runtime/lib/delivery.ts | Modify | The pull request link in the message |
| .skilled/skills/system-skilled-bots/runtime/tests/pull-request.vitest.ts | Create | Push, open, update, refusals |
| .skilled/skills/system-skilled-bots/USER-GUIDE.md | Modify | How a bot delivers a pull request |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | With a local bare remote and the fake API, an opted-in fixture bot that commits once pushes its branch to the bare remote and the fake receives one create call with `head` the branch and `base` the configured base. |
| REQ-002 | A second run on the same branch pushes again and updates, never opening a second pull request. |
| REQ-003 | A branch that resolves to the base or the default branch is refused with `push-protected-branch` and nothing is pushed. |
| REQ-004 | The worktree's remote URL is unchanged by the step and holds no token. |
| REQ-005 | A run with no new commits pushes nothing and opens nothing, and the record says `pr: none (no commits)`. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-006 | The pull request URL reaches the run's delivery message. |
| REQ-007 | A bot without `deliver: pull-request` behaves exactly as before. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: An unattended fixture run opens one App-authored pull request with no token in the clone's remote.
- **SC-002**: Every existing runner test passes unchanged.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Branch rules on the real repositories (OA5) | A push could land somewhere unreviewed | The step refuses base and default branches itself; the operator sets branch rules as part of OA5 |
| Risk | A wrong-repo push | Med | The token from 006 is scoped to one repository, and the step pushes only to the run's own remote |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: The step adds under 5 s to a run against the bare remote and the fake.

### Security
- **NFR-S01**: The push runs with the helper for one command only; nothing writes credential config to the worktree.

### Reliability
- **NFR-R01**: A push or API failure leaves the commits on the local branch and records `pr-failed` with the reason; the run's own exit is kept.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: No new commits: nothing pushed, `pr: none (no commits)`.
- Maximum input: A rejected push (non-fast-forward): `pr-failed` with git's message, no force push.
- Failure path: The API refuses the create call: the branch stays pushed and the record names the API error.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 11/25 | About 500 LOC over 6 files |
| Risk | 12/25 | Writes to a remote; a wrong-repo push is the main risk |
| Research | 5/20 | The pulls endpoint is documented |
| **Total** | **28/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Should the step ever force-push? Decision: no; a rejected push records `pr-failed` and waits for a person.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Verification Checklist**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
