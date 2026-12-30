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
**Status:** Draft
**Date:** 2026-12-29
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given the phase folder, When all pictures are listed, Then `find specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/pictures -name '*.png' \| wc -l` prints 34 and every screen has a 120 and an 80 file | `find` command in this row and `ls pictures/<screen>-120.png pictures/<screen>-80.png` | Unmet | - | - |
| AC-002 | REQ-002 | Given a fresh Mistral 5 Flash review of the 34 pictures beside the proposals, When at most 3 rounds end, Then `review.md` holds `Final: P0 0, P1 0` and a round whose count did not fall stopped with its findings kept | `rg -n '^Final: P0 0, P1 0' specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/review.md` prints one line | Unmet | - | - |
| AC-003 | REQ-003 | Given a question or a permission, When it opens and an answer is given, Then nothing is chosen at open, the permission shows its command, place and expiry and the answer still takes choose then send | `cargo test --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --test answer_flow --test card_frames --test question_screen_frames` exits 0 and `review.md` holds no open P0 or P1 | Unmet | - | - |
| AC-004 | REQ-004 | Given every picture and doc, When a reviewer checks each fact, Then no effort outside the model id, no theme `system`, no context use or percentage done stands in a picture and no real name, host, path or secret stands anywhere | `rg -n 'effort\|Theme +system' specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/review.md` names only findings and `goal.md` section 4 holds F1 and F2 | Unmet | - | - |
| AC-005 | REQ-005 | Given the final state, When the whole app suite and clippy and the whole backend suite run on macOS and Linux, Then all exit 0 with no failed test | `rg -n '0 failed' specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/goal.md` prints the four suite rows | Unmet | - | - |
| AC-006 | REQ-006 | Given the `done` screen, When it is drawn at 120 and 80, Then it matches `done-120.txt` and `done-80.txt` with one closing line, no run row and the effort after the model as the id carries it | `ls specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/pictures/done-120.png specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/pictures/done-80.png` prints both paths and `review.md` grades it | Unmet | - | - |
| AC-007 | REQ-007 | Given the `command` screen, When it is drawn at 120 and 80, Then it matches `command-120.txt` and `command-80.txt`, the finished turn closes on one line and the 80 working line drops the step count | `ls specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/pictures/command-120.png specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/pictures/command-80.png` prints both paths and `review.md` grades it | Unmet | - | - |
| AC-008 | REQ-008 | Given the `queued` screen, When it is drawn at 120 and 80, Then it matches `queued-120.txt` and `queued-80.txt` with the queued row above the working line, 4 steps and no cost before a first run ends | `ls specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/pictures/queued-120.png specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/pictures/queued-80.png` prints both paths and `review.md` grades it | Unmet | - | - |
| AC-009 | REQ-009 | Given the `failed` screen, When it is drawn at 120 and 80, Then it matches `failed-120.txt` and `failed-80.txt` with the red closing line and the `/ask why` hint and an empty input | `ls specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/pictures/failed-120.png specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/pictures/failed-80.png` prints both paths and `review.md` grades it | Unmet | - | - |
| AC-010 | REQ-010 | Given the `group` screen, When it is drawn at 120 and 80, Then it matches `group-120.txt` and `group-80.txt` with the failed run in the group line, the Edit and run rows and the 80 hint dropped | `ls specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/pictures/group-120.png specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/pictures/group-80.png` prints both paths and `review.md` grades it | Unmet | - | - |
| AC-011 | REQ-011 | Given the `group-open` screen, When it is drawn at 120 and 80, Then it matches `group-open-120.txt` and `group-open-80.txt` with the failed test run, the Edit, the passing run and the answer and the 80 scroll counts | `ls specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/pictures/group-open-120.png specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/pictures/group-open-80.png` prints both paths and `review.md` grades it | Unmet | - | - |
| AC-012 | REQ-012 | Given the `run` screen, When it is drawn at 120 and 80, Then it matches `run-120.txt` and `run-80.txt` as a transcript with no page header or key legend and the dim hint line | `ls specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/pictures/run-120.png specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/pictures/run-80.png` prints both paths and `review.md` grades it | Unmet | - | - |
| AC-013 | REQ-013 | Given the `start` screen, When it is drawn at 120 and 80, Then it matches `start-120.txt` and `start-80.txt` with the bare `bots` header, the dim bot count and the no-conversation line | `ls specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/pictures/start-120.png specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/pictures/start-80.png` prints both paths and `review.md` grades it | Unmet | - | - |
| AC-014 | REQ-014 | Given the `ask` screen, When it is drawn at 120 and 80, Then it matches `ask-120.txt` and `ask-80.txt` with the tool row, waiting line, option descriptions, header and expiry and nothing chosen | `ls specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/pictures/ask-120.png specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/pictures/ask-80.png` prints both paths and `review.md` grades it | Unmet | - | - |
| AC-015 | REQ-015 | Given the `ask-send` screen, When it is drawn at 120 and 80, Then it matches `ask-send-120.txt` and `ask-send-80.txt` with the chosen number and description on the send line and nothing sent yet | `ls specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/pictures/ask-send-120.png specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/pictures/ask-send-80.png` prints both paths and `review.md` grades it | Unmet | - | - |
| AC-016 | REQ-016 | Given the `ask-many` screen, When it is drawn at 120 and 80, Then it matches `ask-many-120.txt` and `ask-many-80.txt` with the `Question 1` to `Question 3` tab row, `Send`, the answered mark and `1 of 3 answered` | `ls specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/pictures/ask-many-120.png specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/pictures/ask-many-80.png` prints both paths and `review.md` grades it | Unmet | - | - |
| AC-017 | REQ-017 | Given the `ask-many-send` screen, When it is drawn at 120 and 80, Then it matches `ask-many-send-120.txt` and `ask-many-send-80.txt` with every question answered, the `✓ Send` tab and nothing sent yet | `ls specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/pictures/ask-many-send-120.png specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/pictures/ask-many-send-80.png` prints both paths and `review.md` grades it | Unmet | - | - |
| AC-018 | REQ-018 | Given the `approve` screen, When it is drawn at 120 and 80, Then it matches `approve-120.txt` and `approve-80.txt` with the tool row, waiting line, whole command, place, expiry and three answers and nothing chosen | `ls specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/pictures/approve-120.png specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/pictures/approve-80.png` prints both paths and `review.md` grades it | Unmet | - | - |
| AC-019 | REQ-019 | Given the `approve-send` screen, When it is drawn at 120 and 80, Then it matches `approve-send-120.txt` and `approve-send-80.txt` with the chosen line, the end keys and the command and place still on screen | `ls specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/pictures/approve-send-120.png specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/pictures/approve-send-80.png` prints both paths and `review.md` grades it | Unmet | - | - |
| AC-020 | REQ-020 | Given the `bots` screen, When it is drawn at 120 and 80, Then it matches `bots-120.txt` and `bots-80.txt` with one flat searchable list, a row per bot, times at the right and `/` for actions | `ls specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/pictures/bots-120.png specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/pictures/bots-80.png` prints both paths and `review.md` grades it | Unmet | - | - |
| AC-021 | REQ-021 | Given the `health` screen, When it is drawn at 120 and 80, Then it matches `health-120.txt` and `health-80.txt` with the list in place of the input, the listener apart, the repair command under its bot and the 80 blank row dropped | `ls specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/pictures/health-120.png specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/pictures/health-80.png` prints both paths and `review.md` grades it | Unmet | - | - |
| AC-022 | REQ-022 | Given the `settings` screen, When it is drawn at 120 and 80, Then it matches `settings-120.txt` and `settings-80.txt` except that the theme row shows the theme the app has and the `Nerd font icons` row is gone | `ls specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/pictures/settings-120.png specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/pictures/settings-80.png` prints both paths and `review.md` grades it | Unmet | - | - |
| AC-023 | REQ-023 | Given the built app, When keys and clicks act on a changed screen, Then a click chooses but never sends, a second Enter or Send sends, lists move and open as the keys define and every key outside its context does nothing | `cargo test --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --test answer_flow --test render_keys --test permissions` exits 0 | Unmet | - | - |
| AC-024 | REQ-024 | Given an 80 by 24 terminal, When every screen is drawn, Then no needed option, fact or key is cut and the narrow changes of the proposals hold | All 17 `pictures/*-80.png` exist and `cargo test --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --test answer_sizes --test panes` exits 0 | Unmet | - | - |
| AC-025 | REQ-025 | Given `--mono`, `NO_COLOR` or `--ascii`, When every screen draws, Then colour is dropped in mono and ASCII leaves no byte at or above 0x80 with a plain stand-in for every mark | `cargo test --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --test panes --test chat` exits 0 | Unmet | - | - |
| AC-026 | REQ-026 | Given the changed screens, When the doc pass ends, Then every doc and picture found with `rg` agrees with the built app and the changelog entry `v1.19.0.0.md` and its version lines stand | `python3 .skilled/skills/system-skilled-bots/app/design-system/scripts/component-pages.py --check` prints `issues 0` twice and `ls .skilled/skills/system-skilled-bots/changelog/v1.19.0.0.md` prints the path | Unmet | - | - |
| AC-027 | REQ-027 | Given the final tree, When the change is inspected, Then no new behaviour or runtime field entered, every repair is named in `review.md` and no release or tag stands | `git tag --list 'v1.19.0.0'` prints nothing and `rg -n '^## Round' specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/review.md` prints every round | Unmet | - | - |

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

**Closeable:** No

AC-001 is unmet.

<!-- /ANCHOR:closure -->
