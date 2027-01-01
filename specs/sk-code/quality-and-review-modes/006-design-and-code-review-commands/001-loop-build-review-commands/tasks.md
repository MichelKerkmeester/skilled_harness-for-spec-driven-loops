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

- [ ] T001 review-contract: Write the contract of both reviews (.skilled/skills/sk-code/sk-code-review/references/review-contract.md). Verify: `test -s .skilled/skills/sk-code/sk-code-review/references/review-contract.md && rg -q 'P0' .skilled/skills/sk-code/sk-code-review/references/review-contract.md` exits 0.
- [ ] T002 review-design-agent: Create the read-only review-design agent with write, edit and task denied in its frontmatter, written through /create:agent (.skilled/agents/review-design.md). Verify: `test -f .skilled/agents/review-design.md && rg -q 'review-design' .skilled/agents/agent-registry.json && rg -q 'write: deny' .skilled/agents/review-design.md && rg -q 'edit: deny' .skilled/agents/review-design.md && rg -q 'task: deny' .skilled/agents/review-design.md && out=$(python3 .skilled/skills/sk-doc/shared/scripts/validate_document.py .skilled/agents/review-design.md --type agent 2>&1) && ! printf '%s' "$out" | grep -q 'Warnings (' && python3 .skilled/skills/sk-doc/shared/scripts/check_authored_name_kebab.py .skilled/agents/review-design.md && out=$(python3 .skilled/skills/sk-doc/shared/scripts/extract_structure.py .skilled/agents/review-design.md 2>&1) && ! printf '%s' "$out" | grep -q '"severity": "warning"'` exits 0.
- [ ] T003 review-agent-update: Change the review agent so it names the shared contract (.skilled/agents/review.md). Verify: `rg -q 'review-contract' .skilled/agents/review.md && out=$(python3 .skilled/skills/sk-doc/shared/scripts/validate_document.py .skilled/agents/review.md --type agent 2>&1) && ! printf '%s' "$out" | grep -q 'Warnings (' && python3 .skilled/skills/sk-doc/shared/scripts/check_authored_name_kebab.py .skilled/agents/review.md && out=$(python3 .skilled/skills/sk-doc/shared/scripts/extract_structure.py .skilled/agents/review.md 2>&1) && ! printf '%s' "$out" | grep -q '"severity": "warning"'` exits 0.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Commands and routing

