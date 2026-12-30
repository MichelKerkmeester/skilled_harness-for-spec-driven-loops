---
title: "Implementation Plan: Phase 4: picture-check-and-docs"
description: "How phase 4 takes 34 pictures of the real app, reviews them beside the proposals, repairs P0 and P1 faults, proves both suites on macOS and Linux and brings every changed doc and picture in line."
trigger_phrases:
  - "picture check and docs plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 4: picture-check-and-docs

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Rust for the app, Node for the backend, Python 3 for the picture scripts, Markdown for the docs |
| **Framework** | ratatui and crossterm draw the app. vitest runs the backend. Pillow draws the pictures |
| **Storage** | None |
| **Testing** | cargo test and cargo clippy for the app, npx vitest run for the backend, the design system script checks |

### Overview
Take 34 pictures of the running app on the invented data of the proposals at 120 by 40 and 80 by 24. A fresh Mistral 5 Flash sets each picture beside its proposal and grades every fault by `../scratch/RULES.md`, with repair rounds until no P0 or P1 is open. Then redraw every changed design system picture, update every doc found with `rg`, add the 1.19.0.0 changelog entry and prove both suites on macOS and on Linux.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified

### Definition of Done
- [ ] All acceptance criteria met
- [ ] `find specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/pictures -name '*.png' | wc -l` prints 34
- [ ] `rg -n '^Final: P0 0, P1 0' specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/review.md` prints one line
- [ ] `cargo test --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml` and `cargo clippy --all-targets --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml -- -D warnings` exit 0 on macOS and on Linux
- [ ] `npx vitest run` in `.skilled/skills/system-skilled-bots/backend` exits 0 on macOS and on Linux
- [ ] `DS=.skilled/skills/system-skilled-bots/app/design-system && python3 $DS/scripts/component-pages.py --check && python3 $DS/scripts/check-readme-shape.py && python3 $DS/scripts/component-links.py --older` prints `issues 0` and lists no older picture
- [ ] Docs updated, changelog entry `v1.19.0.0.md` added and no release or tag made
- [ ] `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs --strict --quiet` prints `RESULT: PASSED`
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Picture audit and doc sync. No app behaviour change.

### Key Components
- **Capture run**: runs the built `bots-ui` binary against a stand-in `bots` command holding the invented data of the proposals and writes the 17 screens at both sizes into `pictures/`.
- **Fresh review**: a Mistral 5 Flash run that built none of the screens sets each picture beside its proposal and grades every fault P0, P1 or P2 by `../scratch/RULES.md` in `review.md`.
- **Repair rounds**: fix P0 and P1 faults only, retake the pictures and review again, at most 3 rounds and stop when the count does not fall.
- **Design system sync**: the gallery and golden frames draw every page and state picture again. The page words and state tables follow the built screens.
- **Doc sync**: every doc that shows or describes a changed screen is found with `rg` and updated. The 1.19.0.0 version line moves with the changelog entry.
- **Suite proof**: one run of the whole app suite and clippy and one run of the whole backend suite on macOS and on Linux through GitHub, with the server as a second Linux.

### Work Packages

Ordered list. Packages that stand beside each other write no shared file.

