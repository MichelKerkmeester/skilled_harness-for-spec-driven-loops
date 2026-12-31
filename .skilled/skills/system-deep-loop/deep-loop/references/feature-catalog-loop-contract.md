---
title: "deep-loop: LOOP CONTRACT"
description: "Feature catalog for the LOOP CONTRACT category of the deep-loop skill."
version: 1.0.3.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "Goal Loop decision"
  - "Loop decision row"
  - "loop cap grammar"
  - "no-progress exit"
  - "Loop table"
  - "loop.md format"
  - "loop item table"
  - "verify command column"
  - "Loop shapes"
  - "list loop"
  - "rotation loop"
  - "graph loop"
---

# deep-loop: LOOP CONTRACT

These entries define the packet files that declare a loop. The runner validates all three parts before it reads or writes state.

## Goal Loop decision

Declares the loop shape, cap and no-progress exit in the owning goal.md.

The decision is one row in the `Decisions` table of the goal that owns the work. It names the shape, bounds the repeat and states what the loop does when it stops making progress. The runner refuses a missing or unreadable decision before it reads state.

### How It Works

#### Row Discovery

The runner finds the `Decisions` heading and reads the pipe tables below it. A row qualifies when it contains `Loop:` followed by `list`, `rotation` or `graph`. Backtick and double-quote contents are masked before the row is read, so a quoted mention does not declare a shape. The packet must contain exactly one qualifying row.

#### Shape And Cap

The shape is the first `Loop:` word. The cap is a repeat count, not an iteration budget. The grammar reads a number in digits or supported number words, followed by `rounds`, `rotations`, `cycles`, `passes`, `generations`, `re-runs` or `re-reviews`, optionally with `review` before the unit. Bound phrases such as `at most` or `up to` may precede the number. The form `round 3 is the last` also declares a cap.

