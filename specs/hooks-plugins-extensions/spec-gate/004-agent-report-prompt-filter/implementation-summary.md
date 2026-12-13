---
title: "Implementation Summary"
description: "An agent report that Claude delivers as a task-notification prompt no longer answers, opens or binds the spec gate. Only the text the operator typed is classified."
trigger_phrases:
  - "agent report prompt filter implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "hooks-plugins-extensions/spec-gate/004-agent-report-prompt-filter"
    last_updated_at: "2026-12-13T08:57:42Z"
    last_updated_by: "generate-context"
    recent_action: "Merged to main and verified there, T009 ticked, packet closed"
    next_safe_action: "None, packet complete"
    packet_purpose: "Purpose: Only text the operator typed reaches the gate."
    blockers: []
    key_files:
      - ".skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs"
      - ".skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs"
      - ".skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/README.md"
    session_dedup:
      fingerprint: "sha256:c8ff5b51610fee5c951e375e2316b2425c720e59cfa443cfec520a4666dcc937"
      session_id: "scaffold-004-agent-report-prompt-filter"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "4be10227-6279-47eb-ac53-8332091624a6"
      workspace: "/Users/michelkerkmeester/MEGA/Development/Skilled"
      savedAt: "2026-12-13T08:57:42Z"
      locatorKind: "transcript_path"
      version: 1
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
<!-- FILL: Fill the folder name, the completion date and the level. Use the real date. GOOD: `004-rotate-logs-keep`. Completed 2026-10-24. Level 1. WEAK: Folder: TBD. -->

| Field | Value |
|-------|-------|
| **Spec Folder** | 004-agent-report-prompt-filter |
| **Completed** | 2026-12-12 |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built
<!-- FILL: Open with the user-visible change in two sentences, then list each changed file. GOOD: `--keep 3` leaves three archives in `logs/archive`. A plain run leaves all ten. WEAK: Implemented the feature. -->

A background agent's report can no longer answer, open or bind the spec gate. Before this, a reviewer report that quoted a test fixture bound the session to `specs/001-worktree-packet`, a folder that does not exist, and every later write counted as covered by it.

### Keep agent reports delivered as prompts out of the spec gate

Claude hands a finished background agent or command back to the prompt hooks as a user turn wrapped in `<task-notification>`. The gate now drops every such block before it reads the turn, so only what you typed is classified. A block counts only where its tag opens a line and ends only at a closing tag on a line of its own, which is how Claude writes it. A prompt that names the tag in its prose keeps every word, and a report that quotes the closing tag is still dropped whole. A turn that holds nothing but a report leaves your gate exactly as it was, with no question and no state write. Text you type beside a report is still read as usual, so answering the gate in the same turn a report lands still works.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs` | Modified | Add `operatorTextOf()` and classify only its result in `classifyIntent()` |
| `.skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs` | Modified | Five `agent report:` tests |
| `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/README.md` | Modified | Say what the classifier reads |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered
<!-- FILL: Name the commands that proved it and the order they ran. GOOD: Ran `--keep 3` and a plain run, then the suite. All three passed. WEAK: Tested and shipped. -->

The binding was traced first. The session's gate state changed at 17:04:12 UTC, the second the round 3 reviewer notification arrived, and the advisor's prompt-hook output 0.7 seconds later shows the prompt hooks ran on it. The three tests were written next and failed on the old code. The filter then went into `classifyIntent()`, the one function every runtime adapter passes prompt text through, and the real notification was replayed against the fixed core in a temporary repository. A later session reran the red check by reverting the one line that applies the filter, and all three tests failed again. A round 1 review then found that an unclosed tag anywhere in the text ran to its end, so `` fix how `<task-notification>` blocks are handled, use <folder> `` lost the folder. A fourth test failed on that code and passes now that a block must open a line. A round 2 review found that a report quoting the closing tag mid-sentence ended there, and the rest of the report was read as the operator's words. Every notification in three recent transcripts starts with the tag and closes on a line of its own, so a block now ends only at such a line. A fifth test failed on the round 1 code and passes now. Round 2 found more than round 1, so the review loop stopped there.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions
<!-- FILL: Write one decision per row. Give the reason, not the label. GOOD: Option over environment variable: one run can pick a different count without editing config. WEAK: Used the best approach. -->

| Decision | Why |
|----------|-----|
| Filter inside `classifyIntent()`, not in `sanitizePromptForClassify()` or the Claude adapter | Five of the eight adapters never call the sanitizer, OpenCode among them, and only the core is reached by every runtime and by the core's own tests |
| A report-only turn returns the stored status and writes nothing | A report is not the operator acting, so it must neither open a question nor move a binding |
| Fix the source as well as resetting the stale state | The operator asked for the source to be hardened, and a reset alone would let the next report bind the session again |
| Match a block only where its tag opens a line | Claude delivers a report starting with the tag, while an operator who names the tag inline would otherwise lose the rest of the prompt |
| End a block only at a closing tag on a line of its own | Claude writes the closing tag that way, while a report about this feature can quote the tag mid-sentence |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification
<!-- FILL: Write one check per row with the exact output. GOOD: `ls logs/archive | wc -l` after `--keep 3`: 3. After a plain run: 10. Suite: PASSED. WEAK: All tests pass. -->

| Check | Result |
|-------|--------|
| New tests, filter line reverted | FAIL, 3 of 3 `agent report:` tests |
| Core suite, after | 159 tests, 156 pass, 0 fail, 3 skipped |
| Notification replay, fresh session | `closed`, no state file written |
| Notification replay, open gate | Stays `open` |
| Notification replay, bound session | Keeps `specs/track/001-bound` |
| Inline-tag test, code that matched the tag anywhere | FAIL, `actual: 'open'`, `expected: 'satisfied'` |
| Core suite, after the review fix | 162 tests, 159 pass, 0 fail, 3 skipped, exit 0 |
| Quoted-closing-tag test, round 1 code | FAIL, the gate bound to the quoted folder |
| Core suite, after the round 2 fix | 166 tests, 163 pass, 0 fail, 3 skipped, exit 0 |
| Other runtimes' spec-gate tests, OpenCode plugin | 88 of 88, 14 of 14 |
| Main after merge `09bf1c78696` | Core 166 tests, 163 pass, 0 fail, 3 skipped; other spec-gate tests 102 of 102 |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations
<!-- FILL: Name one real limit and the workaround. GOOD: `--keep` deletes the older archives for good. Copy `logs/archive/` aside first when a run may cut too deep. WEAK: No limitations. -->

1. **The filter knows one wrapper.** If Claude renames `<task-notification>`, reports reach the gate again. The same-turn binding rule from `../003-quoted-path-self-binding/` still stops a report that quotes several paths, or a folder that does not exist, from binding a fresh session. **Resolved in part** by `006-open-gaps-fixes/005-report-provenance-adapters` (`f82aa35ee9e`): the shared core no longer holds the name, and the Claude classify adapter passes it as `CLAUDE_REPORT_WRAPPERS`. Still holds: a rename by Claude lets reports through until that list is updated.
2. **Other runtimes are not covered.** None is confirmed to deliver an agent's output as a prompt, so no other wrapper is filtered.
3. **The filter trusts Claude's layout.** Two reports joined on one line, an indented report and a report that quotes the closing tag on a line of its own would slip through or end early, and an operator line that starts with the raw tag loses what follows it. None of these shapes appears in recent transcripts. If one does, the same-turn binding rule still keeps a report that quotes several folders from binding a fresh session.
<!-- /ANCHOR:limitations -->

---


