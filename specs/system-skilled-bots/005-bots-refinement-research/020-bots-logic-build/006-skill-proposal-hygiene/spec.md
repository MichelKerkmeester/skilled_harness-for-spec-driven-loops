---
title: "Feature Specification: Phase 6: skill-proposal-hygiene"
description: "A confirmed skill proposal can ship a tracked SKILL.md with a home-folder path and a placeholder description, and it installs where the advisor never sees it. This phase refuses the placeholder, writes a run reference instead of the path, and settles where proposals install."
trigger_phrases:
  - "skill proposal hygiene"
  - "phase 6 skill proposal hygiene"
  - "skill proposal placeholder refusal"
  - "skill proposal install location"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 6: skill-proposal-hygiene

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
| **Phase** | 6 of 14 |
| **Predecessor** | 005-listener-health-and-retention |
| **Successor** | 007-advisor-routing-and-recipes |
| **Handoff Criteria** | A placeholder draft is refused at confirm, no draft holds an absolute path, and the install location decision is recorded and built |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 6** of the bots logic build, which lands the ranked fixes of the skilled integration research. It carries research rank 9, in build wave 2; effort S (refusal), M (install location), risk low for the refusal, medium for the location.

**Scope Boundary**: The skill-proposal draft, its confirm path and its install location. Memory proposals are phase 001.

**Dependencies**:
- Wave 2: builds after the wave 1 merges. The location decision comes before any metadata work, inside this phase.

**Deliverables**:
- Confirm refused while the placeholder description remains
- The draft names the run by id and points the operator at `bots show <botId>`, the current command that lists the bot's runs, instead of the absolute run folder
- An ADR in this phase's decision-record.md choosing between a bots-owned folder and an advisor-visible install, and the chosen location built
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The draft embeds the absolute run folder (skill-proposal.ts lines 129, 131 and 165) and the placeholder description "Proposed from run ... Rewrite this line before the skill goes live." (line 138). Confirm installs those bytes as `.skilled/skills/<name>/SKILL.md` and checks them only with the bots loader. The advisor skips any skill folder without `graph-metadata.json` (projection.ts line 1570), so an installed proposal never routes.

### Purpose
A confirmed proposal holds no home path and no placeholder, and lands where its readers can find it.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n 'runFolder|description:' .skilled/skills/system-skilled-bots/runtime/lib/skill-proposal.ts | head -8
122:  runFolder: string;
129:      ? [`Read the run folder at ${input.runFolder}. The run recorded no steps.`]
131:          `Read the run folder at ${input.runFolder}. The run recorded these steps, in order:`,
138:    `description: "Proposed from run ${input.runId} of bot ${input.botId}. Rewrite this line before the skill goes live."`,
165:    `- Run folder: ${input.runFolder}`,
309:  runFolder: string;
327:      evidence: [input.draftPath, input.proposalPath, input.runFolder],
410:    runFolder: record.evidence.runFolder,
$ rg -n 'graph-metadata.json' .skilled/skills/system-skilled-advisor/runtime/lib/scorer/projection.ts | head -3
1570:    const metadataPath = join(skillDir, 'graph-metadata.json');
```

Measured on `5bd376a5991`, 2026-12-12, from the checkout root. Lines 129 to 165 are every place the draft writes the run folder or the placeholder.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Refuse confirm with a named reason while the description still holds the placeholder sentence.
- Write the run id and `bots show <botId>`, operator-facing, in the draft wherever it wrote the absolute run folder. The research named `bots runs show <runId>`, which is now a deprecated alias of `bots show <bot>` that also refuses inside a bot run.
- Record an ADR choosing the install location: a bots-owned folder outside the advisor, or the skills tree with generated graph-metadata.json and the skill validator run before install.
- Build the chosen location and its check, with a test that installs a proposal and finds it where the ADR says.

### Out of Scope
- Memory proposals - phase 001
- Editing the draft for the operator - the operator rewrites the description; the refusal only says so

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `$L/skill-proposal.ts` | Modify | Run reference instead of the folder path; the placeholder refusal; the install location |
| `$L/answer.ts` | Modify | Confirm reads the refusal |
| `$P/decision-record.md` | Create | The install location ADR |
| `$R/tests/skill-proposal.vitest.ts`, `$R/tests/answer.vitest.ts` | Modify | Refusal, reference and location cases |
| `$K/skilled-bot-execution/` references naming the install path | Modify | Docs follow the chosen location |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | Confirm is refused with a named reason while the placeholder sentence is in the description. | `npx vitest run --no-coverage tests/skill-proposal.vitest.ts -t 'placeholder'` prints 0 failed |
| REQ-002 | A new draft holds no absolute path and names the run id and `bots show <botId>`. | `npx vitest run --no-coverage tests/skill-proposal.vitest.ts -t 'run reference'` prints 0 failed |
| REQ-003 | An ADR in decision-record.md records the location choice, its reason and the rejected option. | `rg -n '^### ADR-001' $P/decision-record.md` prints one line |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-004 | A confirmed proposal installs at the ADR's location and passes the ADR's check. | `npx vitest run --no-coverage tests/skill-proposal.vitest.ts -t 'install'` prints 0 failed |

The build checks these against `acceptance-criteria.md`, which the loop treats as this phase's evidence bar.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `npx vitest run --no-coverage tests/skill-proposal.vitest.ts` prints 0 failed with the placeholder, reference and install cases.
- **SC-002**: `npx vitest run --no-coverage` in `$R` prints 0 failed.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The skill validator, if the ADR picks the skills tree | No check before install | The ADR names the validator command; if none fits, it picks the bots-owned folder. |
| Risk | An advisor-visible install routes prompts to an unreviewed skill | Med | Install still needs the operator's confirm, and the description must be rewritten first. |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- Where should confirmed proposals install? Decided inside this phase by ADR-001 before any metadata work, as the research orders.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
- **Source research**: `../../016-skilled-integration-research/research/research.md`, section 11, rank 9
