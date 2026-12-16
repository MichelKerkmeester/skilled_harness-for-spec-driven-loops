---
title: "Feature Specification: Add the MODULE header to the headerless compiled-routing code files"
description: "Twenty compiled-routing .cjs files carried no module header, which the SKILLED JavaScript checklist rates P0. The quality gate's automated checks do not test headers, so the gap passed every gate."
trigger_phrases:
  - "compiled routing module headers"
  - "add the module header to the headerless compiled routing code files"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Add the MODULE header to the headerless compiled-routing code files

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-16 |
| **Branch** | `main` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The SKILLED JavaScript checklist requires every `.js` and `.cjs` file to open with the `MODULE:` header, or to keep an older box header it already carries. Twenty of the 44 code files under `.skilled/bin/lib/compiled-routing` had neither, and their authored copies under the router unification program had the same gap.

### Purpose
Every compiled-routing code file opens with a module header, and the served and authored copies stay byte-identical.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ for each git ls-files '*.cjs' under .skilled/bin/lib/compiled-routing:
    head -4 | grep -E 'MODULE:|╔'
24 with a header, 20 without
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add the 67-character `MODULE:` header to the 20 headerless files, after a shebang where one exists
- Apply the same bytes to each file's authored copy
- Convert the 24 files that carry the older box header to the same `MODULE:` form, at the operator's request, keeping each box's purpose sentence as a comment after `'use strict'`

### Out of Scope
- Any code or comment change beyond the header - scope is the header item alone

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/bin/lib/compiled-routing/**/*.cjs` (20 files) | Modify | Module header added |
| `specs/sk-doc/z_archive/019-skill-routing-refactor/015-router-unification-program/**/*.cjs` (20 files) | Modify | Authored copies kept identical |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | Every compiled-routing code file opens with a module header | The header scan prints 44 with a header and 0 without |
| REQ-002 | Served and authored copies stay identical | `compiled-route-sync.cjs --check` prints that all 63 served copies match |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-003 | No behavior changes | `node --test .skilled/bin/tests/*.test.cjs` prints `pass 218` and `fail 0` |
| REQ-004 | No file keeps the older box header | The header scan prints 44 `MODULE:` headers and 0 box headers |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `node --check` passes on all 40 changed files
- **SC-002**: the route guard reports every hub fresh, so no compiled artifact needs a re-mint
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The sync check between served and authored copies | Drift fails the check | Write the same bytes to both copies, checking each was unchanged first |
| Risk | A header above a shebang breaks a script | High | Insert the header after the shebang line and run `node --check` on every file |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- None
<!-- /ANCHOR:questions -->

---
