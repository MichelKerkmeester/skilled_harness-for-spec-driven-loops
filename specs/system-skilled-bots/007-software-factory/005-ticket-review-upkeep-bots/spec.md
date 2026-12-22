---
title: "Feature Specification: Phase 5: ticket-review-upkeep-bots"
description: "The factory has a feeder and a publisher but no bot of its own. This phase ships the ticket, review and upkeep recipes with the rules that start them and read their results."
trigger_phrases:
  - "ticket review upkeep bots"
  - "phase 5 ticket review upkeep bots"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 5: ticket-review-upkeep-bots

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | Draft |
| **Created** | 2026-12-22 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 5 of 9 |
| **Predecessor** | 004-feeder-and-ticket-trackers |
| **Successor** | 006-fixer-and-review-rotation |
| **Handoff Criteria** | On the scratch repository a planted defect gives one pull request comment with the verdict `changes-requested`, and `parseReviewAnswer` returns that finding with its path, rule and title |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 5 of 9** of the software factory loop bots. It puts the first three real bots on top of the feeder and the publisher.

**Scope Boundary**: The three bot definitions, the rules that start them and read their answers, and the live proof on the scratch repository. The names, record shapes and folders are fixed in `../shared-contract.md`.

**Dependencies**:
- Phase 002 with a go: the tests and `validate.sh` run in the Codex sandbox, a parked run resumes with its edits and a read-only Claude Code run can read the job folder.
- Phase 003: the profile, the records, the publisher and its `comment` mode.
- Phase 004: the feeder cycle, the hold, the `pr-<number>` items, the ticket rule against a stub bot and `factory.cjs approve`, `cycle` and `answer`.

**Deliverables**:
- The recipes `factory-ticket`, `factory-review` and `factory-upkeep`.
- The rule bodies `rules/review.ts` and `rules/upkeep.ts`, and the wiring of `rules/ticket.ts` to the real bot.
- The finding format, its parser and the verdict worked out in code.
- A record of the live proofs of research steps 4, 5 and 6.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
After phase 004 the factory can claim a ticket and publish a diff, but only a stub does the work in between. No shipped recipe plans a ticket, reviews a pull request from a supplied diff or makes an upkeep change that a publisher can take over.

### Purpose
One ticket goes from an approved plan to a reviewed pull request, and one chore gives one tested pull request or a clear reason why not.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ find .skilled/skills/system-skilled-bots/assets/recipes -mindepth 1 -maxdepth 1 -type d | wc -l
       8
$ find .skilled/skills/system-skilled-bots/assets/recipes -maxdepth 1 -name 'factory-*' | wc -l
       0
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add three recipes whose bodies name the skills to follow and the stop points.
- Write the review and upkeep rules, and connect the ticket rule to the real bot's result words.
- Parse the reviewer's findings strictly and work out the verdict from their severity.
- Let a recipe print a `factory.cjs` command, and update the recipe tests and docs for three more recipes.
- Prove the three bots live on the scratch repository, inside a run cap the operator approves first.

### Out of Scope
- The CI fixer, fix rounds after a review and matching one finding across two reviews - phase 006 owns them.
- Reading the pull request's own files in a work folder - it needs `workCommit` from phase 006. The reviewer works from the diff.
- Checks on the diff, the plan approval check and the secret scan - the publisher of phase 003 owns them.
- A full `/speckit:*` or `/deep:review` run as the carrier - phase 002 measures it and the result changes only a body.
- An install in a second repository - phase 007.

### Files to Change

