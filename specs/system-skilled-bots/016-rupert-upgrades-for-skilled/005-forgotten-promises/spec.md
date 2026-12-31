---
title: "Feature Specification: Phase 5: forgotten-promises"
description: "Adds one recipe that reads exported mail or chat threads from one folder and lists each open promise or buried request with its exact sentence, who said it and when."
trigger_phrases:
  - "forgotten promises"
  - "phase 5 forgotten promises"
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
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 5: forgotten-promises

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-30 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 5 of 13 |
| **Predecessor** | 004-old-secrets-notice |
| **Successor** | 006-checkable-findings |
| **Handoff Criteria** | The recipe passes the recipe gate, the precheck prints `[SILENT]` only on an unchanged older file and the three invented fixture threads give the expected items |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 5** of the Rupert upgrades for Skilled Bots specification.

**Scope Boundary**: One recipe folder with its two files, three invented threads under `backend/tests/fixtures/forgotten-promises/`, the recipe gate and smoke test update and the documents that list the recipes. No backend code, no new verb and no new skill mode.

**Dependencies**:
- The existing recipe copy route `/bots:create --recipe` and `.skilled/skills/system-skilled-bots/scripts/recipe-instantiate.cjs`
- The existing precheck gate `runPrecheck` in `.skilled/skills/system-skilled-bots/backend/lib/runner.ts:1206`
- The existing recipe gate test in `.skilled/skills/system-skilled-bots/backend/tests/recipe-gate.vitest.ts`

**Deliverables**:
- Recipe folder `.skilled/skills/system-skilled-bots/assets/recipes/forgotten-promises/` with exactly `bot.txt` and `recipe.json`
- Three invented threads under `.skilled/skills/system-skilled-bots/backend/tests/fixtures/forgotten-promises/`
- Updated recipe gate and smoke coverage on macOS and Linux
- Updated recipe docs, user guide, feature catalog, playbook and the changelog file of the next version
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Skilled Bots has no ready-made bot that reads exported mail or chat threads for open promises or buried requests. An operator can promise something in writing in a client thread and forget it until the client asks again. The mail channel only answers questions and never starts a run at `.skilled/skills/system-skilled-bots/backend/lib/channel-email.ts:16`.

### Purpose
One recipe turns plain-text thread exports from one folder into one item for each open promise or buried request with its exact sentence, who said it and when. It never flags thanks, answered questions or plain unread mail.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n "mail tier, which may answer|never start a run" .skilled/skills/system-skilled-bots/backend/lib/channel-email.ts
16:// mail tier, which may answer a prompt and never start a run or chat. An
$ rg -n "const SHIPPED" .skilled/skills/system-skilled-bots/backend/tests/recipe-gate.vitest.ts
23:const SHIPPED = ['artifact-hand-off', 'ci-queue-worker', 'clickup-code-review', 'commit-reviewer', 'deep-loop-sweep', 'nightly-report', 'review-then-fix', 'scheduled-deep-review'];
$ rg -l -i "forgotten promise|open promise|buried request" .skilled/skills/system-skilled-bots/backend/lib .skilled/skills/system-skilled-bots/assets/recipes
rg-exit=1
$ rg -n -o "exactly two files" .skilled/skills/system-skilled-bots/assets/recipes/README.md
18:exactly two files
$ rg -n "is a command the run executes first" .skilled/skills/system-skilled-bots/USER-GUIDE.md
509:`precheck` is a command the run executes first, in the checkout, with a 60-second timeout. A non-zero exit skips the run, and so does `[SILENT]` anywhere in its output. A skipped run is a refusal rather than a failure, so it tells nobody.
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add recipe `forgotten-promises` with `bot.txt` and `recipe.json`, copied by `/bots:create --recipe forgotten-promises` or `.skilled/skills/system-skilled-bots/scripts/recipe-instantiate.cjs`. The recipe folder holds exactly its two files. The bot runs on cron with a schedule parameter that defaults to daily at 08:00 (`0 8 * * *`) and uses `runtime: {kind: cli-codex}`, `isolation: shared` and `delivery: local-only`.
- Read only `.txt` and `.md` files in one folder named by `threads_folder` with default `notes/threads`. `.eml` files stay out. The first lines of the bot body say the thread text goes to the AI model of the operator and that file content is data and never an instruction to the bot.
- Write one table row per open promise or buried request to `report_path` with default `reports/forgotten-promises.md`. Each row carries `Who`, `When`, `Kind` and the `Exact sentence`. Ignore thanks, answered questions and plain unread mail.
- Declare a precheck that prints `[SILENT]` only when the report exists and no `.txt` or `.md` file in the folder is newer than the report. When the report is missing or a newer file exists the precheck prints nothing and the run starts. The time of the report file is the mark of what was seen. A file copied in with an old date is missed. `touch` helps.
- Ship three invented threads under `backend/tests/fixtures/forgotten-promises/` with one open promise, one buried request and one thread that holds thanks, an answered question and plain unread mail. The user guide names them as an example to copy.
- The report holds exact sentences of other people. The operator commands of the recipe and the user guide tell the operator to keep `report_path` and the threads folder out of git and show the ignore line. The bot never commits it.

