---
title: "Feature Specification: Codex connectors and code_mode approval"
description: "Repo Codex runs sent every ChatGPT app connector's tool schemas with each request, headless codex exec refused every code_mode call, and the cli-codex stdin hook refused correctly redirected dispatches. This packet makes repo Codex runs use code mode only and fixes the hook."
trigger_phrases:
  - "codex connectors and mcp approval"
  - "codex apps false project config"
  - "codex exec mcp approval policy never"
  - "stdin redirect hook variable target"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Codex connectors and code_mode approval

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-16 |
| **Branch** | `main` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
A user signed into ChatGPT who runs Codex in this repo sends every linked app connector's full tool schemas with each request, so a one-word prompt cost 426,833 input tokens. Headless `codex exec` runs with approval policy `never` and refused every `code_mode` call with `MCP tool call requires approval, but approval policy is never`. The cli-codex stdin hook also refused a correctly redirected `codex exec` whenever an output target held a `$` variable.

### Purpose
Repo Codex runs reach external tools through code mode only, code mode works in headless runs, and the stdin hook judges the redirect the shell actually applies.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
The stdin check, called directly on a redirected dispatch with a variable output target, before the fix:
```text
$ node t2.mjs
false "codex exec -m x PONG </dev/null > $D/run.log 2>&1"
true "codex exec -m x PONG </dev/null > r.log 2>&1; echo exit=$?"
true "export K=x\ncodex exec -m x PONG </dev/null"
false "codex exec -m x PONG </dev/null > \"$D/run.log\" 2>&1"
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Turn off ChatGPT app connectors in the repo's Codex project config.
- Pre-approve the `code_mode` server's tools in the repo's Codex project config.
- Return the redirections the dispatch resolver strips on its retry, so the stdin rule sees `</dev/null`.
- Teach the `/doctor:mcp` install step to write the same approval for other repos.
- Document both Codex symptoms in the cli-codex troubleshooting table and in `.codex/SYNC.md`.

### Out of Scope
- An OpenCode Go or other third-party provider profile - the operator keeps that in a personal user config, never in the repo.
- Disabling the user-level OpenAI plugins and `node_repl` - those live in each user's own `~/.codex/config.toml`.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.codex/config.toml` | Modify | `apps = false` and `default_tools_approval_mode = "approve"` on `code_mode` |
| `.skilled/hooks/cli-dispatch/lib/dispatch-audit.mjs` | Modify | Put stripped redirections back on the resolved dispatch text |
| `.skilled/hooks/cli-dispatch/lib/dispatch-rule-checks.test.mjs` | Modify | Test for a variable output target |
| `.skilled/commands/doctor/assets/doctor-mcp-install.yaml` | Modify | Codex registration also sets the approval mode |
| `.skilled/skills/system-cli-orchestration/cli-codex/references/cli-reference.md` | Modify | Two troubleshooting rows |
| `.codex/SYNC.md` | Modify | Describe both settings |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | The project config alone keeps connector tools out of a repo Codex request, even when the user config enables them | A stub-captured request with connectors on in the user config holds no `mcp__codex_apps__` tool |
| REQ-002 | Headless `codex exec` in the repo can call `code_mode` | A real run's `mcp_tool_call` for `list_tools` ends `completed` with no error |
| REQ-003 | The stdin rule passes a redirected dispatch whose output target is a variable and still refuses one with no redirect | The new test passes and the real Claude preflight hook allows the first and denies the second |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-004 | `/doctor:mcp` install writes the approval mode into other repos' Codex config | `rg -n default_tools_approval_mode .skilled/commands/doctor/assets/doctor-mcp-install.yaml` prints one line and the YAML parses |
| REQ-005 | Both Codex symptoms are documented where a user troubleshoots | `rg -n 'approval policy is never' .skilled/skills/system-cli-orchestration/cli-codex/references/cli-reference.md` prints one line |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: With connectors on in the user config, the captured repo request falls from 1,618,905 bytes to about 104 KB.
- **SC-002**: `dispatch-rule-checks.test.mjs` passes 59/59 and `dispatch-audit.test.mjs` passes 132/132.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Codex 0.177 honoring `apps` and `default_tools_approval_mode` at project scope | A Codex release could rename either key | Both keys were checked against a live 0.177.4 capture, and `/doctor:mcp` reports the wiring |
| Risk | Pre-approving `code_mode` lets a headless run call any code-mode tool without a prompt | Med | Matches the allow-all permission OpenCode already gives code mode, and the Codex sandbox still governs shell and file writes |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- None
<!-- /ANCHOR:questions -->

---
