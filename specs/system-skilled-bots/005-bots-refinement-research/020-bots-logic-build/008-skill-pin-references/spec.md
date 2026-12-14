---
title: "Feature Specification: Phase 8: skill-pin-references"
description: "A bot can pin a skill only by a bare name that resolves to .skilled/skills/<name>/SKILL.md, inlined under a 16,384-byte cap, so it cannot pin sk-git, system-spec-kit, sk-code-review or deep-review. This phase adds a reference form: a path that may name a hub mode, digest-pinned, read by the child instead of inlined."
trigger_phrases:
  - "skill pin references"
  - "phase 8 skill pin references"
  - "bots skill pin reference"
  - "pin hub mode skill"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 8: skill-pin-references

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-12 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | ../spec.md |
| **Phase** | 8 of 14 |
| **Predecessor** | 007-advisor-routing-and-recipes |
| **Successor** | 009-author-loop |
| **Handoff Criteria** | A reference-pinned hub mode loads by path, and a changed file refuses the run by name |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 8** of the bots logic build, which lands the ranked fixes of the skilled integration research. It carries research rank 12, in build wave 3; effort M, risk low.

**Scope Boundary**: The skills field of a bot definition, the pin check at dispatch, the prompt lines that list pinned skills and the two review recipes. The inline form and its caps stay.

**Dependencies**:
- Wave 3: builds after the wave 2 merges.

**Deliverables**:
- A reference form for pinned skills that accepts a hub mode path such as sk-code/sk-code-review
- A digest recorded at approval and a refusal by name when the file changes
- The prompt names each reference with its path for the child to read
- The review recipes pin sk-code-review by reference
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Skill names must match `SKILL_NAME_PATTERN` (`^[a-z0-9][a-z0-9-]*$`) and resolve to `.skilled/skills/<name>/SKILL.md`, so a hub mode cannot be named. Bodies are inlined under `SKILL_MAX_BYTES` (16,384) per skill and `SKILLS_TOTAL_MAX_BYTES` (20,480) per list, while sk-git is 33,735 bytes, system-spec-kit 29,838, sk-code-review 25,919 and deep-review 23,873. A child can read any file by path already, so what a reference adds is the digest pin and its refuse-on-change rule.

### Purpose
A bot can pin any Skilled skill or hub mode, and still refuses to run when that skill changed under it.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n 'SKILL_NAME_PATTERN =|SKILL_MAX_BYTES =|SKILLS_TOTAL_MAX_BYTES =' .skilled/skills/system-skilled-bots/runtime/lib/skills.ts
26:export const SKILL_NAME_PATTERN = /^[a-z0-9][a-z0-9-]*$/;
29:export const SKILL_MAX_BYTES = 16_384;
32:export const SKILLS_TOTAL_MAX_BYTES = 20_480;
$ wc -c .skilled/skills/sk-git/SKILL.md .skilled/skills/system-spec-kit/SKILL.md .skilled/skills/sk-code/sk-code-review/SKILL.md .skilled/skills/system-deep-loop/deep-review/SKILL.md
   33735 .skilled/skills/sk-git/SKILL.md
   29838 .skilled/skills/system-spec-kit/SKILL.md
   25919 .skilled/skills/sk-code/sk-code-review/SKILL.md
   23873 .skilled/skills/system-deep-loop/deep-review/SKILL.md
  113365 total
```

Measured on `5bd376a5991`, 2026-12-12, from the checkout root. The four sizes are each over the per-skill cap, and sk-git alone is over the list cap.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Accept a reference entry in the skills field (proposed `{ref: sk-code/sk-code-review}`) that resolves to a SKILL.md under `.skilled/skills/`, one or two segments deep, and refuse any path outside it.
- Record each referenced file's sha256 in the approval digest, so a changed file makes the definition drifted.
- List each reference in the prompt by path, with one line telling the child to read it, and inline nothing.
- Pin sk-code-review by reference in the review recipes.

### Out of Scope
- Raising the inline caps - the reference form removes the need
- Pinning files outside .skilled/skills - not asked for, and it would widen what a definition can point at

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `$L/skills.ts` | Modify | Parse and resolve the reference form; the digest |
| `$L/definition.ts` | Modify | The skills field accepts reference entries |
| `$L/approval.ts` | Modify | Referenced files join the approval digest |
| `$L/dispatch.ts` | Modify | The prompt lists references by path |
| `$K/assets/bot-template.txt`, `$K/assets/recipes/commit-reviewer/bot.txt`, `$K/assets/recipes/review-then-fix/bot.txt` | Modify | Document the form; pin sk-code-review by reference |
| `$R/tests/skills.vitest.ts`, `$R/tests/approval.vitest.ts`, `$R/tests/dispatch.vitest.ts` | Modify | Reference, digest and prompt cases |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | A reference to `sk-code/sk-code-review` resolves to its SKILL.md and is not inlined. | `npx vitest run --no-coverage tests/skills.vitest.ts -t 'reference'` prints 0 failed |
| REQ-002 | A referenced file whose bytes change after approval refuses the next unattended run as drifted. | `npx vitest run --no-coverage tests/approval.vitest.ts -t 'reference'` prints 0 failed |
| REQ-003 | A reference outside `.skilled/skills/`, deeper than two segments or holding `..` is refused at parse. | `npx vitest run --no-coverage tests/skills.vitest.ts -t 'outside'` prints 0 failed |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-004 | The prompt names each reference by repository path and tells the child to read it. | `npx vitest run --no-coverage tests/dispatch.vitest.ts -t 'reference'` prints 0 failed |
| REQ-005 | The review recipes pin sk-code-review by reference and pass the recipe gate. | `npx vitest run --no-coverage tests/recipe-gate.vitest.ts` prints 0 failed |

The build checks these against `acceptance-criteria.md`, which the loop treats as this phase's evidence bar.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `npx vitest run --no-coverage tests/skills.vitest.ts` prints 0 failed with a hub-mode reference and an outside-path refusal.
- **SC-002**: `npx vitest run --no-coverage` in `$R` prints 0 failed.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The approval digest in approval.ts | A changed reference would not drift the definition | Add the referenced bytes to the same digest the definition uses. |
| Risk | A large skill read by the child fills its context | Low | The child reads the file only when its prompt asks; the operator chooses what to pin. |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- None blocking. The exact field spelling is the build's to choose; the template documents it.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
- **Source research**: `../../016-skilled-integration-research/research/research.md`, section 11, rank 12
