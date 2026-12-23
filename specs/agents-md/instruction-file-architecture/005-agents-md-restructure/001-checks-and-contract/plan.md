---
title: "Implementation Plan: Phase 1: checks-and-contract"
description: "Repair the manifest, teach the check and embed scripts two new states and drop the 16,384-byte rule, all before the text changes."
trigger_phrases:
  - "checks and contract plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 1: checks-and-contract

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|---|---|
| **Language/Stack** | Node.js scripts, one bash test |
| **Framework** | None |
| **Storage** | JSON manifest |
| **Testing** | `node --test`, one bash suite |

### Overview
The phase repairs the manifest first, because its tests are the safety net for the rest. It then removes the prefix rule, adds the retired state and adds the adapted state, each with its own tests. Every step ends with the full set of suites, and the file they guard does not change.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] The baseline numbers in `spec.md` are reproduced from the current commit
- [ ] `git fetch --tags` ran and `git tag` lists `v4.2.2.1`

### Definition of Done
- [ ] Every acceptance row is `Met`
- [ ] The three doctor suites report 44, 38 and 30 tests or more, 0 skipped and 0 failed
- [ ] The contract suite passes and the canary exits 0
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Extend existing scripts. No new file, no new dependency.

### Key Components
- **Manifest**: holds the sections, the pins, the markers and the released bodies
- **Check**: twelve read-only rows over one instruction file
- **Embed**: composes the shipped text plus one repository block and proves no local line was lost
- **Canary**: fails when a required clause leaves the file

### Data Flow
The manifest is generated from `AGENTS.md` and the release tags. The check compares a project file with it. Embed uses the check result to build the new file. Its preservation proof already accepts every line a recorded body holds, so a retired section only has to be left out of what step (b) carries.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup reproduces the baseline and fetches the tags. Implementation repairs the manifest, removes the prefix rule and adds the two states. Verification runs every suite, the canary and the source check.

Follow the ordered tasks in `tasks.md`. It owns the task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|---|---|---|
| Unit | Retired, edited-retired, adapted, two markers, over the ceiling | `node --test` |
| Integration | Embed plan and apply on a fixture project holding the previous text | `node --test` with a temporary folder |
| Canary | One removed clause, one file above the ceiling | `check-rule-copies.test.sh` |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|---|---|---|---|
| Release tags | Internal | Green | The history cannot be rebuilt |
| Node.js 20 or later | External | Green | No suite runs |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A suite that passed before this phase fails and is not repaired within three attempts
- **Procedure**: Revert the commits of this phase. No other phase has started, so nothing depends on them
<!-- /ANCHOR:rollback -->

---
