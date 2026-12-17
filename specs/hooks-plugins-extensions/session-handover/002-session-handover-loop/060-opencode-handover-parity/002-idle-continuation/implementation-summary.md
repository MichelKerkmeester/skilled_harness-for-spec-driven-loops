---
title: "Implementation Summary"
description: "An OpenCode 2.5.1 turn that ends near the context limit now gets one follow-up request carrying the handover nudge, so the session acts on it without waiting for the operator."
trigger_phrases:
  - "idle continuation implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "hooks-plugins-extensions/session-handover/002-session-handover-loop/060-opencode-handover-parity/002-idle-continuation"
    last_updated_at: "2026-12-17T12:54:06Z"
    last_updated_by: "generate-context"
    recent_action: "Built and verified the idle continuation"
    next_safe_action: "Validate the parent and both children, then commit when the operator asks"
    packet_purpose: "Purpose: An OpenCode session whose turn ends near its context limit gets the nudge in a follow-up request without an operator prompt, at most once per nudge."
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:e9d53acf74f7081f89aa1bff3e6fd390aff0fdebcfe5adc369d5b5b6e86047c6"
      session_id: "scaffold-002-idle-continuation"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "804dc005-f014-40d1-9c3f-76948b4f591e"
      workspace: "/Users/michelkerkmeester/MEGA/Development/Skilled"
      savedAt: "2026-12-17T12:54:06Z"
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
<!-- FILL: Fill the folder name, the completion date and the level. Use the real date. GOOD: `004-rotate-logs-keep`. Completed 2026-10-24. Level 1. WEAK: Folder: TBD. -->

| Field | Value |
|-------|-------|
| **Spec Folder** | 002-idle-continuation |
| **Completed** | 2026-12-16 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

When the last step of an OpenCode 2.5.1 turn crosses the handover threshold, the session no longer sits idle holding a nudge the model never saw. The plugin queues one continuation from the host's idle hook, the follow-up request carries the nudge, and the model acts on it without an operator prompt.

### Phase 2: idle-continuation

The bridge now maps the raw `experimental.idle` hook to a plugin hook named `experimental.session.idle`. It hands the plugin the stored-usage reader from phase 001 and a `continueSession` function that admits a synthetic message with `delivery: "queue"` and `resume: true`. Session-handover's handler reads the final step's usage, because the idle hook runs before that step's usage event arrives, and queues the nudge when the fill crosses. It then admits one continuation for each nudge the push rule still owes. A model that ignores the nudge is not continued again until the next crossing.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.opencode/plugins/lib/v2-bridge.js` | Modified | Lists `experimental.session.idle` as a mapped hook (line 21) and registers the host idle hook with its fail-open guard (line 591) |
| `.opencode/plugins/session-handover.js` | Modified | Shared `applyStoredUsage` helper (line 162), the transform switched to it, and the idle handler (line 667) |
| `.opencode/plugins/tests/v2-bridge.test.cjs` | Modified | Three tests: the mapping and its synthetic arguments, a plugin without the hook and a refused registration |
| `.opencode/plugins/tests/session-handover.test.cjs` | Modified | Nine tests for admission, once per nudge, a delivered nudge, the skip cases, a prepared hand-over, fail-open and the next nudge level |
| `.skilled/hooks/session-handover/lib/nudge.cjs` | Modified | The keep step now reads `Then run this exact command, unchanged:` (line 273), because the live run's model read the bare word `keep` as a shell function and invented one |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

1. The scratch probe `scratch/probe-idle-continuation.mjs` measured the gap: `idle hook: absent` and 0 continuations.
2. Nine DeepSeek V4.1 Flash briefs under `scratch/briefs/` made the changes, one change each, and the conductor read every diff. Briefs 08 and 09 corrected test values that had crossed the second nudge level by mistake. The step is 0.05, so after a first nudge at 80% the next level starts at 85%.
3. The conductor reran the three test files and the probe, then ran four mutations on the handler.
4. Two live `opencode run` turns on 2.5.1: a plain one and one with the window forced to 20,000 tokens so its only step crossed the threshold.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| A bridge mapping instead of a native 2.5.1 hook in the plugin | Every raw host call stays in the one adapter, as phase 001 did with `readLatestUsage` |
| One continuation per nudge object, tracked in `continuedNudge` | A model that ignores the nudge would otherwise be continued at every idle. A new crossing or a compaction makes a new object, so each crossing still gets its one |
| The push rule gates the continuation | A nudge the transform would not push, such as one for a session whose hand-over is prepared, is not worth a model turn |
| No continuation while `background` work runs | The host wakes the session again, and the idle after that work admits the continuation |
| A refused idle registration is dropped | The plugin's other hooks must keep working on a host without the idle hook |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `node --test .opencode/plugins/tests/session-handover.test.cjs` | PASS: tests 92, pass 92, fail 0, exit 0 (phase 001: 82). The 92nd test covers the idle path that reads the model context window with no window override |
| `node --test .opencode/plugins/tests/v2-bridge.test.cjs` | PASS: tests 60, pass 60, fail 0, exit 0 (phase 001: 56). The 60th test covers the two `readLatestUsage` null guards |
| `node --test .opencode/plugins/tests/opencode-goal-handover.test.cjs` | PASS: tests 11, pass 11, fail 0, exit 0 |
| `node --test .skilled/hooks/session-handover/tests/nudge.test.cjs` | PASS: tests 93, pass 93, fail 0, exit 0, after the keep wording change (all 20 core suites exit 0). `adapter-conformance.test.cjs` now pins the wording, 43/0 |
| `node scratch/probe-idle-continuation.mjs` | PASS: `idle hook: present`, then `1 continuations` after both idles (before: absent and 0) |
| Mutation: once-per-nudge guard removed | PASS: 89/2, the two once-per-nudge tests fail |
| Mutation: push-rule check removed | PASS: 90/1, the prepared hand-over test fails |
| Mutation: background skip removed | PASS: 90/1, the background test fails |
| Mutation: stored-usage read removed from the handler | PASS: 86/5, the admission tests fail |
| Live plain `opencode run` on 2.5.1 | PASS: answered OK in one step, exit 0 |
| Live forced-crossing `opencode run` on 2.5.1 | PASS: answered OK and stopped, then with no operator prompt a continuation wrote the handoff note to the scratch root, ran one shell call and answered OK again, then the run ended with exit 0. One continuation only |

The test files must run without `AI_SESSION_CHILD=1`, because a child session suppresses nudges.
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **A non-interactive `opencode run` gets an extra turn.** A one-shot run whose last step crosses the threshold continues once before it exits, as the forced live run shows. For scripted runs that must stay one turn, set `SYSTEM_SESSION_HANDOVER_OPENCODE_ENABLED=0` in `.skilled/hooks/hook-flags.env`. The plugin reads that file on every run, while an environment variable reaches it only when the OpenCode server process inherits it.
2. **One unexplained shell call in the forced live run.** The continuation ran a `keep()` shell function that appears nowhere in this worktree's hooks, plugins or OpenCode config. It found no `.keep` token and returned without writing anything. Its origin is unknown.
<!-- /ANCHOR:limitations -->

---
