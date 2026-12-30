---
title: "Acceptance stub"
description: "States what one run of a bot should produce, in an optional file beside its BOT.md that only an operator-named run reads."
trigger_phrases:
  - "acceptance stub"
  - "acceptance.json"
  - "bots run --acceptance"
  - "acceptance-invalid"
version: 1.0.0.0
---

# Acceptance stub (acceptance.json)

## 1. OVERVIEW

States what one run of a bot should produce, in an optional file beside its BOT.md that only an operator-named run reads.

The stub is the author's own words about a good run. It sits at `bots/<id>/acceptance.json`, next to the `BOT.md`. Reading it starts nothing. Only `bots run <id> --acceptance` turns it into a run, and only when an operator names that verb. The checker reads the same file and says whether it reads, so a broken stub fails before anyone asks for a run.

---

## 2. HOW IT WORKS

### The shape

The file is one JSON object with at most two keys, `prompt` and `expect`. Any other key is refused. `expect` is required. It holds `outcome` and an optional `answerContains`. `outcome` is one of `completed`, `awaiting-decision` or `refused`, the ways a run can end that mean something to an author. `answerContains` is a list of strings the answer must hold. Only a `completed` run hands the judge an answer, so any other outcome with a non-empty list is refused with the cause `expect.answerContains needs expect.outcome completed`. `prompt` is optional. It is a string of at most 4,096 bytes, and a run it is given carries the bot body followed by that text.

### The refusals

A missing file reads `acceptance-missing`. A file that is not JSON, not an object, or holding an unknown key reads `acceptance-invalid` with the cause. So do a missing `expect`, an outcome outside the three, an `answerContains` that is not a list of strings, and a prompt past the ceiling. Each refusal names the first thing that did not read. None of them starts a child.

### The checker

The checker reads every stub it finds with the runtime's own reader. A stub that reads prints `PASS: acceptance: bots/<id>/acceptance.json states what one run of <id> should produce`. A stub that does not read fails as `FAIL: acceptance-invalid: bots/<id>/acceptance.json: <cause>`. The checker runs nothing, so this check costs no run.

### The on-request run

`bots run <id> --acceptance` is the one path that turns a stub into a run. It prints one `COST:` line naming the bot's executor kind and its billing basis, then stops with `REFUSED: acceptance-needs-yes` until `--yes` is added, so a run that could bill never starts by accident. With `--yes` it runs the bot once as a hand-typed run and prints `ACCEPTANCE: PASS <id>` with exit 0, or `ACCEPTANCE: FAIL <id>: <cause>` with exit 1, naming what it expected and what it saw. A stub that does not read is refused before any cost line. No schedule, drained request, chain or checker run reaches a stub. The create mode may write the stub, and it runs nothing because it grants no Bash.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/acceptance.ts` | Shared | The stub reader, the outcome list, the prompt ceiling and the judge |
| `.skilled/bin/bots.cjs` | Script | The `run --acceptance` verb, its COST line, its `--yes` gate and its verdict lines |
| `.skilled/skills/system-skilled-bots/scripts/bot-check.cjs` | Script | Reads each stub and prints `acceptance` or `acceptance-invalid` |
| `.skilled/skills/system-skilled-bots/skilled-bot-creation/references/bot-definition.md` | Reference | The stub contract, which lets the create mode write the stub and never run it |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/tests/acceptance.vitest.ts` | Vitest | Every stub shape the reader refuses and every verdict the judge reaches |
| `.skilled/skills/system-skilled-bots/backend/tests/bot-check.vitest.ts` | Vitest | The checker's `acceptance` pass line and its `acceptance-invalid` failure |
| `.skilled/skills/system-skilled-bots/scripts/fixtures/acceptance-invalid` | Fixture | A defect fixture for the stub refusal |
| `.skilled/skills/system-skilled-bots/skilled-bot-creation/manual-testing-playbook/bot-authoring/acceptance-bad-outcome-refused.md` | Manual playbook | BOT-260 An acceptance.json with a bad outcome is refused |

---

## 4. SOURCE METADATA

- Group: Definition
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `definition/acceptance-stub.md`

Related references:
- [bot-definition-contract.md](bot-definition-contract.md) - the BOT.md the stub sits beside
- [definition-checker.md](definition-checker.md) - the read-only audit that reads the stub
