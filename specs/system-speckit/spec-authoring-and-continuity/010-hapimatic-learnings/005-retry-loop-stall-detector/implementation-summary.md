---
title: "Implementation Summary"
description: "Open with a hook: what changed and why it matters. One paragraph, impact first."
trigger_phrases:
  - "retry loop stall detector implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/005-retry-loop-stall-detector"
    last_updated_at: "2026-12-17T12:59:35Z"
    last_updated_by: "generate-context"
    recent_action: "Built and verified all four adapters"
    next_safe_action: "Rerun strict validate on 005 and recursive strict on 010, then commit and ask before pushing"
    packet_purpose: "Purpose: Add one advisory that reaches the agent at the moment it has failed the same tool three times in a session, so the rule at `AGENTS.md:180` arrives when it applies instead of only at the top of the turn."
    blockers: []
    key_files:
      - ".skilled/hooks/retry-loop-stall/lib/retry-loop-stall.cjs"
      - ".skilled/hooks/retry-loop-stall/README.md"
      - ".opencode/plugins/retry-loop-stall.js"
      - ".vibe/plugins/repo-guards/retry-loop-stall.mjs"
      - ".skilled/hooks/retry-loop-stall/pi/retry-loop-stall.ts"
    session_dedup:
      fingerprint: "sha256:856071692ccc138c95fc53cde4e9762cf8bfad2fd20adf1752973914bb43b80c"
      session_id: "scaffold-005-retry-loop-stall-detector"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "4f64cc9b-aa2b-4439-b9fe-1e5d131e81c2"
      workspace: "/Users/michelkerkmeester/MEGA/Development/Skilled"
      savedAt: "2026-12-17T12:59:35Z"
      locatorKind: "transcript_path"
      version: 1
    completion_pct: 95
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
<!-- FILL: Fill the folder name, the completion date and the level. Use the real date. GOOD: `004-rotate-logs-keep`. Completed 2026-10-24. Level 1. WEAK: Folder: TBD. -->

| Field | Value |
|-------|-------|
| **Spec Folder** | 005-retry-loop-stall-detector |
| **Completed** | 2026-12-17 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

When one tool fails three times in a row in a session, the agent now gets one line telling it to stop retrying and escalate. It arrives on the third failure, the moment the `AGENTS.md` rule applies, instead of only at the top of the turn.

### Phase 5: retry-loop-stall-detector

The core counts consecutive failures per tool and per session, and advises exactly once at the third. A success on that tool clears its count and re-arms the streak. A session with no failures never touches disk. Claude Code, OpenCode, Pi and Vibe each carry a thin adapter that reads its own failure marker, and Codex has none because its payload carries no marker. Every adapter answers with context only and fails open.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/hooks/retry-loop-stall/lib/retry-loop-stall.cjs` | Created | Payload mapping, the per-session count on disk and the advisory text. |
| `.skilled/hooks/retry-loop-stall/lib/retry-loop-stall.test.cjs` | Created | 16 tests: the streak, the reset, both switches, the fail-open paths and each runtime's mapping. |
| `.skilled/hooks/retry-loop-stall/claude/retry-loop-stall.cjs` | Created | Claude adapter on `PostToolUse` and `PostToolUseFailure`. |
| `.skilled/hooks/retry-loop-stall/pi/retry-loop-stall.ts` | Created | Pi `tool_result` adapter that appends the advisory after the result's content. |
| `.opencode/plugins/retry-loop-stall.js` | Created | OpenCode plugin that queues the advisory and adds it to the next system transform. |
| `.vibe/plugins/repo-guards/retry-loop-stall.mjs` | Created | Vibe `post_tool` adapter. |
| `.skilled/hooks/retry-loop-stall/opencode/`, `vibe/`, `.claude/hooks/retry-loop-stall.cjs` | Created | Relative links for browsing and the Claude mirror. |
| `.pi/extensions/retry-loop-stall.ts` | Created | Rendered Pi entry. |
| `.skilled/skills/system-spec-kit/runtime/cli/runtime-mirrors/hook-registry.json`, `.claude/settings.json` | Modified | The registry entry, `PostToolUseFailure` in Claude's event order, and the two rendered Claude bindings. |
| `.vibe/hooks.toml` | Modified | One non-strict `post_tool` entry on every tool. |
| `.skilled/hooks/retry-loop-stall/README.md`, `.skilled/skills/.state/retry-loop-stall/README.md` | Created | The concern README with the marker per runtime, and the state folder README. |
| `.skilled/hooks/README.md`, `hook-flags.env.example`, `coverage-rationale.md` | Modified | Switch row, tree line, coverage row, suite command, switch line and the Codex rationale. |
| `.claude/hooks/README.md`, `.codex/hooks/README.md`, `.pi/extensions/README.md`, `.opencode/plugins/README.md` | Modified | One row per runtime index, and the Codex note on why it has none. |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

One failed and one successful call were captured live on each of the five runtimes first, and an adapter was written only for a runtime whose payload marked the failure. The core and the Claude adapter came next, then Pi, OpenCode and Vibe. Each adapter was smoke-run on the captures or a stub host, and each advised once at the third failure. The registry sync and the mirror sync rendered the bindings. The suite, the neighbouring hook suites and both registration checks ran last. A read-only Vibe review on `deepseek-flash` reported two findings. One was a false positive, because `.opencode/hooks` links to `.skilled/hooks`. The other was real: OpenCode could drop a second streak's advisory before a transform drained it. That one was fixed and rerun.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Bind Claude to `PostToolUseFailure` as well as `PostToolUse` | Claude Code reports a failure only on `PostToolUseFailure`, so `PostToolUse` alone could never count one. |
| Ship no Codex adapter | Codex 0.177 output reads `Script completed` for a pass and a fail, and D7 says a runtime with no marker ships none. |
| Deliver on OpenCode through the system transform | The plugin must not change the tool output, and the transform is the channel post-edit-quality already uses. |
| Count a Vibe bash call with a non-zero `returncode` as a failure | Vibe reports such a call as `success`, so `tool_status` alone would miss the most common retry loop. |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `node --test .skilled/hooks/retry-loop-stall/lib/retry-loop-stall.test.cjs` | PASS, `pass 16` `fail 0` |
| `node --test .skilled/hooks/shared/hook-flags.test.cjs .skilled/hooks/cli-dispatch/lib/dispatch-rule-checks.test.mjs` | PASS, `pass 93` `fail 0` |
| `node --test .skilled/hooks/decision-capture/bin/runtime-refusal.test.mjs` | PASS, `pass 6` `fail 0` |
| `node --test .opencode/plugins/tests/` and `.vibe/plugins/repo-guards/tests/` | PASS, 617 and 33, `fail 0` |
| `sync-hook-registrations.cjs --check` and `sync-runtime-mirrors.cjs --check` | PASS, 35 hooks and 124 mirrors |
| Switch decision | `false true` |
| NFR-P01 | Core observe p95 0.227 ms over 2,000 in-process calls |
| Vibe review | One false positive and one real finding, fixed and rerun |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Codex is not covered.** Its payload shows no failure marker, so a Codex session gets no advisory. The coverage rationale records what would change that.
2. **State files are never pruned.** One small file stays per session that had a failure. They are gitignored, and any of them can be deleted at any time.
3. **Any tool failure counts.** Three failed reads of three different missing files still read as one streak on `read`, so the advisory says "if these were fixes for the same symptom" rather than asserting it.
<!-- /ANCHOR:limitations -->
