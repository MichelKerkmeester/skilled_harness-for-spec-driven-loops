---
title: "Implementation Summary"
description: "A pasted report or an agent notification no longer binds a fresh session: the gate-opening turn binds itself only to one existing folder it names alone."
trigger_phrases:
  - "quoted path self binding implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "hooks-plugins-extensions/spec-gate/003-quoted-path-self-binding"
    last_updated_at: "2026-12-13T08:29:10Z"
    last_updated_by: "generate-context"
    recent_action: "Round 1 review fix: self-bind counts distinct folder references"
    next_safe_action: "Review round 2, then merge to main and tick T009"
    packet_purpose: "Purpose: The turn that opens the gate binds itself only to a folder it names alone and that already exists."
    blockers: []
    key_files:
      - ".skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs"
      - ".skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs"
      - ".skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/README.md"
    session_dedup:
      fingerprint: "sha256:7afb5430e6f0528eaf47cafc28bb60962308e30d7e2bb6d137cab3f37625cc4f"
      session_id: "scaffold-003-quoted-path-self-binding"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "4be10227-6279-47eb-ac53-8332091624a6"
      workspace: "/Users/michelkerkmeester/worktrees/public/696-answer-binding-provenance"
      savedAt: "2026-12-13T08:29:10Z"
      locatorKind: "transcript_path"
      version: 1
    completion_pct: 90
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
| **Spec Folder** | 003-quoted-path-self-binding |
| **Completed** | 2026-12-12 |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built
<!-- FILL: Open with the user-visible change in two sentences, then list each changed file. GOOD: `--keep 3` leaves three archives in `logs/archive`. A plain run leaves all ten. WEAK: Implemented the feature. -->

A pasted report or an agent notification no longer picks a fresh session's spec folder. The turn that opens the gate binds itself only when it names one existing spec folder and no other, and every other case gets the question.

### Bind on the same turn only to a spec folder the prompt names alone and that exists

The self-binding branch of `classifyIntent()` now counts the distinct spec folders the prompt names through `countFolderReferences()` and checks that the accepted folder exists as a directory. A bare `NNN-name` token counts as a folder unless it is the last segment of a quoted path. A path, the same path under `.opencode/` and a file inside that folder count as one. The planned-folder acceptance in `acceptPriorAnswerBinding` is unchanged, so a typed or question-tool answer can still name a new folder.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs` | Modified | Guard the same-turn self-binding |
| `.skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs` | Modified | Four cases that fail on the old code |
| `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/README.md` | Modified | Describe the same-turn rule |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered
<!-- FILL: Name the commands that proved it and the order they ran. GOOD: Ran `--keep 3` and a plain run, then the suite. All three passed. WEAK: Tested and shipped. -->

The binding was traced to the round 3 reviewer notification by matching the gate state's mtime to the transcript, then reproduced on current main in a temporary repository with the real notification text. Both new tests failed on the old code with `actual: 'satisfied'`, then passed with the guard, in worktree 696. A round 1 review then found that the guard counted only full spec paths: two bare folder names still bound the first, and a folder named with a file inside it counted as two. Two more tests failed on that code and pass with the folder count.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions
<!-- FILL: Write one decision per row. Give the reason, not the label. GOOD: Option over environment variable: one run can pick a different count without editing config. WEAK: Used the best approach. -->

| Decision | Why |
|----------|-----|
| Check existence at the call site, not in `acceptPriorAnswerBinding` | The validator also serves answers to the question, which must still be able to name a new folder |
| Count bare `NNN-name` tokens beside full spec paths | Two existing folders named by bare name both pass the existence check, so counting only paths let the first one bind |
| Treat a path and a file inside it as one folder | A prompt that names a packet and then one of its docs names one place to work, and asking again there is noise |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification
<!-- FILL: Write one check per row with the exact output. GOOD: `ls logs/archive | wc -l` after `--keep 3`: 3. After a plain run: 10. Suite: PASSED. WEAK: All tests pass. -->

| Check | Result |
|-------|--------|
| Core suite, baseline | 154 tests, 151 pass, 0 fail, 3 skipped |
| New tests, old code | Both fail, `actual: 'satisfied'`, `expected: 'open'` |
| Core suite, after | 156 tests, 153 pass, 0 fail, 3 skipped, exit 0 |
| Notification replay, fresh session | `open` (was `satisfied`, bound to `specs/001-worktree-packet`) |
| One existing folder named alone | `satisfied` on the same turn |
| Bare-name and folder-plus-file tests, code that counted only paths | Both fail, `actual: 'satisfied'` and `actual: 'open'` |
| Core suite, after the review fix | 162 tests, 159 pass, 0 fail, 3 skipped, exit 0 |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations
<!-- FILL: Name one real limit and the workaround. GOOD: `--keep` deletes the older archives for good. Copy `logs/archive/` aside first when a run may cut too deep. WEAK: No limitations. -->

1. **One existing folder mentioned in passing still binds.** A first prompt that quotes exactly one real packet path, such as a review report about that packet, binds the session to it. Answer the question again, or type the intended path, to move the session.
2. **Any `NNN-name` token counts as a folder.** A prompt that names a packet beside a token such as `404-not-found` gets the question instead of binding. The gate fails toward asking, and answering it binds as usual.
<!-- /ANCHOR:limitations -->

---
