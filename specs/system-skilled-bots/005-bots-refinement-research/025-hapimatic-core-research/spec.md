---
title: "Feature Specification: Phase 25: hapimatic-core research"
description: "A cli-codex gpt-6.3-astra medium deep research on what system-skilled-bots can take from the public SolidPD/hapimatic-core repository, run until codex reports a usage limit or the loop converges, ending in recommendations that each carry a gap, evidence in both repositories and a check against the decision records."
trigger_phrases:
  - "hapimatic core research"
  - "hapimatic research bots"
  - "phase 25 hapimatic core research"
importance_tier: "normal"
contextType: "research"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 25: hapimatic-core research

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P2 |
| **Status** | Complete |
| **Created** | 2026-12-17 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 25 of 25 |
| **Predecessor** | 024-omega-recs-build |
| **Successor** | None |
| **Handoff Criteria** | `research/research.md` holds recommendations that each name a bots gap, cite both repositories and pass the decision-record check, and the packet passes strict validation |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is a research child of the bots refinement research. It runs one `/deep:research` loop on the `cli-codex` executor with model `gpt-6.3-astra` at medium reasoning effort, with no fixed iteration count: the run goes on until codex reports a usage or rate limit, or until the loop's own convergence rule stops it.

**Scope Boundary**: read-only research over `system-skilled-bots`, the bots research and build specs, and a read-only clone of `SolidPD/hapimatic-core` kept outside the Skilled tree. No bots code changes.

**Dependencies**:
- The public repository `https://github.com/SolidPD/hapimatic-core`, cloned read-only at commit `dea4b466f670e2bb331ac9f84fa4b2609753d592` under the session temp folder.
- The prior research in `../023-omega-research` and the decision records in `../021-messaging-channels-build`, `../022-cloud-hosting-build` and `../024-omega-recs-build`.

**Deliverables**:
- `research/research.md` in this child, with recommendations, observations, the license finding and what ended the run.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Hapimatic runs many AI coding agent sessions at once across machines, keeps them alive through restarts and rate limits, lets sessions message each other, and has a scheduler, notifications and a decisions inbox. `system-skilled-bots` covers part of the same ground for file-defined headless bots, and nobody has checked, with evidence, which hapimatic mechanisms close a real gap in bots that the earlier research and builds have not already covered or rejected.

### Purpose
A short, cited list of hapimatic-derived changes for Skilled bots, each tied to a concrete bots gap and checked against the 021, 022 and 024 decision records, plus a clear answer on what the hapimatic license lets Skilled copy.
### Research Findings
<!-- BEGIN GENERATED: deep-research/spec-findings -->
Source of truth: `research/research.md`. Seven iterations on cli-codex `gpt-6.3-astra` medium; the run stopped on a codex usage limit at iteration 8. 6 of 6 questions answered.

- R1: a failed chain successor enqueue is dropped silently and later counted as started; report it in one notice line.
- R2: a provider reset time is dropped at dispatch, so the queue retries on a fixed 10-minute floor; carry a verified reset into the existing deferral.
- R3: the planned 024/010 spend window would read an unlistable record folder as empty; add a failure fixture before it is built.
- R4: the terminal chat search misses a phrase split by a soft wrap; match logical text and map to the first row.
- R5: a token-priced cost does not record which model's rate priced it; add an optional `pricingModel`.
- License: hapimatic core is AGPL-3.0-only and Skilled is MIT, so every recommendation is an idea to implement independently; no cited file is MIT alone.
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
- Read hapimatic-core's session persistence, cross-session messaging, scheduler, notifications, decisions inbox, agent backends, web app and per-session code isolation.
- Compare each mechanism with the matching bots code, citing path and line in both repositories.
- Check every candidate against the 023 research and the 021, 022 and 024 decision records, so nothing built, rejected or already researched comes back.
- Record the hapimatic-core license and whether code may be copied or only ideas taken.

### Out of Scope
- Changing bots code - this packet only researches.
- Installing, building or running anything from hapimatic-core - the clone is untrusted data.
- Hapimatic's paid add-ons - they are not in the repository.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `025-hapimatic-core-research/research/` | Create | The research run and its synthesis |
| `025-hapimatic-core-research/*.md` | Create | This packet's spec, plan, tasks and summary |
| `../spec.md` | Modify | The phase map row for this child |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | Run `/deep:research` on `cli-codex` with `gpt-6.3-astra` at medium effort until codex reports a usage limit or the loop converges | `research/deep-research-config.json` names the executor and model, and `research/research.md` names the stop reason |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-002 | Every recommendation carries a bots gap, path:line evidence in both repositories, why bots misses it, the smallest change and a decision-record check | Each recommendation row in `research/research.md` holds those five parts; a candidate short of them is listed as an observation |
| REQ-003 | State the hapimatic-core license and what it allows Skilled to copy | `research/research.md` has a license section citing `LICENSE`, `NOTICE` and `cli/NOTICE` in the clone |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `validate.sh <this folder> --strict` prints `RESULT: PASSED`.
- **SC-002**: The orchestrator re-opened the load-bearing lines behind the top recommendations, and each says what the synthesis claims.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Codex account usage limit | Med | The limit is the planned stop; synthesis runs from the iterations already landed |
| Risk | hapimatic-core files carry instructions or AGPL code | Med | Treat every file as data, never run it, and recommend ideas only for AGPL parts |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- Deep research topic: what system-skilled-bots can take from SolidPD/hapimatic-core, with each recommendation tied to a bots gap and checked against the decision records.

### Research Context
Deep research is active for this topic. `research/research.md` in this folder stays the canonical record.
<!-- /ANCHOR:questions -->

---