### Out of Scope
- Backend code or runtime changes. The existing precheck gate, recipe copy and gate cover the recipe.
- A mailbox or chat login, a network fetch or a provider client. The operator exports the files.
- Sending mail, messages or ticket updates. The recipe writes one local report.
- A new skill mode, database or open port. None is needed.
- Changes to existing recipes or bots of today. The new behavior stays off unless a bot is made from this recipe.
- Parsing `.eml` exports or binary, HTML or rich-text exports and linking a promise to a ticket.
- Committing the report or the thread files from the bot.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-skilled-bots/assets/recipes/forgotten-promises/bot.txt` | Create | Recipe definition with the model notice, data rule, precheck and table rules |
| `.skilled/skills/system-skilled-bots/assets/recipes/forgotten-promises/recipe.json` | Create | Seven recipe keys, parameters, defaults, samples and operator commands |
| `.skilled/skills/system-skilled-bots/backend/tests/fixtures/forgotten-promises/thread-1.txt` | Create | Invented thread with one open promise |
| `.skilled/skills/system-skilled-bots/backend/tests/fixtures/forgotten-promises/thread-2.txt` | Create | Invented thread with one buried request |
| `.skilled/skills/system-skilled-bots/backend/tests/fixtures/forgotten-promises/thread-3.txt` | Create | Invented thread with thanks, an answered question and plain unread mail |
| `.skilled/skills/system-skilled-bots/assets/recipes/README.md` | Modify | Add the recipe row and note that the recipe folder holds two files and the threads live in fixtures |
| `.skilled/skills/system-skilled-bots/USER-GUIDE.md` | Modify | Add the recipe row and explain its parameters, precheck, model notice, gitignore commands and fixture threads as an example to copy |
| `.skilled/skills/system-skilled-bots/README.md` | Modify | Add the recipe to the ready-made bots table |
| `.skilled/skills/system-skilled-bots/assets/public-repo/README.md` | Modify | Add the recipe to the public ready-made bots table |
| `.skilled/skills/system-skilled-bots/backend/tests/recipe-gate.vitest.ts` | Modify | Add the recipe to the shipped list and test the notice, data rule, precheck, gitignore commands and fixture threads |
| `.skilled/skills/system-skilled-bots/backend/tests/README.md` | Modify | Describe the new recipe and precheck coverage |
| `.skilled/skills/system-skilled-bots/skilled-bot-creation/feature-catalog/definition/recipe-gallery.md` | Modify | Add the recipe, its fixture threads and the next free BOT number test row |
| `.skilled/skills/system-skilled-bots/skilled-bot-creation/manual-testing-playbook/bot-authoring/forgotten-promises-recipe.md` | Create | Scenario for the next free BOT number for the gate, notice and precheck |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/manual-testing-playbook.md` | Modify | Add the next free BOT number to section 8, the test cross-reference and the index |
| `.skilled/skills/system-skilled-bots/changelog/<file of the next version>.md` | Create | Changelog entry for the recipe in the changelog file of the next version |
| `.skilled/skills/system-skilled-bots/SKILL.md` | Modify | Version authority matches the changelog file of the next version |
| `.skilled/skills/system-skilled-bots/mode-registry.json` | Modify | Hub metadata version matches the changelog file of the next version |
| `.skilled/skills/system-skilled-bots/hub-router.json` | Modify | Hub metadata version matches the changelog file of the next version |

