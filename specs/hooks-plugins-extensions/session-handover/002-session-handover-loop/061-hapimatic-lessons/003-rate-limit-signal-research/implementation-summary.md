---
title: "Implementation Summary"
description: "Completed research packet for whether the five runtimes expose a machine-readable rate-limit signal a hook, plugin or wrapper can read, ending in a Drop verdict on a defer-the-hop grace."
trigger_phrases:
  - "rate limit signal research implementation summary"
  - "rate limit hop grace verdict summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "hooks-plugins-extensions/session-handover/002-session-handover-loop/061-hapimatic-lessons/003-rate-limit-signal-research"
    last_updated_at: "2026-12-17T09:44:18Z"
    last_updated_by: "pi"
    recent_action: "Closed the research packet with per-runtime findings and a Drop verdict"
    next_safe_action: "None; the packet is closed and no build child follows the Drop verdict"
    blockers: []
    key_files:
      - "spec.md"
      - "research.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "2026-12-17-003-rate-limit-signal-research"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions:
      - "Yes on every runtime. A wrapper or plugin can read a machine-readable rate-limit signal, but only pi and opencode expose it at hook or plugin level; claude, codex and vibe expose it only through wrapper or API surfaces."
      - "Drop the defer-the-hop grace: the old session and the next hop share the same account limit, and the hook-level signal is not uniform across the five runtimes."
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
| **Spec Folder** | 003-rate-limit-signal-research |
| **Completed** | 2026-12-17 |
| **Status** | Complete |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

`research.md` records the question, the method, a per-runtime table for claude, codex, opencode, pi and vibe, and one verdict on whether a defer-the-hop rate-limit grace is worth building. All five runtimes expose a machine-readable rate-limit signal, but only Pi's extension event `after_provider_response` and OpenCode's plugin events `session.error`/`message.updated` deliver it to a hook or plugin; Claude's `rate_limit_event`, Codex's `account/rateLimits/updated` snapshot and Vibe's `session_retry_updated` are wrapper or API surfaces. Because the old session and the next hop share the account limit, and because Hapimatic's grace exists for a reset message that starts a turn, the verdict is Drop. No runtime, skill, hook or test file changed.

### Phase 3: rate-limit-signal-research

This child answers recommendation 3 in the Hapimatic lessons parent. It inspected each runtime's `--help`, installed package files, Skilled's hook and plugin adapters, and the deep-loop runner's 429 detection. `research.md` carries the per-runtime table with evidence at lines 28-32 and the Drop verdict at line 40.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `research.md` | Modified | Wrote the method, per-runtime table with path:line evidence and the Drop verdict |
| `spec.md` | Modified | Set Status to Complete and recorded the measured behavior |
| `tasks.md` | Modified | Checked every task and verification item with observed evidence |
| `acceptance-criteria.md` | Modified | Marked AC-001 to AC-003 Met with evidence and made the packet closeable |
| `implementation-summary.md` | Modified | Replaced the planned record with the completed summary |
| `plan.md` | Modified | Replaced stale "findings stay empty" and "while Planned" wording |
| `graph-metadata.json` | Modified | Refreshed the derived source fingerprint, status and synopsis after the document edits |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The research ran from CLI help and installed files with no model session and no app-server started. The local installs are claude 2.1.351, codex-cli 0.177.4, opencode 2.5.1, pi 1.10.0 and mistral-vibe 3.2.4. Each runtime's `--help` output was read; `command -v` resolved the binaries; the Claude, Codex, OpenCode and Vibe binaries and the pi dist and Vibe Python packages were grepped for `rate_limit`, `rateLimit`, `429`, `retry-after` and `overloaded`. The Skilled hook adapters under `.skilled/hooks`, the OpenCode plugins under `.opencode/plugins`, and the 429 detection in `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs` and its helper `.skilled/skills/system-deep-loop/runtime/scripts/lib/cli-guards.cjs` were read. Strict validation of the packet is the closing gate.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Return a Drop verdict on the defer-the-hop grace | The old session and next hop share the same account and provider limit, and only Pi and OpenCode deliver the signal to a hook or plugin while Claude, Codex and Vibe need wrapper or API surfaces. |
| Record a signal on all five runtime rows | All five have some machine-readable surface, so each row states Yes with the exact location and how a hook, plugin or wrapper can read it. |
| Keep the packet research only | The packet is research only by scope, and a grace build would need its own child and a verdict that permits it. |
| Name the cleanest future signals | Pi's `after_provider_response` and OpenCode's `session.error`/`message.updated` `APIError` are the hook or plugin signals, and Claude's `rate_limit_event` is the cleanest wrapper signal if a later need appears. |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/hooks-plugins-extensions/session-handover/002-session-handover-loop/061-hapimatic-lessons/003-rate-limit-signal-research --strict` | `RESULT: PASSED` with `Errors: 0  Warnings: 0` |
| Template placeholders | Strict validation reports `PLACEHOLDER_FILLED: No unfilled template placeholders found` |
| Runtime inventory | `command -v` and package paths gave claude 2.1.351, codex-cli 0.177.4, opencode 2.5.1, pi 1.10.0 and mistral-vibe 3.2.4 |
| Per-runtime table | `rg -n '^\| (claude\|codex\|opencode\|pi\|vibe) ' research.md` prints five rows at research.md lines 28-32 |
| Verdict | `rg -n "Verdict" research.md` prints line 40, `Verdict: Drop the defer-the-hop grace.` |
| Scoped change | Only packet Markdown, JSON and `scratch/.gitkeep` are present; no runtime, skill, hook or test path changed |
| Generated metadata | `graph-metadata.json` refreshed to status complete with the derived fingerprint matching the packet docs |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **No live provider response was exercised** No model session was started, so the signal surfaces were read from installed binaries, packages and `--help` output rather than observed from a live 429 response.
2. **Signal coverage varies by surface** Claude's `rate_limit_event` is on `--print --output-format stream-json`, Codex's snapshot is on the experimental `codex app-server`, Vibe's retry state is on the Session API and ACP, Pi's `after_provider_response` does not fire for in-stream SSE errors or WebSocket transports, and OpenCode's `APIError` fields depend on what the provider error carries.
3. **No code changed** The packet records findings and a Drop verdict only; a future grace or structured-signal integration would need its own build child.
<!-- /ANCHOR:limitations -->
