---
title: "Tasks: Phase 4: picture-check-and-docs"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "picture check and docs tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 4: picture-check-and-docs

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. When `spec.md` declares a Watch Set, a `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at, plus `:<digest12>` copied from the `expected_digest` detail EVIDENCE_STATE_FINGERPRINT prints with `--digests`.

Paths used below, all from the repository root:
- `PACKET` is `specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs`.
- `APP` is `.skilled/skills/system-skilled-bots/app`.
- `DS` is `.skilled/skills/system-skilled-bots/app/design-system`.
- `SKILL` is `.skilled/skills/system-skilled-bots`.

Tests run once at the end of the phase in Phase 3. Phase 2 tasks that draw pictures name their frames, not a test pass.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Write the invented bots and scenes from the proposals into the capture stand-in (`specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/scratch/stand-in.cjs`). Verify: `rg -q 'storefront' specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/scratch/stand-in.cjs && rg -q 'shop-helper' specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/scratch/stand-in.cjs && rg -q 'release-notes' specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/scratch/stand-in.cjs && rg -q 'price-watch' specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/scratch/stand-in.cjs` exits 0. [VERIFIED_AT:3e3095ee7e2]
- [x] T002 Build the release binary the capture runs (`APP/Cargo.toml`). Verify: `ls .skilled/skills/system-skilled-bots/app/target/release/bots-ui` prints the path. [VERIFIED_AT:3e3095ee7e2]
- [x] T003 Write the capture script for the 17 screens at 120 by 40 and 80 by 24 (`specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/scratch/capture.sh`). Verify: `test -x specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/scratch/capture.sh` exits 0. [VERIFIED_AT:3e3095ee7e2]
- [x] T004 Take all 34 pictures of the running app into the phase folder (`specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/pictures/`). Verify: `find specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/pictures -name '*.png' | wc -l` prints 34. Evidence: `find` prints 34. [VERIFIED_AT:3e3095ee7e2]
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T005 Write the review header, the rules name and the round format into the review file (`specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/review.md`). Verify: `rg -n 'scratch/RULES.md' specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/review.md` prints one line. [VERIFIED_AT:3e3095ee7e2]
- [x] T006 Run round 1 with a fresh Mistral 5 Flash that built none of the screens over all 34 pictures beside their proposals (`specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/review.md`). Verify: `rg -n '^## Round 1' specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/review.md` prints one line. [VERIFIED_AT:3e3095ee7e2]
- [x] T007 Repair every open P0 or P1 fault of round 1 in the app source files that `review.md` names (`APP/src/`). Verify: `rg -n '^## Round 1' specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/review.md` prints one line. Evidence: see `review.md` for each finding and its answer. [VERIFIED_AT:3e3095ee7e2]
- [x] T008 Take all 34 pictures again after the round 1 repairs (`specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/pictures/`). Verify: `find specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/pictures -name '*.png' | wc -l` prints 34. Evidence: 34 pictures of `3e3095ee7e2` stand. [VERIFIED_AT:3e3095ee7e2]
- [x] T009 Run round 2 with a fresh Mistral 5 Flash over the new pictures (`specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/review.md`). Verify: `rg -n '^## Round 2' specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/review.md` prints one line. Evidence: P0 0, P1 0 in round 2. [VERIFIED_AT:3e3095ee7e2]
- [x] T010 Repair every open P0 or P1 fault of round 2 in the app source files that `review.md` names (`APP/src/`). Verify: `rg -n '^## Round 2' specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/review.md` prints one line. Evidence: round 2 left no open P0 or P1, so nothing was repaired. [VERIFIED_AT:3e3095ee7e2]
- [x] T011 Take all 34 pictures again after the round 2 repairs (`specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/pictures/`). Verify: `find specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/pictures -name '*.png' | wc -l` prints 34. Evidence: not needed, because round 2 changed nothing. [VERIFIED_AT:3e3095ee7e2]
- [x] T012 Run the next review round only while a P0 or P1 is open at most round 3 and stop when the count does not fall (`specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/review.md`). Verify: `rg -n '^Final: P0 0, P1 0' specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/review.md` prints one line. Evidence: `review.md` holds the final line. [VERIFIED_AT:3e3095ee7e2]
- [x] T013 Draw the design system page and state pictures again from the gallery and golden frames written by `APP/tests/gallery.rs` and `APP/tests/golden.rs` (`APP/tests/golden.rs`). Verify: `python3 .skilled/skills/system-skilled-bots/app/scripts/component_pictures.py .skilled/skills/system-skilled-bots/app/target/tmp` prints a line ending `pictures in .skilled/skills/system-skilled-bots/app/design-system`. [VERIFIED_AT:3e3095ee7e2]
- [x] T014 Update the page words, state tables and layouts for the changed screens (`DS/pages/`). Verify: `python3 .skilled/skills/system-skilled-bots/app/design-system/scripts/component-pages.py --check` prints `issues 0` twice. [VERIFIED_AT:3e3095ee7e2]
- [x] T015 Update the part words and state lists for the parts that draw a changed screen (`DS/components/`). Verify: `python3 .skilled/skills/system-skilled-bots/app/design-system/scripts/check-readme-shape.py` prints `issues 0`. [VERIFIED_AT:3e3095ee7e2]
- [x] T016 Update the look and rules that name a changed screen (`DS/DESIGN.md`). Verify: `rg -n '^# ' .skilled/skills/system-skilled-bots/app/design-system/DESIGN.md | wc -l` prints a number above 0. [VERIFIED_AT:3e3095ee7e2]
- [x] T017 Regenerate the HTML catalogue from the updated manifests (`DS/design-system.html`). Verify: `python3 .skilled/skills/system-skilled-bots/app/design-system/scripts/generate_catalogue.py --check` exits 0. [VERIFIED_AT:3e3095ee7e2]
- [x] T018 Redraw the contact sheet from the new page pictures (`SKILL/assets/screenshots/contact-sheet.png`). Verify: `python3 .skilled/skills/system-skilled-bots/app/scripts/contact_sheet.py` exits 0 and prints the sheet size. [VERIFIED_AT:3e3095ee7e2]
- [x] T019 Update the picture list and redraw steps on the screenshots index page (`SKILL/assets/screenshots/terminal-screen/index.md`). Verify: `rg -n 'contact-sheet\\.png' .skilled/skills/system-skilled-bots/assets/screenshots/terminal-screen/index.md` prints one line. [VERIFIED_AT:3e3095ee7e2]
- [x] T020 Update the skill README text and screenshots for the changed screens (`SKILL/README.md`). Verify: `rg -n 'design-system/pages/(conversation|question|bots-list|health|settings)/screenshots/' .skilled/skills/system-skilled-bots/README.md` prints at least one line. [VERIFIED_AT:3e3095ee7e2]
- [x] T021 Update the terminal app section of the user guide (`SKILL/USER-GUIDE.md`). Verify: `rg -n '^### 6\\.2 What you see' .skilled/skills/system-skilled-bots/USER-GUIDE.md` prints one line. [VERIFIED_AT:3e3095ee7e2]
- [x] T022 Update the terminal app section of the architecture (`SKILL/ARCHITECTURE.md`). Verify: `rg -n 'terminal app|bots ui' .skilled/skills/system-skilled-bots/ARCHITECTURE.md` prints at least one line. [VERIFIED_AT:3e3095ee7e2]
- [x] T023 Update the keys and flags of the app README (`APP/README.md`). Verify: `rg -n '^## 7\\. KEYS' .skilled/skills/system-skilled-bots/app/README.md` prints one line. [VERIFIED_AT:3e3095ee7e2]
- [x] T024 Update the terminal screen words of the status skill (`SKILL/skilled-bot-status/SKILL.md`). Verify: `rg -n 'terminal screen' .skilled/skills/system-skilled-bots/skilled-bot-status/SKILL.md` prints at least one line. [VERIFIED_AT:3e3095ee7e2]
- [x] T025 Update the terminal screen reference to the built screens, keys and widths (`SKILL/skilled-bot-status/references/terminal-screen.md`). Verify: `rg -n '^# Bots Terminal Screen' .skilled/skills/system-skilled-bots/skilled-bot-status/references/terminal-screen.md` prints one line. [VERIFIED_AT:3e3095ee7e2]
- [x] T026 Update the status and inbox reference where it names the terminal screen (`SKILL/skilled-bot-status/references/status-and-inbox.md`). Verify: `rg -n 'terminal screen' .skilled/skills/system-skilled-bots/skilled-bot-status/references/status-and-inbox.md` prints at least one line. [VERIFIED_AT:3e3095ee7e2]
- [x] T027 Update the terminal screen feature catalogue page to the built screens (`SKILL/feature-catalog/terminal-screen/terminal-screen.md`). Verify: `rg -n '^# Terminal screen' .skilled/skills/system-skilled-bots/feature-catalog/terminal-screen/terminal-screen.md` prints one line. [VERIFIED_AT:3e3095ee7e2]
- [x] T028 Update the other feature catalogue pages that name a changed screen (`SKILL/feature-catalog/`). Verify: `rg -n 'terminal screen|health page|settings|bots list' .skilled/skills/system-skilled-bots/feature-catalog/feature-catalog.md` prints at least one line. [VERIFIED_AT:3e3095ee7e2]
- [x] T029 Update the terminal screen playbook pages whose steps name a changed screen (`SKILL/manual-testing-playbook/terminal-screen/`). Verify: `ls .skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/health-page.md` prints the path. [VERIFIED_AT:3e3095ee7e2]
- [x] T030 Write the changelog entry for version 1.19.0.0 (`SKILL/changelog/v1.19.0.0.md`). Verify: `rg -n '^version: 1\\.19\\.0\\.0' .skilled/skills/system-skilled-bots/changelog/v1.19.0.0.md` prints one line. [VERIFIED_AT:3e3095ee7e2]
- [x] T031 Bump the version line of the skill to 1.19.0.0 (`SKILL/SKILL.md`). Verify: `rg -n '^version: 1\\.19\\.0\\.0' .skilled/skills/system-skilled-bots/SKILL.md` prints one line. [VERIFIED_AT:3e3095ee7e2]
- [x] T032 Bump the version of the skill description to 1.19.0.0 (`SKILL/description.json`). Verify: `rg -n '"version": "1\\.19\\.0\\.0"' .skilled/skills/system-skilled-bots/description.json` prints one line. [VERIFIED_AT:3e3095ee7e2]
- [x] T033 Bump the version of the mode registry to 1.19.0.0 (`SKILL/mode-registry.json`). Verify: `rg -n '"version": "1\\.19\\.0\\.0"' .skilled/skills/system-skilled-bots/mode-registry.json` prints one line. [VERIFIED_AT:3e3095ee7e2]
- [x] T034 Bump the version of the hub router to 1.19.0.0 (`SKILL/hub-router.json`). Verify: `rg -n '"version": "1\\.19\\.0\\.0"' .skilled/skills/system-skilled-bots/hub-router.json` prints one line. [VERIFIED_AT:3e3095ee7e2]
- [x] T035 Run the app job on macOS beside Linux (`.github/workflows/bots-runtime.yml`). Verify: `rg -c 'os: \[macos-latest, ubuntu-latest\]' .github/workflows/bots-runtime.yml` prints 2. Evidence: the matrix names both systems. [VERIFIED_AT:3e3095ee7e2]
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T036 Run the whole app suite and clippy once from the final state on macOS and on Linux through heavy runs on GitHub, with the server as a second Linux (`APP/tests/README.md`). Verify: `cargo test --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml` exits 0 and `cargo clippy --all-targets --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml -- -D warnings` exits 0 on each system. Evidence: App suite 2163 passed, 0 failed on Linux and 2163 passed, 0 failed on macOS in run 52817959416. [VERIFIED_AT:3e3095ee7e2]
- [x] T037 Run the whole backend suite once from the final state on macOS and on Linux through heavy runs on GitHub, with the server as a second Linux (`SKILL/backend/README.md`). Verify: `(cd .skilled/skills/system-skilled-bots/backend && npx vitest run)` exits 0 on each system. Evidence: 7021 passed on Linux and 7029 passed on macOS, 0 failed, in run 52817959416. [VERIFIED_AT:3e3095ee7e2]
- [x] T038 Record the suite results for macOS and Linux in the goal log (`specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/goal.md`). Verify: `rg -n 'macOS|Linux' specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/goal.md` prints at least two lines. Evidence: section 4 of `goal.md`. [VERIFIED_AT:3e3095ee7e2]
- [x] T039 Run the design system checks and confirm no picture is older than its code (`DS/`). Verify: `DS=.skilled/skills/system-skilled-bots/app/design-system && python3 $DS/scripts/component-pages.py --check && python3 $DS/scripts/check-readme-shape.py && python3 $DS/scripts/component-links.py --older` prints `issues 0` and lists no picture. Evidence: `issues 0` and `older pictures 0`. [VERIFIED_AT:3e3095ee7e2]
- [x] T040 Confirm the version bump stands and no release or tag was made (`SKILL/changelog/v1.19.0.0.md`). Verify: `rg -n '^version: 1\\.19\\.0\\.0' .skilled/skills/system-skilled-bots/SKILL.md && git tag --list 'v1.19.0.0'` prints one line and no tag. Evidence: no tag stands. [VERIFIED_AT:3e3095ee7e2]
- [x] T041 Mark each acceptance criterion Met with its observed evidence (`specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/acceptance-criteria.md`). Verify: `rg -c '\\| Unmet \\|' specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/acceptance-criteria.md` prints nothing. Evidence: all 27 rows are Met. [VERIFIED_AT:3e3095ee7e2]
- [x] T042 Validate the packet with the strict validator (`specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/spec.md`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs --strict --quiet` prints `RESULT: PASSED`. Evidence: `RESULT: PASSED`. [VERIFIED_AT:3e3095ee7e2]
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] 34 pictures stand in `pictures/` and `review.md` has no open P0 or P1
- [x] Both suites pass on macOS and Linux and the design system checks pass
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---

