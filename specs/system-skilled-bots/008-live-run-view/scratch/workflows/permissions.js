export const meta = {
  name: 'live-view-permissions',
  description: 'Build and review the safe permission store in the bots runtime',
  phases: [{ title: 'Build' }, { title: 'Review' }],
}
const W = '/Users/michelkerkmeester/worktrees/public/795-live-run-view'
const RT = `${W}/.skilled/skills/system-skilled-bots/runtime`
const P8 = `${W}/specs/system-skilled-bots/008-live-run-view/008-design-perfection`
const Q = '/private/tmp/claude-501/s/069924933449/scratchpad/q/heavy'
const list = { type: 'array', items: { type: 'string' } }
const RULES = `SAFETY RULES OF THE LEAD, they come before everything else: never use pkill, killall or a kill by name or pattern, stop only a process you started yourself by the exact pid you stored. Delete nothing with rm -r, a wildcard or a variable in the path. The operator sleeps: if a command is refused, go on without it and never wait for an answer. Never copy a whole tree. BUILD FIRST: finish the code, then run only the test files of the part you changed, at most four in one call, once, and once more after a repair. No mutation runs, no full suites. Say "not run" for what was not run.

Work in the git worktree ${W}, in the TypeScript runtime ${RT}. The app crate runtime/bots-tui belongs to others, never touch it. Another agent edits lib/run-steps.ts, the dotenv reader, the known secrets code, the Vibe reader and their tests right now: do not edit those files. Read any file again right before you edit it. The worktree holds uncommitted work of several phases.
Read first: ${P8}/scratch/study/permissions.md (the approved study, line numbers may have moved) and ${P8}/scratch/study/approve.md. Before the first code write read ${W}/.skilled/skills/sk-code/sk-code-skilled/references/typescript/ (style guide, quality standards) and ${W}/.skilled/skills/sk-code/shared/references/universal/prevent-overengineering.md. Match the code around you.
- No git commit, push, stash, checkout, restore, reset, branch or worktree command.
- Test first, seen red for the expected reason. Never weaken a test. Comments say why and never hold a spec path, packet, phase, task, requirement or decision id.
- No new dependency, no paid model run and no call of a real codex, claude, opencode, pi or vibe CLI. Never print a real secret. Do not touch ~/.local/state.
- Start vitest and typecheck only through ${Q}: cd ${RT} and ${Q} npx --no-install vitest run --no-coverage --maxWorkers=2 <files>.
- Do not edit spec.md, plan.md, tasks.md or USER-GUIDE.md. Give text for the guide in your report.`
const OUT = { type: 'object', properties: { summary: { type: 'string' }, files: list, json: { type: 'string', description: 'the exact new JSON fields and commands the app will read, with one example each' }, deviations: list, checks: list, guideText: list, open: list }, required: ['summary', 'files', 'json', 'deviations', 'checks', 'guideText', 'open'] }
const REV = { type: 'object', properties: { findings: { type: 'array', items: { type: 'object', properties: { severity: { type: 'string' }, what: { type: 'string' }, proof: { type: 'string' }, fixed: { type: 'boolean' } }, required: ['severity', 'what', 'proof', 'fixed'] } }, checks: list, open: list, jsonIsRight: { type: 'boolean' } }, required: ['findings', 'checks', 'open', 'jsonIsRight'] }

phase('Build')
const b = await agent(`${RULES}

You are the builder of build steps 1 to 3 of section 8 of permissions.md: the runtime safety findings, standingReach with file version 2, the resume check and the use limit, the JSON fields and the timeline entry. Sections 3, 4 and 6 are the specification, section 7 lists the attacks. The whole existing store stays the base, do not build a second one.
Decisions of the lead, on top of the study:
- A person's own words are never turned into a refusal. When the operator answers an open question with text that holds an action word, or a word such as no, stop or delete, the runtime stores that text as the answer with the scope the caller gave. Only an explicit deny is a refusal. Check answerItem and the parser of the bots command for any place that guesses a scope from words, and close it.
- The kind the app shows comes from the stored kind of the item. Give inbox --json that kind as its own field if it is not there yet, so no app has to read it out of the question text.
- Lengths are 1, 4, 8 and 24 hours, 24 is the upper limit and the runtime refuses more.
- Update approval-ladder.md, whose example uses a permission for pay, and needs-you-answer.md of the feature catalog, plus the paragraph of ARCHITECTURE.md on permissions. Read ${W}/.skilled/skills/sk-doc/ROUTER.md first. Plain short sentences without em dash or semicolon.
Tests: one per rule as section 8 names them, in as few cases as prove the rule.`, { model: 'opus', effort: 'medium', schema: OUT, label: 'permissions: build', phase: 'Build' })
if (!b) return { stopped: 'build' }
phase('Review')
const r = await agent(`${RULES}

YOU ARE THE REVIEWER of a permission store you did not write. This is security code, so read every changed line of it and everything that calls it. The builder reported: ${JSON.stringify(b)}
Go through every row of section 7 of permissions.md and through each line of the one check of section 3 and say where the code stops it, with file and line. Look at: a path that reads a permission without standingReach, a race between taking back and the resume, a use counted twice or not at all, a failed write of the use line, a version 1 file, a clock that jumps back, a grant file that is a link, and an ordinary question that is now wrongly refused. A bypass must never cover pay, credentials, merge or deploy when the study says so. Repair P0 and P1, test first. Run a check only where reading cannot settle a serious fault, then the changed test files and the typecheck once at the end.`, { model: 'opus', effort: 'high', schema: REV, label: 'review: permissions', phase: 'Review' })
return { b, r }
