---
title: "Implementation Summary"
description: "The shared spec-gate core no longer knows Claude's report wrapper. Each classify adapter names the wrappers its runtime uses, and the Claude adapter passes task-notification, so Claude reports still never move the gate."
trigger_phrases:
  - "report provenance adapters implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "hooks-plugins-extensions/spec-gate/006-open-gaps-fixes/005-report-provenance-adapters"
    last_updated_at: "2026-12-13T16:05:56Z"
    last_updated_by: "generate-context"
    recent_action: "Moved the report wrapper name to the Claude adapter, review APPROVED"
    next_safe_action: "Commit the child, then build child 006"
    packet_purpose: "Purpose: Each adapter names the report wrappers its runtime sends, the core strips exactly those, and adding a wrapper is a one-line change in that adapter."
    blockers: []
    key_files:
      - ".skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs"
      - ".skilled/skills/system-spec-kit/runtime/hooks/claude/spec-gate-classify.mjs"
      - ".skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs"
      - ".skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-claude.test.mjs"
      - ".skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/README.md"
    session_dedup:
      fingerprint: "sha256:1ebbb83a8a5bfe0deecfd54b24bb1aad4755f20fada7dfdcff01c47c77e5bb1c"
      session_id: "scaffold-005-report-provenance-adapters"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "3e6b4884-da97-4d24-af46-8acd471d6022"
      workspace: "/Users/michelkerkmeester/worktrees/public/748-spec-gate-open-gaps-fixes"
      savedAt: "2026-12-13T16:05:56Z"
      locatorKind: "transcript_path"
      version: 1
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 005-report-provenance-adapters |
| **Completed** | 2026-12-13 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

The runtime that sends an agent report now names the wrapper that marks it, instead of the shared core holding Claude's `<task-notification>` for every runtime. On Claude nothing changes for you: a report that quotes a folder or a menu letter still never opens, answers or binds the gate.

### Phase 5: report-provenance-adapters

`operatorTextOf(text, reportWrappers)` builds its block pattern from the names it is given, escaping each one, and keeps the same line-anchored rules. With no names it returns the prompt unchanged. `classifyIntent` and `runClassifyGate` take an optional `reportWrappers` list. The Claude classify adapter defines `CLAUDE_REPORT_WRAPPERS = ['task-notification']`, carries the comment that explains why reports are stripped and passes the list. The core no longer holds the string `task-notification`.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs` | Modified | Parameterized the report strip and threaded the list through |
| `.skilled/skills/system-spec-kit/runtime/hooks/claude/spec-gate-classify.mjs` | Modified | Names and passes the Claude wrapper list |
| `.skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs` | Modified | Wrapper tests pass the list; second-wrapper, no-names and escaping tests |
| `.skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-claude.test.mjs` | Modified | Report-only payload through the real Claude hook leaves state unchanged |
| `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/README.md` | Modified | Says the adapter names the wrappers |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

DeepSeek V4.1 Flash at max effort wrote the change and tests through cli-pi on OpenScale, after the operator moved the remaining children off Luna. The orchestrating session reran both suites, ran the new tests against the pre-change core for the red proof and rewrote the README line, which sat outside the worker's write surface. `@review` returned APPROVED with one P2: no test covered the name escaping. The session added one. Its first form passed even with the escape removed, because the `includes` guard returned before the regex ran, so the session rewrote it to put a real block beside the near miss. The final form fails with the escape removed.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| An empty list means no strip, not Claude's default | A default in the core would keep the wrapper name there, which is the gap this child closes |
| Other runtimes now get their prompts unchanged | None is confirmed to deliver an agent report as a prompt, so the spec accepts this |
| Escape each name before building the pattern | A name with regex characters must match only itself |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `node --test .../spec-gate-core.test.mjs` | PASS: 176 tests, 173 pass, 0 fail, 3 skipped (169 pass before) |
| `node --test .../spec-gate-claude.test.mjs` | PASS: 15/15 (14 before) |
| Red proof: second-wrapper and no-names tests against the pre-change core | FAIL as expected: 2 fail |
| Escaping test with the escape removed | FAIL as expected |
| `rg -n "task-notification" spec-gate-core.mjs` | prints nothing |
| Review: `@review` | APPROVED, no P0 or P1, advisory score 95/100 |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Only Claude names a wrapper.** If another runtime starts delivering agent reports as prompts, its adapter must pass its own wrapper name, or those reports reach the gate. The same-turn binding rule still stops a report that quotes several folders from binding a fresh session.
2. **The filter still trusts the runtime's layout.** A report whose tags are not on lines of their own slips through, as before this change.
<!-- /ANCHOR:limitations -->

---
