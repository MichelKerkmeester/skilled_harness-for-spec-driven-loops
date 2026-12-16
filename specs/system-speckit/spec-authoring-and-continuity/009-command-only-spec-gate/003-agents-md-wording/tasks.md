---
title: "Tasks: Phase 3: agents-md-wording"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "agents md wording tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 3: agents-md-wording

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`

`A` is `AGENTS.md`. `M` is `.skilled/commands/doctor/assets/agents-md-manifest.json`. `G` is `.skilled/commands/doctor/scripts/agents-md-manifest.cjs`. `K` is `.skilled/commands/doctor/scripts/agents-md-check.cjs`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Record the baseline generator check (`$G`, `$A`, `$M`). Verify: `node $G --check` exits 0 and prints `PASS: 43 sections, 27 pins, derived matches AGENTS.md` and `Budget: 15490 / 16384 bytes to the last anchor, 27455 / 32768 bytes total, 44 history bodies`.
- [x] T002 [P] Record the baseline check engine result (`$K`). Verify: `node $K` exits 0 and prints `STATUS=OK rows=12 findings=0 unknown=0`, with A10 pointer missing for `CLAUDE.md` reported as INFO.
- [x] T003 [P] Confirm the five passage lines and history baseline (`$A`, `$M`). Verify: `rg -n '^#### GATE 3:|^#### CONSOLIDATED QUESTION PROTOCOL|^#### VIOLATION RECOVERY|^#### MEMORY SAVE RULE|^## 6\. ' $A` lists lines 73, 98, 101, 137 and 233, and `node -p "[require('./$M').derived.history.length, require('./$M').derived.history.filter((x)=>x.body.startsWith('#### GATE 3:')).map((x)=>x.sha256.slice(0,12)).join(',')].join(' ')"` prints `44 bbfcdfd10759,df7bb3f223b9,8c891f2a582c`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T004 Insert the quoted command-only bullet into the Gate 3 block after line 74 and replace the final sentence of the Act on the hook bullet at line 76 with the quoted sentence (`$A`). Verify: `rg -n 'Command-only mode:|except in command-only mode' $A` prints the new bullet line and the amended act-on-hook line.
- [x] T005 Replace the Consolidated Question Protocol body at line 99 with the quoted target line (`$A`). Verify: `rg -n "the command's setup question goes first and ordinary turns ask none" $A` prints one line.
- [x] T006 Replace the Violation Recovery body at line 102 with the quoted target line (`$A`). Verify: `rg -n 'In command-only mode with no command invoked, do not ask and continue' $A` prints one line.
- [x] T007 Replace the two Memory Save Rule bullets at lines 139 and 140 with the quoted target lines (`$A`). Verify: `rg -n "spec-integrated command's setup|except in command-only mode with no command invoked" $A` prints two lines.
- [x] T008 Replace the section 6 opening paragraph at line 235 with the quoted target paragraph (`$A`). Verify: `rg -n 'With `SYSTEM_SPEC_GATE_COMMAND_ONLY` enabled and no spec-integrated command invoked' $A` prints one line and `rg -c 'SYSTEM_SPEC_GATE_COMMAND_ONLY' $A` prints 3.
- [x] T009 Confirm headings, pinned tokens and command names survive (`$A`). Verify: `rg -n 'gate-3-classifier.ts|classifyPrompt|AI_SESSION_CHILD=1' $A` prints the three original lines, `rg -c '^#### GATE 3:|^#### CONSOLIDATED QUESTION PROTOCOL|^#### VIOLATION RECOVERY|^#### MEMORY SAVE RULE|^## 6\. ' $A` prints 5 and `rg -o '/create:(feature-catalog|manual-testing-playbook|sk-skill|skill-parent)' $A | sort -u | wc -l` prints 4.
- [x] T010 Regenerate the manifest with the source identity environment (`$M`). Verify: `GITHUB_REPOSITORY=MichelKerkmeester/skilled-agent-harness_spec-driven-loops GITHUB_WORKSPACE="$PWD" node $G --write` exits 0 and prints `WROTE: 43 sections, 27 pins, 45 history bodies to`.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T011 Run the generator check (`$G`). Verify: `node $G --check` exits 0 and prints `PASS: 43 sections, 27 pins, derived matches AGENTS.md` and `Budget: 16354 / 16384 bytes to the last anchor, 28538 / 32768 bytes total, 45 history bodies`.
- [x] T012 Run the check engine in both modes (`$K`). Verify: `node $K` exits 0 and prints `STATUS=OK rows=12 findings=0 unknown=0`, and `node $K --source` prints `A12 template purity: block empty and the derived copy is fresh   (PASS)`.
- [x] T013 Confirm history is generator-owned (`$M`). Verify: `node -p "[require('./$M').derived.history.length, require('./$M').derived.history.filter((x)=>x.body.startsWith('#### GATE 3:')).map((x)=>x.sha256.slice(0,12)).join(',')].join(' ')"` prints `45 bbfcdfd10759,df7bb3f223b9,8c891f2a582c`.
- [x] T014 Confirm scope and plain prose (`$A`, `$M`). Verify: `git diff --name-only -- $A .skilled/commands` prints only `$A` and `$M`, `git diff -- $A | rg '^\+' | rg ';|, and |, or '` prints no line and `git diff -- $A | rg '^\+' | python3 -c "import sys; print(sum(chr(8212) in line for line in sys.stdin))"` prints 0.
- [x] T015 Write `implementation-summary.md` with the baseline and final outputs. Verify: `rg -o 'YOUR_VALUE_HERE' implementation-summary.md | wc -l` prints 0.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed: generator check and check engine both exit 0 with the expected lines
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance criteria**: See `acceptance-criteria.md`
- **Research**: `../research/research.md` ranked step 4 and the `AGENTS.md / CLAUDE.md wording` section
<!-- /ANCHOR:cross-refs -->

---

## Verification Checklist

<!-- ANCHOR:protocol -->
## Verification Protocol

| Priority | Handling | Completion Impact |
|----------|----------|-------------------|
| **[P0]** | HARD BLOCKER | Cannot claim done until complete |
| **[P1]** | Required | Must complete OR get user approval |
| **[P2]** | Optional | Can defer with documented reason |

A blocked task is marked `[B]` with the blocking command output pasted under it.
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] `spec.md` lists REQ-001 to REQ-011 and the five passages with target wording.
- [x] CHK-002 [P0] `plan.md` names the generator guard, the 16354 byte budget and the 45-body history.
- [x] CHK-003 [P1] Baseline generator check and check engine outputs are recorded.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] Added prose carries no em dash, no semicolon and no serial comma: `git diff -- AGENTS.md | rg '^\+' | rg ';|, and |, or '` prints no line and `git diff -- AGENTS.md | rg '^\+' | python3 -c "import sys; print(sum(chr(8212) in line for line in sys.stdin))"` prints 0.
- [x] CHK-011 [P0] All five headings stay unchanged and `gate-3-classifier.ts`, `classifyPrompt` and `AI_SESSION_CHILD=1` remain in the Gate 3 block.
- [x] CHK-012 [P1] The manifest `derived` key is produced by `--write` and never hand-edited.
- [x] CHK-013 [P1] No spec path or task id is embedded in `AGENTS.md` or the manifest: `rg -n 'specs/|T0[0-9]{3}|REQ-' AGENTS.md` adds no line from this change.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] Every `acceptance-criteria.md` row is `Met` with its observed evidence.
- [x] CHK-021 [P0] `node .skilled/commands/doctor/scripts/agents-md-manifest.cjs --check` exits 0 with the PASS line and the 16354 / 16384, 28538 / 32768, 45 histories Budget line.
- [x] CHK-022 [P0] `node .skilled/commands/doctor/scripts/agents-md-check.cjs` exits 0 with `STATUS=OK rows=12 findings=0 unknown=0` and `--source` reports A12 PASS.
- [x] CHK-023 [P1] History retains the three older Gate 3 `ASKED FIRST` bodies and reports 45 total bodies.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No secret or credential is read or written: the change edits public template prose and generated hashes.
- [x] CHK-031 [P0] The wording never claims the switch changes `SYSTEM_SPEC_GATE_ENFORCE`.
- [x] CHK-032 [P1] N/A for auth: the change has no auth surface.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] `spec.md`, `plan.md` and `tasks.md` name the same five passages and the same target numbers.
- [x] CHK-041 [P1] The decision that `~/.claude/CLAUDE.md` and downstream copies are not refreshed in this phase is recorded.
- [x] CHK-042 [P2] The Barter overlay copy at `barter/ai-speckit/overlays/root/AGENTS.md:73` stays tracked by phase 006.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Only `AGENTS.md` and `.skilled/commands/doctor/assets/agents-md-manifest.json` change outside packet docs.
- [x] CHK-051 [P1] No temporary probe or flag file is left in the repository.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 9 | 9/9 |
| P1 Items | 9 | 9/9 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-16
<!-- /ANCHOR:summary -->
