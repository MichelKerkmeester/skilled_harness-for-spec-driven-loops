---
title: "Loop: Build the design system of the board"
description: "Items, order, workers and outside checks that carry phases 011 to 014 to their proof."
trigger_phrases:
  - "board design system loop"
importance_tier: "normal"
contextType: "general"
---
# Loop: Build the design system of the board

The rules stand in `goal.md` and what must come out stands in `contract.md`. Each verify runs one outside check that shares no code with the workers.

| id | after | executor | mutates | evidence bar | verify |
|---|---|---|---|---|---|
| measure-pictures |  | the lead of this loop | yes | do twenty pictures of the approved drawing stand as the measure | node specs/sk-design/loop-artifact/001-progress-board/015-design-system-build-loop/check.cjs measure |
| read-states | measure-pictures | Mistral 5 Flash high through Vibe | yes | does the reader give the right state for 160 phases in the words real specs use, and say why when it cannot | node specs/sk-design/loop-artifact/001-progress-board/015-design-system-build-loop/check.cjs states |
| read-details | read-states | Mistral 5 Flash high through Vibe | yes | do note, parts, order, agents and history come from the records, and does a packet without notes build | node specs/sk-design/loop-artifact/001-progress-board/015-design-system-build-loop/check.cjs details |
| tokens-and-parts | measure-pictures | Mistral 5 Flash high through Vibe | yes | does the new system hold every raw value in its tokens, stay under its size and lose the old parts | node specs/sk-design/loop-artifact/001-progress-board/015-design-system-build-loop/check.cjs parts |
| five-views | read-details, tokens-and-parts | Mistral 5 Flash high through Vibe | yes | do the five views open in two themes and two widths without an error or a sideways scroll | node specs/sk-design/loop-artifact/001-progress-board/015-design-system-build-loop/check.cjs views |
| one-command | five-views | Mistral 5 Flash high through Vibe | yes | does one call give a page of any packet in ten lines, with a short command file beside it | node specs/sk-design/loop-artifact/001-progress-board/015-design-system-build-loop/check.cjs command |
| refresh-by-itself | one-command | Mistral 5 Flash high through Vibe | yes | does a save build the board again, and does a broken board leave the save alone | node specs/sk-design/loop-artifact/001-progress-board/015-design-system-build-loop/check.cjs refresh |
| short-docs | refresh-by-itself | Mistral 5 Flash high through Vibe | yes | is the way to a board under 16,000 bytes, and do all validators pass | node specs/sk-design/loop-artifact/001-progress-board/015-design-system-build-loop/check.cjs docs |
| review-build | short-docs | Mistral 5 Flash high through Vibe in a fresh session | yes | did a reader who built nothing read the present code and leave no P0 or P1 open | node specs/sk-design/loop-artifact/001-progress-board/015-design-system-build-loop/check.cjs review |
| test-all | review-build | the lead of this loop | yes | do the suites of the board, the loop and the goal pass | node specs/sk-design/loop-artifact/001-progress-board/015-design-system-build-loop/check.cjs suites |
| proof-fresh-agent | test-all | Mistral 5 Flash high through Vibe in a fresh session | yes | did an agent that never saw the board make a right one within 3,000 tokens | node specs/sk-design/loop-artifact/001-progress-board/015-design-system-build-loop/check.cjs proof |

protected: specs/sk-design/loop-artifact/001-progress-board/015-design-system-build-loop/check.cjs, specs/sk-design/loop-artifact/001-progress-board/015-design-system-build-loop/contract.md, specs/sk-design/loop-artifact/001-progress-board/008-loop-board-build/checks/lib.cjs, specs/sk-design/loop-artifact/001-progress-board/008-loop-board-build/checks/rest.cjs
baseline: skip test-all because the suites also pass on the code from before the build
baseline: skip read-states because the lead started the worker before the runner measured, and the check shows 18 faults on the code of 1594a85f294
failure cap: 3

## How the lead works

- Run `loop.cjs status` first and go on with what is in flight or ready, also in a new session.
- Give a worker its item, `contract.md`, the spec of its phase and its files. Not more.
- Every worker runs on high. When the Mistral allowance runs out the loop waits, and no other model takes over.
- Read the effort and the model in the session journal after each run, never in the summary of the worker.
- Run `loop.cjs next` before each start, because it measures the state from before the work.
- Commit after each verified item. `review-build` reads committed code.
- Export `LOOP_VERIFY_TIMEOUT_MS=1700000` before `test-all`.
- While a worker runs, look in every 15 minutes.
- A changed check needs the approval of the operator. Note what is wrong and go on with another item that is ready.
- Compare the build with `../012-board-design-system/scratch/measure/` before `five-views` is recorded.

## Which tasks an item covers

- `measure-pictures`: phase 012 T001
- `read-states`: phase 011 T001 to T003
- `read-details`: phase 011 T004 to T007
- `tokens-and-parts`: phase 012 T002, T003 and T005
- `five-views`: phase 012 T004, T006 and T007
- `one-command`: phase 013 T001 to T005
- `refresh-by-itself`: phase 013 T006 and T007
- `short-docs`: phase 014 T001 to T005
- `test-all` and `proof-fresh-agent`: phase 014 T006 and T007
