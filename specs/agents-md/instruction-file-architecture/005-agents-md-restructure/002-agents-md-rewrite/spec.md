---
title: "Feature Specification: Phase 2: agents-md-rewrite"
description: "AGENTS.md states several rules two or three times, contradicts itself in places and spends 28,509 bytes of every session on it."
trigger_phrases:
  - "agents md rewrite"
  - "phase 2 agents md rewrite"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 2: agents-md-rewrite

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|---|---|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-23 |
| **Branch** | `worktrees/821-agents-md-restructure` |
| **Parent Spec** | ../spec.md |
| **Phase** | 2 of 4 |
| **Predecessor** | 001-checks-and-contract |
| **Successor** | 003-behaviour-comparison |
| **Handoff Criteria** | The new text is on the branch, every check passes and the rule ledger has no unexplained row |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 2** of the AGENTS.md restructure. The full replacement text already exists in `design/agents-md-draft.md`, and `design/rule-ledger.md` says where every old rule went.

**Scope Boundary**: The shipped `AGENTS.md`, the files that are derived from it and the files that cite a section that moves. Nothing reaches `main` in this phase.

**Dependencies**:
- Phase 001: the retired state and the canary without byte positions
- `design/agents-md-draft.md` and `design/rule-ledger.md`, both reviewed

**Deliverables**:
- The new `AGENTS.md`, nine sections in numeric order
- A manifest of 38 sections and 7 pins
- Two corrected citations and rebuilt reply-rule cards
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
An agent reads 28,509 bytes before it starts, and the spec-folder question alone is described in four places. Several rules contradict each other. Section 2 forbids every tool before the gates pass, while the gates themselves need tools. Two confidence scales give different answers. Completion requires validating a spec folder even when the work has none. Section 4 stands before section 3, so a reader who follows a reference has to search.

### Purpose
An agent reads each rule once, in the section where it applies, and no two rules disagree.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ wc -c AGENTS.md
   28509 AGENTS.md
$ node .skilled/commands/doctor/scripts/agents-md-check.cjs --source
A2 sections present: 43/43 matched   (PASS)
A5 pins: 27/27 pins hold   (PASS)
A6 delivery budget: 16325 of 16384 bytes to the last anchor, 28509 of 32768 bytes total   (PASS)
$ wc -c < design/agents-md-draft.md
   20593
Draft against today's canary: 5 failures. Three clauses end past byte 16,384 and two
headings are gone (VIOLATION RECOVERY, FINAL-STATE VERIFICATION).
Draft with a prototype 38-section manifest: --check passes and every row but A6 passes.
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Replace `AGENTS.md` with the reviewed draft
- Update the manifest: 38 sections, 7 pins, new parents, section numbers 1 to 9
- Update the clause list of the canary for the two retired headings and the new home of three clauses
- Correct the two citations of section 10 and rebuild the reply-rule cards
- Keep `design/rule-ledger.md` true to the text that ships

### Out of Scope
- Any rule of the reply-rule files themselves - they are not part of the request
- The Gate 3 hook and its notice text - the new wording follows what the hook does today
- Barring a dispatched child from an action that needs a yes - it tightens policy and is an open question for the operator
- The changelog and the counts in other documents - phase 004

### Files to Change

| File Path | Change Type | Description |
|---|---|---|
| `AGENTS.md` | Modify | The new text |
| `.skilled/commands/doctor/assets/agents-md-manifest.json` | Modify | Sections, parents, pins and derived bodies |
| `.skilled/skills/sk-code/sk-code-review/scripts/check-rule-copies.js` | Modify | The clause list without the two retired headings |
| `.skilled/skills/sk-code/sk-code-review/scripts/README.md` | Modify | The expected line of the canary, 18 clauses instead of 20 |
| `.skilled/skills/sk-code/sk-code-review/README.md` | Modify | The same expected line |
| `.skilled/skills/sk-code/sk-code-review/manual-testing-playbook/efficiency-and-restraint/rule-invariant-canary.md` | Modify | The same expected line, in three places |
| `.skilled/skills/sk-code/sk-code-ci/repository/ci.json` | Modify | The renamed repository, as its own commit `7f47790aab2`. The corrected name in the manifest of phase 001 made three CI suites stop skipping and fail |
| `.skilled/commands/doctor/scripts/agents-md-check.cjs` | Modify | The comment that says section 4 stands before section 3 |
| `.skilled/commands/doctor/scripts/tests/` | Modify | Expectations that count sections or name a retired one |
| `.skilled/repo-rules/communication-handoff.md` | Modify | Line 64: section 10 becomes section 8 |
| `.skilled/skills/system-cli-orchestration/shared/references/delegation-and-orchestration.md` | Modify | Line 64: "section 10 Operational Mandates" becomes section 9, without the retired heading |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|---|---|
| REQ-001 | `AGENTS.md` equals the reviewed draft and is at most 22,000 bytes. |
| REQ-002 | Every rule of the old file has a row in `design/rule-ledger.md` that says where it stands now or why it is gone, and every behavior change is named there. |
| REQ-003 | The manifest lists 38 sections and 7 pins, `--check` exits 0 and the source check prints `STATUS=OK`. |
| REQ-004 | The canary exits 0 against the new text, and its list still holds every clause the new text keeps. |
| REQ-005 | No file outside `specs/` and the changelogs cites a section number or heading of `AGENTS.md` that no longer exists. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|---|---|
| REQ-006 | The Gate 3 text agrees with the hook: a quiet hook means no question, a notice or a denied write means one question. |
| REQ-007 | The reply-rule cards are current after the citation change. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The new file has nine numbered sections in order and is about 28% smaller.
- **SC-002**: All four doctor suites and the canary suite pass.
- **SC-003**: A fresh reader can find each ledger row at the place it names.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|---|---|---|---|
| Risk | A rule is lost without anyone noticing | High | The ledger lists every old rule. Two reviewers from other model families compared it with both texts during planning |
| Risk | Shorter text changes how agents behave | High | Phase 003 compares old and new on the same prompts before anything reaches `main` |
| Risk | A document cites a heading that is gone | Med | T008 searches for all of them. The citation list found two section numbers to change |
| Dependency | Phase 001 | Updating projects would keep the six retired sections | Do not start before phase 001 is complete |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- `AGENTS.md` changed on `main` after commit `b3690e5e316`: merge the change into the draft and the ledger first, never over it.
- A runtime copy such as `CLAUDE.md` in a project: unaffected, because row A10 compares pointers and not text.
- A session that is already open keeps the old text until it restarts. No action.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Should a dispatched child be barred from an action that would need a yes? The draft keeps the current wording: it records and continues. Proposed answer: keep it here and decide it separately, because it changes policy
<!-- /ANCHOR:questions -->

---
