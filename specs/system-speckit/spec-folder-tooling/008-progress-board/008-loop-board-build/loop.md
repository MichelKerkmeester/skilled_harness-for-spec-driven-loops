---
title: "Loop: Build the progress board"
description: "Items, dependencies and verify commands that carry phases 002 to 007 to their proof."
trigger_phrases:
  - "progress board build loop"
  - "progress board loop table"
importance_tier: "normal"
contextType: "general"
---
# Loop: Build the progress board

The rules of the loop stand in `goal.md`. Each verify runs one check of `check.cjs`, which tests from outside and shares no code with the workers. The form of the generator stands in `../003-generator/scratch/contract.md`.

| id | after | executor | mutates | evidence bar | verify |
|---|---|---|---|---|---|
| suite-baseline |  | the lead of this loop | yes | do the counts of the loop, goal and command suites from before the first edit stand in the record | node specs/system-speckit/spec-folder-tooling/008-progress-board/008-loop-board-build/check.cjs baseline |
| page-parts |  | Mistral 5 Flash max through Vibe | yes | does the page joined from tokens, shell and seven parts give the approved page back in every picture, and does DESIGN.md hold every token within its size limit | node specs/system-speckit/spec-folder-tooling/008-progress-board/008-loop-board-build/check.cjs parts |
| board-cases |  | Mistral 5 Flash max through Vibe | yes | does every rule of the generator have a case that fails against a generator that does nothing | node specs/system-speckit/spec-folder-tooling/008-progress-board/008-loop-board-build/check.cjs cases |
| board-script | page-parts, board-cases | Mistral 5 Flash max through Vibe | yes | does the generator pass its own cases and the outside checks on real repositories with the real loop runner | node specs/system-speckit/spec-folder-tooling/008-progress-board/008-loop-board-build/check.cjs generator |
| review-generator | board-script | GPT-6.3 Astra medium through Codex, repairs by Mistral 5 Flash | yes | did a second model read the present bytes of the state reader and the generator and leave no P0 or P1 open | node specs/system-speckit/spec-folder-tooling/008-progress-board/008-loop-board-build/check.cjs review-generator |
| loop-refresh | suite-baseline, review-generator | Mistral 5 Flash max through Vibe | yes | does a write of the loop runner refresh the board, and does a broken board change no exit code, output or state | node specs/system-speckit/spec-folder-tooling/008-progress-board/008-loop-board-build/check.cjs loop-link |
| review-loop-link | loop-refresh | GPT-6.3 Astra medium through Codex, repairs by Mistral 5 Flash | yes | did a second model read the present bytes of the runner link and leave no P0 or P1 open | node specs/system-speckit/spec-folder-tooling/008-progress-board/008-loop-board-build/check.cjs review-loop |
| register-mode | board-script | Mistral 5 Flash max through Vibe | yes | does the hub route a request for a progress board to the new mode, keep its old routes and pass its package checks | node specs/system-speckit/spec-folder-tooling/008-progress-board/008-loop-board-build/check.cjs mode |
| ask-in-commands | register-mode | Mistral 5 Flash max through Vibe | yes | do the five commands take the flag and ask the same question once, and do the skills and the handover point at the board | node specs/system-speckit/spec-folder-tooling/008-progress-board/008-loop-board-build/check.cjs commands |
| catalog-playbook-routing | ask-in-commands, review-loop-link | Mistral 5 Flash max through Vibe | yes | do the catalog, the playbooks, the changelogs and the router reach pass the sk-doc checks | node specs/system-speckit/spec-folder-tooling/008-progress-board/008-loop-board-build/check.cjs catalog |
| proof-suites | catalog-playbook-routing | the lead of this loop | yes | do the existing suites pass on the committed code with their old counts plus the new cases | node specs/system-speckit/spec-folder-tooling/008-progress-board/008-loop-board-build/check.cjs suites |
| proof-looks | catalog-playbook-routing | pictures by the lead, judged by Mistral 5 Flash max through Vibe | yes | does each view look right in light, dark, phone width and with 301 items, and does it work by keyboard | node specs/system-speckit/spec-folder-tooling/008-progress-board/008-loop-board-build/check.cjs looks |
| proof-real-loop | catalog-playbook-routing | the lead of this loop | yes | did a real loop of three items end with three items under Done at one live address without a build by hand | node specs/system-speckit/spec-folder-tooling/008-progress-board/008-loop-board-build/check.cjs real-loop |
| proof-talks | catalog-playbook-routing | Mistral 5 Flash max through Vibe | yes | did real sessions ask once where they must, stay silent where they must and make a board without writing HTML | node specs/system-speckit/spec-folder-tooling/008-progress-board/008-loop-board-build/check.cjs talks |

