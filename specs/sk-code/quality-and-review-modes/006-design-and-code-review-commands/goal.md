---
title: "Goal: Design and code review commands"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "packet goal"
  - "durable directive"
  - "completion criteria"
  - "goal binding"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "sk-code/quality-and-review-modes/006-design-and-code-review-commands"
    last_updated_at: "2027-01-01T18:28:26Z"
    last_updated_by: "mistral-vibe"
    recent_action: "Authored the durable directive"
    next_safe_action: "Review and pin the child loop contract"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "goal-006-review-commands"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
# Goal: Design and code review commands

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** One /review command family gives an on-demand design review and code review in any repository, with or without a spec folder.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | A new command family /review with /review:design and /review:code. /deep:review stays the long loop version. |
| D2 | Both review agents stay read-only and start no other agent. The command /review:design, not the agent, starts a second agent that reads Figma through mcp-tooling and hands its facts to the reviewer. /review:code has no Figma work. |
| D3 | With a spec folder the command may save the report there. Without one it reports in the chat and writes nothing. It never asks for a folder just to review. |
| D4 | /review:design always loads sk-code-frontend. It then looks in the reviewed repository for its own design sources, such as a project code hub, a design system folder, a DESIGN.md or a Figma link. It asks one question only when it finds none or when two disagree. |
| D5 | Both commands follow sk-create-command and both agents follow sk-create-agent in full: template, sections, frontmatter, asset names, registry and mirrors. They are written through /create:command and /create:agent. Their checkers exit 0 with zero errors and zero warnings. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:binding -->
## 2. BINDING

**Read the child goal before working a phase.** Each is authoritative for its
phase and binds as if written here.

| Phase | Goal document |
|-------|---------------|
| 001-loop-build-review-commands | `001-loop-build-review-commands/goal.md` |

**Precedence.** Decisions above outrank child detail. Child detail outranks any
summary of it. Name a conflict rather than resolving it silently.

**Stop.** Only the criteria below decide done. An evaluator sees the objective
string, not these files.
<!-- /ANCHOR:binding -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `test -f .skilled/commands/review/design.md && test -f .skilled/commands/review/code.md && test -f .skilled/agents/review-design.md` exits 0.
- [x] `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs status --packet specs/sk-code/quality-and-review-modes/006-design-and-code-review-commands/001-loop-build-review-commands` prints `"stop":"done"`.
- [x] `test -s specs/sk-code/quality-and-review-modes/006-design-and-code-review-commands/001-loop-build-review-commands/scratch/trial-record.md && rg -q '^PASS design with-folder' specs/sk-code/quality-and-review-modes/006-design-and-code-review-commands/001-loop-build-review-commands/scratch/trial-record.md && rg -q '^PASS design no-folder' specs/sk-code/quality-and-review-modes/006-design-and-code-review-commands/001-loop-build-review-commands/scratch/trial-record.md && rg -q '^PASS code with-folder' specs/sk-code/quality-and-review-modes/006-design-and-code-review-commands/001-loop-build-review-commands/scratch/trial-record.md && rg -q '^PASS code no-folder' specs/sk-code/quality-and-review-modes/006-design-and-code-review-commands/001-loop-build-review-commands/scratch/trial-record.md` exits 0.
- [x] `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/sk-code/quality-and-review-modes/006-design-and-code-review-commands --recursive --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:log -->
## 4. LOG

Everything below is VOLATILE. It is not part of the directive, it is not copied
into the objective, and it is expected to grow. Progress, evidence, deviations
and findings belong here.

### Progress

| Item | State | Evidence |
|------|-------|----------|
| Phase 001 loop | Done | The child loop stopped done with 8 of 8 items verified. Landed on origin/main at commit 056249c8792. |

### Deviations and findings

| Item | Note |
|------|------|
| Open question 1, names | Answered: no collision with Codex's built-in /review. OpenCode lists its built-in `review` beside `review/code` and `review/design`. Claude Code lists review:code and review:design as skills. For Vibe it is UNKNOWN. |
| Open question 2 | Answered: the review agent needed only the contract and its target order. |
| Related work | specs/system-skilled-bots/007-software-factory/012-design-check-review plans a design review for a bot and is a draft. Reuse it, do not copy it. |
<!-- /ANCHOR:log -->
