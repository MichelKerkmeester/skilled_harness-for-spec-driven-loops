---
title: "Implementation Summary"
description: "`stdin-redirect-required` now reads a dispatch whose CLI name or `opencode run` is split by a backslash-newline, so a missing `</dev/null` on a split command is reported instead of passing."
trigger_phrases:
  - "dispatch split cli name implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "hooks-plugins-extensions/cli-dispatch/003-dispatch-split-cli-name"
    last_updated_at: "2026-12-13T11:44:05Z"
    last_updated_by: "generate-context"
    recent_action: "Stdin rule reads joined text in its gate, dsh exemption and pipe count"
    next_safe_action: "Run the operator's chosen finish method for worktree 746"
    packet_purpose: "Purpose: A dispatch whose CLI name or `opencode run` is split by a line continuation is checked for its `</dev/null` the way the shell reads it."
    blockers: []
    key_files:
      - ".skilled/hooks/cli-dispatch/lib/dispatch-rule-checks.mjs"
      - ".skilled/hooks/cli-dispatch/lib/dispatch-rule-checks.test.mjs"
    session_dedup:
      fingerprint: "sha256:d6896c89c6514e5e0b6d90765f57ab8df7f9749434063e23f12b38080d8bf637"
      session_id: "scaffold-003-dispatch-split-cli-name"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "62064a9f-0d42-4e7a-82a9-35d65dbb45df"
      workspace: "/Users/michelkerkmeester/worktrees/public/746-dispatch-split-cli-name"
      savedAt: "2026-12-13T11:44:05Z"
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

| Field | Value |
|-------|-------|
| **Spec Folder** | 003-dispatch-split-cli-name |
| **Completed** | 2026-12-13 |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A headless dispatch split with a backslash-newline is now checked for `</dev/null` the way the shell reads it. Before this change `opencode \` newline `run -m a/b "go"` with no redirect passed the lint rule, because the shape test read the raw two-line text and never saw the CLI name.

### Let stdin-redirect-required catch a missing redirect when a line continuation splits the CLI name or opencode run

`stdin-redirect-required` used to test its headless shapes against the raw command it was given. The shell deletes an unquoted backslash-newline before it reads a command, so `open\` newline `code run -m a/b "go"` is `opencode run` and the raw-shape test missed it, which meant a split dispatch with no `</dev/null` was never reported.

The entry now computes `const joined = joinLineContinuations(cmd);`, and the applicability gate, the dsh exemption and the pipe count read `joined`, so the check reports a split dispatch the same way it reports one written on a single line. The per-dispatch texts and the fallback still read the raw command, which the resolver joins only after it strips heredoc bodies, so a heredoc body line ending in a backslash never merges with its delimiter. The helper deletes the backslash and the newline when the backslash run is odd, and it tracks quotes the way `shellSegments` does, so a continuation inside a quoted prompt stays text. Only this check reads the joined text.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/hooks/cli-dispatch/lib/dispatch-rule-checks.mjs` | Modified | Adds `joinLineContinuations` and reads the joined text in the `stdin-redirect-required` gate, dsh exemption and pipe count |
| `.skilled/hooks/cli-dispatch/lib/dispatch-rule-checks.test.mjs` | Modified | Regression test covering three unredirected splits, one redirected split, a continuation inside single quotes, two heredoc cases, two piped split dispatches and a split dsh management command |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

A DeepSeek Flash worker on cli-vibe wrote the fix and the test. Review round 1 found two regressions from joining before heredoc stripping (a data-only heredoc failed, and a dispatch after a heredoc was hidden), fixed by reading heredoc-sensitive steps through the resolver. Round 2 found three false positives (a piped split dispatch, a split dsh management command, and a heredoc operator split across lines); the first two were fixed by having the dsh exemption and pipe count read the joined text, and review stopped because the finding count did not fall.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Join once in the `stdin-redirect-required` entry, not inside one shape test | The gate, the dsh exemption and the pipe count then read one joined command, so a later shape test cannot miss the join, while the dispatch texts stay on the resolver, which joins only after it strips heredoc bodies |
| Join only on an odd backslash run | In an even run the last backslash is escaped, so the newline ends the command, and joining there would read two commands as one |
| Copy the quote tracking from `shellSegments` instead of writing a second rule | A continuation inside a quote is prompt text, and the rule the segmenter already uses is the rule that decides it here |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `node --test .skilled/hooks/cli-dispatch/lib/dispatch-rule-checks.test.mjs` | PASS: 67 pass, 0 fail (baseline 66) |
| Same suite with the `dispatch-rule-checks.mjs` change stashed | 66 pass, 1 fail on the new test, so the test catches the gap |
| `.skilled/node_modules/.bin/vitest run --dir .skilled/hooks/cli-dispatch/lib dispatch-audit.test.mjs` | PASS: 133 passed (baseline 133) |
| `node --test` on `process-env-dump.test.mjs` and `tests/dsh-dispatch.test.mjs` | PASS: 12 pass, 0 fail |
| Probe on `CHECKS['stdin-redirect-required']` | The three unredirected splits return `false` and the redirected split returns `true` |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Only `stdin-redirect-required` reads the joined text.** The other checks, `explicit-model-required` among them, still test the raw command, so a split CLI name can hide a dispatch from them. Keep a dispatch on one line when another rule matters.
2. **A heredoc operator split across lines is not recognized.** `cat <\` then a newline, then `<EOF` still sends the body to the resolver as commands, because heredoc stripping reads the raw text. Write `<<` on one line.
<!-- /ANCHOR:limitations -->

---
