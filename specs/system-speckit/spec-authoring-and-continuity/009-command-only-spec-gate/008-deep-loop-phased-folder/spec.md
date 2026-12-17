---
title: "Feature Specification: Phase 8: deep-loop-phased-folder"
description: "With the spec folder question off on ordinary turns, the deep-loop commands are the only thing that binds a packet, and they accept any plain folder. This phase makes /deep:research, /deep:review and /deep:loop always run inside a child phase of a phase parent and scaffold follow-up phases from the run's conclusion."
trigger_phrases:
  - "deep loop phased folder"
  - "phase 8 deep loop phased folder"
  - "deep loop phase parent enforcement"
  - "phased-folder.cjs"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 8: deep-loop-phased-folder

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
| **Phase** | 8 of 8 |
| **Predecessor** | 007-alignment-fixes |
| **Successor** | None |
| **Handoff Criteria** | All three deep commands resolve their folder through `phased-folder.cjs`, the workflow guard refuses a plain packet, and the follow-up step scaffolds sibling phases |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 8** of the command-only spec gate epic. Command-only mode (`SYSTEM_SPEC_GATE_COMMAND_ONLY=1`, which Barter ships on) leaves the folder question to the command the operator runs, so the deep-loop commands now carry the whole job of placing a run.

**Scope Boundary**: the folder setup and completion steps of `/deep:research`, `/deep:review` and `/deep:loop`, plus one resolver script they share. The spec-gate hook and `create.sh` stay unchanged.

**Dependencies**:
- `create.sh --phase --path` and `create.sh --phase --parent`, which scaffold a phase parent and append the next child.
- The phase-parent detection rule in `references/structure/phase-definitions.md` §3.

**Deliverables**:
- `phased-folder.cjs` with `resolve` and `followups` subcommands and its tests.
- Setup, guard and follow-up steps in the three deep commands and their assets.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The deep-loop commands bind whatever folder the operator names, so a run can land in a plain packet or start a new single-spec packet. With the spec gate in command-only mode nothing else catches this, and the research or review then has no phase parent to hang its implementation phases on. The operator's words: "when using a deep loop command that it 100% for sure enforces creating multi phased spec. Otherwise they wont really work".

### Purpose
Every new deep-loop run writes into a child phase of a phase parent, and finishing the run scaffolds the follow-up phases its conclusion calls for as siblings under that parent.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -c -i "phase.parent|phased" .skilled/commands/deep/*.md .skilled/commands/deep/assets/*.txt .skilled/commands/deep/assets/*.yaml; echo "exit=$?"
exit=1
```
No deep command doc, presentation or workflow mentions a phase parent: rg finds no match in any of them.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add `phased-folder.cjs resolve`, which classifies a candidate folder and decides where the run child lives, creating it with `create.sh` under `--apply`.
- Add `phased-folder.cjs followups`, which appends follow-up child phases to the run's phase parent.
- Rewrite the folder question in the three setup presentations so every answer goes through `resolve`.
- Add a guard step at the top of each workflow that refuses a `spec_folder` that is not a run child, except inside a fan-out lineage.
- Add a completion step to each workflow that scaffolds follow-up phases from the conclusion.

### Out of Scope
- Converting an existing plain packet into a phase parent - `phase-definitions.md` §4 forbids a standard packet gaining children unless it qualifies, so the resolver refuses instead.
- Changing the spec-gate hook or command-only mode - the hook already defers to the command, which is what this phase fixes.
- Authoring goals for new phases - the parent's `goal.md` binding stays `/create:goal <parent> phase-add`, which the follow-up report names.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-deep-loop/runtime/scripts/phased-folder.cjs` | Create | The resolver and follow-up scaffolder |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/phased-folder.vitest.ts` | Create | Classification, apply and parity tests |
| `.skilled/commands/deep/research.md`, `review.md`, `loop.md` | Modify | Router contract names the phased folder rule |
| `.skilled/commands/deep/assets/deep-research-presentation.txt`, `deep-review-presentation.txt`, `deep-loop-presentation.txt` | Modify | Folder question options and resolve step |
| `.skilled/commands/deep/assets/deep-research.yaml`, `deep-review.yaml`, `deep-loop.yaml` | Modify | Guard step and follow-up step |
| `.skilled/commands/deep/assets/compiled/*.contract.markdown` | Regenerate | Compiled contracts follow their sources |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/skills/system-deep-loop/runtime/scripts/phased-folder.cjs
.skilled/skills/system-deep-loop/runtime/tests/unit/phased-folder.vitest.ts
.skilled/commands/deep/assets/deep-research.yaml
.skilled/commands/deep/assets/deep-review.yaml
.skilled/commands/deep/assets/deep-loop.yaml
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | `phased-folder.cjs resolve` returns `create-child` for a phase parent, `create-sibling` for a phase child that is not this mode's run child, `create-parent` for a track root or a missing folder under a track, `use` for a run child of the same mode, and `refuse` for a plain packet with no run state. |
| REQ-002 | `resolve --apply` creates the decided folder with `create.sh` and the created path equals the path `resolve` printed. |
| REQ-003 | Each of the three workflows starts with a guard step that runs `resolve` on `spec_folder` and halts unless the decision is `use`, skipped only for a fan-out lineage. |
| REQ-004 | Each of the three setup presentations asks a folder question whose options are all phased, and passes the answer through `resolve --apply` before binding `spec_folder`. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-005 | `phased-folder.cjs followups --apply` appends each named follow-up as the next child of the run's phase parent, at most four per call. |
| REQ-006 | Each workflow's completion runs `followups` with the phases the conclusion calls for, or records that none is needed. |
| REQ-007 | A folder that already holds this mode's run state resolves to `use`, so an in-flight or completed run in an older plain packet can still resume or extend. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `npx vitest run tests/unit/phased-folder.vitest.ts` in the deep-loop runtime passes every case.
- **SC-002**: After the change, `rg -c "phased-folder.cjs" .skilled/commands/deep/assets/*.yaml` prints a count of at least 2 for each of the three workflows.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | `create.sh` phase mode | A change to its flags breaks `--apply` | A test runs `--apply` against a temp repo copy of nothing but a track, and asserts the created path |
| Risk | The resolver's phase-parent rule drifts from `is-phase-parent.ts` | A folder classifies differently in the guard and the validator | A parity test runs both on the same fixtures |
| Risk | The guard blocks resuming an existing run in a plain packet | In-flight work stalls | REQ-007 keeps a folder with run state on `use` |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: `resolve` without `--apply` reads only the candidate, its parent and their direct children, so it returns in well under a second.

### Security
- **NFR-S01**: `resolve` refuses a candidate that resolves outside the repository's `specs/` or `.opencode/specs/` roots, so `--apply` never writes outside them.

### Reliability
- **NFR-R01**: `resolve` writes nothing without `--apply`, so the guard step is read-only.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: no `--candidate` returns `needs-folder` and exit 2, so `:auto` fails fast naming `--spec-folder`.
- Maximum input: a `followups` call with more than four names exits 64 with usage and creates nothing.
- Failure path: a plain packet returns `refuse` with exit 2 and a reason naming its track as the place for a new phase parent.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 14/25 | One new script and test, nine command files, two compiled contracts |
| Risk | 12/25 | Changes how every deep run binds its folder |
| Research | 6/20 | `create.sh` phase flags probed on a throwaway path |
| **Total** | **32/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None. The operator chose a phase parent with the run as a child, follow-up phases created at completion, and nesting in existing parents supported.
<!-- /ANCHOR:questions -->

---
