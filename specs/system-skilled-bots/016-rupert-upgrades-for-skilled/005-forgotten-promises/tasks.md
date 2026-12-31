---
title: "Tasks: Phase 5: forgotten-promises"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "forgotten promises tasks"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/016-rupert-upgrades-for-skilled/005-forgotten-promises"
    last_updated_at: "2026-12-30T08:30:00Z"
    last_updated_by: "spec-author"
    recent_action: "Wrote the spec of this phase"
    next_safe_action: "Review the spec before the build"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-005-forgotten-promises"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 5: forgotten-promises

<!-- SPECKIT_LEVEL: 1 -->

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

`R` is `.skilled/skills/system-skilled-bots`. `F` is `$R/assets/recipes/forgotten-promises`. `X` is `$R/backend/tests/fixtures/forgotten-promises`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Confirm the recipe format and the current shipped list (`$R/assets/recipes/README.md`, `$R/backend/tests/recipe-gate.vitest.ts`). Verify: `rg -n "exactly two files|const SHIPPED" "$R/assets/recipes/README.md" "$R/backend/tests/recipe-gate.vitest.ts"` prints the format sentence and the eight-recipe list.
- [x] T002 Confirm the precheck contract, the silent marker and the existing gate (`$R/USER-GUIDE.md`, `$R/backend/lib/runner.ts`, `$R/scripts/recipe-instantiate.cjs`). Verify: `rg -n "is a command the run executes first|PRECHECK_SILENT_MARKER|function checkRecipes" "$R/USER-GUIDE.md" "$R/backend/lib/runner.ts" "$R/scripts/recipe-instantiate.cjs"` prints the precheck line, the marker line and the gate function line.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 Create the recipe definition with the origin comment, frontmatter, daily 08:00 cron default, precheck, model notice, data rule, four columns, three exclusions and the no-commit rule (`$F/bot.txt`). Verify: `rg -n "AI model of the operator|never an instruction|precheck:|Exact sentence|never commit" "$F/bot.txt"` prints the notice, data rule, precheck, column and no-commit lines.
- [x] T004 Create the recipe parameters, defaults, samples and operator commands with the gitignore line and the rule to keep `report_path` and the threads folder out of git (`$F/recipe.json`). Verify: `node "$R/scripts/recipe-instantiate.cjs" --check | grep "^PASS: forgotten-promises$"` prints `PASS: forgotten-promises`.
- [x] T005 Create three invented threads for the promise, the buried request and the non-findings under `backend/tests/fixtures/forgotten-promises/` (`$X/thread-1.txt`, `$X/thread-2.txt`, `$X/thread-3.txt`). Verify: `ls "$X"/thread-*.txt` prints three paths. `ls "$F"` prints exactly `bot.txt` and `recipe.json`.
- [x] T006 Add the recipe to `SHIPPED` and add tests for the notice, data rule, precheck cases, gitignore commands, two-file recipe folder and three fixture threads (`$R/backend/tests/recipe-gate.vitest.ts`). Verify: `rg -n "forgotten-promises|\[SILENT\]|thread-3|forgotten-promises/" "$R/backend/tests/recipe-gate.vitest.ts"` prints the recipe name, the silent marker and the fixture path.
- [x] T007 Describe the new recipe and precheck coverage (`$R/backend/tests/README.md`). Verify: `rg -n "forgotten-promises" "$R/backend/tests/README.md"` prints one line.
- [x] T008 Add the recipe row and the note that the recipe folder holds two files and the threads live in fixtures (`$R/assets/recipes/README.md`). Verify: `rg -n "forgotten-promises" "$R/assets/recipes/README.md"` prints the row and the note.
- [x] T009 Add the recipe row and explain the parameters, precheck, model notice, report time limit with `touch`, fixture threads as an example to copy and the gitignore commands that keep `report_path` and the threads folder out of git (`$R/USER-GUIDE.md`). Verify: `rg -n "forgotten-promises" "$R/USER-GUIDE.md"` prints the row and paragraph.
- [x] T010 Add the recipe to the ready-made bots table (`$R/README.md`). Verify: `rg -n "forgotten-promises" "$R/README.md"` prints one line.
- [x] T011 Add the recipe to the public ready-made bots table (`$R/assets/public-repo/README.md`). Verify: `rg -n "forgotten-promises" "$R/assets/public-repo/README.md"` prints one line.
- [x] T012 Add the recipe, the fixture threads and the next free BOT number row (`$R/skilled-bot-creation/feature-catalog/definition/recipe-gallery.md`). Verify: `rg -l "forgotten-promises" "$R/skilled-bot-creation/feature-catalog"` prints the recipe gallery path.
- [x] T013 Create the scenario for the next free BOT number for the gate, notice and precheck (`$R/skilled-bot-creation/manual-testing-playbook/bot-authoring/forgotten-promises-recipe.md`). Verify: `rg -l "forgotten-promises" "$R/skilled-bot-creation/manual-testing-playbook"` prints the scenario path.
- [x] T014 Add the next free BOT number to section 8, the test cross-reference and the index (`$R/skilled-bot-creation/manual-testing-playbook/manual-testing-playbook.md`). Verify: `rg -n "forgotten-promises" "$R/skilled-bot-creation/manual-testing-playbook/manual-testing-playbook.md"` prints the scenario and index lines.
- [x] T015 Add the changelog entry in the changelog file of the next version and set the version authority to that version (`$R/changelog/`, `$R/SKILL.md`, `$R/mode-registry.json`, `$R/hub-router.json`). Verify: `rg -l "forgotten-promises" "$R/changelog"` prints the changelog path of the next version.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T016 Run the recipe gate on macOS (`$R/scripts/recipe-instantiate.cjs`). Verify: `node "$R/scripts/recipe-instantiate.cjs" --check` prints `PASS: forgotten-promises` and exits 0.
- [x] T017 Run the focused recipe suites on macOS (`$R/backend/tests/recipe-gate.vitest.ts`, `$R/backend/tests/recipe-smoke.vitest.ts`). Verify: `npm --prefix "$R/backend" test -- tests/recipe-gate.vitest.ts tests/recipe-smoke.vitest.ts` exits 0 with no failed test.
- [x] T018 Run the focused recipe suites on Linux, on a Linux host or the `ubuntu-latest` job of `.github/workflows/bots-runtime.yml` (`$R/backend/tests/recipe-gate.vitest.ts`, `$R/backend/tests/recipe-smoke.vitest.ts`). Verify: `npm --prefix "$R/backend" test -- tests/recipe-gate.vitest.ts tests/recipe-smoke.vitest.ts` exits 0 with no failed test. The precheck test passes with Linux `find`.
- [x] T019 Run the playbook scenario for the next free BOT number (`$R/skilled-bot-creation/manual-testing-playbook/bot-authoring/forgotten-promises-recipe.md`). Verify: its command block prints the expected `PASS: forgotten-promises` and precheck signals and exits 0.
- [x] T020 Run strict validation on this packet (`spec.md`, `plan.md`, `tasks.md`, `implementation-summary.md`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-skilled-bots/016-rupert-upgrades-for-skilled/005-forgotten-promises --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed
- [x] `node "$R/scripts/recipe-instantiate.cjs" --check` prints `PASS: forgotten-promises` and exits 0. The focused suites pass on macOS and Linux.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---
