---
title: "Feature Specification: Phase 3: rate-limit-signal-research"
description: "Determines whether any of the five runtimes exposes a machine-readable rate-limit signal a hook or wrapper can read, and whether a defer-the-hop grace is worth building given the old session is equally rate-limited."
trigger_phrases:
  - "rate limit signal research"
  - "phase 3 rate limit signal research"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 3: rate-limit-signal-research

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
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 3 of 4 |
| **Predecessor** | 002-decide-arm-truth-table |
| **Successor** | 004-codex-app-server-research |
| **Handoff Criteria** | `research.md` holds a per-runtime table and a build or drop verdict, and strict validation passes |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 3** of the Plan, research and build the Hapimatic-derived hand-over and orchestration improvements a second review kept specification.

**Scope Boundary**: Research only. The packet produces `research.md` and writes no code; its verdict decides whether a grace child follows.

**Dependencies**:
- The five runtimes in scope (claude, codex, opencode, pi, vibe) can be inspected for a machine-readable rate-limit signal.
- Hapimatic's rate-limit grace is a design reference only (`server/src/contextReset/policy.ts:33-37`, `173-178`); Hapimatic is AGPL, so no code is copied.

**Deliverables**:
- `research.md` with the question, the method, a per-runtime table and a build or drop verdict.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
It is unknown whether any of the five runtimes (claude, codex, opencode, pi, vibe) exposes a machine-readable rate-limit signal a hook or wrapper can read. It is also unknown whether a "defer the hop while rate-limited" grace is worth building, given the old session is equally rate-limited; Hapimatic's grace exists because its reset message starts a turn (`server/src/contextReset/policy.ts:33-37`, `173-178`).

### Purpose
Answer both questions in a per-runtime table and a build or drop verdict in `research.md`, with no code.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
Observed on 2026-12-17 from each runtime's `--version`, `--help` and installed package files, with no model session:

```text
$ claude --version
2.1.351 (Claude Code)
$ codex --version
codex-cli 0.177.4
$ pi --version
1.10.0
$ vibe --version
vibe 3.2.4
```

The opencode package.json reports version 2.5.1. All five expose a machine-readable rate-limit signal on some surface (see `research.md`); the strongest hook-level signals are Pi's `after_provider_response` extension event and OpenCode's `session.error`/`message.updated` plugin event. `research.md` records the per-runtime table and the Drop verdict, and no code was changed.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Determine whether each of claude, codex, opencode, pi and vibe exposes a machine-readable rate-limit signal a hook or wrapper can read.
- Decide whether a defer-the-hop grace is worth building, given the old session is equally rate-limited.
- Record the question, method, per-runtime table and build or drop verdict in `research.md`.

### Out of Scope
- Any code change to session-handover or a runtime - the packet is research only.
- Implementing a rate-limit grace - a build decision waits for the verdict.
- The other Hapimatic lessons (001, 002 and 004) - separate child packets.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `research.md` | Create | Question, method, per-runtime table and drop verdict |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | `research.md` records the question, the method and a per-runtime table covering claude, codex, opencode, pi and vibe. |
| REQ-002 | The packet writes no code; `research.md` is its only new deliverable. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-003 | The verdict is build or drop and weighs whether a defer-the-hop grace is worth building, given the old session is equally rate-limited. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `research.md` carries the question, the method, a per-runtime table with one row for each of claude, codex, opencode, pi and vibe, and a build or drop verdict.
- **SC-002**: No code file is created or modified, and strict validation of the packet prints `RESULT: PASSED`.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The five runtimes (claude, codex, opencode, pi, vibe) can be inspected for a machine-readable rate-limit signal | A runtime cannot be inspected | Record UNKNOWN for that runtime in `research.md` and state what would resolve it |
| Risk | No runtime exposes a machine-readable rate-limit signal a hook or wrapper can read | Med | The verdict is drop when no runtime exposes a readable signal |
| Risk | The old session is equally rate-limited, so deferring the hop may not escape the limit | Med | The verdict weighs that Hapimatic's grace exists because its reset message starts a turn, not because a deferral escapes the limit |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: N/A - the packet ships no runtime code or service.
- **NFR-P02**: N/A - no throughput surface applies to a research document.

### Security
- **NFR-S01**: N/A - the packet adds no authentication requirement.
- **NFR-S02**: N/A - `research.md` records no credentials or secrets.

### Reliability
- **NFR-R01**: N/A - no service uptime surface applies.
- **NFR-R02**: N/A - no error-rate surface applies.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a runtime exposes no readable signal; its table row records that outcome rather than staying blank.
- Maximum input: the table has one row for each of the five runtimes (claude, codex, opencode, pi and vibe).
- Failure path: a runtime cannot be inspected; its row records UNKNOWN and what would resolve it, and the packet writes no code.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 8/25 | One research document; no code or runtime changes. |
| Risk | 6/25 | Research only; the verdict may be drop and no runtime change follows. |
| Research | 16/20 | Five runtime interfaces to inspect for a machine-readable signal. |
| **Total** | **30/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Does any of the five runtimes (claude, codex, opencode, pi, vibe) expose a machine-readable rate-limit signal a hook or wrapper can read?
- If yes, is a defer-the-hop grace worth building, given the old session is equally rate-limited?
<!-- /ANCHOR:questions -->

---
