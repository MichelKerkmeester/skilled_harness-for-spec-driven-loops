---
title: "Implementation Plan: Add Mistral 5 Flash to the cli-mistral-vibe roster at max thinking"
description: "Add one Vibe model row for mistral-5-flash at thinking max, widen the three code allowlists and their tests, and move the roster docs from one alias to two. A live smoke run and the allowlist suites prove it."
trigger_phrases:
  - "mistral 5 flash vibe roster plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Add Mistral 5 Flash to the cli-mistral-vibe roster at max thinking

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TOML, TypeScript, Node ESM and CommonJS, Markdown |
| **Framework** | Mistral Vibe 3.2.4 |
| **Storage** | None |
| **Testing** | `node --test`, vitest |

### Overview
The roster gains a second row, `mistral-5-flash`, in `.vibe/config.toml` at `thinking` `max`. The hook alias set, the deep-loop allowlist and the fan-out mirror each admit the alias, and the docs describe two aliases. The proof is a live smoke run plus the dispatch-rule and allowlist suites.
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
- [x] `node --test` on dispatch-rule-checks and the three vitest files pass with 0 failures
- [x] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Closed allowlist roster.

### Key Components
- **`.vibe/config.toml`**: the row Vibe resolves the alias against, and `allowed_models` by row name.
- **`VIBE_ROSTER_ALIASES`**: the pre-launch hook gate, checked against the providers reference TOML block.
- **`VIBE_SUPPORTED_MODELS` and `VIBE_ALLOWED_MODELS`**: the deep-loop gate and its fan-out mirror.

### Data Flow
A dispatch names `--model`. The hook checks the alias set, Vibe resolves the alias against the home config copied from `.vibe/config.toml`, and the run records the row in `export.json`.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Hook alias set, deep-loop allowlist, fan-out mirror | `node --test`, vitest |
| Integration | Providers reference parity with the alias set | `node --test` |
| Manual | One live print-mode turn on the new alias | `vibe -p` with a fresh `VIBE_HOME` |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Mistral API `mistral-5-flash` | External | Green | No live run on the alias |
| Vibe 3.2.4 | External | Green | The pin would need a repin packet |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: Mistral withdraws the model or stops serving it at `max`.
- **Procedure**: Revert the packet's commit, which restores the single-alias roster in config, code and docs.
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
| Verification | Implementation | Close and ship |
<!-- /ANCHOR:phase-deps -->

---
