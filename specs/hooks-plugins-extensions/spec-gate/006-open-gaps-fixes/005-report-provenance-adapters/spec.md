---
title: "Feature Specification: Phase 5: report-provenance-adapters"
description: "The shared gate core hard-codes Claude's task-notification wrapper name, so a renamed or second report wrapper reaches every gate decision. The adapter that knows its runtime's report wrappers should name them, and the core should strip only what it is told."
trigger_phrases:
  - "report provenance adapters"
  - "phase 5 report provenance adapters"
  - "task-notification wrapper in core"
  - "agent report wrapper renamed"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 5: report-provenance-adapters

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P2 |
| **Status** | In Progress |
| **Created** | 2026-12-13 |
| **Branch** | `worktrees/748-spec-gate-open-gaps-fixes` |
| **Parent Spec** | ../spec.md |
| **Phase** | 5 of 7 |
| **Predecessor** | 004-detection-attempt-flag |
| **Successor** | 006-windows-path-containment |
| **Handoff Criteria** | `validate.sh --strict` passes on this child, and `spec-gate-core.test.mjs` and `spec-gate-claude.test.mjs` exit 0 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 5** of the Fix the open spec-gate gaps from the 005 research ranking specification. It fixes gap 6, ranked fifth in research section 11.

**Scope Boundary**: `operatorTextOf` and its call in `classifyIntent`, `runClassifyGate`'s request, the Claude classify adapter, and their tests.

**Dependencies**:
- Research section 8 of `../../005-open-gaps-research/research/research.md`.

**Deliverables**:
- The core strips only the report wrappers a request names, and holds no wrapper name of its own.
- The Claude classify adapter names its known wrapper list and passes it.
- Tests for the old wrapper, a second wrapper, mixed operator text and the tag named in prose.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
`operatorTextOf` returns the prompt unchanged unless it contains the literal `<task-notification>`, then strips only that tag's blocks (`spec-gate-core.mjs:917-929`). `classifyIntent` runs every later decision on its output: open, answer, self-bind and the report-only early return. A wrapper under any other name reaches all four, and the knowledge of which wrappers are reports sits in the shared core rather than in the adapter for the runtime that sends them.

### Purpose
Each adapter names the report wrappers its runtime sends, the core strips exactly those, and adding a wrapper is a one-line change in that adapter.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n "task-notification" .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs
909:// Claude hands a background agent's or command's completion to the prompt
917:const AGENT_REPORT_BLOCK_REGEX = /(^|\n)<task-notification>[\s\S]*?(?:\n<\/task-notification>[ \t]*(?=\n|$)|$)/g;
928:  if (!prompt.includes('<task-notification>')) return prompt;
```
The wrapper name lives only in the shared core, and no adapter passes report provenance.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Change `operatorTextOf(text, reportWrappers)` to build its block pattern from the wrapper names it is given, with the same line-anchored rules, and return the text unchanged for an empty list.
- Add a `reportWrappers` field to the `classifyIntent` and `runClassifyGate` requests, defaulting to an empty list.
- Name the Claude wrapper list in the Claude classify adapter and pass it.
- Move the existing wrapper tests to pass the list explicitly, and add a second-wrapper test and a Claude adapter test.

### Out of Scope
- Guessing future wrapper names - no sample of a renamed wrapper exists, so an unknown wrapper stays a documented residual.
- Other runtimes - none is confirmed to deliver an agent report as a prompt, and DSH and Pi already select the last user turn.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs` | Modify | Parameterize the report strip and drop the wrapper name |
| `.skilled/skills/system-spec-kit/runtime/hooks/claude/spec-gate-classify.mjs` | Modify | Name and pass the Claude report wrappers |
| `.skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs` | Modify | Pass the list in the wrapper tests, add the second-wrapper test |
| `.skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-claude.test.mjs` | Modify | Report-only payload through the Claude adapter leaves state unchanged |
| `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/README.md` | Modify | Say the adapter names the wrappers |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | `rg -n "task-notification" spec-gate-core.mjs` prints nothing, and the Claude classify adapter passes a list holding `task-notification`. |
| REQ-002 | A report-only `<task-notification>` payload through the Claude adapter leaves the gate state unchanged, and the existing wrapper tests pass with the list passed explicitly. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-003 | With two wrapper names passed, a report-only prompt in the second wrapper leaves state unchanged, and mixed operator text still classifies. |
| REQ-004 | A prompt that names the tag in prose is not stripped, and the whole core and Claude suites pass. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The core holds no wrapper name, and the Claude adapter test proves the strip still happens for Claude.
- **SC-002**: `spec-gate-core.test.mjs` and `spec-gate-claude.test.mjs` report 0 failures.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Every classify adapter calls `runClassifyGate` | An adapter that forgets the list no longer strips reports | Only Claude sends this wrapper; the adapter test pins it |
| Risk | A wrapper name with regex metacharacters breaks the pattern | Low | Escape each name before building the pattern |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: One pattern built per call from a list of at most a few names.

### Security
- **NFR-S01**: N/A: the strip only removes text before classification.

### Reliability
- **NFR-R01**: An empty or invalid list returns the prompt unchanged.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: no list strips nothing.
- Maximum input: several blocks of several wrappers in one prompt are all dropped.
- Failure path: an unclosed block runs to the end of the text, as today.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 7/25 | Core function, one adapter, two test files, one README |
| Risk | 6/25 | Behavior is unchanged for Claude |
| Research | 3/20 | Done in packet 005 |
| **Total** | **16/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None blocking. A renamed Claude wrapper is added to the adapter's list when one is observed.
<!-- /ANCHOR:questions -->
