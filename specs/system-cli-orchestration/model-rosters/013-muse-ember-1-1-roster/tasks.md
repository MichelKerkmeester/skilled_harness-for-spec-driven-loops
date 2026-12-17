---
title: "Tasks: Add Muse Ember 1.1 to cli-opencode, cli-pi and the deep loop at every effort level"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "muse ember 1 1 roster tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Add Muse Ember 1.1 to cli-opencode, cli-pi and the deep loop at every effort level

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

- [x] T001 List the Muse Ember ids on both CLIs. Verify: `opencode models` lists `opencode-go/muse-ember-1.1` and `opencode/muse-ember-1.1-free`, and `pi --list-models` lists only the two `-free` ids.
- [x] T002 Probe each candidate id live. Verify: OpenCode replies `OK` on `opencode-go/muse-ember-1.1`, and Pi answers `410 ModelDeprecated` on the opencode-go `-free` id.
- [x] T003 Survey other model lists. Verify: `rg` finds no OpenCode allowlist, no dispatch-hook or benchmark allowlist, and an OpenAI-only `run-cost.ts` table.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T004 Add the roster and effort rows to cli-opencode (`cli-opencode/references/`). Verify: `rg -n 'muse-ember-1.1#high'` finds the `-m` example.
- [x] T005 Add the roster row, effort section, tool line and nine-id playbook count to cli-pi (`cli-pi/`). Verify: `rg -c 'muse-ember-1.1' cli-pi/references/providers-and-models.md` is above 0.
- [x] T006 Declare the model in `.pi/models.json` and add it to both `enabledModels` lists. Verify: `pi --list-models` with the clone's `models.json` lists `opencode-go  muse-ember-1.1`.
- [x] T007 Add the id to the four cli-pi fan-out literals and their tests (`executor-config.ts`, `fanout-run.cjs`). Verify: the roster tests pass.
- [x] T008 Correct the `models.json` claims in `.pi/custom-providers.md`, `.pi/SYNC.md` and cli-pi SKILL.md. Verify: `rg 'holds only|carries only' .pi/*.md` prints nothing.
- [x] T009 Bump three versions and write three changelog entries. Verify: `validate_document.py` reports 0 issues for each entry.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T010 Smoke-dispatch at every level on both CLIs. Verify: Pi at `off` and `minimal` through `max`, and OpenCode at `#minimal` through `#max`, each print `OK` with exit 0.
- [x] T011 Run the deep-loop gates. Verify: `typecheck` and `typecheck:tests` exit 0, and the executor-config, fanout-run and combo-matrix suites pass 366 of 366.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---