1. **WP-01 Capture (first)**. Files: `specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/scratch/stand-in.cjs`, `specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/scratch/capture.sh`, `specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/pictures/` (34 PNG files). It runs the built binary with the stand-in data and takes all 17 screens at 120 by 40 and 80 by 24.
2. **WP-02 Review and repairs (after WP-01)**. Files: `specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/review.md` and only the app files named by open P0 or P1 findings under `.skilled/skills/system-skilled-bots/app/src/` and `.skilled/skills/system-skilled-bots/app/tests/`. It runs the fresh review, repairs faults, asks WP-01 to retake the pictures and reviews again.
3. **WP-03 Design system pictures and pages (after WP-02 final code and after WP-01 retake)**. Files: `.skilled/skills/system-skilled-bots/app/design-system/pages/pages.json`, `.skilled/skills/system-skilled-bots/app/design-system/pages/README.md`, `.skilled/skills/system-skilled-bots/app/design-system/pages/{conversation,question,bots-list,health,settings,run-detail,command-menu,help,permissions,elsewhere,first-run,live-view}/README.md`, `.skilled/skills/system-skilled-bots/app/design-system/pages/*/screenshots/*.png`, `.skilled/skills/system-skilled-bots/app/design-system/components/*/*/README.md`, `.skilled/skills/system-skilled-bots/app/design-system/components/*/*/*.png`, `.skilled/skills/system-skilled-bots/app/design-system/components/*/*/states/*.png`, `.skilled/skills/system-skilled-bots/app/design-system/DESIGN.md`, `.skilled/skills/system-skilled-bots/app/design-system/README.md`, `.skilled/skills/system-skilled-bots/app/design-system/guides/controls.md`, `.skilled/skills/system-skilled-bots/app/design-system/design-system.html`, `.skilled/skills/system-skilled-bots/assets/screenshots/contact-sheet.png`, `.skilled/skills/system-skilled-bots/assets/screenshots/terminal-screen/index.md`.
4. **WP-04 Guides and references (can run beside WP-03)**. Files: `.skilled/skills/system-skilled-bots/README.md`, `.skilled/skills/system-skilled-bots/USER-GUIDE.md`, `.skilled/skills/system-skilled-bots/ARCHITECTURE.md`, `.skilled/skills/system-skilled-bots/app/README.md`, `.skilled/skills/system-skilled-bots/skilled-bot-status/SKILL.md`, `.skilled/skills/system-skilled-bots/skilled-bot-status/references/terminal-screen.md`, `.skilled/skills/system-skilled-bots/skilled-bot-status/references/status-and-inbox.md`, `.skilled/skills/system-skilled-bots/feature-catalog/terminal-screen/terminal-screen.md`, `.skilled/skills/system-skilled-bots/feature-catalog/feature-catalog.md`, `.skilled/skills/system-skilled-bots/feature-catalog/status/bot-list-and-timeline.md`, `.skilled/skills/system-skilled-bots/feature-catalog/operator-loop/needs-you-answer.md`, `.skilled/skills/system-skilled-bots/feature-catalog/runs/run-control-and-recovery.md`, `.skilled/skills/system-skilled-bots/feature-catalog/foundations/first-run-setup.md`, `.skilled/skills/system-skilled-bots/feature-catalog/foundations/capability-report.md`, `.skilled/skills/system-skilled-bots/feature-catalog/foundations/cli-short-help-and-aliases.md`, `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/*.md`.
5. **WP-05 Changelog and version bump (can run beside WP-04)**. Files: `.skilled/skills/system-skilled-bots/changelog/v1.19.0.0.md`, `.skilled/skills/system-skilled-bots/SKILL.md`, `.skilled/skills/system-skilled-bots/description.json`, `.skilled/skills/system-skilled-bots/mode-registry.json`, `.skilled/skills/system-skilled-bots/hub-router.json`, `.github/workflows/bots-runtime.yml`.
6. **WP-06 Verification (after WP-03, WP-04 and WP-05)**. Files: `specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/acceptance-criteria.md`, `specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/goal.md`. It runs both suites once on macOS and Linux and the design checks and the packet validator and records the evidence.

**Shared files and order.**
- `pictures/` is written by WP-01 and read by WP-02. WP-01 goes first. WP-02 calls WP-01 back after a repair.
- `.skilled/skills/system-skilled-bots/app/src/` and `.skilled/skills/system-skilled-bots/app/tests/` are changed by WP-02 and read by WP-03 and WP-04. WP-02 goes first.
- `.skilled/skills/system-skilled-bots/app/design-system/pages/*/screenshots/*.png` are written by WP-03 and read by WP-04 and WP-05. WP-03 goes first when WP-04 checks a picture path.
- `review.md` is written by WP-02 and read by WP-06. WP-02 goes first.

