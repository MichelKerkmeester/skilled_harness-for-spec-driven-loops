---
title: "Tasks: Add DeepSeek V4.1 Flash 1214 beside 1017"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "deepseek v4 1 flash 1214 alongside tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Add DeepSeek V4.1 Flash 1214 beside 1017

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

`RT` is `.skilled/skills/system-deep-loop/runtime`. `CD` is `.skilled/hooks/cli-dispatch`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Check 1214 on all four providers live (`GET /v1/models` and a one-token request). Verify: only llmgateway lists a dated 1214 id, and opencode-go serves it as the plain id.
- [x] T002 Capture the baseline (`$RT`, `$CD`). Verify: vitest prints 419 passed and node --test prints pass 58.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Add the 1214 ids and the pin (`$RT/lib/deep-loop/executor-config.ts`, `$RT/scripts/fanout-run.cjs`). Verify: `rg -c 1214` prints a count in both files.
- [x] T004 Add the Vibe alias (`.vibe/config.toml`, `$CD/lib/dispatch-rule-checks.mjs`, `cli-mistral-vibe/hard-rules.json`). Verify: hard-rules.json parses.
- [x] T005 Add the OpenScale and Mistral rows (`.pi/models.json`, `.pi/settings.json`, `opencode.json`, `~/.pi/agent/settings.json`). Verify: `pi --list-models` shows the OpenScale 1214 row.
- [x] T006 Update the roster tests and docs (three test files, ten docs). Verify: the suites pass.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T007 Rerun the suites and the typecheck (`$RT`, `$CD`). Verify: 419 passed, pass 58, and tsc prints no error.
- [x] T008 Run Vibe live on both aliases. Verify: `deepseek-flash` exits 0 finished, and `deepseek-flash-1214` gets `400 Invalid model` from Mistral.
- [x] T009 Check that OpenCode resolves the OpenScale row. Verify: `opencode models --standalone` lists `openscale/deepseek/deepseek-v4.1-flash-1214`.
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
