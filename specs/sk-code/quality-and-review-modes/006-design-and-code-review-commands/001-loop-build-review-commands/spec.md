---
title: "Feature Specification: Phase 1: loop-build-review-commands"
description: "Built the /review command family, the review-design agent and the Figma reader step in /review:design. Landed on origin/main at commit 056249c8792."
trigger_phrases:
  - "loop build review commands"
  - "phase 1 loop build review commands"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 1: loop-build-review-commands

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2027-01-01 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 1 of 1 |
| **Predecessor** | None |
| **Successor** | None |
| **Handoff Criteria** | The loop reports done and the lead lands both commands |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 1** of the build review commands specification.

**Scope Boundary**: One loop phase that plans and builds the /review command family. The loop in loop.md owns the order and the proof of each item.

**Dependencies**:
- The parent decisions in ../goal.md
- The sk-code review mode and the sk-code-frontend surface
- The mcp-figma transport for the Figma reader step in /review:design
- Related work to reuse, not copy: specs/system-skilled-bots/007-software-factory/012-design-check-review (draft)

**Deliverables**:
- The contract both reviews share at .skilled/skills/sk-code/sk-code-review/references/review-contract.md
- The review-design agent and the changes to the review agent
- The two commands with their presentation and workflow assets and the Figma reader step in /review:design
- Routing, runtime mirrors and docs, the root README.md included
- A real trial of both commands with and without a spec folder
- One /local-alignment run over the whole change with its findings repaired
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
There is a review agent and no command that starts it outside the orchestrator and the ship or workflow paths. There is a design agent that writes and no agent that only reviews design. The operator asked for a review-design agent and a command that triggers it, and the same for the normal review agent.

### Purpose
This phase plans one loop that builds a /review command family with /review:design and /review:code, and proves both with a real trial.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs status --packet specs/sk-code/quality-and-review-modes/006-design-and-code-review-commands/001-loop-build-review-commands
{"shape":"graph","cap":12,"round":2,"items_done":8,"items_total":8,"open_items":[],"findings":{"p0":0,"p1":0,"fixed":0},"stop":"done","reason":"every item is verified",...}

The eight verifies of loop.md exit 0. Evidence: loop-state.jsonl in this packet.
The advisor suite passed on the landed tree: 190 files, 3423 tests.
Four trial runs passed, one each for design with-folder, design no-folder, code with-folder and code no-folder. Evidence: scratch/trial-record.md.
Two /local-alignment runs were done. The verify on the second run passed on its second attempt. Evidence: scratch/local-alignment/report.md and settled.json.
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Write the contract of both reviews and create the review-design agent
- Change the review agent so it names the shared contract
- Write both commands through /create:command and both agents through /create:agent, so the commands follow sk-create-command and the agents follow sk-create-agent in full
- Create /review:design and /review:code with their assets, with the Figma reader step in /review:design only
- Route the commands, mirror them to the runtimes and update the docs, the root README.md and every surface that lists commands or agents included
- Run a real trial of both commands with and without a spec folder
- Run /local-alignment once over the whole change as the last work before landing and repair its findings
- Land by the lead

### Out of Scope
- Changes to /deep:review - it stays the long loop version
- A new checker script - every verify uses a checker that exists or a plain test, rg, python3, node or git command
- Building before the operator starts the loop with /deep:loop - the loop is written now and not started

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| .skilled/commands/review/design.md | Create | The /review:design router, written through /create:command |
| .skilled/commands/review/code.md | Create | The /review:code router, written through /create:command |
| .skilled/commands/review/assets/review-design-presentation.txt | Create | The presentation asset of /review:design |
| .skilled/commands/review/assets/review-code-presentation.txt | Create | The presentation asset of /review:code |
| .skilled/commands/review/assets/review-design.yaml | Create | The workflow asset of /review:design |
| .skilled/commands/review/assets/review-code.yaml | Create | The workflow asset of /review:code |
| .skilled/skills/sk-code/sk-code-review/references/review-contract.md | Create | The contract both reviews share, in the review skill's references like review-core.md |
| .skilled/agents/review-design.md | Create | The read-only design review agent, written through /create:agent |
| .skilled/agents/review.md | Modify | Names the shared contract |
| .skilled/agents/agent-registry.json | Modify | Registers the new agent |
| .skilled/agents/README.txt | Modify | The generated roster names the new agent |
| .skilled/agents/orchestrate.md | Modify | The generated routing, tier and agent-files tables name the new agent |
| .claude/agents/review-design.md | Create | The hand-carried Claude fork of the new agent |
| .claude/agents/review.md | Modify | The Claude fork names the shared contract |
| .claude/agents/README.txt | Modify | The hand-kept Claude roster names the new agent |
| .claude/commands/review/design.md and .claude/commands/review/code.md | Create | The Claude command links for both commands |
| .opencode/commands/review | Create | The OpenCode symlink for the review family |
| .codex/agents/review-design.toml, .pi/agents/review-design.md and .vibe/agents/review-design.toml | Create | The generated agent mirrors |
| .codex/prompts/review-design.md and .codex/prompts/review-code.md, the same two in .pi/prompts/ and .vibe/prompts/ | Create | The generated command stubs |
| .skilled/commands/README.txt | Modify | The command catalog names both commands with their counts |
| README.md | Modify | The root README names both commands and the new agent, counts included |
| specs/sk-code/quality-and-review-modes/006-design-and-code-review-commands/001-loop-build-review-commands/scratch/trial-record.md | Create | The record of the real trial |
| specs/sk-code/quality-and-review-modes/006-design-and-code-review-commands/001-loop-build-review-commands/scratch/local-alignment/ | Create | The written result of the /local-alignment run |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/commands/review/design.md
.skilled/commands/review/code.md
.skilled/commands/review/assets/review-design-presentation.txt
.skilled/commands/review/assets/review-code-presentation.txt
.skilled/commands/review/assets/review-design.yaml
.skilled/commands/review/assets/review-code.yaml
.skilled/skills/sk-code/sk-code-review/references/review-contract.md
.skilled/agents/review-design.md
.skilled/agents/review.md
.skilled/agents/agent-registry.json
.skilled/agents/README.txt
.skilled/agents/orchestrate.md
.claude/agents/review-design.md
.claude/agents/review.md
.claude/agents/README.txt
.claude/commands/review/design.md
.claude/commands/review/code.md
.opencode/commands/review
.skilled/commands/README.txt
README.md
specs/sk-code/quality-and-review-modes/006-design-and-code-review-commands/001-loop-build-review-commands/scratch/trial-record.md
specs/sk-code/quality-and-review-modes/006-design-and-code-review-commands/001-loop-build-review-commands/scratch/local-alignment/report.md
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

