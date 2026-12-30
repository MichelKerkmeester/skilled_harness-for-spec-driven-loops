---
title: "Feature Specification: Phase 4: picture-check-and-docs"
description: "The real bots terminal app stands beside all seventeen approved proposals at two sizes, a fresh review finds no P0 or P1 fault and every document and picture describes the changed screens."
trigger_phrases:
  - "picture check and docs"
  - "phase 4 picture check and docs"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 4: picture-check-and-docs

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-29 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 4 of 4 |
| **Predecessor** | 003-lists-and-settings |
| **Successor** | None |
| **Handoff Criteria** | The 34 pictures and `review.md` exist with no open P0 or P1. Both suites passed on macOS and on Linux. Every changed doc and picture describes the built app. `validate.sh` prints `RESULT: PASSED`. |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 4** of the Closer to Pi screens specification.

**Scope Boundary**: Pictures of the running app beside the seventeen proposals at two sizes, a fresh review by Mistral 5 Flash with repair rounds, the whole suites of app and backend on macOS and on Linux and every doc and picture that shows or describes a changed screen. No new behaviour and no release or tag.

**Dependencies**:
- Phases 001, 002 and 003 finished and their acceptance criteria met.
- The proposals in `../scratch/proposals/` and the rules in `../scratch/RULES.md`.
- The picture scripts in `.skilled/skills/system-skilled-bots/app/scripts/` with Pillow and the known fonts.
- Heavy runs on GitHub, with the server as a second Linux for both suites on macOS and on Linux.

**Deliverables**:
- 34 pictures in `pictures/` of the running app on the invented data of the proposals, one per screen at 120 by 40 and one at 80 by 24.
- `review.md` with the P0, P1 and P2 grades of a fresh Mistral 5 Flash review and no open P0 or P1.
- Repairs of any P0 or P1 fault found by the review, with no new behaviour.
- Whole app and backend suites proved on macOS and on Linux.
- Updated docs and pictures for every changed screen and the changelog entry with the version bump to 1.19.0.0.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The last three phases judged each screen part by part. Nobody has set the running app beside all seventeen proposals at both sizes. The guides, screenshots and design pages still describe the old screens with their page headers, key legend bars and one long question list.

### Purpose
The operator can open 34 pictures of the real app beside the approved proposals and read docs that match what the app draws. A fresh reviewer finds no P0 or P1 fault and both suites pass on macOS and on Linux.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
Today's frames in `../scratch/references/` hold the lines this phase replaces in the pictures and docs. The command and its output:

