---
title: "Implementation Plan: Deep-loop setup always asks for a max iteration limit"
description: "Contract-only change to the three deep-loop commands: the iteration cap loses its setup default, becomes a targeted ask in :auto and a required question in :confirm, and the loop mode asks for its round cap."
trigger_phrases:
  - "always ask max iterations plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Deep-loop setup always asks for a max iteration limit

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Markdown command contracts, presentation text, workflow YAML |
| **Framework** | Skilled command router and the deep-loop workflow assets |
| **Storage** | None |
| **Testing** | vitest (deep-loop runtime contract tests), `node --test` (loop runner) |

### Overview
The change lives in the setup contracts the AI reads, not in scripts. Research and review drop the `maxIterations` setup default and gain a Tier-2 ask, and the loop mode gains a round-cap question whose answer the draft step writes into the Loop row. The proof is a grep of the contracts plus the runtime contract tests, with a baseline taken before the first edit.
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
- [ ] The asset-reading runtime vitest files and `node --test loop.test.cjs` show no new failure against the baseline
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Setup contract edit

### Key Components
- **Presentation contracts**: own the resolution table, the consolidated prompt and the offer, so they carry the new rule.
- **Workflow YAML inputs**: describe `max_iterations` and, for the loop, the draft step that writes the cap.

### Data Flow
The operator's answer or flag binds `maxIterations` and `max_iterations_source` in setup. The workflow writes the cap into the run config, or into the Loop row for `/deep:loop`. Scripts read only what setup bound, so their own floors stay untouched.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `frontier-admit.cjs`, `fanout-run.cjs` | Size an expansive budget when the source is `default` | unchanged: the seed option keeps binding `default` | `rg -n "max_iterations_source == 'default'" .skilled/commands/deep/assets/*.yaml` |
| `convergence.cjs` | Stops on the stored `config.maxIterations` | not a consumer of setup, which is why explicit resume keeps the stored cap | `convergence.cjs:1116` |
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup runs the baseline of the asset-reading tests. Implementation edits the three commands, three presentations, three YAMLs and the skill docs, then recompiles both contracts. Verification reruns the same tests and the acceptance greps. The ordered work is in `tasks.md`.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Runtime tests that read `.skilled/commands/deep/**` | vitest |
| Integration | Loop runner contract parse of a `Round cap:` row | `node --test loop.test.cjs` |
| Manual | The acceptance greps in `acceptance-criteria.md` | `rg` |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| `compile-command-contracts.cjs` | Internal | Green | The compiled contracts would go stale and the renderer rejects stale content in `fix` mode |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: an orchestrated `:auto` run that must not stop for a question breaks and cannot pass a flag or marker.
- **Procedure**: revert the one commit for this packet. It touches contract text only.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup (baseline) | None | Implementation |
| Implementation | Baseline captured | Verification |
| Verification | Recompiled contracts | Commit |
<!-- /ANCHOR:phase-deps -->

---
