---
title: "Feature Specification: Phase 7: alignment-fixes"
description: "The local alignment run over the command-only switch found docs that claim the switch never touches enforcement, missing switch lines in env templates and catalogs, a test suite that fails when the switch is exported, stale CI inputs and catalog drift. This phase fixes each finding, with Mistral Vibe making the edits."
trigger_phrases:
  - "alignment fixes"
  - "phase 7 alignment fixes"
  - "command-only alignment fixes"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 7: alignment-fixes

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-16 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 7 of 7 |
| **Predecessor** | 006-sandbox-and-barter-rollout |
| **Successor** | None |
| **Handoff Criteria** | Every in-scope finding of run `20261216T115743Z` is fixed or recorded as accepted or handed off, and the gates in section 5 pass |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 7** of the command-only spec gate specification. It fixes the drift the `/local-alignment` run found after the switch landed in commits `9253936faff` and `fe30018d0d8`.

**Scope Boundary**: the findings in `~/.local/state/local-skilled-alignment/Skilled/20261216T115743Z/findings.json`, minus the four shared files the operator excluded.

**Dependencies**:
- The alignment run folder and its `findings.json` fix texts.
- Mistral Vibe 3.2.4 on the `deepseek-flash` roster alias as the executor.

**Deliverables**:
- Reworded enforcement sentences across code comments, READMEs, env references and spec docs.
- The switch listed in every env template, reference and catalog that enumerates the gate switches.
- A core test suite that passes with the switch exported.
- Clean CI inputs, a clean surface map and clean feature catalogs.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The docs said command-only mode "never turns enforcement off", but the code allows every write under the switch even with `SYSTEM_SPEC_GATE_ENFORCE=1`. Several files that list the gate switches left the new one out, the core test suite failed 106 tests when an operator exported the switch, and CI and the surface map still named deleted test files and scripts.

### Purpose
Every surface the alignment run checked tells the same truth about the switch, and every gate it ran passes again.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n 'SYSTEM_SPEC_GATE_COMMAND_ONLY' .env.example
(exit 1, no output)

$ ls .skilled/skills/system-spec-kit/runtime/tests/hooks/permission-request-policy.test.mjs
ls: ...permission-request-policy.test.mjs: No such file or directory

