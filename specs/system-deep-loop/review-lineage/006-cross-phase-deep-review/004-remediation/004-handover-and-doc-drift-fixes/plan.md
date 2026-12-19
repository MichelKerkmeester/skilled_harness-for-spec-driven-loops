---
title: "Implementation Plan: Phase 4: handover-and-doc-drift-fixes"
description: "One shared session-handover tag checked where the operator instruction is resolved, a stale tab-name sweep over the bots playbook, and line-level corrections to six spec and reference docs."
trigger_phrases:
  - "handover and doc drift fixes plan"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 4: handover-and-doc-drift-fixes

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY
### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | CommonJS hook library, Markdown docs |
| **Framework** | None |
| **Storage** | None |
| **Testing** | `node --test`, `validate_document.py`, `rg` inventories |

### Overview
The plan moves the `[session-handover]` tag into `relaunch-core.cjs` as `SEED_TAG`, builds the claim seed prefix from it, points `nudge.cjs` at it, and makes `resolveOperatorInstruction` check the tag. A new case in `relaunch-core.test.cjs` proves the fix and fails on revert. The doc fixes are prose edits, each checked by rereading the cited code.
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
- [ ] `node --test .skilled/hooks/session-handover/tests/relaunch-core.test.cjs` prints no failure
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE
### Pattern
Targeted in-place fixes

### Key Components
- **`SEED_TAG` in `relaunch-core.cjs`**: the one tag every session-handover seed and nudge starts with. `nudge.cjs` already requires core, so the constant lives in core to avoid a require cycle.
- **`resolveOperatorInstruction`**: on hop 0, a captured first turn that starts with `SEED_TAG` is replaced by the claimed note's instruction.
- **Playbook wording**: `Chat tab` becomes `bot page`, `Activity tab` and `Activity pane` become `bots panel`, and `Inbox tab` becomes `question card`, copying the matching `terminal-screen/` sentence where one exists.

### Data Flow
`prepare` calls `resolveOperatorInstruction`, which reads the session's first user turn through the session readers and stores the result in the note frontmatter. `claim` prints it back through `printOperatorHistory`.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES
| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `resolveOperatorInstruction` | Picks the instruction a prepare stores | update | new `relaunch-core.test.cjs` case |
| `CLAIM_SEED_PREFIX` and `notePathFromSeed` | Parse the claim seed | unchanged value | existing claim-seed cases pass |
| `nudge.cjs` `SEED_PREFIX` and `isSeedPrompt` | Print and detect nudges | same value, new source | existing nudge tests pass |
| Bots playbook pages | Operator test steps | update wording | stale tab-name inventory prints nothing |

Algorithm invariant: a claim-seed first turn resolves to the same instruction as before.
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES
Setup records the test baseline and the stale tab-name inventory. Implementation lands the tag check with its test, then the playbook sweep, then the six doc corrections. Verification reruns the suite, reverts the tag check once, reruns the inventory and validates each edited playbook file. The ordered work is in `tasks.md`.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY
| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | A nudge-form first turn with a claimed note | `node --test` |
| Integration | The whole `relaunch-core.test.cjs` and `nudge` suites | `node --test` |
| Manual | The tab-name inventory and a reread of each cited doc line | `rg`, `validate_document.py` |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES
| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| The swept `terminal-screen/` pages | Internal | Green | The replacement wording would need choosing again |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN
- **Trigger**: a session-handover suite fails, or a hop carries the wrong instruction.
- **Procedure**: revert the phase commit with `git revert <sha>`. No state is written.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES
```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | None | Implementation |
| Implementation | Setup measurements | Verification |
| Verification | Every fix landed | Phase close |
<!-- /ANCHOR:phase-deps -->
