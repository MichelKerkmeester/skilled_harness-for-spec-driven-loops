---
title: "Feature Specification: Load bots code without the settings of the target repository, and keep the reason of a refused start in the run record"
description: "Scripts that load tsx inside another repository read its tsconfig and could run its code. A refused start lost its reason. A kill by pattern closed every terminal of an operator."
trigger_phrases:
  - "tsconfig load hole"
  - "load bots code without the settings"
importance_tier: "normal"
contextType: "general"
---
# Feature Specification: Load bots code without the settings of the target repository, and keep the reason of a refused start in the run record

<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P0 |
| **Status** | Complete |
| **Created** | 2026-12-22 |
| **Branch** | `worktrees/798-bots-tsconfig-hole-fix` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
tsx reads `tsconfig.json` from the current folder. A `paths` entry in a foreign repository could map a package to a planted file that then ran with the rights of the user. A run refused with `executor-command-invalid` kept no reason in its record. On 2026-12-22 at 22:30 an agent ran `pkill` with an option behind the pattern and closed every terminal of the operator.

### Purpose
Skilled tools load only their own settings, a refused run says why and no agent runtime accepts a kill by pattern.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
The study of the hole ran each entry point in a folder with a planted `tsconfig.json`. Its report is the source for the state before the repair.

```text
Planted `paths` in `tsconfig.json`: runs
`baseUrl` alone: runs
`tsconfig.json` in a parent folder: runs
`jsconfig.json`: does not run
`package.json` with `imports`: does not run
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Name the tsconfig of its own runtime before every tsx load in the bots, deep-loop and spec-kit entry points.
- Keep the cleaned builder text, at most 1,000 characters, on a run refused with `executor-command-invalid`.
- Refuse a kill by pattern or shared name in the Claude, Codex, OpenCode, Pi and Vibe preflights.

### Out of Scope
- `npx tsx` typed by a person from the documents - the current folder decides there.
- `ts-node` in `sk-design-md-generator` - not studied.
- A detail on `executor-unavailable` - not asked for.
- A kill inside a script file - the rule reads command text only.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/bin/bots.cjs`, `system-skilled-bots/scripts/bot-check.cjs` | Modify | Pass the bots tsconfig to `register()` |
| `system-deep-loop/runtime/scripts/*.cjs` | Modify | Load tsx through the helper in `runtime-bootstrap.cjs` |
| `system-deep-loop/runtime/scripts/tsx-loader.mjs` | Create | `--import` target that names the tsconfig |
| `system-spec-kit/runtime/cli/spec`, `lib`, `templates` | Modify | Set `TSX_TSCONFIG_PATH` for the child only |
| `system-skilled-bots/runtime/lib/runner.ts` | Modify | Keep the cleaned reason of a refused start |
| `.skilled/hooks/cli-dispatch/lib/process-kill-pattern.mjs` | Create | The kill rule |
| `.skilled/hooks/cli-dispatch/lib/dispatch-rule-checks.mjs`, `pi/dispatch-preflight-lint.ts`, `README.md` | Modify | Wire and describe the rule |
| `runner.vitest.ts`, `runtime-bootstrap.test.cjs`, `dispatch-preflight-lint.test.ts` | Modify | Cover the changes |
| Two `tsx-own-tsconfig.vitest.ts`, `process-kill-pattern.test.mjs` | Create | Cover the changes |

Paths without a leading dot are below `.skilled/skills/`.
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | A planted `tsconfig.json` in the current folder decides no import of the bots, deep-loop or spec-kit entry points |
| REQ-002 | A started executor still reads the tsconfig of its own project |
| REQ-003 | All five runtime preflights refuse a kill by pattern or shared name and pass a kill by pid |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-004 | A run refused with `executor-command-invalid` keeps one cleaned line of at most 1,000 characters with no known secret |
| REQ-005 | The whole test gate passes before the commit, the merge and the push |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The two `tsx-own-tsconfig.vitest.ts` files and `runtime-bootstrap.test.cjs` pass and leave no marker file.
- **SC-002**: `process-kill-pattern.test.mjs` passes and a refused run names its refused model in the record.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The tsconfig of each runtime | A missing file would break the load | It ships beside the runtime it serves |
| Risk | The kill rule refuses a safe command | Med | The test lists allowed forms and the refusal names the safe way |
| Risk | The builder text holds part of a provider key | High | The parser quote is dropped and known secrets are redacted |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: The kill rule reads a long quoted script and deep nesting in under 1 second of processor time.

### Security
- **NFR-S01**: No known secret reaches the run record through the new detail.

### Reliability
- **NFR-R01**: A kill check that throws lets the command pass, like the other dispatch rules.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a builder that gives no text leaves the record without a detail field.
- Maximum input: a builder text of several thousand characters is cut to 1,000.
- Failure path: a refused kill is denied with the reason and the advice to store the pid.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 18/25 | Three skills and one hook folder |
| Risk | 18/25 | Code execution and a guard on every shell command |
| Research | 8/20 | One study of the tsx entry points |
| **Total** | **44/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None.
<!-- /ANCHOR:questions -->
