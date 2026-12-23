---
title: "Implementation Summary"
description: "A deep-loop run or bot on OpenCode or Pi that names no model stops at the start with a clear message instead of using OpenCode Go."
trigger_phrases:
  - "loop model required implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/011-loop-model-required"
    last_updated_at: "2026-12-23T18:32:01Z"
    last_updated_by: "generate-context"
    recent_action: "Committed the refusal and closed the packet documents"
    next_safe_action: "Run the sk-git finish flow for the branch"
    packet_purpose: "Purpose: A run of either kind without a model stops before anything starts and says that it needs one."
    blockers: []
    key_files:
      - "spec.md"
      - "tasks.md"
    session_dedup:
      fingerprint: "sha256:c1dbce20599b717bd1703dba49d4f1120f6e674f69ee83816adc61861dc9c23a"
      session_id: "scaffold-011-loop-model-required"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "f54b8409-c5c4-4e96-82cb-e9ad48e1f5e3"
      workspace: "/Volumes/ExternalSSD/worktrees/skilled/817-loop-model-required"
      savedAt: "2026-12-23T18:32:01Z"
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
| **Spec Folder** | 011-loop-model-required |
| **Completed** | 2026-12-23 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A deep-loop run on OpenCode or Pi now needs a model. When you name none it stops before anything starts and tells you which flag or field to set. It no longer uses your OpenCode Go account on its own.

Bots use the same code, so a bot of kind `cli-opencode` or `cli-pi` without a model is refused as well.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `executor-config.ts`, `fanout-run.cjs`, `dispatch-iteration.cjs` | Modified | The refusal and its usage exit |
| Six deep-loop and thirteen bots test files | Modified | Name a model, and test the refusal |
| Both `deep-*-presentation.txt` and both compiled contracts | Modified | Say that the model is required |
| Documents of the cli, deep-loop and bots skills | Modified | No longer promise a default |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The refusal was built first. The tests that relied on the default then failed and were given a model. A search for the old default found more documents, which were corrected before both whole suites ran.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Refuse instead of choosing another default | The operator answered "Refuse and ask for one (Recommended)" |
| Check in the parser and in the builder | The builder can be called without the parser |
| Leave the lists of allowed models alone | The operator did not choose "Remove OpenCode Go fully" |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Deep-loop type checks | exit 0 for the code and for the tests |
| Whole deep-loop suite, `npx vitest run --no-coverage` in `system-deep-loop/runtime` | 4,310 passed, 0 failed, 10 skipped, exit 0 in both parts |
| Whole bots suite, `npx vitest run --no-coverage` in `system-skilled-bots/runtime`, in parts | 6,104 passed, 0 failed, 10 skipped, exit 0 in every part |
| Bots type check | exit 0 |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Hand-written dispatches keep their default.** The cli-opencode and cli-pi skills still name `opencode-go/deepseek-v4.1-flash` as the default of a dispatch written by hand. That was not part of the question.
<!-- /ANCHOR:limitations -->

---


