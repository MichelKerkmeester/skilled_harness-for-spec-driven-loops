---
title: "Implementation Plan: Phase 4: codex-app-server-research"
description: "Research plan for whether `codex exec --json` falls short anywhere the experimental `codex app-server` transport would fix, covering session continuity, structured events and approvals. It writes one research document and no code."
trigger_phrases:
  - "codex app server research plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 4: codex-app-server-research

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Markdown research document, Codex CLI 0.177.4 |
| **Framework** | None (Skilled spec-folder research packet) |
| **Storage** | None |
| **Testing** | `validate.sh --strict` and document review of `research.md` |

### Overview
This plan produces one research document, `research.md`, comparing `codex exec --json` with the experimental `codex app-server` transport on session continuity, structured events and approvals. It records findings and ends with a build or drop verdict. No code changes, and strict validation proves the packet is complete.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] Problem statement clear and scope documented
- [ ] Success criteria measurable
- [ ] Dependencies identified

### Definition of Done
- [ ] All acceptance criteria met
- [ ] Strict validation of this packet prints `RESULT: PASSED` and `research.md` ends with a build or drop verdict
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Single research document.

### Key Components
- **`research.md`**: owns the question, method, findings and the build or drop verdict for this packet.
- **`.skilled/skills/system-cli-orchestration/cli-codex/references/cli-reference.md`**: read-only reference for the documented `codex exec` session resume and JSON output behavior.

### Data Flow
The parent packet records recommendation 4 and supplies the question. The cited `cli-reference.md` and the local `codex-cli` subcommand list supply the `codex exec` and `codex app-server` surface. The comparison goes into `research.md` and ends in one build or drop verdict.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. Setup confirms the question and the cited Codex CLI reference. Implementation records the findings in `research.md` and adds the verdict. Verification runs strict validation and checks the verdict.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Document review | Question, method, findings and verdict in `research.md` | Read |
| Validation | Packet structure, placeholders and acceptance criteria | `validate.sh --strict` |
| Unit and integration | Not applicable: no code or runtime change | None |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Local codex-cli 0.177.4 | External | Green | If blocked, cite the parent facts and `cli-reference.md` behavior and return drop when the app-server surface cannot be established |
| 003-rate-limit-signal-research | Internal | Yellow | Parent phase rules require its `research.md` verdict and strict validation before this phase starts |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: The research cannot reach a build or drop verdict, or strict validation fails.
- **Procedure**: Remove `research.md` and revert the packet documents to their scaffold state. No runtime or skill file is affected.
<!-- /ANCHOR:rollback -->

---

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
| Verification | Implementation | Packet handoff to the parent phase map |
<!-- /ANCHOR:phase-deps -->
