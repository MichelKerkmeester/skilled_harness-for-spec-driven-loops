---
title: "Tasks: Codex connectors and code_mode approval"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "codex connectors and mcp approval tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Codex connectors and code_mode approval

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

`L` is `.skilled/hooks/cli-dispatch/lib/`. The stub is a local HTTP server on `127.0.0.1:8765` that saves each request body and answers 400.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Capture a repo Codex request through the stub with connectors on (`.codex/config.toml`). Verify: the saved request is 1,618,905 bytes with 28 tools, `mcp__codex_apps__clickup` among them.
- [x] T002 Reproduce the hook refusal on a variable output target (`L/dispatch-rule-checks.mjs`). Verify: the stdin check returns `false` for `codex exec -m x PONG </dev/null > $D/run.log 2>&1`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Add `apps = false` under `[features]` (`.codex/config.toml`). Verify: the stub capture with connectors on in the user config is 104,263 bytes with 13 tools and no `mcp__codex_apps__` tool.
- [x] T004 Add `default_tools_approval_mode = "approve"` to `code_mode` (`.codex/config.toml`). Verify: a real `codex exec` run's `list_tools` call ends `completed` and returns 336 tools.
- [x] T005 Return stripped redirections on the retry path (`L/dispatch-audit.mjs`). Verify: the stdin check returns `true` for the T002 command.
- [x] T006 Add a variable-target test (`L/dispatch-rule-checks.test.mjs`). Verify: `node --test L/dispatch-rule-checks.test.mjs` prints `pass 59` and `fail 0`.
- [x] T007 [P] Add the approval step to Codex registration (`.skilled/commands/doctor/assets/doctor-mcp-install.yaml`). Verify: the YAML parses and `rg -c default_tools_approval_mode` on it prints 1.
- [x] T008 [P] Add two troubleshooting rows (`.skilled/skills/system-cli-orchestration/cli-codex/references/cli-reference.md`). Verify: `rg -c 'approval policy is never|apps = false'` on it prints 2.
- [x] T009 [P] Describe both settings (`.codex/SYNC.md`). Verify: `rg -c 'pre-approves'` on it prints 1.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T010 Run the audit suite (`L/dispatch-audit.test.mjs`). Verify: `npx vitest run hooks/cli-dispatch/lib/dispatch-audit.test.mjs` from `.skilled` prints `132 passed`.
- [x] T011 Run the neighbouring hook suites (`.skilled/hooks/cli-dispatch/`). Verify: the pi suite prints `311 passed`, the codex suite `7 passed` and `process-env-dump.test.mjs` `pass 7`.
- [x] T012 Feed both commands to the real Claude preflight hook (`.skilled/hooks/cli-dispatch/claude/dispatch-preflight-lint.mjs`). Verify: the redirected command prints nothing and the unredirected one prints a `deny` decision.
- [x] T013 Run the MCP doctor (`.skilled/commands/doctor/scripts/mcp-doctor.sh`). Verify: `--json` reports `fail 0` and the Codex wiring check `PASS`.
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
