---
title: "Implementation Plan: Phase 5: scheduling-mode"
description: "The scheduling mode of the bots skill gets the feature pages and the free test scenarios it lacks today."
trigger_phrases:
  - "scheduling mode plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 5: scheduling-mode

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Markdown pages with bash blocks |
| **Framework** | `sk-create-feature-catalog` and `sk-create-manual-testing-playbook` |
| **Storage** | None |
| **Testing** | Package checks, link check, count script and the run lane on the server |

### Overview
Fresh Mistral 5 Flash runs write the pages of the scheduling mode in a copy of `main` on the server. A second run reviews them against the code, the run lane executes each block and the lead reads the package before it lands.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] The scope of `spec.md` section 3 is written
- [x] Each criterion names a command or an artifact

### Definition of Done
- [x] All acceptance criteria met
- [x] The playbook, catalog and link checks exit 0
- [x] `spec.md`, `plan.md` and `tasks.md` say the same
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
One home for each page

### Key Components
- **.skilled/skills/system-skilled-bots/skilled-bot-scheduling/feature-catalog/**: what the mode does
- **.skilled/skills/system-skilled-bots/skilled-bot-scheduling/manual-testing-playbook/**: how the mode is tested
- **The run lane on the server**: runs a block outside an AI session, because the recursion guard refuses `bots run` inside one

### Data Flow
The code decides what a page says. The page gives a command block, the lane runs it and the output decides whether the page lands.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. Setup: confirm the pages of today. Implementation: write the feature pages and their index rows. Verification: run every new block in the run lane.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Package | Form of every page | `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/validate-playbook-package.cjs --strict` and `python3 .skilled/skills/sk-doc/sk-create-feature-catalog/scripts/validate_catalog_package.py` |
| Integration | Links and scenario ids | `node .skilled/skills/system-spec-kit/runtime/cli/check-markdown-links.cjs` and the count script |
| Manual | Every new command block | The run lane on the server |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Stand-ins: `launchctl-intercept.cjs` and the `systemd` fixtures | Internal | Green | A scenario would need a paid or live run |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A check that was green before turns red because of this phase
- **Procedure**: `git revert` of the commit of this phase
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
| Verification | Implementation | Close of the phase |
<!-- /ANCHOR:phase-deps -->