A `Cap:` or `Round cap:` key takes priority. The first key's count is the cap whatever else the row says, and a first key with no readable count refuses the row even when a later key has one. Without a key, the first count in `rounds`, `rotations`, `cycles` or `generations` is the cap. A count in `passes`, `re-runs` or `re-reviews` is the cap only when the row names no round-type unit outside the `Loop:` shape word. A count used to size one round after `per`, `each`, `every`, `a`, `the`, `last`, `first` or a slash is not a repeat count. A round-type unit with a count the grammar cannot read, such as `1'000 rounds` or `two (2) rounds`, refuses the row instead of letting a later count stand in.

#### No-Progress Exit

The row must name a no-progress exit. The accepted wording includes `no-progress`, `stall`, `follow-up`, a phrase where the loop stops or halts and asks, escalates or reports, a phrase where remaining findings are reported or recorded, and `the review stops`. The exit describes what the operator receives when the loop cannot continue.

#### Example

`Loop: rotation. Cap: at most 3 rotations. No-progress exit: stop after one full rotation with no fix and report open findings as follow-ups.` declares a rotation loop with a cap of three and a no-progress exit that reports the open findings.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Contract | Documents the goal row, cap forms and no-progress exit. |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Script | Finds the Decisions row and validates the shape, cap and exit. |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop-patterns.cjs` | Script | Implements the cap grammar and the no-progress exit pattern. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop-patterns.test.cjs` | Automated test | Covers cap units, number forms, bound phrases and unreadable counts. |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Automated test | Covers missing rows, missing caps, missing exits and valid goal rows. |
| `.skilled/skills/system-deep-loop/manual-testing-playbook/loop-mode/check-contract-shape.md` | Manual playbook | Exercises a valid goal row against the runner. |

### Related

- [Loop table](#loop-table) - The work table the decision must agree with.
- [Loop shapes](#loop-shapes) - The shape rules the decision selects.

## Loop table

Defines ordered work in loop.md with six columns, dependencies and one verify command per row.

`loop.md` is the work plan beside `goal.md`. It opens with a frontmatter block and then carries one table that names each item, its dependencies, who runs it, whether it mutates files, the evidence bar it answers and the command that checks that bar.

### How It Works

#### Frontmatter And Table Boundary

The file starts with a frontmatter block before the table. Every packet markdown file needs frontmatter for strict spec validation. The runner treats any line containing `|` as table text and any line that starts with `repeat` as a repeat line, so frontmatter values must not contain `|` and no frontmatter line may start with `repeat`.

The file contains exactly one markdown table. The header must read `id`, `after`, `executor`, `mutates`, `evidence bar` and `verify` in that order, followed by a six-column separator row. Every data row must contain six cells.

#### Item Rules

Each `id` is unique kebab-case and matches `^[a-z0-9][a-z0-9-]*$`. The `after` cell is empty or a comma-separated list of item ids in the same table. Each dependency must exist and the edges must not form a cycle. The `mutates` cell is exactly `yes` or `no`. The `executor`, `evidence bar` and `verify` cells must contain text.

The `verify` cell is one shell command that the AI runs exactly as written. It must exit nonzero when the evidence bar is unmet. A test suite that passes whether or not the row's work was done is not a verify for that row. Write the evidence bar as the yes or no question the row answers. An item done by hand gets a verify that checks what the operator left behind. Write a pipe inside a cell as `\|`.

#### Repeat Line

An optional single line can name repeated items and their areas in the form `repeat: <id>, <id> over <area>, <area>`. Every named id must exist, each id and area must appear once, and the area list must contain at least one non-empty area. The shape rules that decide whether a repeat line is allowed are covered in the loop shapes entry.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Contract | Documents the frontmatter, columns, item rules and verify requirement. |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Script | Parses the table, validates columns, ids, dependencies, cycles and repeat lines. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Automated test | Covers frontmatter, duplicate ids, unknown edges, cycles, empty cells and wrong columns. |
| `.skilled/skills/system-deep-loop/manual-testing-playbook/loop-mode/check-contract-shape.md` | Manual playbook | Exercises a valid table with dependencies and a repeat line. |

### Related

- [Goal Loop decision](#goal-loop-decision) - The goal row the table must agree with.
- [Loop shapes](#loop-shapes) - The repeat line and shape rules.

## Loop shapes

Matches the work table to a list, rotation or graph plan.

The shape word in the goal row decides how the runner reads the table. Lists and graphs are one-pass shapes. `next` scans items in table order and considers an item ready when its `after` dependencies have verified records. If any ready item mutates, `next` returns only the first ready mutating item. Otherwise, it returns all ready items together in table order. Table order therefore determines selection order among ready items, but does not make a list run one item at a time. In a one-pass shape the cap counts attempts per item. Each work row an item records is one attempt, `round` reports the most attempts any item has made, or 1 before any attempt, and an item still not verified after the cap's attempts stops the loop as `capped` with the reason `<item> used <count> attempts without verifying, reaching the round cap of <cap>`. A rotation repeats a set of items over declared areas until a round is clean or the cap is reached. The table rules are the same for every shape, and each shape adds one structural requirement.

### How It Works

#### List

A list shape runs each item once and must not contain a repeat line. The loop is done when every item has a verified record. A list is the smallest shape and fits work whose items are known up front.

#### Rotation

A rotation shape requires exactly one repeat line. The line names the repeated items and the ordered areas. A round completes when every repeated item has a verified record for every declared area in that round. The runner picks the first declared area that still has repeat work and applies the `after` dependencies within that area. A non-repeat item can sit in the same table and must also be verified before a clean rotation can stop as `done`.

The rotation close uses the findings from the last completed round. A clean round with every non-repeat item verified stops as `done`. A round that leaves P0 or P1 findings and fixes none stops as `no_progress`. A rotation that reaches its cap with findings still open stops as `capped`.

#### Graph

A graph shape runs each item once and must not contain a repeat line. An item becomes ready only when every dependency has a verified record. With no edges, the items are independent and are offered under the same `next` rules as a list. The loop is done when every item is verified.

#### Repeat Line

The repeat line has the form `repeat: <id>, <id> over <area>, <area>`. The ids must exist in the table, each id and area must appear once, and the area list must contain at least one non-empty area. A duplicated id or area counts as a separate unit while one row satisfies every copy, so a duplicate can report `done` after one unit ran. That is why the contract asks for unique ids and areas.

#### Nested Cycles

When one item hides its own repeated cycle, such as a review that repeats over several areas until it is clean, make that cycle a child loop. The child gets its own folder with its own `goal.md`, `loop.md` and cap. The parent row's verify can run `loop.cjs status` against the child and require the child stop to be `done`.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Contract | Documents the list, rotation and graph examples and the repeat line. |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Script | Applies the shape rules and repeat-line validation. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Automated test | Covers list, rotation and graph acceptance, repeat-line refusals and dependency edges. |
| `.skilled/skills/system-deep-loop/manual-testing-playbook/loop-mode/check-contract-shape.md` | Manual playbook | Checks a valid rotation and a list contract with a repeat line. |

### Related

- [Goal Loop decision](#goal-loop-decision) - The shape word and cap in the goal row.
- [Loop table](#loop-table) - The table columns and item rules.