protected: specs/system-speckit/spec-folder-tooling/008-progress-board/008-loop-board-build/check.cjs, specs/system-speckit/spec-folder-tooling/008-progress-board/008-loop-board-build/checks/lib.cjs, specs/system-speckit/spec-folder-tooling/008-progress-board/008-loop-board-build/checks/page.cjs, specs/system-speckit/spec-folder-tooling/008-progress-board/008-loop-board-build/checks/board.cjs, specs/system-speckit/spec-folder-tooling/008-progress-board/008-loop-board-build/checks/rest.cjs, specs/system-speckit/spec-folder-tooling/008-progress-board/008-loop-board-build/checks/suite-names.json, specs/system-speckit/spec-folder-tooling/008-progress-board/003-generator/scratch/contract.md, specs/system-speckit/spec-folder-tooling/008-progress-board/001-plan-and-page-design/scratch/design/q/template.html, specs/system-speckit/spec-folder-tooling/008-progress-board/001-plan-and-page-design/scratch/design/sample.json, specs/system-speckit/spec-folder-tooling/008-progress-board/001-plan-and-page-design/scratch/design/sample-301.json
failure cap: 3
baseline: skip review-generator because the review file stood in place before the item started, so its first check could not fail, and the operator approved this line on 2026-12-31

## Work without questions

Until 2026-12-31 06:00 the lead goes on without questions, also in a new session after a handover.

- Take the recommended choice and note it in the log of `../goal.md`.
- A push, a join to main and anything that cannot be undone or reaches outside the worktree waits for the operator in the same log.
- A changed check needs the approval of the operator. Note what is wrong with it and go on with another item that is ready.
- A new session runs `loop.cjs status` first and goes on with what is in flight or ready.

## Keep it small

The operator asked for this on 2026-12-30. It holds for every item and every session until the loop is done, also after a handover.

- Efficient architecture: one pass over the records, one process where one is enough, one place per rule, no new package, no cache on disk.
- A review finding gets code only when normal use can hit it. A simulated system failure or a planted attack gets none.
- Findings with one cause share one rule and one case with a table of inputs. No case waits on a clock.
- After repair rounds one trimming round follows. Lines, seconds and started processes are measured before and after.
- The outside checks and the states of real packets never change for the sake of size.
- Astra reviews once at the end, for `review-generator` and `review-loop-link` together, and again only when that review leaves a P0 or P1 open. Mistral reviews in between.
- While workers run, the session looks in every 15 minutes. The timer ends with the session, so the next session sets it again.

## Which tasks an item covers

- `suite-baseline`: T003
- `page-parts`: T024 and T025
- `board-cases`: T004
- `board-script`: T005, T006, T007, T018, T026 and T028
- `loop-refresh`: T008 and T009
- `register-mode`: T010 and T023
- `ask-in-commands`: T011 to T016
- `catalog-playbook-routing`: T017, T029, T030 and T031
- `proof-suites`: T022
- `proof-looks`: T019
- `proof-real-loop`: T020
- `proof-talks`: T021 and T027
