---
title: "Feature Specification: Enforce the Loop row round cap for list and graph loops in the deep-loop runner"
description: "The deep-loop runner reads the Loop row round cap only for rotation loops, so a list or graph loop keeps accepting attempts at a unit past the cap the operator chose. This packet makes the cap bind attempts per unit for list and graph loops."
trigger_phrases:
  - "loop round cap"
  - "list loop round cap"
  - "graph loop round cap"
  - "attempts per unit cap"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Enforce the Loop row round cap for list and graph loops in the deep-loop runner

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-19 |
| **Branch** | `main` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
`/deep:loop` now asks the operator for a round cap and writes it into the Loop row, but `loop.cjs` reads that cap only for rotation loops. A list or graph loop reports round 1 forever and keeps accepting attempts at an unverified unit until the failure cap stops it, so the cap the operator chose binds nothing for two of the three loop shapes.

### Purpose
A list or graph loop stops as `capped` once an unverified unit has used as many attempts as the round cap allows.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
A git-initialized packet with `Loop: list. Round cap: at most 1 rounds.`, one non-mutating item `fix` whose verify is `test -f made.txt`, and `failure cap: 5`, recorded three times with `record --run`:
```text
$ for i in 1 2 3; do node loop.cjs record --packet $P --item fix --run >/dev/null 2>&1; echo "record $i exit=$?"; done
record 1 exit=0
record 2 exit=0
record 3 exit=0
$ node loop.cjs status --packet $P   (fields shape, cap, round, stop, reason)
{"shape":"list","cap":1,"round":1,"stop":"blocked","reason":"latest row for fix is failed"}
$ grep -c '"item":"fix"' $P/loop-state.jsonl
3
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Stop a list or graph loop as `capped` when an unverified unit's work rows reach the round cap, in `getStatus`.
- Report a list or graph loop's `round` as the highest number of work rows any unit has, at least 1.
- Cover both with cases in `loop.test.cjs` that fail when the check is reverted.
- Update the loop contract reference and the two feature catalog pages that say the cap binds rotations only.

### Out of Scope
- Changing what a row's `round` field records - `record` keeps writing the loop's status round, so no state reader changes.
- Changing the failure cap or its precedence - when both caps are reached the failure cap's `no_progress` stays the stop, as it is today.
- The setup question and the Loop row grammar - packet `008-always-ask-max-iterations` already ships them.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Modify | Attempt count per unit, `capped` stop and round for list and graph loops |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Modify | Cases for the cap, the precedence, cap zero and the reported round |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Modify | The cap and status paragraphs |
| `.skilled/skills/system-deep-loop/deep-loop/feature-catalog/runner-commands/stop-values.md` | Modify | The list and graph `capped` stop and its reason |
| `.skilled/skills/system-deep-loop/deep-loop/feature-catalog/loop-contract/loop-shapes.md` | Modify | What the cap binds for one-pass shapes |
| `.skilled/commands/deep/assets/deep-loop.yaml` | Modify | The stall rule's reason, which said only the failure cap may end a loop (added after the docs review found the stale claim) |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs
.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs
.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | In a list or graph loop with round cap N, once an unverified unit has N work rows, `status` prints `stop` `capped` with a reason naming the unit, its attempt count and the cap, and a further `record` for any item is refused as it is at every terminal stop. |
| REQ-002 | A unit that verifies within the cap still ends the loop `done`, a failure-cap stop still prints `no_progress` when both caps are reached, and a round cap of 0 prints `capped` before any record, as a rotation does. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-003 | For a list or graph loop, `status` and `next` print `round` as the highest number of work rows any one unit has, and 1 when no unit has a row. |
| REQ-004 | `loop-contract.md`, `stop-values.md` and `loop-shapes.md` state that the round cap binds attempts per unit for list and graph loops, with the `capped` reason text the runner prints. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: Rerunning the Measured Behavior packet prints `stop` `capped` and round 1 after the first attempt, and the second `record` exits 1.
- **SC-002**: `node --test tests/*.test.cjs` from the deep-loop scripts folder prints no new failure against the 222 of 223 baseline.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | `findLoopCap` in `loop-patterns.cjs` already returns the cap for every shape | Without it there is no cap to read | `parseGoal` refuses a Loop row with no readable cap, so every bound list or graph loop has one |
| Risk | A list loop whose fixture cap is below its retries now stops `capped` where it stopped `blocked` | Med | Run the whole suite before and after, and read each newly failing case before changing it |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: The attempt count reuses the per-unit row scan the failure cap already runs, so `status` reads the state log once as before.

### Reliability
- **NFR-R01**: A rotation loop's stop, round and reason are unchanged, which the existing rotation cases prove.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a round cap of 0 with no rows prints `capped` and offers no ready item.
- Maximum input: a unit verified on its Nth attempt is done, and only an unverified unit at N attempts caps the loop.
- Failure path: a unit at the cap whose latest row failed prints `capped`, not `blocked`, because no attempt is left to recover it.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 6/25 | One runner function, one test file, three docs |
| Risk | 8/25 | Changes a stop value that the record refusal and the run index read |
| Research | 4/20 | The cap parser exists, and the operator chose the attempt-per-unit meaning |
| **Total** | **18/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- What does a round mean in a one-pass shape? Decision (operator, 2026-12-19): attempts per unit, so a unit's Nth work row is its round N.
<!-- /ANCHOR:questions -->

---
