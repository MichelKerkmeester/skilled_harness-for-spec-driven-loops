---
title: "Acceptance Criteria: Phase 4: picture-check-and-docs"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record or superseded by one."
trigger_phrases:
  - "picture check and docs acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs"
    last_updated_at: "2026-12-30T00:00:00Z"
    last_updated_by: "spec-writer"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "ses_d3bee18f5ffe3kCQZbASmM5Wqf"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 4: picture-check-and-docs

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 004-picture-check-and-docs
**Level:** 2
**Status:** Complete
**Date:** 2026-12-29
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given the phase folder, When all pictures are listed, Then `find specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/pictures -name '*.png' \| wc -l` prints 34 and every screen has a 120 and an 80 file | `find` prints 34, and each of the 17 screens has a 120 and an 80 file | Met | - | 3e3095ee7e2 |
| AC-002 | REQ-002 | Given a fresh Mistral 5 Flash review of the 34 pictures beside the proposals, When at most 3 rounds end, Then `review.md` holds `Final: P0 0, P1 0` and a round whose count did not fall stopped with its findings kept | `review.md` holds `Final: P0 0, P1 0` after 2 rounds | Met | - | 3e3095ee7e2 |
| AC-003 | REQ-003 | Given a question or a permission, When it opens and an answer is given, Then nothing is chosen at open, the permission shows its command, place and expiry and the answer still takes choose then send | `answer_flow`, `card_frames` and `question_screen_frames` passed. App suite 2163 passed, 0 failed on Linux and 2163 passed, 0 failed on macOS in run 52817959416. `review.md` holds no open P0 or P1 | Met | - | 3e3095ee7e2 |
| AC-004 | REQ-004 | Given every picture and doc, When a reviewer checks each fact, Then no effort outside the model id, no theme `system`, no context use or percentage done stands in a picture and no real name, host, path or secret stands anywhere | The review looked for made-up facts in all 34 pictures and found none open. F1 and F2 stand in section 4 of `goal.md`, and the theme row reads `dark` | Met | - | 3e3095ee7e2 |
| AC-005 | REQ-005 | Given the final state, When the whole app suite and clippy and the whole backend suite run on macOS and Linux, Then all exit 0 with no failed test | App suite 2163 passed, 0 failed on Linux and 2163 passed, 0 failed on macOS in run 52817959416. Backend suite 7021 passed, 0 failed on Linux and 7029 passed, 0 failed on macOS in the same run. Clippy with warnings denied exits 0 on both | Met | - | 3e3095ee7e2 |
| AC-006 | REQ-006 | Given the `done` screen, When it is drawn at 120 and 80, Then it matches `done-120.txt` and `done-80.txt` with one closing line, no run row and the effort after the model as the id carries it | Seen in `pictures/done-120.png` and `pictures/done-80.png`, and graded beside its proposal in `review.md` | Met | - | 3e3095ee7e2 |
| AC-007 | REQ-007 | Given the `command` screen, When it is drawn at 120 and 80, Then it matches `command-120.txt` and `command-80.txt`, the finished turn closes on one line and the 80 working line drops the step count | Seen in `pictures/command-120.png` and `pictures/command-80.png`, and graded beside its proposal in `review.md` | Met | - | 3e3095ee7e2 |
| AC-008 | REQ-008 | Given the `queued` screen, When it is drawn at 120 and 80, Then it matches `queued-120.txt` and `queued-80.txt` with the queued row above the working line, 4 steps and no cost before a first run ends | Seen in `pictures/queued-120.png` and `pictures/queued-80.png`, and graded beside its proposal in `review.md` | Met | - | 3e3095ee7e2 |
| AC-009 | REQ-009 | Given the `failed` screen, When it is drawn at 120 and 80, Then it matches `failed-120.txt` and `failed-80.txt` with the red closing line and the `/ask why` hint and an empty input | Seen in `pictures/failed-120.png` and `pictures/failed-80.png`, and graded beside its proposal in `review.md` | Met | - | 3e3095ee7e2 |
| AC-010 | REQ-010 | Given the `group` screen, When it is drawn at 120 and 80, Then it matches `group-120.txt` and `group-80.txt` with the failed run in the group line, the Edit and run rows and the 80 hint dropped | Seen in `pictures/group-120.png` and `pictures/group-80.png`, and graded beside its proposal in `review.md` | Met | - | 3e3095ee7e2 |
| AC-011 | REQ-011 | Given the `group-open` screen, When it is drawn at 120 and 80, Then it matches `group-open-120.txt` and `group-open-80.txt` with the failed test run, the Edit, the passing run and the answer and the 80 scroll counts | Seen in `pictures/group-open-120.png` and `pictures/group-open-80.png`, and graded beside its proposal in `review.md` | Met | - | 3e3095ee7e2 |
| AC-012 | REQ-012 | Given the `run` screen, When it is drawn at 120 and 80, Then it matches `run-120.txt` and `run-80.txt` as a transcript with no page header or key legend and the dim hint line | Seen in `pictures/run-120.png` and `pictures/run-80.png`, and graded beside its proposal in `review.md` | Met | - | 3e3095ee7e2 |
| AC-013 | REQ-013 | Given the `start` screen, When it is drawn at 120 and 80, Then it matches `start-120.txt` and `start-80.txt` with the bare `bots` header, the dim bot count and the no-conversation line | Seen in `pictures/start-120.png` and `pictures/start-80.png`, and graded beside its proposal in `review.md` | Met | - | 3e3095ee7e2 |
| AC-014 | REQ-014 | Given the `ask` screen, When it is drawn at 120 and 80, Then it matches `ask-120.txt` and `ask-80.txt` with the tool row, waiting line, option descriptions, header and expiry and nothing chosen | Seen in `pictures/ask-120.png` and `pictures/ask-80.png`, and graded beside its proposal in `review.md` | Met | - | 3e3095ee7e2 |
| AC-015 | REQ-015 | Given the `ask-send` screen, When it is drawn at 120 and 80, Then it matches `ask-send-120.txt` and `ask-send-80.txt` with the chosen number and description on the send line and nothing sent yet | Seen in `pictures/ask-send-120.png` and `pictures/ask-send-80.png`, and graded beside its proposal in `review.md` | Met | - | 3e3095ee7e2 |
| AC-016 | REQ-016 | Given the `ask-many` screen, When it is drawn at 120 and 80, Then it matches `ask-many-120.txt` and `ask-many-80.txt` with the `Question 1` to `Question 3` tab row, `Send`, the answered mark and `1 of 3 answered` | Seen in `pictures/ask-many-120.png` and `pictures/ask-many-80.png`, and graded beside its proposal in `review.md` | Met | - | 3e3095ee7e2 |
| AC-017 | REQ-017 | Given the `ask-many-send` screen, When it is drawn at 120 and 80, Then it matches `ask-many-send-120.txt` and `ask-many-send-80.txt` with every question answered, the `✓ Send` tab and nothing sent yet | Seen in `pictures/ask-many-send-120.png` and `pictures/ask-many-send-80.png`, and graded beside its proposal in `review.md` | Met | - | 3e3095ee7e2 |
| AC-018 | REQ-018 | Given the `approve` screen, When it is drawn at 120 and 80, Then it matches `approve-120.txt` and `approve-80.txt` with the tool row, waiting line, whole command, place, expiry and three answers and nothing chosen | Seen in `pictures/approve-120.png` and `pictures/approve-80.png`, and graded beside its proposal in `review.md` | Met | - | 3e3095ee7e2 |
| AC-019 | REQ-019 | Given the `approve-send` screen, When it is drawn at 120 and 80, Then it matches `approve-send-120.txt` and `approve-send-80.txt` with the chosen line, the end keys and the command and place still on screen | Seen in `pictures/approve-send-120.png` and `pictures/approve-send-80.png`, and graded beside its proposal in `review.md` | Met | - | 3e3095ee7e2 |
| AC-020 | REQ-020 | Given the `bots` screen, When it is drawn at 120 and 80, Then it matches `bots-120.txt` and `bots-80.txt` with one flat searchable list, a row per bot, times at the right and `/` for actions | Seen in `pictures/bots-120.png` and `pictures/bots-80.png`, and graded beside its proposal in `review.md` | Met | - | 3e3095ee7e2 |
| AC-021 | REQ-021 | Given the `health` screen, When it is drawn at 120 and 80, Then it matches `health-120.txt` and `health-80.txt` with the list in place of the input, the listener apart, the repair command under its bot and the 80 blank row dropped | Seen in `pictures/health-120.png` and `pictures/health-80.png`, and graded beside its proposal in `review.md` | Met | - | 3e3095ee7e2 |
| AC-022 | REQ-022 | Given the `settings` screen, When it is drawn at 120 and 80, Then it matches `settings-120.txt` and `settings-80.txt` except that the theme row shows the theme the app has and the `Nerd font icons` row is gone | Seen in `pictures/settings-120.png` and `pictures/settings-80.png`, and graded beside its proposal in `review.md` | Met | - | 3e3095ee7e2 |
| AC-023 | REQ-023 | Given the built app, When keys and clicks act on a changed screen, Then a click chooses but never sends, a second Enter or Send sends, lists move and open as the keys define and every key outside its context does nothing | `answer_flow`, `render_keys` and `permissions` passed. App suite 2163 passed, 0 failed on Linux and 2163 passed, 0 failed on macOS in run 52817959416 | Met | - | 3e3095ee7e2 |
| AC-024 | REQ-024 | Given an 80 by 24 terminal, When every screen is drawn, Then no needed option, fact or key is cut and the narrow changes of the proposals hold | All 17 pictures at 80 columns stand. `answer_sizes` and `panes` passed. App suite 2163 passed, 0 failed on Linux and 2163 passed, 0 failed on macOS in run 52817959416 | Met | - | 3e3095ee7e2 |
| AC-025 | REQ-025 | Given `--mono`, `NO_COLOR` or `--ascii`, When every screen draws, Then colour is dropped in mono and ASCII leaves no byte at or above 0x80 with a plain stand-in for every mark | `panes` and `chat` passed. App suite 2163 passed, 0 failed on Linux and 2163 passed, 0 failed on macOS in run 52817959416 | Met | - | 3e3095ee7e2 |
| AC-026 | REQ-026 | Given the changed screens, When the doc pass ends, Then every doc and picture found with `rg` agrees with the built app and the changelog entry `v1.19.0.0.md` and its version lines stand | `component-pages.py --check` prints `issues 0` twice, `component-links.py --older` prints `older pictures 0`, and `changelog/v1.19.0.0.md` stands with its four version lines | Met | - | 3e3095ee7e2 |
| AC-027 | REQ-027 | Given the final tree, When the change is inspected, Then no new behaviour or runtime field entered, every repair is named in `review.md` and no release or tag stands | `git tag --list` prints nothing for v1.19.0.0 and `review.md` names every round | Met | - | 3e3095ee7e2 |

