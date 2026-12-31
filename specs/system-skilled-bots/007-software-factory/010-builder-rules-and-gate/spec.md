---
title: "Feature Specification: Phase 10: builder-rules-and-gate"
description: "Every bot that changes code works by the sk-code of its own repository, the program runs the quality gate itself, and a recipe folder can hold a factory text beside a plain one."
trigger_phrases:
  - "builder rules and gate"
  - "phase 10 builder rules and gate"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 10: builder-rules-and-gate

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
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

**Scope Boundary**: One function that picks the `sk-code` copy, one gate step before publishing, one new recipe file name and the rename of the ticket bot. No other bot is merged here.

**Dependencies**:
- The capture lock of phase 008: Without it the gate would run repository commands freely on the host

**Deliverables**:
- A tree that fails the gate opens no pull request, whatever the bot said.
- Every builder and the reviewer read the one copy the job file names.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The quality gate is only a sentence in the bots' own instructions. No program checks that it ran, so a bot can claim it. The recipes also mix two copies of `sk-code`: ticket, upkeep and standards name the path in their working folder, while fix, parity and the reviewer use the Skilled tree the factory runs from. When the two copies differ, nothing says so.

### Purpose
Hold every builder and the reviewer to one named copy of `sk-code`, and let no pull request open after a failed quality gate.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -c 'quality-gate' .skilled/skills/system-skilled-bots/backend/factory; echo "exit $?"; rg -c 'quality-gate.cjs' .skilled/skills/system-skilled-bots/assets/recipes --glob 'bot.txt' | sort
exit 1
.skilled/skills/system-skilled-bots/assets/recipes/factory-fix/bot.txt:1
.skilled/skills/system-skilled-bots/assets/recipes/factory-parity/bot.txt:1
.skilled/skills/system-skilled-bots/assets/recipes/factory-standards/bot.txt:1
.skilled/skills/system-skilled-bots/assets/recipes/factory-ticket/bot.txt:1
.skilled/skills/system-skilled-bots/assets/recipes/factory-upkeep/bot.txt:1
```

Run on 2026-12-31 at `21feade5258`.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Pick the `sk-code` copy once per job: the one the base commit of the target repository holds, else the one of the Skilled tree, and write its path and origin into the job file
- Point every builder text and the reviewer's rule files at that one copy
- Run `quality-gate.cjs` from the program on the exact tree that will be published, inside the lock the design capture already uses
- Refuse to publish as `quality-failed` on gate exit 1 or 3, and print what exit 4 could not prove in the pull request
- Let a recipe folder hold `factory.txt` for a start by the factory beside or in place of `bot.txt`, and rename `factory-ticket` to `ticket`

### Out of Scope
- Running the repository's test suite from the program - its CI does that on the pull request
- A separate repair loop - a failed gate ends the attempt with its reason, and the next attempt already reads how the last one ended
- A `sk-code` under any path other than `.skilled/skills/sk-code/` - no repository needs it today

### Files to Change

`B` is `.skilled/skills/system-skilled-bots`.

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `B/backend/factory/clone-prep.ts` | Modify | The function that picks the copy at the base commit and refuses a link that leads elsewhere |
| `B/backend/factory/publisher.ts` | Modify | The gate step between the guard and the push |
| `B/backend/factory/capture.ts` | Modify | Export the existing lock so the gate can run in it |
| `B/backend/factory/rules/review.ts` | Modify | Read the review rules from the picked copy |
| `B/backend/factory/feeder.ts, records.ts, outgoing-text.ts` | Modify | The field `skCode` of the job file and the line in the pull request |
| `B/scripts/recipe-instantiate.cjs` | Modify | Read and gate `factory.txt` |
| `B/backend/factory/setup.ts` | Modify | Fill a factory bot from `factory.txt` and find a recipe by its new name |
| `B/scripts/public-export.mjs` | Modify | Leave `factory.txt` and factory-only folders out of the public copy, by name and no longer by the `factory-` prefix alone |
| `B/assets/recipes/ticket/` | Rename | From `factory-ticket/`, with `factory.txt` as its only text |
| `B/assets/recipes/factory-*/bot.txt` | Modify | Name the copy from the job file |
| `B/backend/tests/factory-publisher-guard.vitest.ts, factory-review.vitest.ts, recipe-gate.vitest.ts, factory-setup.vitest.ts, public-export.vitest.ts` | Modify | New cases only |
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
|----|-------------|
| REQ-001 | The job file names one `sk-code` copy with its path and its origin, `repository` or `skilled`. The copy of the repository is read at the base commit and wins when it exists |
| REQ-002 | The program runs the quality gate of that copy on the tree it will publish. A bot's own words about the gate decide nothing |
| REQ-003 | The gate runs in the lock of the design capture, without tokens and with the quality config of the base commit |
| REQ-004 | The public copy holds no `factory.txt` and no folder of a factory-only bot |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-005 | The reviewer reads its rule files from the same copy as the builder |
| REQ-006 | A pull request made with the general rules says so in one line |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: A tree that fails the gate opens no pull request, whatever the bot said.
- **SC-002**: Every builder and the reviewer read the one copy the job file names.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The capture lock of phase 008 | Without it the gate would run repository commands freely on the host | Reuse the lock and its self-test. A host without it refuses to publish |
| Risk | The definition approval pins the skill files of the Skilled tree, not those of the target repository | Med. A person approves one copy and the bot reads another | The repository's copy is read only from the base commit, which people merged, and `approve` prints which copy will be used |
| Risk | The gate slows each publish | Low. The gate has a deadline of 120 seconds per check | Run it once per publish and only on the changed files |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a change with no code to check gives gate exit 2 and is published.
- Maximum input: the diff limit of the profile holds before the gate starts.
- Failure path: a gate that does not start or runs out of time counts as failed, never as passed.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Answered in this plan: the gate stops a publish and starts no repair loop of its own.
- Which gate checks need a program the lock does not let through? T002 measures it.
<!-- /ANCHOR:questions -->
