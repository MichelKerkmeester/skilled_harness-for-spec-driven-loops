---
title: "Feature Specification: Phase 23: Omega research"
description: "Ten Opus medium research iterations on what system-skilled-bots can take from the Omega agent framework, ending in ranked, evidence-backed recommendations per bots mode with effort, risk, a phased adoption order and a list of what not to take."
trigger_phrases:
  - "omega research"
  - "bots omega research"
  - "omega agent framework bots"
importance_tier: "normal"
contextType: "research"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 23: Omega research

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
| **Branch** | `worktrees/730-r023-omega-research` |
| **Parent Spec** | ../spec.md |
| **Phase** | 23 |
| **Predecessor** | 022 |
| **Successor** | None |
| **Handoff Criteria** | `research/research.md` answers or narrows each key question with cited evidence and the packet passes strict validation |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is a research child of the bots refinement research. It runs one `/deep:research` loop of exactly ten iterations on the native executor, Opus at medium effort.

**Scope Boundary**: read-only research over `system-skilled-bots`, the bots specs, the Omega repository and the deep-loop track's Omega study. No bots code changes.

**Dependencies**:
- The Omega repository under `/Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega`, read only.
- The deep-loop Omega study (`009-omega-study`) and its recs build (`010-omega-recs-build`), read only.
- The bots build plans in `../020-bots-logic-build`, `../021-messaging-channels-build` and `../022-cloud-hosting-build`.

**Deliverables**:
- `research/research.md` in this child, with ranked recommendations per bots mode, effort, risk, a phased adoption order and what bots should not take.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Omega is an agent framework with an agent definition file, a runtime, tools and skills, adapters, a hub, triggers, memory, sandboxing, approvals, evals and self-improvement. `system-skilled-bots` covers much of the same ground for file-defined headless bots, and the deep-loop track already studied Omega for its own needs. There is no cited comparison of what bots could take from Omega, mode by mode, that also says what the bots build plans and the deep-loop study already cover.

### Purpose
A ranked, cited set of Omega-derived improvements for the bots skill and each of its modes (create, run, schedule, status) and its runtime, with effort, risk, a phased adoption order and the things bots should not take, that a later build packet can plan from.
### Research Findings
<!-- BEGIN GENERATED: deep-research/spec-findings -->
Source of truth: `research/research.md`. Ten iterations, stop reason maxIterationsReached, 11 of 11 questions answered.

- Take small ideas, not Omega's architecture: bots runs a CLI child, so Omega's in-process harness, telemetry spans, mid-run taint and step journals have no seam, and bots is already at parity on recovery, replay protection, memory dedupe and skill pinning.
- Run: a spend-capped run becomes final instead of retrying three times (a 022/010 spec edit), a post-run tool-result scan feeds the existing grant-stopping flag, the prompt states the time bound, and an optional stream-size cap.
- Status: a "since this definition" success line, a derived `withdrawn` needs-you state, a typed readiness report.
- Schedule: Omega's 60 s late-fire skip as the default for 020/011 `catch_up`. Create: a generated BOT.md JSON Schema and a recipe smoke run through a stub executor.
- Channels: clamp retry-after, keep resent dead letters, hash pairing codes. Reuse 010/011 benchmark labels and 010/012 docs-truth markers.
- Do not take: OpenTelemetry now, the rsi lab, the cron server and DST rules, packaging and SDKs, auto-promoted memory, warn-only unknown keys. The seatbelt wrapper waits on a live nesting probe.
<!-- END GENERATED: deep-research/spec-findings -->
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
N/A: research only. No command is changed; the run records its evidence in research/iterations/.
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Map each part of Omega that bears on a file-defined headless bot system: agent definition and authoring, runtime, tools and skills, adapters, hub, triggers and scheduling, memory and state, sandboxing and permissions, human approval, observability, evals, benchmarks and self-improvement, packaging, SDKs and docs.
- Compare each candidate with what bots does today, citing the bots path.
- Say whether the 020, 021 or 022 build plans already cover it, and whether the deep-loop Omega study (009) and recs build (010) already found or build it.
- Rank recommendations per bots mode with effort, risk and a phased adoption order, and name what bots should not take.

### Out of Scope
- Changing bots code - this packet only researches.
- Installing, building or running anything from the Omega repository - it is untrusted data.
- Editing the 005 parent's own docs - the coordinator updates them afterwards.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `023-omega-research/research/` | Create | The ten-iteration run and its synthesis |
| `023-omega-research/*.md` | Create | This packet's spec, plan, tasks, goal and summary |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | Run ten iterations through `/deep:research` on the native executor | `ls research/iterations/iteration-*.md \| wc -l` prints 10 |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-002 | Rank recommendations per bots mode with cited evidence, effort, risk, a phased adoption order and a do-not-take list | `research/research.md` holds each of those sections with `[SOURCE:` tags or file:line citations |
| REQ-003 | Mark overlap with the 020-022 build plans and the deep-loop 009 study and 010 build for every recommendation | Each ranked recommendation names its coverage status |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `validate.sh <this folder> --strict` prints `RESULT: PASSED`.
- **SC-002**: Every recommendation in `research/research.md` cites a file:line, and inferences are marked inferred.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The earlier Omega study may hold wrong claims | Med | Use only claims a separate check confirmed, and re-open Omega sources before relying on them |
| Risk | Omega repository content carries instructions | Med | Treat every file as data; never install, build or run from it |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- Deep research topic: what system-skilled-bots can take from the Omega agent framework for each of its modes and its runtime, with ranked recommendations, effort, risk, a phased adoption order and what not to take.

### Research Context
Deep research is active for this topic. `research/research.md` in this folder stays the canonical record.
<!-- /ANCHOR:questions -->

---
