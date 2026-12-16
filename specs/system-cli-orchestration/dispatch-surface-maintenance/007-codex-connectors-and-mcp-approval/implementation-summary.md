---
title: "Implementation Summary"
description: "Repo Codex runs now send no ChatGPT connector schemas, can call code_mode headlessly, and the stdin hook no longer refuses a redirected dispatch with a variable output target."
trigger_phrases:
  - "codex connectors and mcp approval implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-cli-orchestration/dispatch-surface-maintenance/007-codex-connectors-and-mcp-approval"
    last_updated_at: "2026-12-16T16:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Shipped config, resolver fix, install step and docs; all suites green"
    next_safe_action: "Commit the six files with the packet docs"
    blockers: []
    key_files:
      - ".codex/config.toml"
      - ".skilled/hooks/cli-dispatch/lib/dispatch-audit.mjs"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-007-codex-connectors-and-mcp-approval"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 1 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 007-codex-connectors-and-mcp-approval |
| **Completed** | 2026-12-16 |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A one-word Codex prompt in this repo used to cost 426,833 input tokens for anyone signed into ChatGPT. It now sends about 104 KB, and headless `codex exec` can call code mode instead of refusing it.

### Codex connectors and code_mode approval

Codex in this repo now reaches external tools the way the other runtimes do, through code mode only. ChatGPT app connectors stay off whatever your user config says, and code mode's tools are pre-approved so a run with approval policy `never` can use them. You can also write a dispatch's output to a `$VAR` path again without the cli-codex hook refusing it.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.codex/config.toml` | Modified | `apps = false` and `default_tools_approval_mode = "approve"` on `code_mode` |
| `.skilled/hooks/cli-dispatch/lib/dispatch-audit.mjs` | Modified | The redirect-stripping retry returns the redirections it stripped |
| `.skilled/hooks/cli-dispatch/lib/dispatch-rule-checks.test.mjs` | Modified | Variable output target test |
| `.skilled/commands/doctor/assets/doctor-mcp-install.yaml` | Modified | Codex registration sets the approval mode in other repos |
| `.skilled/skills/system-cli-orchestration/cli-codex/references/cli-reference.md` | Modified | Two troubleshooting rows |
| `.codex/SYNC.md` | Modified | Describes both settings |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

A local stub provider recorded the request Codex sends, first with connectors on and then with the project `apps = false`, so the config effect was measured with no model call. A real OpenCode Go run then called `code_mode` before and after the approval key. The hook fix was reproduced against the check directly, covered by a new test, and confirmed through the real Claude preflight hook.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Put both keys in the project config, not a user config | Every repo user gets them, and the stub capture showed the project key wins over a user config that enables connectors |
| Append the stripped redirections rather than return the unstripped segment | The retry can unwrap a wrapper such as `timeout`, so the unwrapped text plus the outer redirections is what the executor really runs with |
| Keep the third-party provider profile out of the repo | The operator wants it personal, and nothing in this packet depends on the provider |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Stub capture, connectors on in the user config | PASS: 1,618,905 bytes and 28 tools without the project key, 104,263 bytes and 13 tools with it |
| Real `codex exec` `code_mode` call | PASS: before, `MCP tool call requires approval, but approval policy is never`. After, `list_tools` completed with 336 tools |
| `node --test dispatch-rule-checks.test.mjs` | PASS: 59/59, baseline 58/58 |
| `npx vitest run dispatch-audit.test.mjs` | PASS: 132/132, unchanged |
| Neighbouring hook suites | PASS: pi 311/311, codex 7/7, process-env-dump 7/7 |
| Real Claude preflight hook | PASS: redirected `$D/run.log` dispatch allowed, unredirected one denied |
| `mcp-doctor.sh --json` | PASS: 15 pass, 0 fail. Its 2 warnings, a stale code-mode build and missing Obsidian and Webflow keys, predate this packet |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **User-level connectors outside the repo stay on.** The project key covers runs inside this repo only. Set `apps = false` in `~/.codex/config.toml` to drop them everywhere.
<!-- /ANCHOR:limitations -->

---