### Data Flow
The stand-in `bots` command feeds invented payloads to the built `bots-ui` binary. The capture run records each screen at 120 by 40 and 80 by 24 into `pictures/`. The fresh reviewer reads each picture and its proposal, writes grades into `review.md` and names each fault. A repair changes app code, then the capture run takes the pictures again. The gallery and golden tests write the design system frames, `component_pictures.py` draws the page and state pictures, `contact_sheet.py` draws the sheet and `component-pages.py` checks the links and blocks. The doc pass reads the built app and `rg` finds every changed doc. The final run proves both suites on both systems.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This phase is not a fix addendum. It changes pictures, docs and version metadata only. Any app repair comes from a P0 or P1 finding and stays inside the files `review.md` names.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `pictures/` and `review.md` | New phase artifacts | Create | 34 PNG files and `rg -n '^Final: P0 0, P1 0' review.md` |
| `.skilled/skills/system-skilled-bots/app/design-system/` | Pages, parts and pictures | Update | `component-pages.py --check`, `check-readme-shape.py`, `component-links.py --older` |
| `.skilled/skills/system-skilled-bots/` guides | Describe the terminal screen | Update | `rg` for the changed screen words and the docs review |
| `.skilled/skills/system-skilled-bots/changelog/` and version files | Version authority | Update to 1.19.0.0 | `rg -n '1\\.19\\.0\\.0'` in the version files and `ls changelog/v1.19.0.0.md` |
| `.github/workflows/bots-runtime.yml` | Runs the app suite on Linux only | Update | The job `bots-tui` passes on both systems |

Required inventories:
- Changed screens: `rg -n 'Bots ·|HEALTH|Message shop-helper|asked for a permission|Waiting for your answer|Question 1|Ask permission|settings|setup' .skilled/skills/system-skilled-bots --glob '*.md'`.
- Changed pictures: `python3 .skilled/skills/system-skilled-bots/app/design-system/scripts/component-links.py --older`.
- Version holders: `rg -n '1\\.18\\.2\\.0' .skilled/skills/system-skilled-bots`.
- Safety invariants: nothing chosen at open, choose then send, whole command and place and expiry, no fact the app does not have, invented data only.
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.

Setup builds the app and takes the 34 pictures on the invented data of the proposals. Implementation runs the fresh Mistral 5 Flash review, repairs open P0 and P1 faults, redraws the design system pages and pictures, updates every changed doc and adds the 1.19.0.0 changelog entry with its version bump. Verification runs both suites once on macOS and on Linux through GitHub, with the server as a second Linux, checks the design system scripts and validates the packet.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Style, ASCII stand-ins, key handling and picture stamps of changed parts | `cargo test --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml` with `.skilled/skills/system-skilled-bots/app/tests/panes.rs`, `app/tests/chat.rs`, `app/tests/render_keys.rs`, `app/tests/golden.rs` and `app/tests/gallery.rs` |
| Integration | Screens, answer flow, card frames, sizes and the pty smoke run | `.skilled/skills/system-skilled-bots/app/tests/answer_flow.rs`, `app/tests/answer_sizes.rs`, `app/tests/card_frames.rs`, `app/tests/question_screen_frames.rs`, `app/tests/full_page.rs`, `app/tests/pty_smoke.rs` |
| Review | Each of 34 pictures set beside its proposal and graded P0, P1 or P2 | Fresh Mistral 5 Flash with `../scratch/RULES.md`, recorded in `review.md` |
| Backend | Whole backend suite on macOS and Linux | `npx vitest run` in `.skilled/skills/system-skilled-bots/backend` |
| Manual | Design system links, picture stamps and readme shape | `component-pages.py --check`, `check-readme-shape.py`, `component-links.py --older` |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Phases 001, 002 and 003 | Internal | Green | The screens do not stand to picture |
| Rust toolchain 1.92 and Cargo | Internal | Green | The app does not build and the app suite cannot run |
| Node 22 and npx | Internal | Green | The backend suite cannot run |
| Python 3 with Pillow and the known fonts | Internal | Green | `component_pictures.py` and the capture scripts stop with exit 2 |
| GitHub `macos-latest` and `ubuntu-latest` runners or the server | External | Yellow | The app suite has no macOS workflow job today (finding F3) and must run as a heavy run |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: The review finds an open P0 or P1 that cannot be repaired inside the round cap or a doc or picture check keeps failing after three rounds.
- **Procedure**: Revert the commit of this phase. The phase changes no payload contract and no runtime state. Pictures, review and docs leave with the revert and the app returns to the state of phase 003.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | Phases 001, 002 and 003 complete | Implementation |
| Implementation | Setup and the fresh review | Verification |
| Verification | Implementation and both suites | Close |
<!-- /ANCHOR:phase-deps -->

---
