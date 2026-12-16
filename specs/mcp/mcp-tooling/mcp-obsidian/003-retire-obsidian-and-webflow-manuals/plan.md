---
title: "Implementation Plan: Retire the mcp-obsidian mode and remove the obsidian and webflow Code Mode manuals"
description: "Delete the mcp-obsidian mode and the obsidian and webflow manuals, then regenerate every derived routing file. Prove it with the compiled router, the route guard and a live Code Mode run."
trigger_phrases:
  - "retire obsidian and webflow manuals plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Retire the mcp-obsidian mode and remove the obsidian and webflow Code Mode manuals

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Markdown, JSON, Node.js and Python generators |
| **Framework** | Skilled parent-hub routing and Code Mode |
| **Storage** | None |
| **Testing** | `node --test`, playbook validators, live Code Mode calls |

### Overview
The change deletes one mode and two manuals. It edits the hub's routing sources by hand and regenerates the leaf manifests, intent signals, skill graph and compiled route. The compiled router, the route guard and a live Code Mode run prove it.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified

### Definition of Done
- [x] All acceptance criteria met
- [x] `node .skilled/bin/compiled-route-guard.cjs` prints that all hubs are fresh or excused
- [x] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Registry-driven parent hub

### Key Components
- **`mode-registry.json` and `hub-router.json`**: own the mode list and stage-one routing.
- **`ROUTER.md`**: owns stage-two intent signals and leaf resources.

### Data Flow
A prompt reaches the compiled router, which reads the minted activation manifest built from the registry and router. The router picks a mode, and `ROUTER.md` picks that mode's leaves.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| Hub registry, router and docs | Own the mode list | update | `compiled-route.cjs` defers the Obsidian prompt |
| Compiled-route canary and admission test | Pin the gold corpus | update | `compiled-route-admission.test.cjs` passes 29 of 29 |
| sk-doc README fixtures | Freeze README verdicts and durable folders | update | `test_readme_verdict_parity.py` prints PARITY PASS |
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the baseline route and test counts on a clean worktree of HEAD. Implementation deletes the mode and manuals, edits the sources and regenerates the derived files, following `tasks.md`. Verification reruns the router, the guard, the tests and the live Code Mode calls.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Compiled routing and overlay engine | `node --test` |
| Integration | Hub routing and playbook packages | `compiled-route.cjs`, `validate-playbook-package.cjs` |
| Manual | CM-001, CM-018 and CM-030 | Code Mode `call_tool_chain` |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Refero and Mobbin MCP through `mcp-remote` | External | Green | CM-018 and CM-030 would be recorded as SKIP |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: an Obsidian workflow turns out to need the mode, or a gate fails after push.
- **Procedure**: `git revert` the commit, then rerun `compiled-route-manifest.cjs refresh --hub mcp-tooling` and copy the manifest to its authored path.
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
| Implementation | Setup baseline | Verification |
| Verification | Implementation | Commit and push |
<!-- /ANCHOR:phase-deps -->

---