`Verified-At` stays last because `check-completion.sh` reads Status and Waiver by position. When a row turns `Met`, write the commit its evidence was observed at, plus `:<digest12>` when the rule hands one out, so EVIDENCE_STATE_FINGERPRINT can warn once a watched path moves past it.

### Status values

| Value | Meaning |
|-------|---------|
| `Met` | Verified. The Verification cell names evidence that was actually observed. |
| `Unmet` | Not yet satisfied. Blocks closure. |
| `Waived` | Deliberately not pursued. Requires an ADR in the Waiver cell. |
| `Superseded` | Replaced by a different criterion or decision. Requires an ADR in the Waiver cell. |

### Waiver cell

Write `-` when the row is `Met` or `Unmet`. Write `ADR-NNN` when the row is
`Waived` or `Superseded`, naming a decision record that exists in
`decision-record.md`. A waiver naming an ADR that is not there fails validation:
the point of a waiver is that someone recorded the reasoning, so an unbacked
waiver is treated as an unmet criterion rather than as a pass.
<!-- /ANCHOR:criteria -->

---

<!-- ANCHOR:closure -->
## 3. CLOSURE STATEMENT

**Closeable:** Yes

All 27 rows are Met. The last review round holds no open P0 or P1.
<!-- /ANCHOR:closure -->
