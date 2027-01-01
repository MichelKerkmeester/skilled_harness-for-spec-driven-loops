---
title: "Implementation Summary"
description: "Board and List are one view, an item shows its spec folder as a file tree, and the graph shows how phases connect."
trigger_phrases:
  - "board and list in one implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "sk-design/loop-artifact/001-progress-board/021-board-and-list-in-one"
    last_updated_at: "2027-01-01T16:06:01Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "One view for board and list, file trees and a graph with links"
    next_safe_action: "None, the phase is closed"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-021-board-and-list-in-one"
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
| **Spec Folder** | 021-board-and-list-in-one |
| **Completed** | 2027-01-01 |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

Board and List are one view with a switch. An item shows its folder name as the caption and its description as the larger text, in the same colours in every state. Its panel holds the file tree of the spec folder, and in the local page a press on a file opens the document. The graph also draws the phase that a spec names before it, so a packet of phases stands as one connected picture. Before and after cards stand in a grid.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/sk-design/sk-design-loop-artifact/assets/system/` | Modified | One board view, new parts `organisms/files` and `organisms/list`, two kinds of wires |
| `.skilled/skills/sk-design/sk-design-loop-artifact/assets/previews/` | Modified | Both preview pages and their pictures |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/records.cjs` | Modified | The fields `from` and `trees` |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/lib/documents.cjs` | Created | The document texts, with their limits and their scan |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs` | Modified | Texts join the local page only |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/build-pictures.cjs` | Modified | More than one press before a picture |
| `.skilled/skills/sk-design/` | Modified | The texts that named five views |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Workers on Mistral 5 Flash built the document texts, the tree, the reader, the graph and the corrected texts. The lead joined the two views, set the order of caption and description, polished the sizes and judged every picture. A fresh Sonnet 5.6 then reviewed the design with `sk-code-frontend` and named twelve points. The operator chose to repair all of them. The tests ran after the last change.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Document texts on the local page only | The operator chose it. A live page must not carry whole documents |
| A named link never decides a state | Only a loop table says what an item waits for. A predecessor in a spec is an order, not a lock |
| A long chain wraps into rows | One row of 21 phases is too small to read |
| The panel shows the state before the file tree | On a phone the tree pushed the state off the screen |
| A tap in the graph shows links first | A finger cannot hover, and without the links the long wires cannot be followed |
| A document that holds a secret is left out whole | A cut text would look complete |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `board.test.cjs`, `guard.test.cjs`, `records.test.cjs` | PASS, 148 passed, none failed and none skipped |
| The graph in seven data sets, three sizes, dark and light | PASS, 42 of 42: no wire through a node, no overlap, no cut text |
| The graph of this packet | PASS, 21 phases and every wire in one picture |
| Board, list, graph, overview and panel of this packet at 1300, 2560 and 390 px | PASS, no script error and no sideways scroll |
| `spec.md` opened from the panel of this packet, desktop and phone | PASS |
| Before and after | PASS, three columns at 2560 px and two at 1300 px |
| A phone with touch: two taps in the graph, and every view measured | PASS, the second tap opens the item, and no target is under 44 px |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Large packets.** One document is at most 256 KB and all texts together at most 4 MB. A file above that stands in the tree without a text.
2. **Markdown.** The reader draws the common marks. Raw HTML and pictures stay text.
<!-- /ANCHOR:limitations -->

---
