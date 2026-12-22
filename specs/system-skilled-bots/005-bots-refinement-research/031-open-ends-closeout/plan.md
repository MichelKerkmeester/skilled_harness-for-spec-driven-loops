---
title: "Implementation Plan: Close every open end of system-skilled-bots"
description: "Fix the red CI checks at their cause, close the finished phases on whole-suite runs, then correct the docs and the terminal wording and run the two live checks."
trigger_phrases:
  - "open ends closeout plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Close every open end of system-skilled-bots

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | JavaScript, Rust, Markdown and JSON |
| **Framework** | ratatui for the terminal screen |
| **Storage** | None |
| **Testing** | `node --test`, vitest, pytest scripts and `cargo test` |

### Overview
Fix each red CI check where its cause sits, then run the whole suites once from the final state. That one run closes the phases that waited for it. The docs, the terminal wording and the live checks are separate small changes.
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
- [ ] `npx vitest run --no-coverage` in the bots runtime prints 0 failed
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Fix at source

### Key Components
- **Gate checks**: the menu test, the router vocabulary, the corpus pin, the README manifest and the skill packager.
- **Terminal screen**: `attention.rs` and `sidebar.rs` read the wording that `health.rs` already owns.

### Data Flow
A run record carries a reason code. `health.rs` turns the code into a sentence and every view prints that sentence.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

Use this section when `research_intent=fix_bug`, when planning from a deep-review FAIL/CONDITIONAL verdict, or when any finding touches security, path handling, env precedence, schema boundaries, persistence, public responses, or shared policy.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `reason_headline` in `src/state/health.rs` | Owns the plain wording of a reason code | Reuse | `cargo test --locked` |
| `attention.rs` and `sidebar.rs` | Print the raw code | Update | New assertions in their tests |
| Compiled routing for the bots hub | Reads `ROUTER.md` | Refresh if stale | The freshness check in the drift workflow |
| Advisor vocabulary | Reads the router keywords | Check | The vocabulary drift check |

Required inventories:
- Same-class producers: `rg -n '<field|string|helper|literal|error-pattern>' <module-or-files>`.
- Consumers of changed symbols: `rg -n '<changedSymbol>|<changedConstant>|<changedPublicField>' . --glob '*.ts' --glob '*.js' --glob '*.md'`.
- Matrix axes: list every independent input axis and the required rows before implementation.
- Algorithm invariant: for path/redaction/parser/resolver/security fixes, state the invariant and adversarial cases.
<!-- /ANCHOR:affected-surfaces -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the baseline suites on the unedited tree. Implementation fixes CI, the docs and the terminal wording, and runs the live checks. Verification runs every gate from the final state and closes the phases on it.

Follow the ordered tasks in `tasks.md`. It owns the phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Terminal wording and the empty conversation | `cargo test --locked` |
| Integration | The bots and deep-loop runtimes | `npx vitest run --no-coverage` |
| Gate | Every CI command that was red | The commands from `.github/workflows/` |
| Live | Seatbelt probe and one Claude cloud task | The installed CLIs |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| claude, opencode and pi CLIs | External | Green | The Seatbelt probe has an empty row |
| Claude cloud login | External | Yellow | The cloud leg stays open with its error |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: a gate that passes on main fails here
- **Procedure**: `git revert` the one commit that caused it. Each group of changes is its own commit.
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
| Verification | Implementation | Close |
<!-- /ANCHOR:phase-deps -->