## Verification Checklist

<!-- ANCHOR:protocol -->
## Verification Protocol

| Priority | Handling | Completion Impact |
|----------|----------|-------------------|
| **[P0]** | HARD BLOCKER | Cannot claim done until complete |
| **[P1]** | Required | Must complete OR get user approval |
| **[P2]** | Optional | Can defer with documented reason |
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] Requirements documented in `spec.md` section 4. Verify: `rg -c '^\\| REQ-[0-9]+ \\|' specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/spec.md` prints 27. Evidence: 27 requirements.
- [x] CHK-002 [P0] Technical approach defined in `plan.md` section 3. Verify: `rg -n '^## 3\\. ARCHITECTURE' specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/plan.md` prints one line. Evidence: section 3 of `plan.md`.
- [x] CHK-003 [P1] Dependencies named in `plan.md` section 6. Verify: `rg -n '^## 6\\. DEPENDENCIES' specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/plan.md` prints one line. Evidence: section 6 of `plan.md`.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] Any app repair named in `review.md` passes `cargo clippy --all-targets --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml -- -D warnings`. Verify: the clippy command exits 0 on macOS and Linux. Evidence: exit 0 on both systems.
- [x] CHK-011 [P0] No comment in a repair names a packet, a phase, a task or a finding. Verify: `git diff --unified=0 -- .skilled/skills/system-skilled-bots/app/src | rg '^\\+.*(specs/|phase|task|finding)'` prints nothing. Evidence: the search prints nothing.
- [x] CHK-012 [P1] The repair keeps the built patterns of the surrounding code. Verify: `cargo test --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml` exits 0. Evidence: App suite 2163 passed, 0 failed on Linux and 2163 passed, 0 failed on macOS in run 52817959416.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] Every row of `acceptance-criteria.md` is `Met` with observed evidence. Verify: `rg -c '\\| Unmet \\|' specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/acceptance-criteria.md` prints nothing. Evidence: AC-001 to AC-027.
- [x] CHK-021 [P0] Both suites ran once from the final state on macOS and Linux and their numbers stand in `goal.md` section 4. Verify: `rg -n '0 failed' specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/goal.md` prints lines. Evidence: the four rows stand in section 4 of `goal.md`.
- [x] CHK-022 [P0] `review.md` holds `Final: P0 0, P1 0` after at most 3 rounds. Verify: `rg -n '^Final: P0 0, P1 0' specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/review.md` prints one line. Evidence: the line stands after 2 rounds.
- [x] CHK-023 [P1] Keys, mouse, 80 columns, mono and ASCII cases pass on both systems. Verify: `cargo test --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --test answer_flow --test render_keys --test answer_sizes --test panes --test chat` exits 0. Evidence: the five targets passed on both systems.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [x] CHK-FIX-001 [P0] Every app repair is a finding named as P0 or P1 in `review.md` and no new behaviour enters. Verify: `rg -n '^## Round' specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/review.md` prints every round. Evidence: `review.md` names every round and finding.
- [x] CHK-FIX-002 [P0] Repairs stay inside the app files named by the open findings. Verify: `git diff --name-only -- .skilled/skills/system-skilled-bots/app/src` prints only files named in `review.md`. Evidence: see `review.md`.
- [x] CHK-FIX-003 [P1] No new runtime field and no payload contract change comes with the repairs. Verify: `git diff -- .skilled/skills/system-skilled-bots/backend/lib/contract.ts .skilled/skills/system-skilled-bots/app/src/model.rs` prints nothing. Evidence: neither file changed since phases 002 and 003 landed.
- [x] CHK-FIX-004 [P0] Every question and permission safety rule holds in the final pictures and tests. Verify: `cargo test --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --test answer_flow --test card_frames --test question_screen_frames` exits 0. Evidence: the three targets passed.
- [x] CHK-FIX-005 [P1] The safety rules and width matrix of the review are listed before closure. Verify: `rg -n '80|permission|nothing chosen' specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/review.md` prints lines. Evidence: listed in `review.md`.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No secret, real bot name, host or real path stands in a picture, the review or a doc. Verify: `rg -n '/Users/|/Volumes/|sk-[A-Za-z0-9]' specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/review.md` prints nothing. Evidence: the search prints nothing.
- [x] CHK-031 [P0] The hold-back and refusal tests still pass. Verify: `cargo test --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --test answer_flow --test permissions` exits 0. Evidence: both targets passed.
- [x] CHK-032 [P1] No picture shows a fact the app does not have. Verify: `rg -n 'high|Theme +system' specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/review.md` names only findings and no picture line. Evidence: `review.md` names none as open.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] README, user guide, architecture, app README, status reference, feature catalogue, playbook, design pages and screenshots describe the changed screens. Verify: `python3 .skilled/skills/system-skilled-bots/app/design-system/scripts/component-pages.py --check` prints `issues 0` twice. Evidence: `issues 0` twice.
- [x] CHK-041 [P1] Every changed picture is newer than its code and the HTML catalogue matches. Verify: `python3 .skilled/skills/system-skilled-bots/app/design-system/scripts/component-links.py --older` prints nothing. Evidence: `older pictures 0`.
- [x] CHK-042 [P1] The changelog entry and version lines read 1.19.0.0 and no release or tag was made. Verify: `rg -n '1\\.19\\.0\\.0' .skilled/skills/system-skilled-bots/SKILL.md .skilled/skills/system-skilled-bots/description.json .skilled/skills/system-skilled-bots/mode-registry.json .skilled/skills/system-skilled-bots/hub-router.json` prints four lines. Evidence: four lines, no tag.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temporary capture files stand in `scratch/` only and the 34 pictures stand in `pictures/`. Verify: `find specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/004-picture-check-and-docs/pictures -maxdepth 1 -type f | wc -l` prints 34. Evidence: 34 files.
- [x] CHK-051 [P1] No stray capture file stands outside the phase folder. Verify: `git status --short` lists only the files named in `spec.md` Files to Change. Evidence: the working tree holds none.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 12 | 12/12 |
| P1 Items | 11 | 11/11 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2026-12-30
<!-- /ANCHOR:summary -->

---
