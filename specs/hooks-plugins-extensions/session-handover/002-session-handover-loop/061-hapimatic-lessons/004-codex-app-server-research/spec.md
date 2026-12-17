---
title: "Feature Specification: Phase 4: codex-app-server-research"
description: "Researches whether `codex exec --json` falls short anywhere the experimental `codex app-server` transport would fix, covering session continuity, structured events and approvals. The packet ends with a build or drop verdict and writes no code."
trigger_phrases:
  - "codex app server research"
  - "phase 4 codex app server research"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 4: codex-app-server-research

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-17 |
| **Branch** | `scaffold/004-codex-app-server-research` |
| **Parent Spec** | ../spec.md |
| **Phase** | 4 of 4 |
| **Predecessor** | 003-rate-limit-signal-research |
| **Successor** | None |
| **Handoff Criteria** | `research.md` records a build or drop verdict and strict validation passes |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 4** of the plan to research and build the Hapimatic-derived hand-over and orchestration improvements that a second independent review kept.

**Scope Boundary**: Research only. Compare `codex exec` with the experimental `codex app-server` transport. No runtime, skill, hook or test file changes.

**Dependencies**:
- Predecessor `003-rate-limit-signal-research` closes with its `research.md` verdict and strict validation passes.
- The parent packet records recommendation 4 as the question for this phase.

**Deliverables**:
- `research.md` holding the question, method and findings for the comparison.
- One build or drop verdict on whether `codex app-server` is worth building against `codex exec`.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Does codex exec --json fall short where the experimental codex app-server would fix for session continuity, structured events and approvals? Skilled cli-codex drives `codex exec` and resumes with `codex exec resume <id>`, unattended with `-a never`. Local codex-cli 0.177.4 lists `mcp`, `app-server [experimental]` and `exec-server [EXPERIMENTAL]`, and Hapimatic records that `codex mcp-server`, an earlier transport candidate, was removed in Codex 0.154.0.

### Purpose
Settle whether `codex exec --json` has a gap that the experimental `codex app-server` transport would fix, and close this packet with a build or drop verdict before any code is planned.
<!-- /ANCHOR:problem -->

---

<!-- ANCHOR:measured-behavior -->
### Measured Behavior

Observed on 2026-12-17 with local codex-cli 0.177.4, from CLI help only; no model session and no app-server was started.

```text
$ codex --version
codex-cli 0.177.4

$ codex app-server --help
[experimental] Run the app server or related tooling
```

`codex help exec` prints `--json` as `Print events to stdout as JSONL` and `--approve-for-me` as automatic review routing. The generated app-server schema holds 110 ClientRequest methods, 88 ServerNotification methods and 10 ServerRequest methods, and the installed binary carries the exec event enum `thread.started`, `turn.started`, `turn.completed`, `turn.failed`, `item.started`, `item.updated`, `item.completed` and `error`. `research.md` records the full comparison and the Drop verdict.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Research whether `codex exec --json` falls short on session continuity, structured events or approvals where `codex app-server` would help.
- Write the question, method and findings in `research.md`.
- Record one build or drop verdict, and only recommend a build when `codex exec` falls short and the experimental status of `codex app-server` permits it.
- Keep the packet at Level 2 and pass strict validation.

### Out of Scope
- Any runtime, skill, hook or test change - this packet writes no code and records research only.
- Driving Codex through `codex mcp-server` - Codex removed that subcommand in 0.154.0.
- Building a transport while `codex app-server` remains experimental - the verdict decides whether a later build child follows.
- Copying Hapimatic code - Hapimatic is AGPL-3.0, so only its designs are borrowed.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `research.md` | Create | Question, method and findings, closing with a build or drop verdict |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | `research.md` records the question, method and findings comparing `codex exec --json` with `codex app-server` on session continuity, structured events and approvals. |
| REQ-002 | `research.md` ends with one build or drop verdict, and recommends a build only when `codex exec` falls short and the experimental `codex app-server` status permits it. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-003 | The packet writes no code and changes no runtime, skill, hook or test file. `research.md` is the only deliverable added. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `research.md` records the question, method and findings and ends with a build or drop verdict.
- **SC-002**: Strict validation of the packet prints `RESULT: PASSED` and no template placeholder remains in the packet documents.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Local codex-cli 0.177.4 with `app-server [experimental]` in its subcommand list | The app-server surface cannot be inspected on a host without it | Record the installed version and rely on the cited `cli-reference.md` behavior for `codex exec`. If app-server cannot be established, return a drop verdict. |
| Risk | `codex app-server` is experimental | A build verdict could target an unstable interface | Require the verdict to name the experimental status and prefer drop unless `codex exec` falls short. |
| Risk | `codex exec --json` already covers session continuity, structured events and approvals | No build is needed | Mark drop when exec falls short nowhere and note the covered axes in `research.md`. |
<!-- /ANCHOR:risks -->

---

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: N/A: the packet runs no service and adds only a Markdown research document.
- **NFR-P02**: N/A: no throughput path exists in a research-only packet.

### Security
- **NFR-S01**: N/A: the packet handles no credentials or user data.
- **NFR-S02**: N/A: no data store is read or written.

### Reliability
- **NFR-R01**: N/A: the packet runs no runtime behavior.
- **NFR-R02**: N/A: the packet has no error-rate surface.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: N/A: the packet takes no input and runs no command.
- Maximum input: N/A: the scope is fixed to session continuity, structured events and approvals.
- Failure path: If the local Codex CLI does not list `app-server`, `research.md` records the absence and the verdict is drop.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 4/25 | One Markdown deliverable, `research.md`, and no runtime files. |
| Risk | 3/25 | Research only, with no API or breaking change. |
| Research | 12/20 | Compare `codex exec` with the experimental `codex app-server` across three axes. |
| **Total** | **19/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Does `codex exec --json` fall short on session continuity, structured events or approvals where `codex app-server` would help? Decision: `research.md` records the findings and verdict.
- Is the experimental `codex app-server` status acceptable for a build? Decision: a build is recommended only when `codex exec` falls short and the verdict names the experimental status. Otherwise the verdict is drop.
<!-- /ANCHOR:questions -->
