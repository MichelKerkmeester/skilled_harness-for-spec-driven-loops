---
title: "Feature Specification: Phase 10: builder-rules-and-gate"
description: "Every bot that changes code works by the sk-code of its own repository, the program runs the quality gate itself, each factory bot keeps a memory of its own, and a recipe folder can hold a factory text beside a plain one."
trigger_phrases:
  - "builder rules and gate"
  - "phase 10 builder rules and gate"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 10: builder-rules-and-gate

<!-- SPECKIT_LEVEL: 3 -->
---

<!-- ANCHOR:metadata -->
## EXECUTIVE SUMMARY

A bot can say it ran the quality gate when it did not, and nobody checks. After this phase the program picks one copy of `sk-code` per job, runs its gate on the exact tree it will publish and refuses a pull request when the gate fails. The proof is a prepared bad change with an answer that ends in `done`, which ends as `quality-failed` with no push.

**Key Decisions**: the gate comes from the base commit and not from the change, one pair of files per kind of start, memory on for each factory bot

**Critical Dependencies**: the capture lock of phase 008

---

## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 3 |
| **Priority** | P1 |
| **Status** | Draft |
| **Created** | 2026-12-31 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 10 of 18 |
| **Predecessor** | 009-sk-code-alignment-bot |
| **Successor** | 011-design-check-components |
| **Handoff Criteria** | A tree that fails the gate opens no pull request, whatever the bot said. |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 10 of 18** of the software factory packet. It is one step toward eight bots with a clear job each, in place of 17 recipes.

**Scope Boundary**: One function that picks the `sk-code` copy, one gate step before publishing, one more pair of recipe files, the memory of the factory bots and the rename of the ticket bot. No other bot is merged here.

**Dependencies**:
- The capture lock of phase 008: Without it the gate would run repository commands freely on the host

**Deliverables**:
- A tree that fails the gate opens no pull request, whatever the bot said.
- Every builder and the reviewer read the one copy the job file names.
- Each of the six factory bots can propose a fact, and none reaches a later run without a yes.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The quality gate is only a sentence in the bots' own instructions. No program checks that it ran, so a bot can claim it. The recipes also mix two copies of `sk-code`: ticket, upkeep and standards name the path in their working folder, while fix, parity and the reviewer use the Skilled tree the factory runs from. When the two copies differ, nothing says so. The six factory texts also switch the memory off, while the operator wants each bot to have its own.

