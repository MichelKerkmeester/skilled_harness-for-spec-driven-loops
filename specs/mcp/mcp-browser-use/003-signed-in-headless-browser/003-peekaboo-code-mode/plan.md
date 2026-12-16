---
title: "Implementation Plan: Phase 3: peekaboo-code-mode"
description: "Ship two Code Mode manuals, a Peekaboo install section and a sixteen-manual catalog, then add a doctor row that reports Peekaboo without ever warning. The doctor test suites and shellcheck prove it."
trigger_phrases:
  - "peekaboo code mode plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 3: peekaboo-code-mode

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY
<!-- FILL: Fill the stack row and write three sentences: what changes, where, and how you will prove it. GOOD: Change one bash script. Add one `--keep <n>` option. Prove it with an archive count. WEAK: This plan describes the implementation. -->

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Bash, JSON and Markdown |
| **Framework** | Code Mode UTCP manuals and the `/doctor:mcp` script |
| **Storage** | None |
| **Testing** | `mcp-doctor.test.sh`, `doctor-mcp-contract.test.cjs`, `shellcheck -x` |

### Overview
Insert two manuals into the shipped config and document Peekaboo's setup. Add a doctor function that records PASS or SKIP. The doctor suites and a live doctor run prove both paths.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES
<!-- FILL: Turn each gate into a check a command can answer. Keep the boxes unticked until they pass. GOOD: `ls scripts/rotate-logs.sh` prints the path and `ls logs/archive | wc -l` prints 10 before the task starts. WEAK: The team agrees the plan is ready. -->

### Definition of Ready
- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified

### Definition of Done
- [x] All acceptance criteria met
- [x] `bash .skilled/commands/doctor/scripts/tests/mcp-doctor.test.sh` prints `21 passed, 0 failed`
- [x] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE
<!-- FILL: Name the pattern in three words, then list the one component that changes. Name what fails today without each component you add, or drop it. GOOD: Single script branch. The component is `scripts/rotate-logs.sh`. WEAK: Standard architecture. -->

### Pattern
Optional doctor probe

### Key Components
- **`diagnose_peekaboo`**: reads `.utcp_config.json` with Node and records PASS or SKIP through the doctor library.
- **`.utcp_config.json`**: the two shipped manual entries.

### Data Flow
`/doctor:mcp` runs `diagnose_code_mode`, then `diagnose_peekaboo`, then the config wiring checks. The Peekaboo row only reads, so it cannot change any config.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES
<!-- FILL: Name each surface the change touches. Write `not a consumer` when it does not read the change. Write `N/A` or delete the whole addendum when no fix surface applies. GOOD: `scripts/rotate-logs.sh`: owns the deletion. Action: update. WEAK: Various files. -->

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `.skilled/commands/doctor/scripts/mcp-doctor.sh` | Doctor checks | update | Both doctor suites pass |
| `.skilled/commands/doctor/scripts/mcp-doctor-lib.sh` | `record_pass` and `record_skip` | unchanged | `shellcheck -x` follows it with no finding |
| `.utcp_config.json` | Shipped manuals | update | 16 entries, insertions only |
| AI Systems `.utcp_config.json` | Vendor consumer | update in phase 4 | Phase 4 adds `chrome_devtools_headless` |
<!-- /ANCHOR:affected-surfaces -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES
<!-- FILL: Point to `tasks.md` and name the three phases in one line. GOOD: Setup reads `scripts/rotate-logs.sh` and counts the archives. Implementation adds `--keep` to `scripts/rotate-logs.sh`. Verification runs `scripts/rotate-logs.sh --keep 3` and counts 3. WEAK: See tasks. -->

Setup records the HEAD manual count and the doctor baseline. Implementation adds the entries, docs, versions, changelogs and doctor function. Verification runs shellcheck, both doctor suites and a live doctor run. Follow the ordered tasks in `tasks.md`.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY
<!-- FILL: Name the one command you will run and the output it must print. GOOD: `ls logs/archive | wc -l` prints 3 after `--keep 3` and 10 after a plain run. WEAK: Test it manually. -->

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Doctor script behavior | `mcp-doctor.test.sh` |
| Contract | Doctor command contract | `doctor-mcp-contract.test.cjs` |
| Manual | The Peekaboo row on this Mac | `bash mcp-doctor.sh` |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES
<!-- FILL: List each tool the change needs, or write `None`. GOOD: `bash` and `awk`. No new package. WEAK: Usual dependencies. -->

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Node.js | External | Green | The row reports SKIP |
| `@steipete/peekaboo@4.9.10` | External | Green | The manual cannot start |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN
<!-- FILL: Name the trigger and the one command that reverts the change. GOOD: Trigger: `--keep 3` removes an archive newer than the three kept. Revert the one commit. WEAK: Roll back if needed. -->

- **Trigger**: a doctor suite fails, or the doctor exit code changes on a Mac without Peekaboo.
- **Procedure**: before commit, run `git checkout --` on `mcp-doctor.sh`, `.utcp_config.json` and the `mcp-code-mode` docs, and delete the two new changelog entries.
<!-- /ANCHOR:rollback -->

---


---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES
<!-- FILL: Draw the phase order in the fence, then fill the table with depends-on and blocks. Write `N/A` with one reason, or delete the whole section. GOOD: Setup to Implementation to Verification. Verification blocks close. WEAK: Phases depend on each other. -->

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | Phase 2 complete | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | Packet close |
<!-- /ANCHOR:phase-deps -->

---

