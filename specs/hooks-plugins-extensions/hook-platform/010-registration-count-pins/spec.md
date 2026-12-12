---
title: "Feature Specification: Re-pin the hook registry binding count and the Claude SessionStart entry count in two registration tests"
description: "Two registration tests on main pin counts that three deliberate hook commits changed, so both fail on a correct registry."
trigger_phrases:
  - "registration count pins"
  - "re pin the hook registry binding count"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Re-pin the hook registry binding count and the Claude SessionStart entry count in two registration tests

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA
<!-- FILL: Fill every row: level, priority, status, date and branch. Use the real branch name. GOOD: Priority P1. Status Draft. Branch `feat/rotate-logs-keep`. WEAK: Priority TBD. Status maybe. -->

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P2 |
| **Status** | In Progress |
| **Created** | 2026-12-12 |
| **Branch** | `worktrees/687-registration-count-pins` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE
<!-- FILL: State the problem in two sentences: what breaks, and for whom. GOOD: The rotate-logs script never deletes old archives, so a host that copies `logs/archive` fills its disk. WEAK: The script has issues with output. -->

### Problem Statement
Two registration tests pin counts that deliberate hook commits have since changed, so both fail on a registry that is correct. The hook registry lost `injection-screen` (2 bindings) in `5c40528c31d`, gained `native-mcp-advisory` (4) in `52eda283f40` and `spec-gate-answer` (3) in `40265d74608`, so it holds 124 bindings against the pinned 119. `52eda283f40` also added a tenth Claude `SessionStart` entry against the pinned 9. A red suite hides any real registration break behind a known failure.

### Purpose
Both registration tests pass on main again, pinned to the counts the current registry and Claude settings really hold.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
<!-- FILL: Run the command this change affects and paste the command and its verbatim output. Quote every number the spec states about current behavior from this block. Write `N/A:` and a reason when no command applies. GOOD: `bash scripts/rotate-logs.sh` with 10 archives, then `ls logs/archive | wc -l` prints 10. WEAK: The script deletes old logs. -->
```text
$ cd .skilled/skills/system-spec-kit && npx vitest run runtime/cli/tests/hook-registration-sync.vitest.ts
AssertionError: expected 124 to be 119 // Object.is equality
      Tests  1 failed | 11 passed (12)

$ cd .skilled/skills/system-skilled-advisor/runtime && npx vitest run tests/hooks/settings-driven-invocation-parity.vitest.ts
AssertionError: expected [ { type: 'command', …(2) }, …(9) ] to have a length of 9 but got 10
      Tests  1 failed | 40 passed (41)
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE
<!-- FILL: List three to five things this change does, each starting with a verb. Before you list a new file, module, option, layer or dependency, name what fails today without it, or drop it. GOOD: Add a `--keep <n>` option that deletes all but the newest n archives in `logs/archive/`. WEAK: Update the script and docs. -->

### In Scope
- Change the pinned binding total in `hook-registration-sync.vitest.ts` from 119 to 124.
- Change the pinned Claude `SessionStart` entry count in `settings-driven-invocation-parity.vitest.ts` from 9 to 10.
- Record which commit moved each count, so the next drift has a trail.

### Out of Scope
- Replacing the pinned totals with a derived count - the pin is the test's guard against an unnoticed registration change, so it stays a literal.
- Any change to the hook registry or `.claude/settings.json` - all three count changes come from intended feature commits.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-spec-kit/runtime/cli/tests/hook-registration-sync.vitest.ts` | Modify | Binding total 119 to 124 |
| `.skilled/skills/system-skilled-advisor/runtime/tests/hooks/settings-driven-invocation-parity.vitest.ts` | Modify | `SessionStart` count 9 to 10 |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
<!-- FILL: Write one testable requirement per row. Name the exact command or output. GOOD: With 10 archives, `bash scripts/rotate-logs.sh --keep 3` exits 0 and `ls logs/archive | wc -l` prints 3. WEAK: The option should work well. -->
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | The registry sync test pins the current binding total | `npx vitest run runtime/cli/tests/hook-registration-sync.vitest.ts` from `system-spec-kit` prints `12 passed (12)` |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-002 | The advisor parity test pins the current Claude `SessionStart` entry count | `npx vitest run tests/hooks/settings-driven-invocation-parity.vitest.ts` from `system-skilled-advisor/runtime` prints `41 passed (41)` |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA
<!-- FILL: Write one measurable outcome per line. A command can prove it. GOOD: With 10 archives in `logs/archive`, `bash scripts/rotate-logs.sh --keep 3` leaves 3. WEAK: The feature is successful. -->

- **SC-001**: On main after the merge, the registry sync test reports 12 of 12 passed.
- **SC-002**: On main after the merge, the advisor parity test reports 41 of 41 passed.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES
<!-- FILL: Name one dependency and one risk. Give each a concrete mitigation. GOOD: A script that reads `--keep` with no value could delete every archive. Mitigation: reject a missing value with exit 2 and test it. WEAK: There may be some risk. -->

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The registry and `.claude/settings.json` on main | A hook merged meanwhile moves the counts again | Recount on main right before the merge and pin what it holds |
| Risk | Re-pinning hides an unintended registration | Low | Each count change is traced to its commit and hook id in this spec before the pin moves |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS
<!-- FILL: Write each open question as one line. Write `None` when nothing blocks. GOOD: Does a missing `--keep` value delete every archive? Decision: no, a missing value exits 2. WEAK: Edge cases are unclear. -->

None
<!-- /ANCHOR:questions -->

---


