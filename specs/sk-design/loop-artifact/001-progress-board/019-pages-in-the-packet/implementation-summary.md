---
title: "Implementation Summary"
description: "The page of a board stands beside its spec under a fixed name, and every runtime gets its path."
trigger_phrases:
  - "pages in the packet implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "sk-design/loop-artifact/001-progress-board/019-pages-in-the-packet"
    last_updated_at: "2027-01-01T13:00:00Z"
    last_updated_by: "generate-context"
    recent_action: "Pages moved into the packet and checked"
    next_safe_action: "Get the yes of the operator for the push to main"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-019-pages-in-the-packet"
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
| **Spec Folder** | 019-pages-in-the-packet |
| **Completed** | 2027-01-01 |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A board writes `board.html` into the folder that owns it, and for a live board `board-live.html` beside it. The next build of an older board removes its old pages from `specs`. `show`, `status` and the handover line name the local page, so a runtime without an artifact tool can give its path. The loop runner leaves both names out of everything it compares.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/` | Modified | Names, links, ignore lines, old pages and output |
| `.skilled/skills/sk-design/sk-design-loop-artifact/references/` | Modified | Rules, reference and catalog |
| `.skilled/skills/sk-design/sk-design-loop-artifact/manual-testing-playbook/` | Modified | The place each scenario checks |
| `.skilled/skills/system-deep-loop/deep-loop/` | Modified | The names the runner leaves out |
| `.skilled/commands/` | Modified | `/design:board` and the handover line |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The lead did it in one session without workers.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Short fixed names | One folder holds one board, so the path of the packet needs no place in the name |
| Every build adds its ignore lines | A board from before this phase would otherwise refuse its next build |
| The mark decides what goes | A name alone does not tell whose page it is |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `board.test.cjs`, `guard.test.cjs`, `records.test.cjs` | PASS, 139 of 139 |
| `loop.test.cjs`, the tests about the board | PASS, 12 of 12 |
| `loop.test.cjs`, all tests | 226 of 227. `a non-git packet binds the same` failed in that run and once more alone. The cause is the folder the suite was started from: the test fails whenever that folder has no `.git`. Phase 020 repaired it |
| `generate-context-board-refresh.vitest.ts` | Not run in this phase, and red because of it: the test still looked for the page in `specs`. Phase 020 repaired it |
| The loop rule taken out | The test about the scope turns red, so it guards the rule |
| `validate.sh --strict` with both pages in this folder | PASS |
| The playbook scenarios | Not run again. Their checks name the new place |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Old pages wait for their own board.** A page in `specs` goes with the next build of its board, and a board nobody builds again keeps it.
2. **Git does not carry the page.** Another checkout has no page until somebody builds one there.
<!-- /ANCHOR:limitations -->

---


