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
    last_updated_at: "2026-12-13T08:57:33Z"
    last_updated_by: "generate-context"
    recent_action: "Merged to main and verified there, T009 ticked, packet closed"
    next_safe_action: "None, packet complete"
    packet_purpose: "Purpose: The turn that opens the gate binds itself only to a folder it names alone and that already exists."
    blockers: []
    key_files:
      - ".skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs"
      - ".skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs"
      - ".skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/README.md"
    session_dedup:
      fingerprint: "sha256:6a54fba5e2fa67e30d8af7e2b8ef9a6dfb1f493dae9cdc98eb59ffd6cb0cdafd"
      session_id: "scaffold-003-quoted-path-self-binding"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "4be10227-6279-47eb-ac53-8332091624a6"
      workspace: "/Users/michelkerkmeester/MEGA/Development/Skilled"
      savedAt: "2026-12-13T08:57:33Z"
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

The self-binding branch of `classifyIntent()` now counts the distinct spec folders the prompt names through `countFolderReferences()` and checks that the accepted folder exists as a directory. A bare `NNN-name` token counts as a folder when it names an existing spec folder and is not the last segment of a quoted path. A quoted path is cut after its last `NNN-name` segment, so a path, the same path under `.opencode/` and a file or subfolder inside that folder count as one. The planned-folder acceptance in `acceptPriorAnswerBinding` is unchanged, so a typed or question-tool answer can still name a new folder.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs` | Modified | Guard the same-turn self-binding |
| `.skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs` | Modified | Six cases that fail on the old code, and one that pins the folder normalization |
| `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/README.md` | Modified | Describe the same-turn rule |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered
<!-- FILL: Name the commands that proved it and the order they ran. GOOD: Ran `--keep 3` and a plain run, then the suite. All three passed. WEAK: Tested and shipped. -->

The binding was traced to the round 3 reviewer notification by matching the gate state's mtime to the transcript, then reproduced on current main in a temporary repository with the real notification text. Both new tests failed on the old code with `actual: 'satisfied'`, then passed with the guard, in worktree 696. A round 1 review then found that the guard counted only full spec paths: two bare folder names still bound the first, and a folder named with a file inside it counted as two. Two more tests failed on that code and pass with the folder count. A round 2 review found that the count still asked too often: a `404-not-found` token beside a packet counted as a second folder, and so did a file in a subfolder such as `research/`. Two tests failed on that code and pass now that a path is cut after its last `NNN-name` segment and a bare token counts only when it names an existing folder. A third test pins the `.opencode/` and last-segment rules, which no test held: removing either alone fails it. Round 2 found more than round 1, so the review loop stopped there.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions
<!-- FILL: Write one decision per row. Give the reason, not the label. GOOD: Option over environment variable: one run can pick a different count without editing config. WEAK: Used the best approach. -->

| Decision | Why |
|----------|-----|
| Check existence at the call site, not in `acceptPriorAnswerBinding` | The validator also serves answers to the question, which must still be able to name a new folder |
| Count bare `NNN-name` tokens beside full spec paths | Two existing folders named by bare name both pass the existence check, so counting only paths let the first one bind |
| Treat a path and a file or subfolder inside it as one folder | A prompt that names a packet and then one of its docs names one place to work, and asking again there is noise |
| Count a bare token only when it names an existing spec folder | Prose such as `404-not-found` has the folder-token shape, and counting it asked again on a prompt that named one packet |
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
| Subfolder-file and `404-not-found` tests, round 1 code | Both fail |
| Folder-named-three-ways test, `.opencode/` strip or last-segment filter removed alone | FAIL each time |
| Core suite, after the round 2 fix | 166 tests, 163 pass, 0 fail, 3 skipped, exit 0 |
| Other runtimes' spec-gate tests, OpenCode plugin | 88 of 88, 14 of 14 |
| Main after merge `09bf1c78696` | Core 166 tests, 163 pass, 0 fail, 3 skipped; other spec-gate tests 102 of 102 |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations
<!-- FILL: Name one real limit and the workaround. GOOD: `--keep` deletes the older archives for good. Copy `logs/archive/` aside first when a run may cut too deep. WEAK: No limitations. -->

1. **One existing folder mentioned in passing still binds.** A first prompt that quotes exactly one real packet path, such as a review report about that packet, binds the session to it. Answer the question again, or type the intended path, to move the session.
2. **An answer to an open gate is not held to the one-folder rule.** The count runs only on the turn that opens the gate. Once the question is open, an answer that names several folders binds the first, as it did before this packet.
<!-- /ANCHOR:limitations -->

---
