---
title: "Implementation Plan: Phase 1: loop-build-review-commands"
description: "How the loop builds the /review command family: thin command routers over a shared contract, with existing checkers as verifies."
trigger_phrases:
  - "loop build review commands plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 1: loop-build-review-commands

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Markdown command and agent files with YAML frontmatter. No new script. |
| **Framework** | The Skilled command router pattern: a thin command file over owned assets |
| **Storage** | None |
| **Testing** | The loop verifies: existing doctor checkers, the sk-doc document validator and plain test, rg, python3, node and git commands |

### Overview
The phase runs one graph loop of eight items in this order: review-contract, review-design-agent, review-agent-update, review-commands, routing-mirrors-docs, trial-both-commands, local-alignment and land. Both commands follow .skilled/skills/sk-doc/sk-create-command/SKILL.md and both agents follow .skilled/skills/sk-doc/sk-create-agent/SKILL.md in full: template, sections, frontmatter, asset names, registry and mirrors. They are written through /create:command and /create:agent. Each item has one verify command that fails today and passes only when the item is done.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified

### Definition of Done
- [ ] All acceptance criteria met
- [ ] `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs status --packet specs/sk-code/quality-and-review-modes/006-design-and-code-review-commands/001-loop-build-review-commands` prints `"stop":"done"`
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Thin routers over shared assets

### Key Components
- **The review command family** (.skilled/commands/review/): two thin command files with a presentation asset and a workflow asset each under .skilled/commands/review/assets/. No command starts a review outside the orchestrator today, so nothing works without them.
- **The shared contract** (.skilled/skills/sk-code/sk-code-review/references/review-contract.md): the contract both reviews share, in the review skill's references like review-core.md.
- **The review-design agent** (.skilled/agents/review-design.md): a read-only leaf agent that reviews design. No agent reviews design only today.
- **The Figma reader step**: the /review:design command starts a second agent that reads Figma through mcp-tooling. /review:code has no Figma work. Both review agents are leaf agents and may start no other agent, so the command owns this step.

### Data Flow
The command resolves its inputs and loads the contract. /review:design loads sk-code-frontend and looks for design sources in the reviewed repository. When a Figma link exists the /review:design command starts the reader agent, which returns facts. The reviewer takes the facts and writes the report. The report saves to the spec folder when one exists and stays in the chat otherwise.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md` and the loop table in `loop.md`. The loop owns the order: contract and agents first, then the commands with the Figma reader step in /review:design, then routing, mirrors and docs, then the trial, then one /local-alignment run over the whole change with its findings repaired, then the landing by the lead.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

Each loop item carries one verify command in loop.md. All eight exit nonzero today, which is the baseline the runner records. The verifies run the sk-doc checkers on their own files and fail on a warning even when the checker exits 0. The trial item runs both commands for real, with a spec folder and without one, and leaves four PASS lines in its record at scratch/trial-record.md in this packet, one each for design with-folder, design no-folder, code with-folder and code no-folder. The local-alignment item leaves the written result of its run at scratch/local-alignment/ in this packet.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

The existing checkers command-catalog-mirror-check.cjs and agent-roster-mirror-check.cjs in .skilled/commands/doctor/scripts/, the sk-doc checkers .skilled/skills/sk-doc/shared/scripts/validate_document.py, .skilled/skills/sk-doc/shared/scripts/extract_structure.py and .skilled/skills/sk-doc/shared/scripts/check_authored_name_kebab.py, and node .skilled/bin/sync-agent-roster.cjs --check. The standards .skilled/skills/sk-doc/sk-create-command/SKILL.md and .skilled/skills/sk-doc/sk-create-agent/SKILL.md with their templates. The mcp-figma transport for the Figma reader step in /review:design. No new package and no new checker script.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

Trigger: a loop item fails 3 times and the loop stops no_progress. Revert the landed commit and keep loop-state.jsonl as the record. The lead decides what runs again.
<!-- /ANCHOR:rollback -->