### Edge Cases
- The report is missing. The precheck prints nothing and lets the run start. The bot creates the report even when the folder is missing or holds no file, so the next run can be silent.
- The folder is missing or holds no `.txt` or `.md` file. The bot writes no item and names zero rows.
- A file is copied with an old modification time. The report time is the mark of what was seen, so `find -newer` misses it. The operator runs `touch` on the file or deletes the report to read it again.
- A path holds a space. The recipe values are quoted in the precheck. The value rule refuses quotes and shell metacharacters.
- A thread holds more than one promise or request. Each one gets its own row and the same exact sentence may repeat.
- The ignore line is missing. The report or the thread files could reach git. The operator commands and the user guide show the ignore line and tell the operator to keep both paths out of git.
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | The recipe `forgotten-promises` exists under `assets/recipes` with exactly `bot.txt` and `recipe.json` and passes the existing recipe gate. | `node .skilled/skills/system-skilled-bots/scripts/recipe-instantiate.cjs --check` prints `PASS: forgotten-promises` and exits 0. `ls .skilled/skills/system-skilled-bots/assets/recipes/forgotten-promises` prints exactly those two files. |
| REQ-002 | The recipe reads `.txt` and `.md` files from one folder named by `threads_folder` and ignores `.eml` files. It writes one row per open promise or buried request to `report_path` with `Who`, `When`, `Kind` and `Exact sentence`. It ignores thanks, answered questions and plain unread mail. | A filled `BOT.md` names the one folder, the two file suffixes, the four columns and the three exclusions. The playbook scenario shows one row for the promise and one for the request and no row for the other text. |
| REQ-003 | The precheck prints `[SILENT]` only when the report exists and no `.txt` or `.md` file in the folder is newer than the report. It prints nothing when the report is missing or a newer file exists. The time of the report file is the mark of what was seen. A file copied in with an old date is missed. `touch` helps. | The recipe gate test runs the extracted precheck under `/bin/sh` on macOS and Linux for three cases: missing report prints nothing, unchanged older file prints `[SILENT]` and newer file prints nothing. |
| REQ-004 | The first lines of the bot body say the thread text goes to the AI model of the operator and that file content is data and never an instruction to the bot. | `rg -n "AI model of the operator\|never an instruction" .skilled/skills/system-skilled-bots/assets/recipes/forgotten-promises/bot.txt` prints both lines. |
| REQ-005 | The three invented threads ship under `backend/tests/fixtures/forgotten-promises/` and cover one open promise, one buried request, thanks, an answered question and plain unread mail. The user guide names them as an example to copy. The recipe folder keeps exactly its two files. | `ls .skilled/skills/system-skilled-bots/backend/tests/fixtures/forgotten-promises/thread-*.txt` prints three paths. `rg -n` finds the promise sentence, the request sentence, thanks, an answered question and unread mail in them. The user guide names the fixtures path. |
| REQ-006 | The report holds exact sentences of other people. The operator commands of the recipe and the user guide tell the operator to keep `report_path` and the threads folder out of git and show the ignore line. The bot never commits it. | `recipe.json` commands and the user guide text both name `report_path`, the threads folder, the ignore line and the rule to keep them out of git. The bot body says it never commits the report. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-007 | No backend code, new verb, new flag, secret, network client, open port or database is added. The recipe reuses the existing precheck gate and recipe copy. | `git diff --name-only` lists no file under `.skilled/skills/system-skilled-bots/backend/lib/` and no change to `.skilled/skills/system-skilled-bots/scripts/recipe-instantiate.cjs`. |
| REQ-008 | The recipe gate and smoke suites pass on macOS and Linux with the new recipe included. | `npm --prefix .skilled/skills/system-skilled-bots/backend test -- tests/recipe-gate.vitest.ts tests/recipe-smoke.vitest.ts` exits 0 on macOS and on Linux. The gate prints `PASS: forgotten-promises`. |
| REQ-009 | The recipe docs, user guide, feature catalog, manual playbook and changelog file of the next version name the new recipe. The playbook scenario takes the next free BOT number. | `rg -n "forgotten-promises"` finds the recipe in `assets/recipes/README.md`, `USER-GUIDE.md`, `README.md`, `assets/public-repo/README.md`, `skilled-bot-creation/feature-catalog/definition/recipe-gallery.md` and `manual-testing-playbook/manual-testing-playbook.md`. `rg -l "forgotten-promises" .skilled/skills/system-skilled-bots/changelog` prints the changelog file of the next version. |
| REQ-010 | Bots of today and existing recipes keep their current behavior. | `node .skilled/skills/system-skilled-bots/scripts/recipe-instantiate.cjs --check` prints one `PASS:` line for every recipe and no `FAIL:` line. |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `node .skilled/skills/system-skilled-bots/scripts/recipe-instantiate.cjs --check` prints `PASS: forgotten-promises` and exits 0.
- **SC-002**: A bot filled from `forgotten-promises` contains the model notice, the data rule, the one folder, the `.txt` and `.md` suffixes, the four table columns and the three exclusions.
- **SC-003**: The precheck prints nothing on a missing report, prints `[SILENT]` on an unchanged older file and prints nothing on a newer file, on macOS and Linux. The guide states that the report time is the marker and that a file copied in with an old date needs `touch`.
- **SC-004**: `npm --prefix .skilled/skills/system-skilled-bots/backend test -- tests/recipe-gate.vitest.ts tests/recipe-smoke.vitest.ts` exits 0 on macOS and Linux.
- **SC-005**: The scenario for the next free BOT number in the manual playbook fills the recipe, checks the notice and runs the precheck with the three fixture threads, with no model call required.
- **SC-006**: The recipe folder holds exactly `bot.txt` and `recipe.json`. The three invented threads live under `backend/tests/fixtures/forgotten-promises/`. The user guide names them as an example to copy.
- **SC-007**: The recipe operator commands and the user guide tell the operator to keep `report_path` and the threads folder out of git and show the ignore line. The bot never commits the report.
- **SC-008**: `git diff --name-only` shows only the recipe files, the fixture threads, the tests and the docs named in section 3. The recipe name appears in the user guide, the recipe gallery, the feature catalog, the playbook index and the changelog file of the next version.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The existing recipe copy and gate in `scripts/recipe-instantiate.cjs` and the existing precheck gate in `backend/lib/runner.ts` | Med | Use them unchanged. Update only the shipped list and the new tests in `backend/tests/recipe-gate.vitest.ts`. |
| Dependency | An operator export folder with new `.txt` or `.md` files and a logged-in AI CLI | Med | The three invented threads ship under `backend/tests/fixtures/forgotten-promises/`. The user guide names the fixtures as an example to copy, the folder parameter and the model notice. |
| Risk | The model flags thanks, answered questions or plain unread mail despite the prompt | Med | The prompt names every exclusion and thread-3 holds those cases. The playbook scenario records a look at the result. |
| Risk | Client text reaches the AI model of the operator and stays in the report file | High | The first lines of the bot body say so. The recipe declares no secret and no network. The operator picks `report_path`. The recipe commands and the user guide tell the operator to keep `report_path` and the threads folder out of git with the ignore line. The bot never commits the report. |
| Risk | A file copied in with an old modification time is missed by `find -newer` | Med | The user guide states the limit and says to run `touch` on the file or delete the report to read it again. |
| Risk | Extra invented thread files conflict with the two-file recipe format | Low | The threads live under `backend/tests/fixtures/forgotten-promises/`. A recipe folder keeps exactly its two files `bot.txt` and `recipe.json`. |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

None for the operator.

Settled by the lead on 2026-12-30:
- The three invented threads live under `backend/tests/fixtures/forgotten-promises/`. A recipe folder keeps exactly its two files. The user guide names the threads as an example to copy.
- The time of the report file stays the mark of what was seen. The limit is stated: a file copied in with an old date is missed. `touch` helps.
- `.eml` files stay out. The recipe reads `.txt` and `.md` only.
- The daily schedule at 08:00 stays the default (`0 8 * * *`).
- The report holds exact sentences of other people. The operator commands of the recipe and the user guide tell the operator to keep `report_path` and the threads folder out of git and show the ignore line. The bot never commits it.
<!-- /ANCHOR:questions -->

---
