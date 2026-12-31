---
title: "Implementation Plan: Phase 5: forgotten-promises"
description: "Adds one recipe that reads plain-text mail or chat exports from one folder, writes open promises and buried requests with exact sentences and uses a precheck to stay silent when no file is new."
trigger_phrases:
  - "forgotten promises plan"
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
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 5: forgotten-promises

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Markdown bot prompt, JSON recipe and POSIX shell precheck |
| **Framework** | Existing system-skilled-bots recipe gallery and bots runner |
| **Storage** | Files in the checkout. The report file owns the seen position by its modification time. A file copied in with an old date is missed and `touch` helps. |
| **Testing** | Existing Vitest recipe gate and smoke suites, plus a POSIX shell precheck test |

### Overview
Add one recipe folder `forgotten-promises` with exactly `bot.txt` and `recipe.json`. Add three invented threads under `backend/tests/fixtures/forgotten-promises/`. The bot uses the existing precheck gate and writes one table row per open promise or buried request to the report. The report holds exact sentences of other people, so the operator commands keep `report_path` and the threads folder out of git and the bot never commits the report. Prove it with `recipe-instantiate.cjs --check` and the recipe gate and smoke suites on macOS and Linux.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented. Check: `rg -n "Problem Statement|In Scope|Out of Scope" specs/system-skilled-bots/016-rupert-upgrades-for-skilled/005-forgotten-promises/spec.md` prints the three headings.
- [x] Success criteria measurable. Check: `rg -n "SC-00" specs/system-skilled-bots/016-rupert-upgrades-for-skilled/005-forgotten-promises/spec.md` prints eight lines.
- [x] Dependencies identified. Check: `rg -n "^\| Dependency" specs/system-skilled-bots/016-rupert-upgrades-for-skilled/005-forgotten-promises/spec.md` prints two rows.

### Definition of Done
- [x] All acceptance criteria met.
- [x] `node .skilled/skills/system-skilled-bots/scripts/recipe-instantiate.cjs --check` prints `PASS: forgotten-promises` and exits 0.
- [x] `npm --prefix .skilled/skills/system-skilled-bots/backend test -- tests/recipe-gate.vitest.ts tests/recipe-smoke.vitest.ts` exits 0 on macOS and Linux.
- [x] Docs updated (spec/plan/tasks).
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Recipe configuration only.

### Key Components
- **`assets/recipes/forgotten-promises/bot.txt`**: The frontmatter declares the cron trigger with default `0 8 * * *`, `runtime: {kind: cli-codex}`, `budget`, `isolation: shared`, `delivery: local-only` and the precheck. The body starts with the AI model notice and the data rule. It then gives the four table columns, the three exclusions and the rule that the bot never commits the report.
- **`assets/recipes/forgotten-promises/recipe.json`**: The seven keys from the recipe format. Parameters are `bot_id`, `threads_folder`, `report_path` and `schedule`. The operator commands tell the operator to keep `report_path` and the threads folder out of git and show the ignore line.
- **`backend/tests/fixtures/forgotten-promises/thread-1.txt` to `thread-3.txt`**: Three invented threads that cover an open promise, a buried request and the non-findings. The user guide names them as an example to copy. The recipe folder keeps exactly its two files `bot.txt` and `recipe.json`.
- **`report_path` file**: Owns the state. Its modification time is the seen position and the table holds every item. No other state file is added. A file copied in with an old date is missed. `touch` helps.

### Reused Code
- **`runPrecheck`** in `.skilled/skills/system-skilled-bots/backend/lib/runner.ts:1206` runs the shell command in the checkout with a 60 second timeout and skips the run on a non-zero exit or on `[SILENT]` at line 1253.
- **`loadRecipe`**, **`fillRecipe`** and **`checkRecipes`** in `.skilled/skills/system-skilled-bots/scripts/recipe-instantiate.cjs` copy and gate the recipe. No change is needed there.
- **`/bots:create --recipe forgotten-promises`** copies the filled `bot.txt` to `bots/<id>/BOT.md` and prints the recipe commands without running them.

### Data Flow
The operator exports `.txt` or `.md` threads into `threads_folder`. `.eml` files stay out. A cron fire or manual run executes the precheck first. The precheck prints `[SILENT]` only when the report exists and no `.txt` or `.md` file is newer than the report. When the report is missing or a newer file exists the precheck prints nothing and the bot reads the files as data. It extracts each open promise or buried request and writes one row to `report_path` with `Who`, `When`, `Kind` and the exact sentence. The time of the report file is the mark of what was seen. The model is the operator's own AI CLI. No secret, network client, open port or database is involved. The bot never commits the report. The operator commands show the ignore line that keeps `report_path` and the threads folder out of git.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state. Setup reads the recipe format and the precheck contract. Implementation adds the recipe, the three invented fixture threads, the tests and the docs. Verification runs the gate, the suites on macOS and Linux and the playbook scenario for the next free BOT number.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

Run the gate with `node .skilled/skills/system-skilled-bots/scripts/recipe-instantiate.cjs --check`. It must print `PASS: forgotten-promises` and exit 0.

Run the focused suites with `npm --prefix .skilled/skills/system-skilled-bots/backend test -- tests/recipe-gate.vitest.ts tests/recipe-smoke.vitest.ts`. They must exit 0 on macOS and on Linux. The `Bots Runtime Tests` workflow runs the same suite on `macos-latest` and `ubuntu-latest` at `.github/workflows/bots-runtime.yml:79`.

The new tests in `recipe-gate.vitest.ts` add `forgotten-promises` to `SHIPPED`. They check the notice and data rule in a filled definition. They check that the recipe folder holds exactly two files. They check the operator commands for the gitignore line and the paths `report_path` and the threads folder. They extract the precheck and run three cases under `/bin/sh` in temp folders on both platforms. A missing report prints nothing. An unchanged older file prints `[SILENT]`. A newer file prints nothing. They check the three invented fixture threads under `backend/tests/fixtures/forgotten-promises/`. `recipe-smoke.vitest.ts` reads every recipe folder from disk, so the new recipe is smoked without another code change. No test calls a model. The playbook scenario for the next free BOT number covers the gate, the notice and the precheck by hand.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

`/bin/sh`, `find -newer`, `grep` and Node on macOS and Linux. No new package. The existing backend dependency root provides Vitest.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

Trigger: the gate fails, the precheck is not silent on an unchanged older file or the playbook shows a non-finding row for the invented threads. Procedure: delete the recipe folder and the fixture folder, restore the shipped list in `recipe-gate.vitest.ts` and revert the docs and version changes in the one scoped commit. Remove the changelog file of the next version from `changelog/`.
<!-- /ANCHOR:rollback -->

---
