---
title: "Tasks: Phase 1: loop-build-review-commands"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "loop build review commands tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 1: loop-build-review-commands

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. When `spec.md` declares a Watch Set, a `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at, plus `:<digest12>` copied from the `expected_digest` detail EVIDENCE_STATE_FINGERPRINT prints with `--digests`.

These tasks mirror the loop items in loop.md one to one. The loop owns the order and the runner records each result in loop-state.jsonl.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Contract and agents

- [ ] T001 review-contract: Write the contract of both reviews (.skilled/skills/sk-code/sk-code-review/references/review-contract.md). Verify: the verify of review-contract in loop.md exits 0
- [ ] T002 review-design-agent: Create the read-only review-design agent with write, edit and task denied in its frontmatter, written through /create:agent (.skilled/agents/review-design.md). Verify: the verify of review-design-agent in loop.md exits 0
- [ ] T003 review-agent-update: Change the review agent so it names the shared contract (.skilled/agents/review.md). Verify: the verify of review-agent-update in loop.md exits 0
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Commands and routing

- [ ] T004 review-commands: Create both commands with their presentation and workflow assets and the Figma reader step in /review:design only, written through /create:command (.skilled/commands/review/design.md and .skilled/commands/review/code.md). Verify: the verify of review-commands in loop.md exits 0
- [ ] T005 routing-mirrors-docs: Route the commands, mirror them to the runtimes and update the docs, the root README.md and every surface that lists commands or agents included (.skilled/commands/README.txt, README.md and the runtime mirror files). Verify: the verify of routing-mirrors-docs in loop.md exits 0
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Trial, alignment and landing

- [ ] T006 trial-both-commands: Run a real trial of both commands with and without a spec folder and leave four PASS lines in the record, one each for design with-folder, design no-folder, code with-folder and code no-folder (specs/sk-code/quality-and-review-modes/006-design-and-code-review-commands/001-loop-build-review-commands/scratch/trial-record.md). Verify: the verify of trial-both-commands in loop.md exits 0
- [ ] T007 local-alignment: Read .skilled/commands/local-alignment.md, then run /local-alignment once over the whole change as the last work before landing and repair its findings (specs/sk-code/quality-and-review-modes/006-design-and-code-review-commands/001-loop-build-review-commands/scratch/local-alignment/). Verify: the verify of local-alignment in loop.md exits 0
- [ ] T008 land: Land the work by the lead so the files sit on the remote main (.skilled/commands/review/design.md, .skilled/commands/review/code.md and .skilled/agents/review-design.md). Verify: `git fetch -q origin main && git cat-file -e origin/main:.skilled/commands/review/design.md && git cat-file -e origin/main:.skilled/commands/review/code.md && git cat-file -e origin/main:.skilled/agents/review-design.md` exits 0.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
- [ ] `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs status --packet specs/sk-code/quality-and-review-modes/006-design-and-code-review-commands/001-loop-build-review-commands` prints `"stop":"done"`
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Loop contract**: See `loop.md` and `goal.md`
<!-- /ANCHOR:cross-refs -->
