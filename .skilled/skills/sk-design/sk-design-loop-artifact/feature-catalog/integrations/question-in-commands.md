---
title: "The question in the commands"
description: "The calling commands carry the one agreed question in their setup, take the --board flag and store the answer with set."
trigger_phrases:
  - "board question in the commands"
  - "--board flag"
  - "command asks the board question"
  - "speckit plan board question"
version: 1.0.0.0
---

# The question in the commands

## 1. OVERVIEW

The calling commands carry the board question in their own setup, in the same words the mode uses. A command that takes `--board=live|local|none` answers the question in advance; without the flag, `ask` decides whether the question appears.

## 2. HOW IT WORKS

The deep-loop, create-goal and speckit plan, complete and implement commands each name the question once in their presentation contract, with the same three choices, and each takes the `--board` flag in its argument hint. The flag binds the answer, so the run never asks. Without the flag the command runs `board.cjs ask` against the packet: `:auto` asks only the board question when `ask` prints true, and a run that cannot ask makes no board, stores nothing and says so. Once the answer is given, from the flag or from the reply, the command stores it with `board.cjs set`. A resume never asks, and a stored answer is never asked again. The one wording lives in the mode's rule reference, and every command copies it from there.

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/references/progress-board.md` | Rule reference | The one agreed question, the flag rule and the auto rule |
| `.skilled/commands/speckit/assets/speckit-plan-presentation.txt` | Command contract | The plan setup questions including the board question |
| `.skilled/commands/deep/assets/deep-loop-presentation.txt` | Command contract | The loop setup questions including the board question |
| `.skilled/commands/create/goal.md` | Command router | The goal command that starts the parent-goal ask |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| [spec-command.md](../../manual-testing-playbook/command-surfaces/spec-command.md) | Manual playbook | A spec command asks once in the same words and stores the answer |
| [auto-with-flag.md](../../manual-testing-playbook/command-surfaces/auto-with-flag.md) | Manual playbook | The flag answers in advance and no question is asked |
| [auto-without-flag.md](../../manual-testing-playbook/command-surfaces/auto-without-flag.md) | Manual playbook | Auto mode without the flag asks only the board question |

## 4. SOURCE METADATA

- Group: Integrations
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `integrations/question-in-commands.md`