### Purpose
Hold every builder and the reviewer to one named copy of `sk-code`, let no pull request open after a failed quality gate and give each factory bot its own memory.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -c 'quality-gate' .skilled/skills/system-skilled-bots/backend/factory; echo "exit $?"; rg -c 'quality-gate.cjs' .skilled/skills/system-skilled-bots/assets/recipes --glob 'bot.txt' | sort; echo 'memory off:'; rg -l '^memory: false' .skilled/skills/system-skilled-bots/assets/recipes | sort
exit 1
.skilled/skills/system-skilled-bots/assets/recipes/factory-fix/bot.txt:1
.skilled/skills/system-skilled-bots/assets/recipes/factory-parity/bot.txt:1
.skilled/skills/system-skilled-bots/assets/recipes/factory-standards/bot.txt:1
.skilled/skills/system-skilled-bots/assets/recipes/factory-ticket/bot.txt:1
.skilled/skills/system-skilled-bots/assets/recipes/factory-upkeep/bot.txt:1
memory off:
.skilled/skills/system-skilled-bots/assets/recipes/factory-fix/bot.txt
.skilled/skills/system-skilled-bots/assets/recipes/factory-parity/bot.txt
.skilled/skills/system-skilled-bots/assets/recipes/factory-review/bot.txt
.skilled/skills/system-skilled-bots/assets/recipes/factory-standards/bot.txt
.skilled/skills/system-skilled-bots/assets/recipes/factory-ticket/bot.txt
.skilled/skills/system-skilled-bots/assets/recipes/factory-upkeep/bot.txt
```

Run on 2026-12-31 at `006cc39c1b1`.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Pick the `sk-code` copy once per job: the one the base commit of the target repository holds, else the one of the Skilled tree, and write its path and origin into the job file
- Point every builder text and the reviewer's rule files at that one copy
- Run `quality-gate.cjs` from the program on the exact tree that will be published, inside the lock the design capture already uses, with the gate program and the config of the base commit
- Refuse to publish as `quality-failed` on gate exit 1 or 3, and print what exit 4 could not prove in the pull request
- Let a recipe folder hold the pair `factory.txt` and `factory.json` for a start by the factory beside or in place of `bot.txt` and `recipe.json`, and rename `factory-ticket` to `ticket`
- Switch the memory on in the six factory texts, with one sentence on what may be proposed, and let `factory.cjs status` show how many facts wait for a yes

### Out of Scope
- Running the repository's test suite from the program - its CI does that on the pull request
- A separate repair loop - a failed gate ends the attempt with its reason, and the next attempt already reads how the last one ended
- A `sk-code` under any path other than `.skilled/skills/sk-code/` - no repository needs it today
- A new memory store or a new check on facts - the runner already checks length, secrets, hidden characters, doubles and room, and a person confirms each fact

### Files to Change

`B` is `.skilled/skills/system-skilled-bots`.

| File Path | Change Type | Description |
|---|---|---|
| `B/backend/factory/clone-prep.ts` | Modify | The function `pickSkCode` that picks the copy at the base commit and refuses a link that leads elsewhere |
| `B/backend/factory/publisher.ts` | Modify | The gate step in `publishChange`, after the checks and before the step `committed` |
| `B/backend/factory/capture.ts` | Modify | Export the existing lock, its self-test and its clean-up so the gate can run in it |
| `B/backend/factory/rules/review.ts` | Modify | `readRules` reads the four review files from the picked copy |
| `B/backend/factory/feeder.ts, records.ts, outgoing-text.ts` | Modify | The field `skCode` of the job file, its check and the line in the pull request |
| `B/backend/factory/person-verbs.ts` | Modify | `readStatus` and `statusLines` show the facts that wait |
| `B/scripts/recipe-instantiate.cjs` | Modify | `loadRecipe` takes the kind of start and reads that pair. The gate checks each pair of a folder |
| `B/backend/factory/setup.ts` | Modify | One table from rule to recipe name in place of `factory-${rule}`, and the factory pair as the source of a factory bot |
| `B/scripts/public-export.mjs` | Modify | One rule for `factory.txt` and `factory.json` under the recipes |
| `B/assets/recipes/ticket/` | Rename | From `factory-ticket/`, with `factory.txt` and `factory.json` as its only pair |
| `B/assets/recipes/factory-*/bot.txt` | Modify | Name the copy from the job file, drop `memory: false` and add the sentence on facts |
| `B/backend/tests/factory-work-folder.vitest.ts, factory-publisher-guard.vitest.ts, factory-review.vitest.ts, factory-outgoing-text.vitest.ts, factory-feeder.vitest.ts, factory-verbs.vitest.ts, factory-setup.vitest.ts, recipe-gate.vitest.ts, public-export.vitest.ts` | Modify | New cases, and the places that expect `memory: false` |
| `B/backend/tests/support/factory-support.ts` | Modify | The sample bots that hold `memory: false` |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/skills/system-skilled-bots/backend/factory/publisher.ts
.skilled/skills/system-skilled-bots/backend/factory/clone-prep.ts
.skilled/skills/system-skilled-bots/scripts/public-export.mjs
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|---|---|
| REQ-001 | The job file names one `sk-code` copy with its path and its origin, `repository` or `skilled`. The copy of the repository is read at the base commit and wins when it exists |
| REQ-002 | The program runs the quality gate of that copy on the tree it will publish. A bot's own words about the gate decide nothing |
| REQ-003 | The gate runs in the lock of the design capture, without tokens. Its program and its config come from the base commit and never from the change |
| REQ-004 | The public copy holds no `factory.txt`, no `factory.json` and no folder of a factory-only bot |
| REQ-007 | Each factory bot has its own memory. A fact enters it only after a person confirms it |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|---|---|
| REQ-005 | The reviewer reads its rule files from the same copy as the builder |
| REQ-006 | A pull request made with the general rules says so in one line |
| REQ-008 | `factory.cjs status` says how many facts wait and prints the command that answers them |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: A tree that fails the gate opens no pull request, whatever the bot said.
- **SC-002**: Every builder and the reviewer read the one copy the job file names.
- **SC-003**: Each of the six factory bots can propose a fact, and none reaches a later run without a yes.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|---|---|---|---|
| Dependency | The capture lock of phase 008 | Without it the gate would run repository commands freely on the host | Reuse the lock and its self-test. A host without it refuses to publish |
| Risk | The definition approval pins the skill files of the Skilled tree, not those of the target repository | Med. A person approves one copy and the bot reads another | The repository's copy is read only from the base commit, which people merged, and `approve` prints which copy will be used |
| Risk | The gate slows each publish | Low. The gate has a deadline of 120 seconds per check | Run it once per publish and only on the changed files |
| Risk | A change edits the quality config or the gate program and so steers its own check | High. Measured on 2026-12-31: a gate started from the changed tree ran a command the change had added | Start the gate from a copy of the base commit outside the tree and name its config with `--config` |
| Risk | A planted sentence in a ticket ends up in the memory and steers later runs | High. A fact comes back in every later run | The text forbids facts that others state or ask for, a person confirms each one and the prompt labels them as facts and not as orders |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## 7. NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: The gate runs once per publish job. Each of its checks ends after 120 seconds at most.

### Security
- **NFR-S01**: The environment of the gate holds `PATH`, `HOME`, `TMPDIR` and `LANG` and nothing else.

### Reliability
- **NFR-R01**: A job cut off during the gate runs it again at the next start. A job past the step `checked` does not.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## 8. EDGE CASES

- Empty input: a change with no code to check gives gate exit 2 and is published.
- Maximum input: the diff limit of the profile holds before the gate starts.
- Failure path: a gate that does not start or runs out of time counts as failed, never as passed.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## 9. COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|---|---|---|
| Scope | 18/25 | 9 code files, 2 scripts, 6 recipe texts |
| Risk | 20/25 | It stands between a bot and every pull request |
| Research | 8/20 | One open measurement, in T002 |
| Multi-Agent | 4/15 | One builder and one reviewer |
| Coordination | 9/15 | Phases 011 to 018 build on it |
| **Total** | **59/100** | **Level 3** |

The score alone asks for a lower level. The operator asked for Level 3 (Q049 of the parent `decision-record.md`), for more detail and not for more to build.
<!-- /ANCHOR:complexity -->

---

## 10. RISK MATRIX

| Risk ID | Description | Impact | Likelihood | Mitigation |
|---|---|---|---|---|
| R-001 | The change steers its own gate through its config or gate program | H | H | Both come from the base commit, and AC-003 proves it |
| R-002 | The lock misses a program the gate needs, so good work is refused | M | M | T002 measures it before the gate step is written |
| R-003 | The copy of the repository differs from the Skilled copy a person approved | M | M | `approve` prints the origin of the copy, and only merged commits count |
| R-004 | A planted fact enters the memory | H | L | A person confirms each fact, and the text forbids facts of other people |
| R-005 | A bot made before this phase keeps `memory: false` | L | H | A bot is a copy. A new setup gives it the new text |

---

## 11. USER STORIES

### US-001: A pull request I can trust (Priority: P0)

**As a** operator, **I want** a failed quality gate to stop the pull request, **so that** a bot cannot talk its way past the rules.

**Acceptance criteria:** see `acceptance-criteria.md`.

---

### US-002: The rules of my own repository (Priority: P0)

**As a** owner of a repository, **I want** the bots to follow the `sk-code` my repository holds, **so that** they write code the way we do.

**Acceptance criteria:** see `acceptance-criteria.md`.

---

### US-003: A bot that learns (Priority: P1)

**As a** operator, **I want** each factory bot to keep facts I confirmed, **so that** it does not find out the same thing twice.

**Acceptance criteria:** see `acceptance-criteria.md`.

---

<!-- ANCHOR:questions -->
## 12. OPEN QUESTIONS

- Answered in this plan: the gate stops a publish and starts no repair loop of its own.
- Answered by a measurement on 2026-12-31: the gate trusts a config named with `--config` and ignores the one in the changed tree.
- Which gate checks need a program the lock does not let through? T002 measures it for git, node, bash and python.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Verification Checklist**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Decisions**: See `decision-record.md`
