---
title: "Tasks: Add GPT-6.3 Astra and GPT-6.2 Sol to cli-codex, cli-opencode and cli-pi through the openai provider"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "gpt 6 3 astra roster tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Add GPT-6.3 Astra and GPT-6.2 Sol to cli-codex, cli-opencode and cli-pi through the openai provider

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

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Confirm both ids in the Codex catalog (`~/.codex/models_cache.json`). Verify: the cache lists slugs `gpt-6.3-astra` and `gpt-6.2-sol`.
- [x] T002 [P] Confirm both ids in OpenCode and Pi. Verify: `opencode models` lists the four `openai/` slugs, and `pi --list-models` lists both under `openai`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Add both ids to the cli-codex roster docs (`cli-codex/`). Verify: `rg -c 'gpt-6.3-astra' cli-codex/references/providers-and-models.md` prints 3, one roster row, one ceiling row and the ladder note.
- [x] T004 Add both rows to the cli-opencode GPT grid (`cli-opencode/references/`). Verify: `rg -n 'openai/gpt-6.3-astra-fast'` finds the grid row.
- [x] T005 Add both ids to the cli-pi roster, allowlists and provider map (`cli-pi/`, `executor-config.ts`, `fanout-run.cjs`). Verify: the roster tests pass.
- [x] T006 Add both as `openai` fast-mode targets (`.pi/extensions/pi-fast-mode-w-subagent-support/`). Verify: the extension suite passes.
- [x] T007 Bump versions and write three changelog entries. Verify: `validate_document.py` reports 0 issues for each entry.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [B] T008 Smoke-dispatch each new model on each CLI. Verify: Codex, OpenCode and Pi each print `OK` with exit 0. Blocked: all six dispatches reached OpenAI and stopped on the ChatGPT usage limit, which Codex said resets at 11:26 on 2026-12-17.
- [x] T009 Run the deep-loop gates. Verify: `typecheck` and `typecheck:tests` exit 0, and the executor-config, fanout-run and combo-matrix suites pass 365 of 365.
- [x] T010 Run the fast-mode extension gates. Verify: vitest passes 81 of 81 in 7 files, and `tsc --noEmit` prints nothing.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [x] Manual verification passed
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---