- [ ] T004 review-commands: Create both commands with their presentation and workflow assets and the Figma reader step in /review:design only, written through /create:command (.skilled/commands/review/design.md and .skilled/commands/review/code.md). Verify: `test -f .skilled/commands/review/design.md && test -f .skilled/commands/review/code.md && test -f .skilled/commands/review/assets/review-design-presentation.txt && test -f .skilled/commands/review/assets/review-code-presentation.txt && test -f .skilled/commands/review/assets/review-design.yaml && test -f .skilled/commands/review/assets/review-code.yaml && rg -q 'mcp-figma' .skilled/commands/review/design.md && out=$(python3 .skilled/skills/sk-doc/shared/scripts/validate_document.py .skilled/commands/review/design.md --type command 2>&1) && ! printf '%s' "$out" | grep -q 'Warnings (' && out=$(python3 .skilled/skills/sk-doc/shared/scripts/validate_document.py .skilled/commands/review/code.md --type command 2>&1) && ! printf '%s' "$out" | grep -q 'Warnings (' && python3 .skilled/skills/sk-doc/shared/scripts/check_authored_name_kebab.py .skilled/commands/review/design.md && python3 .skilled/skills/sk-doc/shared/scripts/check_authored_name_kebab.py .skilled/commands/review/code.md && out=$(python3 .skilled/skills/sk-doc/shared/scripts/extract_structure.py .skilled/commands/review/design.md 2>&1) && ! printf '%s' "$out" | grep -q '"severity": "warning"' && out=$(python3 .skilled/skills/sk-doc/shared/scripts/extract_structure.py .skilled/commands/review/code.md 2>&1) && ! printf '%s' "$out" | grep -q '"severity": "warning"'` exits 0.
- [ ] T005 routing-mirrors-docs: Route the commands, mirror them to the runtimes and update the docs, the root README.md and every surface that lists commands or agents included (.skilled/commands/README.txt, README.md and the runtime mirror files). Verify: `rg -q 'review:design' .skilled/commands/README.txt && rg -q 'review:code' .skilled/commands/README.txt && rg -q 'review:design' README.md && rg -q 'review:code' README.md && rg -q 'review-design' README.md && rg -q 'review-design' .skilled/agents/README.txt && rg -q 'review-design' .claude/agents/README.txt && rg -q 'review-contract' .claude/agents/review.md && test -f .claude/agents/review-design.md && test -e .claude/commands/review/design.md && test -e .claude/commands/review/code.md && test -e .opencode/commands/review && test -f .codex/agents/review-design.toml && test -f .pi/agents/review-design.md && test -f .vibe/agents/review-design.toml && test -f .codex/prompts/review-design.md && test -f .codex/prompts/review-code.md && test -f .pi/prompts/review-design.md && test -f .pi/prompts/review-code.md && test -f .vibe/prompts/review-design.md && test -f .vibe/prompts/review-code.md && node .skilled/commands/doctor/scripts/command-catalog-mirror-check.cjs && node .skilled/commands/doctor/scripts/agent-roster-mirror-check.cjs && node .skilled/bin/sync-agent-roster.cjs --check && out=$(python3 .skilled/skills/sk-doc/shared/scripts/validate_document.py .claude/agents/review-design.md --type agent 2>&1) && ! printf '%s' "$out" | grep -q 'Warnings (' && python3 .skilled/skills/sk-doc/shared/scripts/check_authored_name_kebab.py .claude/agents/review-design.md && out=$(python3 .skilled/skills/sk-doc/shared/scripts/extract_structure.py .claude/agents/review-design.md 2>&1) && ! printf '%s' "$out" | grep -q '"severity": "warning"' && out=$(python3 .skilled/skills/sk-doc/shared/scripts/validate_document.py .claude/agents/review.md --type agent 2>&1) && ! printf '%s' "$out" | grep -q 'Warnings (' && python3 .skilled/skills/sk-doc/shared/scripts/check_authored_name_kebab.py .claude/agents/review.md && out=$(python3 .skilled/skills/sk-doc/shared/scripts/extract_structure.py .claude/agents/review.md 2>&1) && ! printf '%s' "$out" | grep -q '"severity": "warning"'` exits 0.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Trial, alignment and landing

- [ ] T006 trial-both-commands: Run a real trial of both commands with and without a spec folder and leave four PASS lines in the record, one each for design with-folder, design no-folder, code with-folder and code no-folder (specs/sk-code/quality-and-review-modes/006-design-and-code-review-commands/001-loop-build-review-commands/scratch/trial-record.md). Verify: `test -s specs/sk-code/quality-and-review-modes/006-design-and-code-review-commands/001-loop-build-review-commands/scratch/trial-record.md && rg -q '^PASS design with-folder' specs/sk-code/quality-and-review-modes/006-design-and-code-review-commands/001-loop-build-review-commands/scratch/trial-record.md && rg -q '^PASS design no-folder' specs/sk-code/quality-and-review-modes/006-design-and-code-review-commands/001-loop-build-review-commands/scratch/trial-record.md && rg -q '^PASS code with-folder' specs/sk-code/quality-and-review-modes/006-design-and-code-review-commands/001-loop-build-review-commands/scratch/trial-record.md && rg -q '^PASS code no-folder' specs/sk-code/quality-and-review-modes/006-design-and-code-review-commands/001-loop-build-review-commands/scratch/trial-record.md` exits 0.
- [ ] T007 local-alignment: Read .skilled/commands/local-alignment.md, then run /local-alignment once over the whole change as the last work before landing and repair its findings (specs/sk-code/quality-and-review-modes/006-design-and-code-review-commands/001-loop-build-review-commands/scratch/local-alignment/). Verify: `test -s specs/sk-code/quality-and-review-modes/006-design-and-code-review-commands/001-loop-build-review-commands/scratch/local-alignment/report.md && test -s specs/sk-code/quality-and-review-modes/006-design-and-code-review-commands/001-loop-build-review-commands/scratch/local-alignment/findings.json && test -s specs/sk-code/quality-and-review-modes/006-design-and-code-review-commands/001-loop-build-review-commands/scratch/local-alignment/fix-plan.md && rg -q '^# Alignment report:' specs/sk-code/quality-and-review-modes/006-design-and-code-review-commands/001-loop-build-review-commands/scratch/local-alignment/report.md && rg -q '^- Findings: [0-9]' specs/sk-code/quality-and-review-modes/006-design-and-code-review-commands/001-loop-build-review-commands/scratch/local-alignment/report.md` exits 0.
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
