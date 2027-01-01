---
title: "Implementation Summary"
description: "A request for a board in plain words asks one question, in the words the tool prints."
trigger_phrases:
  - "one question in the same words implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "sk-design/loop-artifact/001-progress-board/020-one-question-in-the-same-words"
    last_updated_at: "2027-01-01T13:00:00Z"
    last_updated_by: "generate-context"
    recent_action: "Ask command prints the question, scenarios restored"
    next_safe_action: "Get the yes of the operator for the push to main"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-020-one-question-in-the-same-words"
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
| **Spec Folder** | 020-one-question-in-the-same-words |
| **Completed** | 2027-01-01 |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A request for a board in plain words asks one question first. `board.cjs ask` prints that question and its choices, so a session passes them on and words nothing itself. `ask --starting request` stands for plain words, also in a packet without a loop. A typed `/design:board` still asks nothing. Six scenarios now run in a project that holds `AGENTS.md`, and two red tests are repaired.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/` | Modified | Output and value of `ask` |
| `.skilled/commands/design/board.md` | Modified | Ask first after plain words |
| `.skilled/skills/sk-design/sk-design-loop-artifact/references/` | Modified | Rule, command reference and catalog |
| `.skilled/skills/sk-design/sk-design-loop-artifact/manual-testing-playbook/` | Modified | `AGENTS.md` in six scenarios, a numbered folder for the save |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Modified | A verify that holds from any folder |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/generate-context-board-refresh.vitest.ts` | Modified | Look for the page in the packet |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Workers on Mistral 5 Flash repaired the loop test and the save scenario and found why the question was reworded. The lead wrote the repair of `ask` and the command file, and judged the rest.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Plain words ask once | The operator chose it. A page must not go online without an answer |
| The words stand in the output of `ask` | Every path runs it right before asking. Twelve copies in command files would drift apart |
| `AGENTS.md` in the scenarios | Without it a session ignored the line of the skill advisor, which no real project does |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `board.test.cjs`, `guard.test.cjs`, `records.test.cjs` | PASS, 139 passed and none failed |
| `generate-context-board-refresh.vitest.ts` | PASS, 5 of 5 |
| Command mirrors, routers, playbook package, docs size, changelog | PASS |
| `loop.test.cjs`, started from a folder without `.git` | PASS, 227 of 227 |
| `normal-words` as real sessions | PASS, 3 of 3 |
| `auto-without-flag` as real sessions | PASS, 4 of 4 |
| `new-loop`, `parent-goal`, `no-board`, `no-artifact-tool` and `spec-command` as real sessions | PASS, one run each |
| `small-model` as a real session | First run failed: the request gave no text for the note, so the session asked for it. The scenario now gives the text. PASS, 2 of 2 |
| `save-refresh` as a real session | First run failed: the run stood below a folder named `scratch`, which the save tool refuses. The scenario now says so. PASS, 2 of 2 from another folder |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **One model.** The scenarios ran on Mistral 5 Flash high only.
2. **The save tool.** A worker reports that a second full-auto save of a packet directly under `specs` fails with `MEMORY_003`. Nobody repaired or confirmed it in this phase.
<!-- /ANCHOR:limitations -->

---


