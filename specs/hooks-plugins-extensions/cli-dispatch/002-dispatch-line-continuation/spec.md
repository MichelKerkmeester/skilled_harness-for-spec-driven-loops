---
title: "Feature Specification: Let the stdin-redirect-required dispatch lint rule accept a redirected command split with backslash line continuations"
description: "The dispatch segmenter split a command at every newline, including one escaped by a backslash, so a headless dispatch written over several lines lost its `</dev/null` and failed the stdin rule."
trigger_phrases:
  - "dispatch line continuation"
  - "let the stdin redirect required dispatch lint rule"
  - "backslash newline dispatch lint"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Let the stdin-redirect-required dispatch lint rule accept a redirected command split with backslash line continuations

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-13 |
| **Branch** | `worktrees/744-dispatch-line-continuation` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
`shellSegments` in `.skilled/hooks/cli-dispatch/lib/dispatch-audit.mjs` ended a segment at every newline, including a newline right after a backslash. A headless dispatch written over several lines with `\` continuations was cut at the first line, so the `</dev/null` on a later line never reached the `stdin-redirect-required` check and a correctly redirected dispatch was reported as unredirected.

### Purpose
A dispatch split with backslash line continuations is read as one command, the same way the shell reads it.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
Probe importing `CHECKS` and `resolveDispatchCommands`, run on the code before the change. Each line prints the case, the check result and the resolved dispatch text.
```text
oneLine true ["claude -p \"say hi\" </dev/null"]
splitBefore false ["claude -p \\"]
splitAfter false ["claude -p \"say hi\" \\"]
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Treat an unquoted backslash-newline in `shellSegments` as a line continuation that joins the two lines with nothing between them.
- Keep an escaped backslash (an even run of backslashes before the newline) literal, so the newline still ends the command.
- Add a regression test in `dispatch-rule-checks.test.mjs` that fails on the old code.

### Out of Scope
- The raw-text shape gate at the top of `stdin-redirect-required` - a continuation inside the CLI name or between `opencode` and `run` still skips the rule. It predates this change and fixing it means changing how every check reads raw text.
- Escapes other than backslash-newline outside quotes (`\;`, `\"`) - unchanged behavior, not part of the reported bug.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/hooks/cli-dispatch/lib/dispatch-audit.mjs` | Modify | Line-continuation branch in `shellSegments` |
| `.skilled/hooks/cli-dispatch/lib/dispatch-rule-checks.test.mjs` | Modify | Regression test for split dispatches |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | A redirected dispatch split with `\` continuations passes `stdin-redirect-required` | `claude -p \` newline `"say hi" </dev/null` and `claude -p "say hi" \` newline `</dev/null` return `true` |
| REQ-002 | A split dispatch with no redirect still fails | `claude -p \` newline `"say hi"` returns `false` |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-003 | An escaped backslash before a newline does not join lines | `echo done </dev/null \\` newline `claude -p 'hi'` returns `false` |
| REQ-004 | The continuation is deleted, not replaced with a space | `open\` newline `code run -m ... "go" </dev/null` resolves to `cli-opencode` |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `node --test .skilled/hooks/cli-dispatch/lib/dispatch-rule-checks.test.mjs` prints 66 pass and 0 fail, and the new test fails with the `dispatch-audit.mjs` change reverted.
- **SC-002**: `.skilled/node_modules/.bin/vitest run .skilled/hooks/cli-dispatch/lib/dispatch-audit.test.mjs` prints 133 passed, the same as before the change.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | `shellSegments` feeds packet resolution and every rule check | A wrong join hides a later dispatch from every rule | Even-run test case and the full audit suite |
| Risk | Joining across an escaped backslash merges two commands | High | Count the backslash run and continue only on an odd run |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- None
<!-- /ANCHOR:questions -->

---
