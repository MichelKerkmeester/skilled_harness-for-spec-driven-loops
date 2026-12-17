---
title: "Implementation Plan: Phase 1: carry-operator-instruction"
description: "Capture the operator's hop-0 instruction once at the first prepare, store it in the relaunch record and carry it unchanged across every hop. At claim, print it verbatim inside a boundary that is random per render, under a history preamble, bounded by a character budget."
trigger_phrases:
  - "carry operator instruction plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 1: carry-operator-instruction

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | JavaScript (CommonJS), Node.js |
| **Framework** | None - session-handover CLI and library scripts |
| **Storage** | Per-user relaunch record JSON under the handover state directory |
| **Testing** | Node built-in test runner (`node --test`) |

### Overview
At the first `prepare` when `SKILLED_LOOP_HOPS=0`, capture the operator's hop-0 instruction into the pending relaunch record that `core.preparePending` writes. Every later hop carries that field unchanged, and `claim` prints it verbatim inside a boundary that is random per render, under a preamble that marks it as history from the first session and not a standing instruction. A test asserts that a hop-2 claim still prints the hop-0 text exactly.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] Problem statement clear and scope documented
- [ ] Success criteria measurable
- [ ] Dependencies identified

### Definition of Done
- [ ] All acceptance criteria met
- [ ] `node --test .skilled/hooks/session-handover/tests/` exits 0 and the hop-2 carry test prints the hop-0 text exactly
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Hook pipeline: one persisted record field plus one claim renderer.

### Key Components
- **`session-handover.cjs` prepare path**: capture the hop-0 instruction at the first `prepare` when `SKILLED_LOOP_HOPS=0` and pass it into `core.preparePending`.
- **`relaunch-core.cjs` `preparePending`**: store the instruction field in the pending relaunch record so every later hop inherits it unchanged.
- **`session-handover.cjs` claim renderer**: print the stored instruction verbatim inside a boundary that is random per render, under the history preamble, cut to the character budget.
- **Tests**: prove that a hop-2 claim still prints the hop-0 text exactly.

### Data Flow
The operator's first prompt is captured at the first `prepare` (`SKILLED_LOOP_HOPS=0`) into the pending relaunch record created by `core.preparePending`. Arm and every later hop carry the field unchanged. At claim, the session-handover CLI reads the record's field and prints it verbatim inside a per-render random boundary under the history preamble and within the character budget.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `.skilled/hooks/session-handover/lib/relaunch-core.cjs` | Owns the relaunch record schema and the `preparePending` write | update | Record test sees the instruction field persist in the pending record |
| `.skilled/hooks/session-handover/bin/session-handover.cjs` | Runs `prepare` at hop 0 and `claim` for the receiver | update | Hop-2 claim test prints the hop-0 text exactly |
| `.skilled/hooks/session-handover/tests/` | Existing `node:test` suites for the handover hooks | update | `node --test .skilled/hooks/session-handover/tests/` exits 0 with the new case |
| `.skilled/commands/speckit/handoff.md` | Documents the claim flow and warns that an old answer reads as a standing instruction | unchanged | Read line 156 for the warning and line 221 for the 30-minute History Lookup window; the new preamble follows the warning |

Required inventories:
- Same-class producers: `rg -n 'preparePending' .skilled/hooks/session-handover/bin/session-handover.cjs .skilled/hooks/session-handover/lib/relaunch-core.cjs` lists the one producer call and definition.
- Consumers of changed symbols: `rg -n 'preparePending|readRelaunchFile' .skilled/hooks/session-handover .skilled/bin --glob '*.cjs' --glob '*.js'` lists the callers to check.
- Matrix axes: hop (0, 1, 2+), stored instruction (absent, present within budget, present over budget) and boundary renders (two consecutive renders differ). Required rows: hop 0 captures, hop 1 carries unchanged, hop 2 claim prints exactly, absent field prints no block, over-budget is bounded, consecutive renders differ.
- Algorithm invariant: the stored value is the operator's hop-0 text, and claim prints it verbatim after the character-budget cut. The boundary is generated per render and never derived from the stored text. Adversarial case: an instruction that contains boundary-like text or the preamble wording must not be able to close the boundary or read as a standing instruction.
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup reads the cited prepare and claim paths and runs the existing handover tests as a baseline. Implementation adds the instruction field, captures it at the first `prepare`, carries it across hops and renders it at claim. Verification runs the hop-2 carry test, edge-case tests and strict validation.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | `core.preparePending` stores the instruction field and records without it still read | `node --test .skilled/hooks/session-handover/tests/relaunch-core.test.cjs` |
| Integration | Hop-2 `claim` prints the hop-0 text exactly behind the history preamble and random boundary | `node --test .skilled/hooks/session-handover/tests/session-handover-cli.test.cjs` |
| Manual | Inspect a hop-2 claim output and compare the printed block with the hop-0 prompt | Terminal |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Node.js runtime | External | Green | The hooks and `node --test` suites cannot run |
| Existing `prepare` and `claim` code plus the relaunch record in `.skilled/hooks/session-handover/` | Internal | Green | The instruction has no record to carry it across hops |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A claim prints the stored text without the history preamble or random boundary, a later hop fails to carry the instruction, or an existing session-handover test regresses.
- **Procedure**: Revert this phase's change commit. The relaunch record gains only an additive field, so records without it keep reading normally and no data migration is needed.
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
| Implementation | Setup | Verification |
| Verification | Implementation | Packet close |
<!-- /ANCHOR:phase-deps -->
