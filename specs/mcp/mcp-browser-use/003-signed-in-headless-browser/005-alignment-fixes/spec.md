---
title: "Feature Specification: Phase 5: alignment-fixes"
description: "The alignment check over the shipped headless browser change found script failure paths, an untested doctor row, missing router vocabulary and docs that never mentioned the new route. This phase fixes each finding in the Skilled scratch clone before the next push."
trigger_phrases:
  - "alignment fixes"
  - "phase 5 alignment fixes"
  - "headless browser alignment fixes"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 5: alignment-fixes

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | In Progress |
| **Created** | 2026-12-16 |
| **Branch** | `publish` (scratch clone of Skilled main) |
| **Parent Spec** | ../spec.md |
| **Phase** | 5 of 5 |
| **Predecessor** | 004-publish-and-repin |
| **Successor** | None |
| **Handoff Criteria** | Both test suites pass, every phase validates strictly, and the operator approves the Skilled push |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 5** of the signed-in headless browser specification.

**Scope Boundary**: The in-scope findings of the alignment run over `f2a150b6d4b..c385bcf7769`, plus the out-of-range findings that name a file this change touched. Findings the critic marked pre-existing and unrelated stay out.

**Dependencies**:
- Phase 4 pushed the feature to Skilled main.
- The alignment run's `fix-plan.md` and `findings.json` under `~/.local/state/local-skilled-alignment/.scratch-skilled-space/20261216T133212Z/`.

**Deliverables**:
- Fixed failure paths in `headless-profile.sh` with a committed test suite.
- A tested Peekaboo doctor row, hub router vocabulary and advisor signals.
- Catalog, playbook, README and release-note entries for the route in every mode that owns it.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The headless route shipped with failure paths that exit 0 or leave a browser running, and with no automated test. Its docs stopped at the SKILL.md files, so the catalogs, playbooks, READMEs and release notes of four skills never mentioned it, and the advisor could not route a prompt about it.

### Purpose
Every alignment finding in scope is fixed or recorded with its reason before Skilled main gets the next push.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
Quoted from the alignment run's `findings.json`, taken at `c385bcf7769` before any fix.
```text
A-1: no test file references headless-profile.sh or SKILLED_HEADLESS_STATE.
A-2: mcp-doctor.test.sh has 21 tests and no peekaboo reference.
A-4: `start --port` exits 1 and prints `line 106: 2: --port needs a value`.
D-2: printf '%s' 'Use chrome_devtools_headless to open my signed-in page with no visible window' | python3 .skilled/skills/system-skilled-advisor/runtime/scripts/skill_advisor.py --stdin --confidence-only
     exit 0, out []
C-01: check-release-coverage exits 1 with five required skill ids missing.
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Fix the script findings A-3 to A-8 and add a test suite for A-1.
- Test the Peekaboo doctor row and report a broken entry as WARN (A-2, A-9).
- Add router vocabulary and advisor signals for the headless route and Peekaboo (D-1 to D-4).
- Add catalog, playbook, README, version and release-note entries for every mode the route touches.
- Reconcile the phase 1 to 4 docs (CRITIC-5 to CRITIC-7).

### Out of Scope
- B-03, the INSTALL-GUIDE manual table - it lists 6 of 16 manuals and a placeholder, stale long before this change, and needs live tool counts for every manual.
- C-02, D-5, B-12 and B-14 - the critic confirmed them pre-existing and unrelated to this change.
- The sk-code `mcp` signal that claims `/doctor:mcp` prompts - fixing it edits sk-code's routing, outside this packet.
- The `mcp-tooling` stale manifest - GitHub main shows the same state, so it predates this change.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/mcp-browser-use/shared/scripts/headless-profile.sh` | Modify | Failure paths, option parsing, PID identity, JSON escaping, port range |
| `.skilled/skills/mcp-browser-use/shared/scripts/tests/headless-profile.test.sh` | Create | 36 tests against a fake browser |
| `.skilled/commands/doctor/scripts/mcp-doctor.sh` and `tests/mcp-doctor.test.sh` | Modify | Broken entry is WARN, four new tests |
| `.skilled/commands/doctor/assets/doctor-mcp-debug.yaml`, `doctor-mcp-presentation.txt` | Modify | Surface the Peekaboo check |
| `.skilled/skills/mcp-browser-use/` hub files, three modes, `mcp-code-mode`, `system-skilled-doctor` | Modify | Router vocabulary, signals, catalogs, playbooks, READMEs, versions, changelogs |
| `README.md`, `.env.example`, `.skilled/changelog/skilled/v4.2.2.0.md` | Modify | Provider count, browser and doctor lines, the state variable, release notes |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | `bash .skilled/skills/mcp-browser-use/shared/scripts/tests/headless-profile.test.sh` prints `36 passed, 0 failed`. |
| REQ-002 | `bash .skilled/commands/doctor/scripts/tests/mcp-doctor.test.sh` prints `25 passed, 0 failed`. |
| REQ-003 | `validate.sh --strict` prints `RESULT: PASSED` for the parent and phases 001 to 005. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-004 | The headless and Peekaboo probes route top-1 to their owning skill on a graph database built from this tree. |
| REQ-005 | The Aside, Bladebro, Chrome DevTools, Code Mode and doctor catalogs or playbooks each validate with the new entries. |
| REQ-006 | `check-release-coverage.cjs` prints `STATUS=OK` for the run scope. |
| REQ-007 | `skill-graph-freshness.cjs --strict` reports SIGNAL DRIFT none. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: Both test suites pass with the counts REQ-001 and REQ-002 name.
- **SC-002**: A rerun of the alignment check on the new range reports no in-scope finding still open.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The sparse clone leaves out the advisor database and `.github` | Battery rows S7, S8 and S9 and two doctor-ci playbook paths fail here only | Probe the advisor against a scratch copy of the Skilled database patched with this tree's metadata |
| Risk | New advisor phrases steal prompts from another skill | Med | Keep phrases specific and run a browser and a code control prompt beside the probes |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: N/A, the change adds no service and no hot path.

### Security
- **NFR-S01**: `stop_browser` signals a pid only when its command line names the headless profile folder, so a reused pid is never killed.

### Reliability
- **NFR-R01**: A failed `start` or `login` exits non-zero and leaves no browser or PID file behind.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: an option with no value exits 2 with usage, never a shell diagnostic.
- Maximum input: `--port 65536` and `--port 0` exit 2, and a state path with a newline still prints valid JSON.
- Failure path: a debug port that never answers stops the launched browser and exits 1 naming the log file.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 16/25 | About 70 files across six skills, one command and the root docs |
| Risk | 8/25 | One script kills processes, the rest is docs and metadata |
| Research | 6/20 | Findings arrived with evidence, tool names checked live in Code Mode |
| **Total** | **30/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None block this phase. The Skilled push waits on the operator.
<!-- /ANCHOR:questions -->

---
