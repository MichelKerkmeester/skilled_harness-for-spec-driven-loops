export const meta = {
  name: 'live-view-documents',
  description: 'Write the documents, evidence rows and summaries of the live view phases while the app is wired',
  phases: [{ title: 'Write' }],
}
const W = '/Users/michelkerkmeester/worktrees/public/795-live-run-view'
const HUB = W + '/.skilled/skills/system-skilled-bots'
const CR = HUB + '/runtime/bots-tui'
const P8 = W + '/specs/system-skilled-bots/008-live-run-view'
const S = { type: 'object', required: ['ready', 'done', 'checks', 'open'], properties: { ready: { type: 'boolean' }, done: { type: 'array', items: { type: 'string' } }, checks: { type: 'array', items: { type: 'string' } }, open: { type: 'array', items: { type: 'string' } } } }
const RULES = `Before the first markdown write read ${W}/.skilled/skills/sk-doc/ROUTER.md and load what it names for your kind of file (documents of a spec folder follow ${W}/.skilled/skills/system-spec-kit/references/workflows/spec-authoring-card.md instead). Write short, plain sentences. No em dash, no semicolon and no comma before "and" or "or" in a list. Check each statement against the code as it stands now, never against the plan alone, and keep the headings and tables a file has.
Other agents work in this worktree at the same time: one wires the app (src/app.rs, src/event.rs, src/state, src/update, src/screens/mod.rs, src/keys/mod.rs and more), four repair runtime tests. You change no code and no test and none of the files another writer has. Small exact edits, no reformatting. No git stash, checkout, reset or commit. Delete nothing. Never use pkill or killall. Run no broad suite. One named test only behind /private/tmp/claude-501/s/069924933449/scratchpad/q/heavy. The crate may not compile for a while because of the wiring: then report the check as not run. Never write that something passed which you did not see pass. Ask nothing, take the best option and report it.`
const out = await parallel([
  () => agent(`You write the user and design documents of the live view of the bots app, work in ${W}. ${RULES}
YOUR JOB is tasks T032, T033, T034, T035 and T038 of ${P8}/005-live-screen (find the folder that starts with 005, read these tasks in its tasks.md with their Verify lines), T021 and T022 of the folder that starts with 006 and T018 of the folder that starts with 007:
- the live view in section 5 of ${CR}/design/DESIGN.md: what each width shows, the chat block and the second line of a working bot
- ${HUB}/skilled-bot-status/references/terminal-screen.md: the row live among the contexts, a table of its keys with find and copy, moving on to the next question from inside the view, the second line of a working bot and the chat block. Take each key and its label from src/keys/live.rs and tests/golden/keys.txt
- ${CR}/README.md: the view, its keys, the current step in the list and the chat, and what can still slip through the cleaning (a secret nobody stored, one shorter than 8 characters, one printed in pieces)
- the README of each folder with new files: src/cli, src/components, src/keys, src/layout, src/screens, src/state, src/update, tests, tests/fixtures/payloads. Correct counts and lists the new files made wrong. In tests/fixtures/payloads/README.md the row of inbox.grant.json and the paragraph under CI check are wrong: payload-contract.vitest.ts reads inbox.grant.json and not inbox.json, check that first
- T038: run the two diff commands of the step "Keep the shipped design copy equal to the packet copies" in ${W}/.github/workflows/bots-runtime.yml, find out which side is right and report it. Do not copy: the frames are recorded again later
- the sentence about "all changes so far" must stand in section 1 of ${P8}/shared-contract.md and in the steps file section of ${W}/specs/system-skilled-bots/003-openbot-parity-build/contracts/records.md. Add it word for word from the tasks of phase 007 only where it is missing.
The approval card, the talk and the key letters changed tonight too (phase 008-design-perfection, drawings in its design/drawings.md). Where a document you edit describes them wrongly now, correct it when the code of that part is finished (the card, the footer, the list and the talk are, the wiring of letters and Ctrl keys is not) and list what must be read again after the wiring.
Do not tick tasks: list per task the Verify command and what it printed.`, { label: 'docs: live view guides', phase: 'Write', model: 'opus', effort: 'medium', schema: S }),
  () => agent(`You collect the evidence of the phases of packet ${P8}. ${RULES}
Your files are only spec documents under ${P8}: acceptance-criteria.md, implementation-summary.md and tasks.md of the phase folders 002 to 007, and scratch/baseline.md of 008-design-perfection.
YOUR JOB:
1. For phases 005, 006 and 007 fill implementation-summary.md: keep the headings of the template, remove its placeholders and say what the operator sees now, which files changed, how it was proven and what is not known. Put real values in the continuity fields.
2. Fill acceptance-criteria.md of the three phases. A row is Met only when you saw its evidence yourself: open the test it names, read that it proves the row, and find its result in a report or log of the builders (the reports are named in each phase's tasks.md and scratch folders). A row whose proof needs the last gate stays open with the words "waits for the last gate" and the command. Fill the checklist rows in tasks.md and their counts the same way.
3. Check phases 002, 003 and 004 the same way for rows that are still open and can be proven now.
4. In 008-design-perfection do T002: write the counts of the last whole run of both suites before the design work into scratch/baseline.md, found in the notes and logs, without a new run. The runtime suite was run whole at 01:41 tonight in four parts, logs in /private/tmp/claude-501/s/624818730837/scratchpad/gate795 (27 red older tests are being repaired by others): note it as the state during the work.
5. Do T001 and T003 of 008-design-perfection: run their Verify lines, correct section 6 of ${P8}/shared-contract.md first where a name differs from the code, then tick them with their evidence.
6. Run bash ${W}/.skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh <phase folder> --strict for each phase folder 002 to 008 and report the RESULT line of each. Repair what is wrong in the documents.
Leave the status of the phases and of the packet, Verified-At and the VERIFIED_AT marks to the lead. List at the end every task of phases 002 to 007 that is not ticked, with the reason.`, { label: 'docs: evidence of phases 002 to 007', phase: 'Write', model: 'opus', effort: 'medium', schema: S }),
])
return out