---
title: "Feature Specification: Phase 3: spec-kit-validator-fixes"
description: "The env-reference drift guard fails on a validation switch with no row, and it cannot see a second switch read only by a shell rule. The parallel-task overlap check drops an unquoted touched-files list, so two tasks that claim one file still run in parallel."
trigger_phrases:
  - "spec kit validator fixes"
  - "phase 3 spec kit validator fixes"
  - "env reference drift guard shell"
  - "unquoted touched-files list"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 3: spec-kit-validator-fixes

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-19 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 3 of 4 |
| **Predecessor** | 002-bots-runtime-fixes |
| **Successor** | 004-handover-and-doc-drift-fixes |
| **Handoff Criteria** | Every acceptance row is Met, `env-reference-drift.vitest.ts` and `parallel-task-overlap.vitest.ts` pass, and `validate.sh --strict` prints `RESULT: PASSED` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 3** of the Remediate the confirmed cross-phase deep review findings specification.

**Scope Boundary**: The spec-kit findings P1-5, P2-6 and P2-7 of `../../review-synthesis.md` §3, in `.skilled/skills/system-spec-kit/runtime/`.

**Dependencies**:
- The review synthesis, which cites each finding at file:line.

**Deliverables**:
- Two `ENV-REFERENCE.md` rows and a drift guard that also reads the shell rules.
- An overlap check that reads an unquoted touched-files list, with a test.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
`SPECKIT_EVIDENCE_STATE_FINGERPRINT` is read by `cli/validation/evidence-state-fingerprint.ts` but has no row in `ENV-REFERENCE.md`, so the drift guard fails on HEAD. `SPECKIT_PHASE_MAP_STATUS_ENFORCE` has no row either, and the guard never notices because it reads only `.ts` files while that switch is read by a shell rule. Separately, `parallel-task-overlap.mjs` hands the touched-files list to `JSON.parse`, so an unquoted list such as `[a.ts, b.ts]` is dropped, the row lands in `unchecked` and stays parallel even when another task claims the same file.

### Purpose
Every operator switch the validator reads has a reference row the guard enforces, and the overlap check serializes tasks whose unquoted claim lists share a file.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ cd .skilled/skills/system-spec-kit/runtime && npx vitest run --no-coverage tests/env-reference-drift.vitest.ts
     × documents every runtime SPECKIT_* env var (or lists it as intentionally internal)
  SPECKIT_EVIDENCE_STATE_FINGERPRINT (read at cli/validation/evidence-state-fingerprint.ts)
      Tests  1 failed | 4 passed (5)

$ node .skilled/skills/system-spec-kit/runtime/cli/spec/parallel-task-overlap.mjs specs/system-speckit/memory-search-and-knowledge/003-memory-search-intelligence/002-speckit-memory/041-fix-deep-dive-p0-p2-findings-for-mk-spec-memory/001-orphan-sweep-cursor-and-corpus-identity-repair/tasks.md
{"groups":[],"unchecked":["T023","T024","T025","T026"]}
```
T023 and T024 in that file both claim `.opencode/skills/system-spec-kit/mcp_server/lib/storage/incremental-index.ts` in an unquoted list.

Reading `${SPECKIT_*}` across `cli/**/*.sh` finds 25 tokens, and 13 of them have no row in `ENV-REFERENCE.md`. Ten of the 13 are operator switches, such as `SPECKIT_STRICT` and `SPECKIT_VALIDATION`. The other three are a shell variable and two test-injection hooks.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add `ENV-REFERENCE.md` rows for `SPECKIT_EVIDENCE_STATE_FINGERPRINT` and `SPECKIT_PHASE_MAP_STATUS_ENFORCE`.
- Make the undocumented-token guard also read `${SPECKIT_*}` and `$SPECKIT_*` in `cli/**/*.sh`, with a named exemption list for the tokens that are not operator configuration.
- Read an unquoted bracketed touched-files list in `parallel-task-overlap.mjs`, splitting on commas outside braces so `{a,b}` stays one glob.

### Out of Scope
- Changing the `speckit-plan.yaml` producer contract to require quoting. A reader that accepts both forms fixes the files already written.
- An unquoted list whose glob holds a `]`, such as `src/[ab].ts`. It still lands in `unchecked`, as today.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md` | Modify | Rows in section 3 for the two named switches and the nine other operator switches the shell scan finds |
| `.skilled/skills/system-spec-kit/runtime/tests/env-reference-drift.vitest.ts` | Modify | Read shell rules too, with a shell-internal exemption list |
| `.skilled/skills/system-spec-kit/runtime/cli/spec/parallel-task-overlap.mjs` | Modify | Fall back to an unquoted list when `JSON.parse` fails |
| `.skilled/skills/system-spec-kit/runtime/tests/parallel-task-overlap.vitest.ts` | Modify | Cases for an unquoted list, a brace glob and an empty item |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md
.skilled/skills/system-spec-kit/runtime/tests/env-reference-drift.vitest.ts
.skilled/skills/system-spec-kit/runtime/cli/spec/parallel-task-overlap.mjs
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | `ENV-REFERENCE.md` has a row for `SPECKIT_EVIDENCE_STATE_FINGERPRINT` naming its default, its off values and its read site, and `env-reference-drift.vitest.ts` passes. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-002 | The drift guard reads `SPECKIT_*` tokens from `cli/**/*.sh`. An operator switch read there needs a row, and a token that is not operator configuration sits on a shell-internal list with its read site and reason. `SPECKIT_PHASE_MAP_STATUS_ENFORCE` has a row, and the guard fails when that row is removed. |
| REQ-003 | `parallel-task-overlap.mjs` reads `touched-files: [a.ts, b.ts]` as two claims, keeps `src/{a,b}.ts` as one claim, and returns null for a list with an empty item. Two `[P]` tasks whose unquoted lists name one file form an `identical` group. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `env-reference-drift.vitest.ts` passes, and fails again with either new row removed.
- **SC-002**: The new overlap cases pass and fail with the fallback removed, and the 041/001 `tasks.md` prints a group for T023 and T024.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Risk | A shell-internal exemption hides a real operator switch | Med | Each exempt token carries its read site and its reason, and each was read at that site before it was listed |
| Risk | The unquoted fallback reads a malformed list as claims | Low | It runs only after `JSON.parse` fails, and an empty item still returns null |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: The guard reads the shell rules once per run. There are fewer than a hundred.

### Security
- **NFR-S01**: The overlap check stays pure: it reads no file named by a claim.

### Reliability
- **NFR-R01**: Every quoted list parses as it does today.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: `touched-files: []` stays an empty list, which is not a claim.
- Maximum input: a brace glob with several commas, `src/{a,b,c}.ts`, stays one claim.
- Failure path: an unclosed brace in an unquoted list returns null and the row stays unchecked.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 8/25 | Four files, about 80 lines with tests |
| Risk | 8/25 | A test guard and a pure parser |
| Research | 6/20 | The shell token list needed a measurement |
| **Total** | **22/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None.
<!-- /ANCHOR:questions -->
