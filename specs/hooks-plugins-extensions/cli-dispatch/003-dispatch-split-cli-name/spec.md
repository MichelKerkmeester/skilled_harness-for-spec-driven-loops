---
title: "Feature Specification: Let stdin-redirect-required catch a missing redirect when a line continuation splits the CLI name or opencode run"
description: "`stdin-redirect-required` tested its headless shapes against the raw command, so a dispatch split with a backslash-newline passed with no `</dev/null`. The check now reads the joined command."
trigger_phrases:
  - "dispatch split cli name"
  - "let stdin redirect required catch a missing redirect"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Let stdin-redirect-required catch a missing redirect when a line continuation splits the CLI name or opencode run

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P2 |
| **Status** | Complete |
| **Created** | 2026-12-13 |
| **Branch** | `worktrees/746-dispatch-split-cli-name` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
`stdin-redirect-required` in `.skilled/hooks/cli-dispatch/lib/dispatch-rule-checks.mjs` tested its headless shapes against the raw command. The shell deletes a backslash-newline before it reads the command, so `opencode \` newline `run ...` and `open\` newline `code run ...` are real dispatches, but the raw-shape test missed them and a missing `</dev/null` was never reported. Packet 002 recorded this as its known limitation.

### Purpose
A dispatch whose CLI name or `opencode run` is split by a line continuation is checked for its `</dev/null` the way the shell reads it.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
Probe calling `CHECKS['stdin-redirect-required']` on the code before the change. Each line prints the command as a quoted string and the check result, where `true` is no finding and `false` is a reported missing redirect.
```text
"opencode \\\n run -m a/b \"go\"" true
"opencode \\\n run -m a/b \"go\" </dev/null" true
"open\\\ncode run -m a/b \"go\"" true
"cla\\\nude -p \"hi\"" true
"claude -p \"hi\"" false
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add `joinLineContinuations` to `.skilled/hooks/cli-dispatch/lib/dispatch-rule-checks.mjs`, deleting an unquoted backslash-newline when the backslash run is odd and tracking quotes the way `shellSegments` does.
- Read the joined command in the `stdin-redirect-required` entry for the applicability gate, the dsh exemption and the pipe count, and leave the per-dispatch texts on the raw command.
- Cover the gap with a regression test in `dispatch-rule-checks.test.mjs` that fails on the old code.

### Out of Scope
- The other rule checks - `explicit-model-required` and its neighbours still test raw text, which is outside the gap this packet closes.
- A shared joined-text reader for every check - only `stdin-redirect-required` was reported, and no requirement here asks for the rest.
- A heredoc operator split across lines - `cat <\` then a newline, then `<EOF` still sends the body to the resolver as commands, because heredoc stripping reads the raw text. Write `<<` on one line.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/hooks/cli-dispatch/lib/dispatch-rule-checks.mjs` | Modify | `joinLineContinuations` and the joined read in the `stdin-redirect-required` entry |
| `.skilled/hooks/cli-dispatch/lib/dispatch-rule-checks.test.mjs` | Modify | Regression test for a split CLI name and a split `opencode run` |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | A split dispatch with no `</dev/null` is reported by `stdin-redirect-required` | `"opencode \\\n run -m a/b \"go\""`, `"open\\\ncode run -m a/b \"go\""` and `"cla\\\nude -p \"hi\""` return `false` |
| REQ-002 | A split dispatch that carries `</dev/null` passes | `"opencode \\\n run -m a/b \"go\" </dev/null"` returns `true` |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-003 | A continuation inside single quotes is not joined, so its text is not read as a dispatch | The test's single-quoted continuation case returns `true` |
| REQ-004 | A dispatch on one line keeps the result it had before the change | `"claude -p \"hi\""` returns `false` |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `node --test .skilled/hooks/cli-dispatch/lib/dispatch-rule-checks.test.mjs` prints 67 pass and 0 fail, up from a 66-pass baseline, and prints 66 pass and 1 fail on the new test with the `dispatch-rule-checks.mjs` change stashed.
- **SC-002**: `.skilled/node_modules/.bin/vitest run --dir .skilled/hooks/cli-dispatch/lib dispatch-audit.test.mjs` prints 133 passed, the same as before the change.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The quote tracking `joinLineContinuations` copies from `shellSegments` in the same file | If the two drift, a continuation inside a quote is joined and hides a dispatch | The single-quoted case in the regression test fails when the tracking stops matching |
| Risk | Joining where the shell would not, such as an even backslash run | High | Join only on an odd run, the rule `shellSegments` already uses |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- None
<!-- /ANCHOR:questions -->

---
