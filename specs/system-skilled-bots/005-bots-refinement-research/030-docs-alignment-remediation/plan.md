---
title: "Implementation Plan: Remediate the 154 doc-alignment findings for system-skilled-bots and fix the alignment tooling gaps"
description: "Applies the alignment run's 52 literal fixes by script, sends the 102 judgment findings to Vibe DeepSeek as one brief per doc file, and fixes three local alignment tooling gaps. A doc-guard test baseline and an alignment rerun prove the result."
trigger_phrases:
  - "docs alignment remediation plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Remediate the 154 doc-alignment findings for system-skilled-bots and fix the alignment tooling gaps

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Markdown docs, Node.js CommonJS tooling |
| **Framework** | None |
| **Storage** | None |
| **Testing** | `node --test`, vitest |

### Overview
The docs change to match the bots code, and the code does not change. Literal fixes go through `apply-fixes.cjs`, and each judgment finding goes to a Vibe brief scoped to one file that checks the claim against the cited code first. The alignment test suites, the bots vitest suite against a HEAD baseline and an alignment rerun prove the result.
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
- [ ] Every `node --test` suite under the alignment assets prints `fail 0`, and the bots vitest suite fails no test that passed at HEAD
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Scripted plus delegated edits.

### Key Components
- **`apply-fixes.cjs`**: applies the exact-text fixes the run recorded.
- **Vibe briefs**: one print-mode DeepSeek Flash run per doc file, each limited to its file.

### Data Flow
The run's `findings.json` feeds both paths. Each changed file is then diffed against its brief, and the rerun reads the edited docs again.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup scaffolds this packet and dry-runs `apply-fixes.cjs`. Implementation applies the literal fixes, runs the Vibe briefs and makes the three tooling fixes. Verification runs the test suites against the baseline and reruns the alignment. The ordered work is in `tasks.md`.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | `prune-runs.cjs` read-only tree removal, and every alignment asset suite | `node --test` |
| Integration | Bots doc-guard tests that read the edited docs | vitest |
| Manual | Rerun `/local-alignment system-skilled-bots` and compare the open count | alignment run |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Vibe 3.2.4 with the shared keychain sign-in | External | Green | Judgment briefs cannot run |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: a doc edit states something the code contradicts, or a doc-guard test that passed at HEAD now fails.
- **Procedure**: `git checkout -- <file>` for that doc. The gitignored tooling files are restored by reversing their one-line edits.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | The alignment run's findings | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | Close |
<!-- /ANCHOR:phase-deps -->

---