```text
$ rg -n 'Bots · 3|^ BOTS$|HEALTH    |^22:42  ✓ done in 21s · 8 steps$|^ ❯ Message shop-helper$' specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/scratch/references/app-120-bots.txt specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/scratch/references/app-120-health.txt specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/scratch/references/app-120-rest.txt specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/scratch/references/app-120-settings.txt
specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/scratch/references/app-120-settings.txt:3:22:42  ✓ done in 21s · 8 steps
specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/scratch/references/app-120-settings.txt:37: ❯ Message shop-helper
specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/scratch/references/app-120-rest.txt:3:22:42  ✓ done in 21s · 8 steps
specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/scratch/references/app-120-rest.txt:37: ❯ Message shop-helper
specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/scratch/references/app-120-health.txt:1: BOTS
specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/scratch/references/app-120-health.txt:40: HEALTH    ↑↓ Scroll    i Show ids    Esc Back                                                       ✓ shop-helper done
specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/scratch/references/app-120-bots.txt:3:22:42  ✓ done in 21s · 8 steps
specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/scratch/references/app-120-bots.txt:31: Bots · 3
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Take 34 pictures of the running app in `pictures/` on the invented data of the proposals: seventeen screens at 120 by 40 and at 80 by 24.
- Let a fresh Mistral 5 Flash set each picture beside its proposal and grade P0, P1 or P2 by `../scratch/RULES.md` in `review.md`.
- Repair open P0 or P1 faults until none is open, with no new behaviour.
- Prove the whole app suite and the whole backend suite on macOS and on Linux through heavy runs on GitHub, with the server as a second Linux.
- Update every doc and picture that shows or describes a changed screen found with `rg` and add the changelog entry for version 1.19.0.0.

### Out of Scope
- Any new behaviour, runtime field or payload change. Repairs fix only P0 or P1 faults of the approved screens.
- A release, a tag or a publish step. The version bump is a changelog entry and its metadata only.
- A browser run on the Mac. Heavy suites run on GitHub, with the server as a second Linux.
- A new review of the parts that no screen in this phase changes.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/pictures/` | Create | 34 PNG files of the running app, `<screen>-120.png` and `<screen>-80.png` for all 17 screens |
| `specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/review.md` | Create | Fresh Mistral 5 Flash review rounds, grades and answers |
| `specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/scratch/capture.sh` | Create | Capture script for the 17 screens at both sizes with the stand-in data |
| `specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/scratch/stand-in.cjs` | Create | Invented bots and scenes from the proposals for the capture |
| `.skilled/skills/system-skilled-bots/app/src/` | Modify | Only faults named as P0 or P1 in `review.md` |
| `.skilled/skills/system-skilled-bots/app/tests/` | Modify | Tests for repaired P0 or P1 faults, named in `review.md` |
| `.skilled/skills/system-skilled-bots/app/design-system/pages/pages.json` | Modify | Page entries and sizes for changed screens |
| `.skilled/skills/system-skilled-bots/app/design-system/pages/README.md` | Modify | Page list and names as built |
| `.skilled/skills/system-skilled-bots/app/design-system/pages/conversation/README.md` | Modify | Conversation words and states for the changed screens |
| `.skilled/skills/system-skilled-bots/app/design-system/pages/question/README.md` | Modify | Question, ask-many and permission words and states |
| `.skilled/skills/system-skilled-bots/app/design-system/pages/bots-list/README.md` | Modify | Flat bots list words and states |
| `.skilled/skills/system-skilled-bots/app/design-system/pages/health/README.md` | Modify | Health list words and states |
| `.skilled/skills/system-skilled-bots/app/design-system/pages/settings/README.md` | Modify | Settings list, search and change words |
| `.skilled/skills/system-skilled-bots/app/design-system/pages/run-detail/README.md` | Modify | Run page as a transcript |
| `.skilled/skills/system-skilled-bots/app/design-system/pages/*/screenshots/*.png` | Modify | Redraw every page picture whose frame changed, found by `component-links.py --older` |
| `.skilled/skills/system-skilled-bots/app/design-system/components/*/*/README.md` | Modify | Words and states of the parts that draw a changed screen |
| `.skilled/skills/system-skilled-bots/app/design-system/components/*/*/states/*.png` | Modify | Redraw state pictures of the changed parts |
| `.skilled/skills/system-skilled-bots/app/design-system/DESIGN.md` | Modify | The look and rules as built |
| `.skilled/skills/system-skilled-bots/app/design-system/README.md` | Modify | The folder guide if a page or part entry changes |
| `.skilled/skills/system-skilled-bots/app/design-system/guides/controls.md` | Modify | Keys and mouse words that name changed screens |
| `.skilled/skills/system-skilled-bots/app/design-system/design-system.html` | Modify | Regenerated catalogue |
| `.skilled/skills/system-skilled-bots/app/README.md` | Modify | App keys and flags as built |
| `.skilled/skills/system-skilled-bots/README.md` | Modify | Screenshots and terminal app summary |
| `.skilled/skills/system-skilled-bots/USER-GUIDE.md` | Modify | Section 6 terminal app words, keys and pictures |
| `.skilled/skills/system-skilled-bots/ARCHITECTURE.md` | Modify | Terminal app section as built |
| `.skilled/skills/system-skilled-bots/skilled-bot-status/SKILL.md` | Modify | Status mode words about the terminal screen |
| `.skilled/skills/system-skilled-bots/skilled-bot-status/references/terminal-screen.md` | Modify | Terminal screen reference as built |
| `.skilled/skills/system-skilled-bots/skilled-bot-status/references/status-and-inbox.md` | Modify | Terminal screen words and links |
| `.skilled/skills/system-skilled-bots/feature-catalog/terminal-screen/terminal-screen.md` | Modify | Terminal screen feature catalogue as built |
| `.skilled/skills/system-skilled-bots/feature-catalog/` | Modify | Other catalogue pages that name a changed screen |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/` | Modify | Playbook pages whose steps name a changed screen |
| `.skilled/skills/system-skilled-bots/assets/screenshots/terminal-screen/index.md` | Modify | Picture list and redraw steps |
| `.skilled/skills/system-skilled-bots/assets/screenshots/contact-sheet.png` | Modify | Contact sheet redrawn from the new page pictures |
| `.skilled/skills/system-skilled-bots/changelog/v1.19.0.0.md` | Create | Changelog entry for version 1.19.0.0 |
| `.skilled/skills/system-skilled-bots/SKILL.md` | Modify | Version line 1.19.0.0 |
| `.skilled/skills/system-skilled-bots/description.json` | Modify | Version 1.19.0.0 |
| `.skilled/skills/system-skilled-bots/mode-registry.json` | Modify | Version 1.19.0.0 |
| `.skilled/skills/system-skilled-bots/hub-router.json` | Modify | Version 1.19.0.0 |
| `.github/workflows/bots-runtime.yml` | Modify | The app job runs on macOS beside Linux |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/skills/system-skilled-bots/app
.skilled/skills/system-skilled-bots/backend
.skilled/skills/system-skilled-bots/app/design-system
.skilled/skills/system-skilled-bots/assets/screenshots
.skilled/skills/system-skilled-bots/changelog
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | `pictures/` holds 34 PNG files of the running app on the invented data of the proposals: one picture for each of the 17 screens at 120 by 40 and one at 80 by 24. |
| REQ-002 | A fresh Mistral 5 Flash that built none of the screens opens all 34 pictures beside their proposals and grades each P0, P1 or P2 by `../scratch/RULES.md` in `review.md`. Repair rounds continue until no P0 or P1 is open at most 3 rounds. A round whose P0 and P1 count does not fall stops with its findings kept. |
| REQ-003 | Every question and permission opens with nothing chosen and every answer takes two steps: choose, then send. A permission shows its whole command, where it runs and when it expires. No screen weakens this to look more like Pi. |
| REQ-004 | No picture and no doc shows a fact the app does not have, such as context use, a percentage done or an effort the model id does not carry. Pictures and docs use invented data only: no real name, host, path or secret. |
| REQ-005 | The whole app suite `cargo test --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml` and `cargo clippy --all-targets -- -D warnings` exit 0 and `npx vitest run` in `backend` exits 0 on macOS and on Linux through heavy runs on GitHub, with the server as a second Linux. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-006 | The `done` screen matches `../scratch/proposals/done-120.txt` and `done-80.txt`: the transcript ends on one quiet closing line `✻ Turn took 21s (8 steps · 22:42)`, no run row and no left clock stand above the work, the diff ends on its summary and the footer names the folder, the bot, the tokens, the cost and the model. The effort stands after the model only when the model id carries it, as in `deepseek-v4.1-flash#high`. |
| REQ-007 | The `command` screen matches `command-120.txt` and `command-80.txt`: the finished turn closes on one quiet line, shows its Read, Edit and Run rows and the running working line carries tokens out and steps. At 80 the working line drops the step count so it stays on one row. |
| REQ-008 | The `queued` screen matches `queued-120.txt` and `queued-80.txt`: the waiting message stands above the working line as `Queued: Then look at the receipt mail.` with `↳ Sends when this reply is in · Alt+Up takes it back`, the working line shows 4 steps and tokens out and no cost stands before a first run ends. |
| REQ-009 | The `failed` screen matches `failed-120.txt` and `failed-80.txt`: a red closing line reads `✻ Turn failed after 21s (8 steps · 22:42) · /ask why for the reason`, the input stays empty and the lint error in `src/cart/checkout.ts` stands outside the diff. |
| REQ-010 | The `group` screen matches `group-120.txt` and `group-80.txt`: the failed run stays in the group line `● Read 2 files, searched for 2 patterns, ran 1 shell command · 1 failed`, the Edit and the green run follow as rows and the turn closes on 9 steps. At 80 the group drops its Ctrl+O hint and the last blank row. |
| REQ-011 | The `group-open` screen matches `group-open-120.txt` and `group-open-80.txt`: the first test run fails, then the Edit, then a run that passes all 66 tests and then the answer. At 80 the view scrolls to the two runs under `↑ 41 lines above · PgUp` with the answer below `↓ 15 lines below · PgDn`, the true count where the picture says 13. |
| REQ-012 | The `run` screen matches `run-120.txt` and `run-80.txt`: the page header and key legend are gone, the date stands in the red closing line, the facts read `Start on schedule`, `Send Telegram / ops`, `Check after the run`, `Kept`, `Folder` and `Branch` and the dim hint line reads `/ask why for the reason · Ctrl+T shows the steps · Esc goes back` above the empty input. |
| REQ-013 | The `start` screen matches `start-120.txt` and `start-80.txt`: a header shows the bare name `bots` and the keys that matter, no version number stands in it, the dim line `/bots to see all 3 bots` sits beside the other keys and `shop-helper has no conversation yet. Write a message to start one.` stands in the page. |
| REQ-014 | The `ask` screen matches `ask-120.txt` and `ask-80.txt`: the tool row reads `● Ask 1 question`, the waiting line reads `✻ Waiting for your answer (asked 22:44)`, the question stands in the place of the input between two rules, each option shows its description, `shop-helper asks` and `Expires in 23h` stay and nothing is chosen. At 80 each description stands beside its option. |
| REQ-015 | The `ask-send` screen matches `ask-send-120.txt` and `ask-send-80.txt`: the chosen answer keeps its number and description on the send line as `❯ 1. Best code wins` with `Enter to send Esc to change` and nothing is sent before the second Enter or the Send click. |
| REQ-016 | The `ask-many` screen matches `ask-many-120.txt` and `ask-many-80.txt`: a tab row with `Question 1`, `Question 2`, `Question 3` and `Send` replaces one long list, the answered mark and `1 of 3 answered` stand, the current question and its option descriptions show and nothing is sent yet. |
| REQ-017 | The `ask-many-send` screen matches `ask-many-send-120.txt` and `ask-many-send-80.txt`: the screen is reached only when all three questions are answered, the tab row names a `✓ Send` tab, each question shows its chosen answer with its number and description and `Enter to send Esc to change` stands before anything is sent. |
| REQ-018 | The `approve` screen matches `approve-120.txt` and `approve-80.txt`: the tool row reads `● Ask permission to delete`, the waiting line replaces the run row, the whole command `rm -r dist/2025-*`, the place `in its own copy, branch main`, `Expires in 23h` and all three answers stand and nothing is chosen. |
| REQ-019 | The `approve-send` screen matches `approve-send-120.txt` and `approve-send-80.txt`: the chosen line reads `❯ 2. Yes, and don't ask again for this exact command until ‹ tomorrow 22:44 ›` with `Enter to send ←/→ to change the end Esc to change`, and the command and the place stay on screen until Enter. |
| REQ-020 | The `bots` screen matches `bots-120.txt` and `bots-80.txt`: one flat list stands in the place of the input with a type-to-search line, one row per bot with its time at the right as `2m ago` or `for 41s`, `/` holds the actions and the picked row carries the mark and band. At 80 the question text cuts with `…` and the time and actions stay whole. |
| REQ-021 | The `health` screen matches `health-120.txt` and `health-80.txt`: the health list stands in the place of the input under `4 problems`, the listener stands apart from the bots, the picked row carries the mark and band and the repair command `bots schedule install release-notes` stands under its bot. At 80 the blank row under the hint is dropped. |
| REQ-022 | The `settings` screen matches `settings-120.txt` and `settings-80.txt`: a searchable list stands with the picked setting explained below, the rows read `Mouse on`, `Notices off`, `Motion on`, `Glyphs unicode` and `Editor none`, the `Nerd font icons` row is gone and `Enter/Space to change` stands in the hint. The theme row shows the theme the app has, `dark` or `mono` and not `system` (see `goal.md` finding F2). |
| REQ-023 | Keys and mouse act as the built app defines them on every changed screen: a click chooses but never sends, a second Enter or a click on Send sends, lists move with Up and Down and open on Enter, Esc steps back and every key outside its context does nothing. |
| REQ-024 | Every screen fits at 80 columns and 24 rows with no needed option, fact or key lost off the right edge. The narrow changes named by the proposals hold: the working line drops the step count, the group drops its hint, the health list drops its blank row, the ask descriptions stand beside the options and hidden lines are counted above and below. |
| REQ-025 | Every screen draws in mono and in ASCII as the built app defines them: `NO_COLOR` and `--mono` drop colour, `--ascii` leaves no byte at or above 0x80 and every mark has its plain stand-in. |
| REQ-026 | Every doc and picture that shows or describes a changed screen is updated and agrees with the built app: `README.md`, `USER-GUIDE.md`, `ARCHITECTURE.md`, `app/README.md`, the design system pages and pictures, the contact sheet, the screenshots index, the status skill and its terminal screen reference, the feature catalogue, the playbook pages and the changelog entry for version 1.19.0.0 with the matching version lines. |
| REQ-027 | No new behaviour and no new runtime field enter with this phase. Repairs fix only P0 or P1 faults named in `review.md`. No release and no tag is made. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `find specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/pictures -name '*.png' | wc -l` prints 34.
- **SC-002**: `rg -n '^Final: P0 0, P1 0' specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/review.md` prints one line after at most 3 rounds.
- **SC-003**: The whole app suite and the whole backend suite exit 0 with no failed test on macOS and on Linux.
- **SC-004**: The design system checks print `issues 0` and name no picture older than its code.
- **SC-005**: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs --strict --quiet` prints `RESULT: PASSED`.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Risk | A proposal asks for a fact the app cannot give, such as the model on the start screen or `Theme system` on the settings screen | Med | `goal.md` section 4 records each finding with its file and line. The safety rule wins and the pictures show only facts the app has. |
| Risk | The review loop does not settle | Med | At most 3 rounds. A round whose P0 and P1 count does not fall stops with its findings kept as follow-ups. |
| Risk | The app suite has no macOS job today | Med | The job `bots-tui` gets a system matrix with `macos-latest` and `ubuntu-latest`. The server runs Linux only. |
| Dependency | Phases 001, 002 and 003 complete | High | The pictures wait until the three phases land and their acceptance criteria pass. |
| Dependency | Pillow and the known fonts for `component_pictures.py` and the capture scripts | Low | The scripts exit 2 and name the missing setup. |
| Dependency | GitHub runners or the server for macOS and Linux suites | Med | A suite that cannot run is named with its log and blocks closure. |
| Risk | A doc or picture is missed | Med | The list comes from `rg` searches over the skill folder and the design system scripts name every picture older than its code. |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

- **NFR-P01**: Picture capture and picture drawing need no browser and start no server. A picture set takes one capture run at each size.
- **NFR-S01**: No picture, review text or doc holds a secret, a real bot name, a host or a real path. Every scene uses the invented data of the proposals.
- **NFR-R01**: Both suites give the same result on macOS and on Linux. The design system scripts print `issues 0` and list no picture older than its code.
- **NFR-R02**: Every `Verify:` command in `tasks.md` runs from the repository root and prints its expected result or exits 0.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: the `start` screen with no conversation is one of the 17 screens and gets its own picture at each size.
- Maximum input: the `ask-many`, `group-open` and 80-column pictures hold the longest question, diff and key rows. Hidden lines are counted above and below and no needed fact is cut.
- Failure path: a picture that cannot be drawn, a review round whose P0 and P1 count does not fall or a suite that fails is named in `review.md` or `goal.md` and blocks closure. No silent pass.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 10/25 | Pictures, review, docs and release metadata. No app feature. |
| Risk | 10/25 | Seventeen screens, every guide and both operating systems. |
| Research | 4/20 | Proposals, rules and picture scripts are read already. |
| **Total** | **24/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None. Findings about facts the app cannot give stand in `goal.md` section 4.
<!-- /ANCHOR:questions -->

---
