---
title: "Tasks: Retire OpenScale, llmgateway and GLM 5.3 routes; opencode-go keeps DeepSeek V4.1 Flash only"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "retire openscale llmgateway glm tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Retire OpenScale, llmgateway and GLM 5.3 routes; opencode-go keeps DeepSeek V4.1 Flash only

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

- [x] T001 Capture green baselines before any edit (deep-loop, dispatch-rule, behavior benchmark, cli-opencode suites). Verify: each suite printed zero failures before the change.
- [x] T002 Snapshot the original OpenScale files and the global pi config (earlier session scratchpad). Verify: `git diff` is the primary diff for tracked files.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Cut the cli-pi and Vibe allowlists, provider maps, Flash pin and env prefix (`executor-config.ts`, `executor-audit.ts`, `fanout-run.cjs`). Verify: `npm run -s typecheck` exits 0.
- [x] T004 Drop the OpenScale provider and extra opencode-go ids from the runtime configs and delete `openscale-slot.sh` (`opencode.json`, `.pi/*.json`, `.vibe/config.toml`). Verify: `rg -i openscale opencode.json .pi/models.json` prints nothing.
- [x] T005 Rename the benchmark leg to `pi-opencode-go-flash` and remove its slot code (`behavior-bench-run.cjs`). Verify: behavior benchmark node suite prints `# fail 0`.
- [x] T006 Move test fixtures, hard rules, hooks and the orchestrate agent mirrors off the retired ids. Verify: `check-agent-mirror-sync.cjs` prints `OK`.
- [x] T007 [P] Rewrite the current docs through five DeepSeek V4.1 Flash workers plus scripted id swaps, each diff reviewed. Verify: the retired-route search over non-history files returns only intended matches.
- [x] T008 Regenerate the trigger index, its sidecars and the advisor skill graph. Verify: `generate-trigger-index.mjs --check` exits 0.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T009 Run the full deep-loop runtime suite (`.skilled/skills/system-deep-loop/runtime`). Verify: `npx vitest run` prints zero failed tests.
- [x] T010 Run the node suites (dispatch-rule, behavior benchmark, cli-opencode, session-handover). Verify: each prints `# fail 0`.
- [x] T011 Validate every touched playbook package (`validate-playbook-package.cjs`). Verify: each touched package passes apart from violations that predate this change.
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