$ python3 .skilled/skills/sk-doc/sk-create-feature-catalog/scripts/validate_catalog_package.py --report-only | grep -c '\[fail\]'
7
```
The 106 failures with the switch exported are recorded in the alignment run's `report.md`.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Reword every "never turns enforcement off" sentence to the agreed sentence: "With the switch on, the hook allows every write, even with `SYSTEM_SPEC_GATE_ENFORCE=1`. The switch never changes how `SYSTEM_SPEC_GATE_ENFORCE` is read, and that variable still comes only from the process environment."
- Add `SYSTEM_SPEC_GATE_COMMAND_ONLY` to `.env.example`, the environment-variables reference, the spec-gate README table and the release note.
- Pin the switch off for the whole core test suite and refresh the playbook counts and commands.
- Remove deleted files from the CI workflows and the surface map, and drop two unused bindings.
- Fix the catalog drift and add a spec gate catalog entry.

### Out of Scope
- The spec-kit playbook root index, packet `spec-gate/006-open-gaps-fixes`, the sk-prompt Vibe version line and the Barter overlay example - the operator excluded these shared files.
- The skill changelog entries (C-4, C-5) - owned by `/create:changelog`, handed off.
- Routing probes P04 and P08 - advisor vocabulary owned by `/doctor:skill-advisor`, handed off.
- The six `/create` commands that write without a folder under the switch (D1) - accepted by design.
- The gate code - the operator chose to keep it and reword the docs.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs` | Modify | Doc comment on `COMMAND_ONLY_ENV` |
| `.skilled/hooks/README.md` | Modify | Enforcement sentence and the flag-file caveat |
| `.skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md` | Modify | Switch row wording |
| `.skilled/hooks/hook-flags.env.example` | Modify | Order and comment |
| `.env.example` | Modify | Add the switch line |
| `.skilled/skills/system-spec-kit/references/config/environment-variables.md` | Modify | Add the key, version 2.7.8.0 |
| `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/README.md` | Modify | Table row, settable list, asker sentence |
| `README.md` | Modify | One sentence on command-only mode |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/plugins-and-hooks/spec-mutation-gate-enforce.md` | Modify | Unset the switch, counts, step 14 |
| `.skilled/skills/system-cli-orchestration/manual-testing-playbook/plugins-and-hooks/cli-dispatch-preflight-authorization.md` | Modify | Counts 132 and 296 |
| `.skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs` | Modify | Suite-level pin |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/sync-runtime-mirrors.test.mjs`, `.skilled/skills/system-spec-kit/runtime/hooks/lib/hook-stdin-deadline.test.mjs` | Modify | Drop unused bindings |
| `.github/workflows/advisory-checks.yml`, `.github/workflows/spec-kit-check.yml` | Modify | Drop deleted inputs |
| `.skilled/commands/assets/local-skilled-alignment/surface-map.yaml` | Modify | Drop three dead rows (gitignored) |
| Bots and CLI-orchestration catalog files, spec-kit catalog root, new `ux-hooks/spec-mutation-gate.md` | Modify/Create | Catalog drift and new entry |
| `AGENTS.md`, `.skilled/commands/doctor/assets/agents-md-manifest.json` | Modify | Memory-save line and regenerated manifest |
| `.skilled/changelog/skilled/v4.2.2.0.md` | Modify | Two new H4 entries and the asker qualifier |
| Packet 009 `spec.md`, `goal.md`, `001/spec.md`, `002/spec.md`, `006/spec.md` | Modify | Enforcement wording |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | No in-scope file still says the switch never turns enforcement off: `rg -n "never turns enforcement off\|silences the asking side only\|never decide denial"` over the changed surfaces prints nothing. |
| REQ-002 | The core suite passes with the switch unset and with `SYSTEM_SPEC_GATE_COMMAND_ONLY=1` exported: 187 tests, fail 0, both runs. |
| REQ-003 | `bash .github/scripts/check-gate-inputs.sh` prints `RESULT: PASSED`. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-004 | `.env.example`, `environment-variables.md` and the spec-gate README each name `SYSTEM_SPEC_GATE_COMMAND_ONLY`. |
| REQ-005 | The catalog validator prints no `[fail]` row. |
| REQ-006 | `agents-md-manifest.cjs --check` and `agents-md-check.cjs` both exit 0. |
| REQ-007 | `npm --prefix .skilled/skills/system-spec-kit/runtime run check` exits 0. |
| REQ-008 | The enforce playbook's new step 14 runs live: both hooks exit 0 with empty stdout and no state is written. |
| REQ-009 | D1 is recorded as accepted and C-4, C-5, P04 and P08 as handed off, each with its reason. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The hooks test directory passes 239 of 239 with the switch unset and with it exported.
- **SC-002**: OpenCode plugin 17 of 17, Vibe guard 9 of 9, dispatch-audit 132 of 132 and dispatch-preflight-lint 296 of 296.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Mistral Vibe headless runs | A run can report `finished` without editing anything | Check every diff and run every verification by hand. Vibe refused `.env.example`, so that one line was made by hand |
| Risk | Rewording drifts from the agreed sentence | Med | Every site quotes the one sentence the operator agreed |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: N/A. The change is docs, tests and CI inputs, and adds no runtime path.

### Security
- **NFR-S01**: With the switch on, the hook allows every write, even with `SYSTEM_SPEC_GATE_ENFORCE=1`. The switch never changes how `SYSTEM_SPEC_GATE_ENFORCE` is read, and that variable still comes only from the process environment.
- **NFR-S02**: No worker reads or writes a credential. The Vibe key comes from the keychain into the worker's environment only.

### Reliability
- **NFR-R01**: The core suite result does not depend on the operator's exported environment or flag file.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: an empty pinned flag file leaves every switch to the test's own environment.
- Maximum input: N/A, no input size changes.
- Failure path: a Vibe run that edits nothing still exits 0, so a missing diff is caught by review, not by the exit code.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 12/25 | About 30 files, mostly one-line doc edits |
| Risk | 6/25 | No runtime code path changes |
| Research | 4/20 | Fix texts came from the alignment run |
| **Total** | **22/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None blocks this phase. Whether to run `/create:changelog` for C-4 and C-5 and `/doctor:skill-advisor` for P04 and P08 is the operator's call.
<!-- /ANCHOR:questions -->

---
