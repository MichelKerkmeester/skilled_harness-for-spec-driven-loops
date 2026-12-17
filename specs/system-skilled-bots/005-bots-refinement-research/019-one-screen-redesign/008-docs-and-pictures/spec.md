---
title: "Feature Specification: Phase 8: docs-and-pictures"
description: "DESIGN.md, the READMEs, the user guide and every screenshot still show tabs. This phase rewrites the docs for the one screen, retakes every picture headless with `--no-window`, regenerates the mockup frames through the guard and adds a before and after page."
trigger_phrases:
  - "docs and pictures"
  - "phase 8 docs and pictures"
  - "one screen docs"
  - "one screen screenshots"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 8: docs-and-pictures

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Implemented |
| **Created** | 2026-12-12 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | ../spec.md |
| **Phase** | 8 of 8 |
| **Predecessor** | 007-cli-commands |
| **Successor** | None |
| **Handoff Criteria** | The docs name no tab, every picture is retaken headless, `design_md` passes and the doc validator reports 0 failures |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 8** of the one-screen redesign of the bots terminal screen, where a grouped bots panel and one timeline per bot replace the tabs.

**Scope Boundary**: Docs, design files, pictures and the before and after page. No code change except the tests that hold docs to code.

**Dependencies**:
- 002 to 007 landed

**Deliverables**:
- DESIGN.md section 5 and `tests/design_md.rs` for the one screen
- READMEs, USER-GUIDE, the terminal-screen reference and the playbook terminal-screen pages
- Every terminal-screen and component picture retaken headless with `capture.sh --no-window`, the contact sheet and index version bumped; dark only, since 002 removed the light theme and its pictures (parent D009)
- `design/mockups.md` and `chat-mockups.md` regenerated through the guard; the before and after page
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
DESIGN.md mentions tabs 18 times, `keys/README.md` documents `SHELL_SPLIT` and Alt+1..4, and the 116 desktop and 16 mobile screenshots all show the tabbed screen. A reader of any of them would look for tabs the screen no longer has.

### Purpose
Every doc and picture shows the one screen as built, and a before and after page shows what changed.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ grep -c -i 'tab' .skilled/skills/system-skilled-bots/runtime/bots-tui/design/DESIGN.md
18
$ ls .skilled/skills/system-skilled-bots/assets/screenshots/terminal-screen/desktop/*.png | wc -l
     116
$ ls .skilled/skills/system-skilled-bots/assets/screenshots/terminal-screen/mobile/*.png | wc -l
      16
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Rewrite DESIGN.md section 5 for the panel, page, card and header line, and update `tests/design_md.rs` with it.
- Update the crate and folder READMEs (`keys/README.md` included), USER-GUIDE, the terminal-screen reference and the playbook terminal-screen pages.
- Retake every terminal-screen and component picture headless with the capture harness's `--no-window` mode only, never photographing a real window, and bump the contact sheet and index.
- Regenerate `design/mockups.md` and `chat-mockups.md` with `write-frames.sh`, reviewed by eye, accepted with `BOTS_FRAMES_ACCEPT=1`.
- Add a before and after page that pairs the tabbed pictures with the one-screen pictures.

### Out of Scope
- Historical spec packets: they record what was true then.
- Code changes beyond the doc-holding tests.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `$C/design/DESIGN.md`, `$C/tests/design_md.rs` | Modify | Section 5 and its test |
| `$C/README.md`, `$C/src/*/README.md`, `.skilled/skills/system-skilled-bots/USER-GUIDE.md`, `skilled-bot-status/references/terminal-screen.md` | Modify | One-screen wording and keys |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/*.md` | Modify | Scenarios for the panel, page, card and narrow stack |
| `.skilled/skills/system-skilled-bots/assets/screenshots/terminal-screen/`, `components/` | Modify | Pictures, contact sheet, index |
| `$C/design/mockups.md`, `chat-mockups.md` and their packet copies | Modify | Regenerated frames |
| `.skilled/skills/system-skilled-bots/assets/screenshots/terminal-screen/before-after.html` | Create | The before and after page |
| `.skilled/skills/system-skilled-bots/feature-catalog/terminal-screen/terminal-screen.md`, `feature-catalog/feature-catalog.md`, `.skilled/skills/system-skilled-bots/ARCHITECTURE.md`, `skilled-bot-status/references/status-and-inbox.md` | Modify | One-screen wording in place of the four tabs (scope widened by the operator on 2026-12-17) |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | DESIGN.md names no tab strip or tab, and `cargo test --locked --test design_md` passes. |
| REQ-002 | Every terminal-screen and component picture is retaken by the capture harness with `--no-window`, and none comes from a real window. |
| REQ-003 | The changed docs pass `validate_document.py` with 0 failures. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-004 | `design/mockups.md` and `chat-mockups.md` are regenerated through the guard after an eye review, and their packet copies match byte for byte. |
| REQ-005 | A before and after page pairs at least the activity, inbox and chat pictures with their one-screen counterparts. |
| REQ-006 | The contact sheet's image count matches the files on disk, and the index version is bumped. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `rg -c -i 'tab strip|Alt\+[1-4]' $C/design/DESIGN.md $C/src/keys/README.md` prints nothing.
- **SC-002**: `cargo test --locked --test design_md` prints 0 failed.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The capture harness at `specs/system-skilled-bots/005-bots-refinement-research/012-tui-style-trials/scratch/harness/capture.sh` | No headless pictures | Copy it into this phase's `scratch/capture/` and run it from there. |
| Risk | A timing flake leaves a half-drawn picture | Med | Retake flaked shots and list them in the summary, as 013 did. |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: N/A: docs and pictures only.

### Security
- **NFR-S01**: Pictures come from the fixture world only, never from the operator's real bots or a real window.

### Reliability
- **NFR-R01**: The doc validator and `design_md` hold the docs to the code after this phase.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: A picture of an empty screen: the first-run body is captured once.
- Maximum input: The widest size, 200x60: captured once for the panel at its cap.
- Failure path: A failed capture: retaken, and listed in the summary if it needed more than one try.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 12/25 | About 120 files, mostly pictures and docs |
| Risk | 4/25 | Docs only |
| Research | 4/20 | The capture harness exists |
| **Total** | **20/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Verification Checklist**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