The loop items in order are review-contract, review-design-agent, review-agent-update, review-commands, routing-mirrors-docs, trial-both-commands, local-alignment and land. The requirements below follow that order, one per item, and REQ-009 crosses all eight.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | The contract of both reviews exists at .skilled/skills/sk-code/sk-code-review/references/review-contract.md and names the severity scale, the report form and what each command asks when | The verify of review-contract in loop.md exits 0 |
| REQ-002 | A read-only leaf review-design agent exists at .skilled/agents/review-design.md, is registered in .skilled/agents/agent-registry.json and denies write, edit and task in its frontmatter | The verify of review-design-agent in loop.md exits 0 |
| REQ-003 | The review agent names the shared contract, so its report has the same form with and without a spec folder | The verify of review-agent-update in loop.md exits 0 |
| REQ-004 | Both commands exist at .skilled/commands/review/design.md and .skilled/commands/review/code.md with their presentation and workflow assets. /review:design starts a second agent that reads Figma through the mcp-figma transport. /review:code has no Figma work | The verify of review-commands in loop.md exits 0 |
| REQ-009 | Both commands follow sk-create-command and both agents follow sk-create-agent in full: template, sections, frontmatter, asset names, registry and mirrors. They are written through /create:command and /create:agent. Their checkers print zero errors and zero warnings | Each of these checkers runs on both command files (.skilled/commands/review/design.md and .skilled/commands/review/code.md) and both agent files (.skilled/agents/review-design.md and .skilled/agents/review.md), exits 0 and prints no warning. A warning with exit 0 fails the check. `python3 .skilled/skills/sk-doc/shared/scripts/check_authored_name_kebab.py <file>` and `python3 .skilled/skills/sk-doc/shared/scripts/extract_structure.py <file>` run on each of the four files. `python3 .skilled/skills/sk-doc/shared/scripts/validate_document.py <file> --type command` runs on the two command files and `--type agent` on the two agent files. `node .skilled/bin/sync-agent-roster.cjs --check` runs once |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-005 | The command catalog, the runtime mirrors and the docs name both commands. The root README.md and every surface that lists commands or agents names the new commands or the new agent, counts included | The verify of routing-mirrors-docs in loop.md exits 0 |
| REQ-006 | A real trial ran both commands with and without a spec folder and the record holds four PASS lines, one each for design with-folder, design no-folder, code with-folder and code no-folder | The verify of trial-both-commands in loop.md exits 0 |
| REQ-007 | One /local-alignment run over the whole change ran as the last work before landing and its findings were repaired. Its written result sits in this packet's scratch folder in the form the command really prints | The verify of local-alignment in loop.md exits 0 |
| REQ-008 | The lead landed both commands and the new agent on the remote main | `git fetch -q origin main && git cat-file -e origin/main:.skilled/commands/review/design.md && git cat-file -e origin/main:.skilled/commands/review/code.md && git cat-file -e origin/main:.skilled/agents/review-design.md` exits 0 |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs status --packet specs/sk-code/quality-and-review-modes/006-design-and-code-review-commands/001-loop-build-review-commands` prints `"stop":"done"`.
- **SC-002**: Both commands ran in a real trial with a spec folder and without one, and the record at scratch/trial-record.md in this packet holds four PASS lines, one each for design with-folder, design no-folder, code with-folder and code no-folder.
- **SC-003**: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/sk-code/quality-and-review-modes/006-design-and-code-review-commands --recursive --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The mcp-figma transport for the Figma reader step | The design review cannot read Figma without it | The command marks the Figma pass NOT RUN with its reason and reviews the rest |
| Risk | A verify that passes on the untouched tree would refuse every later verified row | High | All eight verifies ran on 2027-01-01 and exit nonzero today |
| Risk | /review may collide with a built-in command of a runtime | Med | Resolved: no collision with Codex's built-in /review. OpenCode lists its built-in `review` beside `review/code` and `review/design`. Claude Code lists review:code and review:design as skills. For Vibe it is UNKNOWN |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- Does /review collide with a built-in command of a runtime? Answered: no collision with Codex's built-in /review. OpenCode lists its built-in `review` beside `review/code` and `review/design`. Claude Code lists review:code and review:design as skills. For Vibe it is UNKNOWN.
- Does the normal review agent need changes beyond naming the shared contract for use without a spec folder? Answered: the review agent needed only the contract and its target order.
<!-- /ANCHOR:questions -->
