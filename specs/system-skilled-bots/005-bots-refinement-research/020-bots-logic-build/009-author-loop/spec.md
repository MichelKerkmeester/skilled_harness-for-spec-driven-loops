---
title: "Feature Specification: Phase 9: author-loop"
description: "The checker takes only a checkout root and stops at the first defect, the create mode has no Bash, and recipe instantiation prints WROTE without checking the file, so authoring a bot costs one round and one mode switch per defect. This phase collects every refusal per file, scopes the checker to one bot with JSON output, and has recipe instantiation run that check."
trigger_phrases:
  - "author loop"
  - "phase 9 author loop"
  - "bot checker every refusal"
  - "bot-check json scoped"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 9: author-loop

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-12 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | ../spec.md |
| **Phase** | 9 of 14 |
| **Predecessor** | 008-skill-pin-references |
| **Successor** | 010-cli-contracts-and-status-reads |
| **Handoff Criteria** | bot-check --bot <id> --json prints one document listing every refusal of that bot |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 9** of the bots logic build, which lands the ranked fixes of the skilled integration research. It carries research rank 14, in build wave 3; effort M, risk low.

**Scope Boundary**: The definition parser's error collection, bot-check.cjs flags, /doctor:bots flags, recipe-instantiate.cjs and the absent-runtime message. The refusals themselves came from 003.

**Dependencies**:
- Wave 3: builds after the wave 2 merges; needs 003's refusals (ranks 5 and 7) to report.

**Deliverables**:
- A parser mode that collects every refusal in a definition, not the first
- `--bot <id>` and `--json` on `bot-check.cjs` and `/doctor:bots`
- Recipe instantiation runs the scoped check on the file it wrote and prints its result
- An absent runtime block named `runtime-undeclared`, and near-key hints for top-level keys
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
`bot-check.cjs` prints `usage: node bot-check.cjs <checkout-root> [--strict]` and accepts nothing else. The parser returns at its first defect, so the author sees one refusal per round. The create mode allows `[Read, Write, Edit, Grep, Glob]` and no Bash, so each round costs a mode switch. `recipe-instantiate.cjs` prints `WROTE: <path>` (line 414) without checking that file. An omitted runtime block becomes `native`, which posture refuses as `executor-kind-native`, a value the author never wrote.

### Purpose
An author sees every defect of one bot in one run, in a form a script can read.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ node .skilled/skills/system-skilled-bots/scripts/bot-check.cjs --help
FAIL: usage: node bot-check.cjs <checkout-root> [--strict] (unknown option --help)
$ rg -n '^allowed-tools|^tools' .skilled/skills/system-skilled-bots/skilled-bot-creation/SKILL.md
4:allowed-tools: [Read, Write, Edit, Grep, Glob]
$ rg -n 'WROTE' .skilled/skills/system-skilled-bots/scripts/recipe-instantiate.cjs
18:// Output: `WROTE: <path>` and one `COMMAND: <command>` line per operator
414:  console.log(`WROTE: ${target}`);
```

Measured on `5bd376a5991`, 2026-12-12, from the checkout root. The usage line and the allowed tools are the whole author loop today.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add a collecting parse that returns every refusal in a definition with its key, keeping the first-refusal API for the runtime.
- Add `--bot <id>` and `--json` to `bot-check.cjs`, and pass both through `/doctor:bots`.
- Run the scoped check from recipe-instantiate.cjs after it writes, and print its result under WROTE.
- Name an absent runtime block `runtime-undeclared` instead of `executor-kind-native`, as a posture finding: a parse refusal would make the bot unreadable to status, the bot list and first-run setup.
- Suggest a near key for any unknown top-level key, reusing 003's did-you-mean helper.

### Out of Scope
- Giving the create mode Bash - not asked for by the research; the scoped check in recipe instantiation covers the loop
- New refusals - 003 owns the refusals this phase reports

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `$L/definition.ts` | Modify | The collecting parse; runtime-undeclared; near-key hints |
| `$K/scripts/bot-check.cjs` | Modify | --bot and --json |
| `$K/scripts/recipe-instantiate.cjs` | Modify | Run the scoped check after writing |
| `.skilled/commands/doctor/bots.md` and its runtime mirrors | Modify | Pass --bot and --json |
| `$R/tests/definition.vitest.ts`, `$R/tests/bot-check.vitest.ts`, `$R/tests/recipe-gate.vitest.ts` | Modify | Collecting, scoped and JSON cases |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | A definition with three defects reports all three in one checker run. | `npx vitest run --no-coverage tests/bot-check.vitest.ts -t 'every refusal'` prints 0 failed |
| REQ-002 | `bot-check.cjs <root> --bot <id> --json` prints one JSON document for that bot only and exits 1 when it has a refusal. | `npx vitest run --no-coverage tests/bot-check.vitest.ts -t 'json'` prints 0 failed |
| REQ-003 | Recipe instantiation prints the scoped check result for the file it wrote, and exits nonzero when that check fails. | `npx vitest run --no-coverage tests/recipe-gate.vitest.ts -t 'instantiate'` prints 0 failed |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-004 | A definition with no runtime block, when it is checked or run, is refused by the posture check as `runtime-undeclared`. The parse still reads it, so status, the bot list and first-run setup can show the bot. | `npx vitest run --no-coverage tests/definition.vitest.ts -t 'runtime-undeclared'` prints 0 failed |
| REQ-005 | `/doctor:bots` documents and passes --bot and --json. | `npx vitest run --no-coverage tests/command-assets.vitest.ts` prints 0 failed |

The build checks these against `acceptance-criteria.md`, which the loop treats as this phase's evidence bar.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `node $K/scripts/bot-check.cjs <fixture-root> --bot three-defects --json` prints one document holding three refusals.
- **SC-002**: `npx vitest run --no-coverage` in `$R` prints 0 failed.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | 003's refusals and did-you-mean helper | Nothing new to collect | Build after the wave 2 merges, which follow 003. |
| Risk | The collecting parse drifts from the runtime's first-refusal parse | Med | Both run from one table of checks; a test asserts the first collected refusal equals the runtime's. |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- None blocking.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
- **Source research**: `../../016-skilled-integration-research/research/research.md`, section 11, rank 14
