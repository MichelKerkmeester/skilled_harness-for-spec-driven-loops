---
title: "Feature Specification: Phase 7: cli-commands"
description: "The CLI's help is one flat 181-line list of 25 verbs, four reads describe one picture, and channel setup lives in two places. This phase adds a short help of about 10 verbs, keeps old verbs as aliases with a stderr-only notice, opens the screen on bare `bots`, moves channel setup to `bots setup channel`, bumps the payload contract and re-points the four /bots:* commands."
trigger_phrases:
  - "cli commands"
  - "phase 7 cli commands"
  - "bots short help"
  - "bots verb aliases"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 7: cli-commands

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-12 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | ../spec.md |
| **Phase** | 7 of 8 |
| **Predecessor** | 006-narrow-layout |
| **Successor** | 008-docs-and-pictures |
| **Handoff Criteria** | Short help prints about 10 verbs, every old verb still works with a stderr notice, the four commands route to the new verbs, and the advisor canaries and suites pass |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 7** of the one-screen redesign of the bots terminal screen, where a grouped bots panel and one timeline per bot replace the tabs.

**Scope Boundary**: The CLI surface, its aliases, the four /bots:* commands and their routing. No screen change beyond the contract number.

**Dependencies**:
- 001: `list` and `show`
- 005: the screen reads only `list` and `show`

**Deliverables**:
- `bots --help` short form of about 10 verbs and `bots help all` for the rest
- An alias table: old verb to new, one stderr line, silent under `--json` and scheduled fires
- Bare `bots` opens the screen on a terminal and prints `bots list` otherwise
- `bots setup channel <name>`; `PAYLOAD_CONTRACT` 2
- /bots:status, /bots:run, /bots:schedule, /bots:create re-pointed; advisor phrases, canaries, playbook and catalog updated
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
`bots --help` prints a flat 181-line list of 25 top-level verbs, so the ten an operator uses daily are hard to find. Four read verbs (status, activity, routines, inbox) describe one picture, channel setup exists both as `bots setup` and `bots channel setup`, and the /bots:status command may run only the four old reads. The screen now reads `list` and `show`, so a prebuilt screen of the old contract must be refused rather than left calling verbs in a new form.

### Purpose
An operator sees about ten verbs, every old verb keeps working with a one-line pointer to its new name, and the commands and routing follow.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ node .skilled/bin/bots.cjs --help | wc -l
     181
$ ls .skilled/commands/bots/*.md | wc -l
       4
$ grep -n "const CHILD_REFUSED_VERBS" .skilled/bin/bots.cjs
328:const CHILD_REFUSED_VERBS = new Set(['answer', 'enable', 'skill', 'run', 'disable', 'pause', 'resume', 'stop', 'enqueue', 'drain', 'schedule', 'intake']);
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Fold `USAGE` into a short help of about 10 verbs (`list`, `show`, `run`, `stop`, `chat`, `answer`, `schedule`, the switches as one block, `setup`) and `bots help all` for the full list.
- Add an alias table beside `VERB_SPECS`: `status`, `activity`, `routines`, `inbox` to `list`; `activity --explain` and `runs show` to `show`; `channel setup` to `setup channel`. Each prints one stderr line, never on stdout, and none under `--json` or `SKILLED_BOTS_SCHEDULED_FIRE`.
- Open the screen on bare `bots` when stdout is a terminal, else print `bots list`; add `bots setup channel <name>`.
- Move `PAYLOAD_CONTRACT` from 1 to 2 so an old prebuilt screen is refused by `ui --download`.
- Re-point the four /bots:* commands, their mode SKILLs, registry and router phrases (anchored as `bots list`, never bare `list`), advisor fixtures, compiled-routing canaries, the trigger index, the playbook and the feature catalog.

### Out of Scope
- Removing any old verb: they stay as aliases; removal is a later packet.
- Merging /bots:run and /bots:schedule: the two modes differ in workspace posture.
- Changing installed job forms (`run --schedule-index`, `drain --scheduled`, `channel listen`, `intake listen`, `enqueue --git-commit`): they are canonical and never print a notice.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/bin/bots.cjs` | Modify | Short help, alias table, bare `bots`, `setup channel`, child guard sets |
| `.skilled/skills/system-skilled-bots/runtime/lib/contract.ts` | Modify | `PAYLOAD_CONTRACT` 2 |
| `.skilled/commands/bots/{status,run,schedule,create}.md` and `assets/*` | Modify | Verbs and allowlists re-pointed |
| `.skilled/skills/system-skilled-bots/mode-registry.json`, `hub-router.json`, `skilled-bot-status/SKILL.md` | Modify | Allowlist and phrases |
| Advisor fixtures, `.skilled/bin/lib/compiled-routing/.../011-system-skilled-bots/fixtures/canary-cases.v1.json`, the trigger index | Modify | Routing for `bots list` and `bots show` |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/`, `feature-catalog/` | Modify | Scenarios and entries for the new verbs and aliases |
| `.skilled/skills/system-skilled-bots/runtime/tests/*.vitest.ts` | Create, Modify | Short help, alias notice, silence rules, bare `bots` |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | `bots --help` lists about 10 verbs in at most 40 lines, and `bots help all` lists every verb `VERB_SPECS` holds. |
| REQ-002 | Each old verb in the alias table keeps its own stdout and exit status, equal to the same call's without the notice, and prints exactly one notice line on stderr. Reworded 2026-12-12 after the operator answered "Keep own output" (D011). |
| REQ-003 | No notice prints under `--json`, under `SKILLED_BOTS_SCHEDULED_FIRE`, or for an installed job or git-hook form. |
| REQ-004 | The four /bots:* commands route to the new verbs: /bots:status runs `list` and `show`, and its allowlist still accepts the old reads. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-005 | Bare `bots` on a terminal opens the screen; piped, it prints `bots list`. |
| REQ-006 | `bots setup channel <name>` does what `bots channel setup <name>` did, and the old form stays as an alias. |
| REQ-007 | `PAYLOAD_CONTRACT` is 2 and `ui --download` refuses a manifest whose contract is 1. |
| REQ-008 | The advisor regression fixtures and the compiled-routing canaries pass with `bots list` and `bots show` phrases added and no metric below its baseline. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `node $B --help | wc -l` prints at most 40.
- **SC-002**: `npx vitest run --no-coverage` prints 0 failed and the canary run reports no regression.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | 005's screen reading only `list` and `show` | The contract bump would refuse a screen that still calls old forms | Bump only after 005's handoff row. |
| Risk | Advisor routing regresses on the renamed reads | High | Keep old phrases as aliases, add new anchored phrases, replay the canaries and `BOT-001..008` before and after. |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: An alias adds under 5 ms over its new form, measured on `status --json`.

### Security
- **NFR-S01**: Notices never reach stdout, so JSON consumers and job logs stay clean.

### Reliability
- **NFR-R01**: Installed jobs keep running unchanged: their forms are excluded from the alias table and pinned by a test.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: `bots` with no tty and no bots: prints the empty board and exits 0.
- Maximum input: Every old verb at once in a script: each prints one notice and its own output.
- Failure path: An unknown verb: exit 2 with the short help, not the full list.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 14/25 | About 900 LOC and doc edits over about 60 files |
| Risk | 12/25 | Routing and the payload contract |
| Research | 5/20 | The inventory exists |
| **Total** | **31/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None. Decision 6 settles bare `bots`, the aliases, `setup channel` and the commands.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Verification Checklist**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
