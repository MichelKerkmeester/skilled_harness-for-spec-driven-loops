---
title: "Implementation Plan: Phase 7: cli-commands"
description: "Simplifies the CLI surface with a short help and aliases, opens the screen on bare `bots`, bumps the payload contract and re-points the four commands and their routing."
trigger_phrases:
  - "cli commands plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 7: cli-commands

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Node CLI, TypeScript runtime, Markdown command docs, JSON routing fixtures |
| **Framework** | `VERB_SPECS` and a new alias table; the bots hub registry and router |
| **Storage** | None |
| **Testing** | vitest, the advisor regression fixtures, the compiled-routing canaries |

### Overview
An alias table maps old verbs to new forms and prints one stderr line. The short help is derived from `VERB_SPECS` with a `short` flag. The commands, mode SKILLs, registry and router name the new verbs, and the routing fixtures and canaries are replayed.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] 005 handoff row met
- [ ] Baselines recorded: vitest count, advisor regression metrics, canary results

### Definition of Done
- [ ] Every acceptance row is Met
- [ ] vitest and cargo report 0 failed; canaries show no metric below baseline
- [ ] The trigger index is rebuilt
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Alias table beside a verb table.

### Key Components
- **Alias table in `bots.cjs`**: Old verb to new form; the notice rule and its silences.
- **Short help**: Derived from `VERB_SPECS` entries flagged short.
- **/bots:* commands**: Their YAML and presentation assets name `list` and `show`.
- **Routing fixtures**: Anchored phrases `bots list`, `list my bots`, `bots show <bot>`.

### Data Flow
argv is parsed, an alias rewrites the verb and prints its notice on stderr unless silenced, then the new form runs; the commands call the same verbs.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This packet fixes no reported finding, so the addendum lists the surfaces that read what this phase changes.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| Installed job files and the git hook | Bake canonical forms | not a consumer | A vitest case runs each form and sees no notice |
| Shipped screen binary | Calls old reads | refused at contract 2 | `ui --download` test with a contract-1 manifest |
| Advisor scorer `bots grants list` route | Read-only special case | unchanged | `route-gates.vitest.ts` |
| Trigger index | Generated from docs | rebuild | The rebuild command exits 0 |
<!-- /ANCHOR:affected-surfaces -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the routing and suite baselines. Implementation adds the alias table, short help, bare `bots`, `setup channel`, the contract bump and the command and routing updates. Verification replays the canaries and the playbook scenarios and runs the suites.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Alias notice and its silences; short help length | vitest |
| Integration | Canaries and advisor regression fixtures | The routing test runners |
| Manual | Playbook scenarios for `list`, `show` and two aliases | The playbook |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| 005-remove-tabs-keymap | Internal | Yellow until 005 lands | The bump would refuse a screen still on old reads |
| Advisor regression runner | Internal | Green | Routing cannot be proven |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A canary regresses or an installed job prints a notice.
- **Procedure**: Revert the phase commit; the new verbs from 001 keep working.
<!-- /ANCHOR:rollback -->

---


---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | 005 landed | Implementation |
| Implementation | Baselines | Verification |
| Verification | Implementation | 008-docs-and-pictures |
<!-- /ANCHOR:phase-deps -->

---
