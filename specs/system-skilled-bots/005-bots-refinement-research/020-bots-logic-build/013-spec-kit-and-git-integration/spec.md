---
title: "Feature Specification: Phase 13: spec-kit-and-git-integration"
description: "A bot bound to a spec packet never sees the packet goal and nobody validates what it wrote, an amend queues a second request per git-hook bot because post-rewrite ignores its commit pairs, and a bot's commit looks like the operator's own. This phase carries the goal slice into the prompt with an optional validate postcheck, supersedes requests for rewritten commits, and marks bot commits with a trailer."
trigger_phrases:
  - "spec kit and git integration"
  - "phase 13 spec kit and git integration"
  - "bot goal slice prompt"
  - "post-rewrite bots leg"
  - "bot commit trailer"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 13: spec-kit-and-git-integration

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P2 |
| **Status** | Complete |
| **Created** | 2026-12-12 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | ../spec.md |
| **Phase** | 13 of 14 |
| **Predecessor** | 012-grants-and-secrets |
| **Successor** | 014-screen-grants-and-runs |
| **Handoff Criteria** | A spec-bound bot's prompt holds the goal slice, an amend leaves one live request, and a bot commit carries its trailer |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 13** of the bots logic build, which lands the ranked fixes of the skilled integration research. It carries research ranks 18, 22, 26, in build wave 4; effort M, M and S, risk medium, low and low.

**Scope Boundary**: Dispatch's spec_folder handling and postcheck, the post-rewrite hook and the request queue's supersede, and the trailer on bot commits. The post-commit leg stays as it is.

**Dependencies**:
- Wave 4: builds after the wave 3 merges; ranks 18 and 22 follow 003's spec_folder and git-hook checks (rank 7).

**Deliverables**:
- The bound packet's goal slice, from `goal.cjs packet`, in the prompt within a byte budget
- An optional `validate.sh --strict` postcheck for a run that wrote spec documents
- A bots leg in post-rewrite that supersedes requests for rewritten SHAs
- A `Skilled-Bot: <id> run <runId>` trailer on bot commits, checked against sk-git's commit rules
- One ADR per item in this phase's decision-record.md
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
No runtime file reads `goal.md` or runs `validate.sh` (count 0): `spec_folder` is one prompt line. The post-rewrite hook says the commit pairs git sends on stdin "are unused", yet an amend is a `git commit` and fires post-commit, so it queues a second request per git-hook bot. No `Skilled-Bot` trailer exists anywhere in the runtime, so a bot's commit is indistinguishable from the operator's.

### Purpose
A spec-bound bot works toward the packet goal and its output is validated, amends do not double the work, and bot commits are marked.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -c 'goal\.md|validate\.sh' .skilled/skills/system-skilled-bots/runtime/lib
(no output, exit 1)
$ rg -n 'stdin are unused' .skilled/scripts/git-hooks/post-rewrite
10:# stdin are unused; git ignores SIGPIPE around that write.
$ rg -c 'Skilled-Bot' .skilled/skills/system-skilled-bots/runtime/lib
(no output, exit 1)
```

Measured on `5bd376a5991`, 2026-12-12, from the checkout root. The three empty or quoted results are the whole current integration with spec-kit and git rewrites.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Write ADR-001 to ADR-003 before code: the goal slice budget and the postcheck opt-in, the supersede rule, and the trailer form after reading sk-git's commit rules.
- Read the bound packet's goal slice with `goal.cjs packet` and add it to the prompt under a byte budget, refusing nothing when the packet has no goal.
- Offer an opt-in postcheck that runs `validate.sh <spec_folder> --strict` after a run that changed files under `specs/`, failing the run as `postcheck-failed` without `RESULT: PASSED`.
- Add a bots leg to post-rewrite that reads the old and new SHA pairs and supersedes queued requests for each old SHA.
- Settle by a scratch repository test whether rebase and cherry-pick fire post-commit per replayed commit, and record the answer in ADR-002.
- Add the `Skilled-Bot: <id> run <runId>` trailer to commits a bot run makes, in the form sk-git's commit-msg hook accepts.

### Out of Scope
- Changing the post-commit bots leg - it is careful already; this phase adds the rewrite leg beside it
- Writing goal.md for a bot - the bot reads the goal; it never authors one

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `$P/decision-record.md` | Create | ADR-001 to ADR-003 |
| `$L/dispatch.ts`, `$L/definition.ts` | Modify | The goal slice in the prompt; the postcheck opt-in key |
| `$L/runner.ts` | Modify | The validate postcheck; the commit trailer environment |
| `.skilled/scripts/git-hooks/post-rewrite` | Modify | The bots leg |
| `$L/request-queue.ts`, `$B` | Modify | Supersede requests by old SHA |
| `$R/tests/dispatch.vitest.ts`, `postcheck.vitest.ts`, `request-queue.vitest.ts` | Modify | Goal, postcheck and supersede cases |
| `$R/tests/post-rewrite-leg.test.sh` | Create | An amend in a scratch repository leaves one live request |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | ADR-001 to ADR-003 exist before the code they govern. | `rg -c '^### ADR-00[123]' $P/decision-record.md` prints 3 |
| REQ-002 | A spec-bound bot's prompt holds the packet's goal slice within the budget; a packet with no goal adds nothing. | `npx vitest run --no-coverage tests/dispatch.vitest.ts -t 'goal slice'` prints 0 failed |
| REQ-003 | With the postcheck on, a run that changed spec documents fails as `postcheck-failed` when validate does not print RESULT: PASSED. | `npx vitest run --no-coverage tests/postcheck.vitest.ts -t 'validate'` prints 0 failed |
| REQ-004 | After an amend, exactly one live request per git-hook bot remains, for the new SHA. | `bash $R/tests/post-rewrite-leg.test.sh` exits 0 |
| REQ-005 | A commit a bot run makes carries `Skilled-Bot: <id> run <runId>`, and the commit-msg hook accepts it. | `npx vitest run --no-coverage tests/runner.vitest.ts -t 'trailer'` prints 0 failed |

The build checks these against `acceptance-criteria.md`, which the loop treats as this phase's evidence bar.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `bash $R/tests/post-rewrite-leg.test.sh` and `bash $R/tests/post-commit-leg.test.sh` exit 0.
- **SC-002**: `npx vitest run --no-coverage` in `$R` prints 0 failed.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | 003's spec_folder check | A goal read from a folder that does not exist | Build after the wave 3 merges; read only a folder the checker accepted. |
| Risk | The goal slice crowds the prompt budget | Med | A byte cap in ADR-001; over the cap the prompt names the goal path instead. |
| Risk | The trailer breaks sk-git's commit-msg rules | Low | Read the rules first (ADR-003) and test against the real hook. |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- Do git rebase and cherry-pick fire post-commit once per replayed commit? UNKNOWN; the scratch repository test settles it inside this phase and ADR-002 records the answer.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
- **Source research**: `../../016-skilled-integration-research/research/research.md`, section 11, ranks 18, 22, 26