Paths start at `.skilled/skills/system-skilled-bots/`.

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `assets/recipes/factory-ticket/bot.txt`, `recipe.json` | Create | The ticket bot |
| `assets/recipes/factory-review/bot.txt`, `recipe.json` | Create | The reviewer bot |
| `assets/recipes/factory-upkeep/bot.txt`, `recipe.json` | Create | The upkeep bot |
| `runtime/factory/rules/ticket.ts` | Modify | Map the real bot's result words to endings |
| `runtime/factory/rules/review.ts` | Create | Start rule, finding parser, verdict and comment text |
| `runtime/factory/rules/upkeep.ts` | Create | Start rule, pause and endings of a chore |
| `runtime/factory/feeder.ts` | Modify | Add the two rules to the ordered list and write the review record |
| `runtime/factory/records.ts`, `factory-state.ts` | Modify | Type, parser and path of the review record, which contract section 3 fixes |
| `runtime/tests/factory-ticket-bot.vitest.ts` | Create | Endings of the ticket bot and its recipe body |
| `runtime/tests/factory-review.vitest.ts` | Create | Parser, verdict, comment and start rule |
| `runtime/tests/factory-upkeep.vitest.ts` | Create | Start rule, pause and endings |
| `runtime/tests/recipe-gate.vitest.ts` | Modify | The shipped list grows from 8 to 11 |
| `runtime/tests/recipe-smoke.vitest.ts` | Modify | One-part skill references and a bot that is not on Codex |
| `scripts/recipe-instantiate.cjs` | Modify | Accept a `factory.cjs` command |
| `assets/recipes/README.md`, `USER-GUIDE.md`, `feature-catalog/feature-catalog.md`, `runtime/tests/README.md`, `skilled-bot-creation/references/bot-definition.md` | Modify | Recipe rows and the count of eight |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/skills/system-skilled-bots/scripts/recipe-instantiate.cjs
.skilled/skills/system-skilled-bots/scripts/bot-check.cjs
.skilled/skills/system-skilled-bots/runtime/tests/recipe-gate.vitest.ts
.skilled/skills/system-skilled-bots/runtime/tests/recipe-smoke.vitest.ts
.skilled/skills/system-skilled-bots/assets/recipes/README.md
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | The three recipes fill from their samples and pass the definition checker | `recipe-instantiate.cjs --check` prints `PASS: factory-ticket`, `PASS: factory-review` and `PASS: factory-upkeep` and exits 0 |
| REQ-002 | The definitions keep the contract's posture: the runtime, sandbox and isolation of contract section 9, no `deliver`, no secret and `timeoutSeconds: 3600` on both write bots | A test reads each filled frontmatter and compares those fields |
| REQ-003 | The ticket bot asks for approval after the plan and handles approve, change, reject and an unclear answer on a cold resume | Live: change gives a revised plan and a second question, approve gives a pull request, reject ends `rejected` with no pull request |
| REQ-004 | A refused or unclear ticket ends `blocked` with a reason, writes no code and gives no pull request | Live: a ticket with no observable result ends `blocked` and its item state is `waiting` |
| REQ-005 | A result line that is missing, unknown or not allowed for that bot never publishes | Tests end the item `failed` with `no-result-line`, `unknown-result-word` or `result-word-not-allowed` and no publish job |
| REQ-006 | The reviewer's answer is parsed strictly, and a bad answer posts nothing | Tests give `review-block-missing`, `review-block-repeated`, `review-json-invalid`, `finding-invalid` and `finding-outside-diff` |
| REQ-007 | Code works out the verdict: any P0 or P1 gives `changes-requested`, otherwise `clear`. The factory never approves a pull request | Tests cover each severity and an empty list. The publish job's mode is `comment` |
| REQ-008 | A pull request head gets one review comment | Live: a second and third `cycle` on the same head start no run and the pull request still has one factory comment |
| REQ-009 | Upkeep starts a chore only when a query proved there is no open pull request for it. A failed query skips | A test with a failing query gives no request and the reason `pull-query-failed` |
| REQ-010 | Upkeep on a red base gives no pull request | Live: with a broken test on the base the run ends `red-base` and no branch or pull request is new |
| REQ-011 | The operator agrees to the live runs and the cap before the first paid run | The answer and the cap are written in `scratch/live-proof.md` above the first run |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-012 | A skipped plan stop gives no pull request | A publish job with `questionId: null` for the ticket bot ends `not-approved` on the scratch repository |
| REQ-013 | The write bots stop after 2 local fix rounds and end `gave-up`. This limit sits in the prompt only | Both bodies state the limit, and a `gave-up` answer ends the item `failed` with no publish job |
| REQ-014 | A chore that fails twice in a row pauses for 7 days | A test with two failed items gives `chore-paused` on day 6 and a proposal on day 8 |
| REQ-015 | A recipe command may start with the factory program, and no other new prefix is accepted | The gate test accepts the `factory.cjs approve` command and refuses `node other.cjs` as `commands-invalid` |
| REQ-016 | The recipe tests cover all 11 recipes and the docs no longer say eight | `recipe-gate` and `recipe-smoke` pass, and the search in T022 prints nothing |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: One scratch ticket goes through change, approve and build to one open pull request with a `validate.sh --strict` pass on its packet.
- **SC-002**: The reviewer finds the planted defect as P0 or P1 and gives the clean pull request the verdict `clear`.
- **SC-003**: One chore gives one pull request whose tests pass before and after. The red base and the failed query give none.
- **SC-004**: The live proofs use at most 14 paid runs.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Phase 002 go | Without tests in the sandbox the two write bots cannot say `done` | Stop and take the choice to the operator. Full access is no fallback, default D6, which the operator confirmed |
| Dependency | A read-only Claude Code run reads the job folder outside its working folder | High. The launcher passes no extra folder (`fanout-run.cjs:4617-4641`) and print mode refuses what needs approval (`fanout-run.cjs:2790-2801`) | The bot ends `blocked`, which counts as a failed review, and never reviews blind. T017 stops the review proof until the cause is settled |
| Risk | The plan stop and the 2 fix rounds are prompt rules | Medium. A bot can skip them | The publisher refuses an item with no person's answer. CI and the reviewer see the result |
| Risk | A finding is wrong or a defect is missed | Medium | The verdict never merges or approves. A person decides |
| Risk | Text in a ticket or diff steers a bot | High | The bodies call it data, the bots hold no secret and the publisher checks the tree |
| Risk | Agent code in CI could reach repository secrets | High | Default D5, confirmed by the operator: CI gives agent code no secrets |
| Risk | A repository with no CI | Medium | Default D8, confirmed by the operator: such a repository is refused before this phase's rules run |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- UNKNOWN: can a read-only Claude Code run open files under the factory state folder? Probe item 6 of phase 002 or T017 settles it.
- UNKNOWN: does one hour cover a build run on a real ticket? The run times in `scratch/live-proof.md` settle it for a small one.
- UNKNOWN: the cost of a run. The CLIs run on the operator's plans, so the cap counts runs and not money.
- Do the two sk-code review checkers fit? Decision: no. The findings checker reads only markdown findings and prints OK on a JSON answer that holds a P1. The final-line checker demands `Review status:` as the last line, and the contract puts `FACTORY-RESULT` there. `plan.md` section 3 has the measured output.
<!-- /ANCHOR:questions -->

---
