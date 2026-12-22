export const meta = {
  name: 'build-pi-and-vibe-steps',
  description: 'Close the step recorder (phase 003) and build the Pi and Vibe steps (phase 004) up to the paid runs',
  phases: [
    { title: 'Build', detail: 'refusal check and open points beside the Vibe and Pi readers' },
    { title: 'Review', detail: 'one separate reviewer' },
  ],
}
const W = '/Users/michelkerkmeester/worktrees/public/795-live-run-view'
const PK = `${W}/specs/system-skilled-bots/008-live-run-view`
const P3 = `${PK}/003-step-recorder-and-follow`
const P = `${PK}/004-pi-and-vibe-steps`
const R = `${W}/.skilled/skills/system-skilled-bots/runtime`
const SCR = '/private/tmp/claude-501/s/897512473058/scratchpad'
const RULES = `
You are one builder in a team. Work ONLY in the git worktree ${W} (branch worktrees/795-live-run-view). Use absolute paths, and start every shell command with cd to the folder it needs. The runtime is ${R}.
Read first, in this order: ${PK}/shared-contract.md, ${P}/plan.md, ${P}/spec.md, ${P}/tasks.md, and the plan and tasks of the phase before it in ${P3}. The prototype ${PK}/scratch/live-view/proto/steps.mjs has notes and samples beside it. The plan is approved and frozen: build what it says. Line numbers may have moved, so find places by their words. When the plan is wrong or impossible, do the smallest thing that keeps the requirement and report the deviation with the reason.
Before the first code write, read the TypeScript rules in ${W}/.skilled/skills/sk-code/sk-code-skilled/references/typescript/ (style-guide and quality-standards) and ${W}/.skilled/skills/sk-code/shared/references/universal/prevent-overengineering.md. Match the surrounding code.
Hard rules:
- No git commit, push, stash, checkout, restore, reset, branch or worktree command. git diff, git status and git show are fine. Other builders work in the same worktree at the same time: change only the files your job names. The folder runtime/bots-tui and phase folder 002 belong to another team, never touch them. When you need another unit's file, do not edit it, report it.
- Write the test first and see it fail for the expected reason. Never weaken a test to make it pass.
- Comments say why and never hold a spec path, packet, phase, task, requirement or decision id.
- No new package. No paid model run and no call of a real codex, claude, opencode, pi or vibe CLI. Tests use the stubs and temporary folders only.
- Never print, log or write a real secret. Test values are invented. Do not dump the environment and do not list processes with their arguments.
- Test command: npx --no-install vitest run --no-coverage <files>. Run independent test files in parallel, with at most 4 workers. The whole suite takes about 10 minutes and other teams share the computer, so run it only when your job says so, then as 4 shards at once with --shard=i/4 --maxWorkers=3.
- Put temporary files in ${SCR} only and remove them.
- When you finish a task, mark it [x] in the tasks.md your job names with one short result line in plain words. Others edit that file too, so read the line again right before you change it and change only your own lines. Do not edit spec.md, plan.md, acceptance-criteria.md or implementation-summary.md.
Your final text is data for the lead: be exact, name files and numbers, and never claim a check you did not run and read.`
const OUT = {
  type: 'object',
  properties: {
    done: { type: 'array', items: { type: 'string' }, description: 'task ids finished with their verify line observed' },
    notDone: { type: 'array', items: { type: 'string' }, description: 'task ids not finished and why' },
    deviations: { type: 'array', items: { type: 'string' } },
    checks: { type: 'array', items: { type: 'string' }, description: 'command and the result you read' },
    risks: { type: 'array', items: { type: 'string' } },
    notesForNext: { type: 'string' },
  },
  required: ['done', 'notDone', 'deviations', 'checks', 'risks', 'notesForNext'],
}
const REV = {
  type: 'object',
  properties: {
    findings: { type: 'array', items: { type: 'object', properties: {
      severity: { type: 'string', enum: ['P0', 'P1', 'P2'] }, file: { type: 'string' }, problem: { type: 'string' }, proof: { type: 'string' }, fixed: { type: 'boolean' }, how: { type: 'string' } },
      required: ['severity', 'file', 'problem', 'proof', 'fixed', 'how'] } },
    requirementsChecked: { type: 'array', items: { type: 'string' }, description: 'REQ id, met or not, and the evidence' },
    checks: { type: 'array', items: { type: 'string' } },
    open: { type: 'array', items: { type: 'string' } },
  },
  required: ['findings', 'requirementsChecked', 'checks', 'open'],
}
const S = { model: 'sonnet', effort: 'medium', schema: OUT }
const O = { model: 'opus', effort: 'medium', schema: OUT }
const V = { model: 'opus', effort: 'medium', schema: REV, phase: 'Review' }
const j = (x) => JSON.stringify(x)
const REVIEW = 'You did not write this code. Read the diff and the code around it, try to break it, and check that each new test would fail without its code. Fix every defect you can prove, test first and only inside the files of the unit you review. Report defects you did not fix. A finding needs a proof you ran.'

const before = j(args)

const close3 = agent(`${RULES}

YOUR JOB is to close phase 003. Its tasks.md is ${P3}/tasks.md. Reports of its builders and reviewers: ${before}
1. T060: let findSecretLiteral find the line forms that createSecretRedactor uses for a value of several lines. Files: lib/dispatch.ts (only findSecretLiteral), lib/secret-matcher.ts, tests/dispatch.vitest.ts. An armor line and a line of one repeated character stay allowed.
2. The open points that the reports above still list and that are not fixed. Known from before: plan.md section 5, T034 and T037 of phase 003 count 7 and 8 tests where the files hold more. The words "(N more characters)" stand in contracts/cli-json.md but not in plan.md. ${W}/.skilled/commands/bots/assets/bots-status-presentation.txt and the argument hint of ${W}/.skilled/commands/bots/status.md do not name --follow. ARCHITECTURE.md of the hub names two read refusals and there are three. Read each place first and change it only when it is still wrong. You may edit these documents. Before the first markdown or command edit read ${W}/.skilled/skills/sk-doc/ROUTER.md and load what it names.
3. Decide with a test whether a line under 16 characters of a stored value of several lines, printed alone, and grep output with a file and line prefix before a line of that value, still pass the recorder. REQ-002 says no string of any record holds a stored secret. A long line behind a prefix must be removed. A short line alone may stay when removing it would hit ordinary text, and then the limit must stand in the known limits of USER-GUIDE.md in one plain sentence.
Do not touch run-steps.ts, run-steps-recorder.ts, runner.ts or the stub executors: another builder works there. Finish with npm run typecheck and the test files you touched.`, { ...S, label: 'close phase 003', phase: 'Build' })

const readers = await agent(`${RULES}

YOUR JOB: phase 004, T001 to T013 of ${P}/tasks.md. Another builder changes findSecretLiteral in dispatch.ts, secret-matcher.ts and tests/dispatch.vitest.ts at the same time, so read dispatch.ts again right before each edit and leave that function alone. Reports of phase 003: ${before}
For T002 use the whole-suite numbers in those reports as the baseline when they come from the final state of phase 003, and say so. The stall rules of T013 are the riskiest part: a healthy Pi run whose session file is not found yet must never be ended. Read the installed Pi documents docs/session-format.md and the installed Vibe package source for the real shapes, read only. Stop before T014: the lead runs the paid runs.
Finish with npm run typecheck, then the whole suite as 4 shards at once, and give the numbers per shard with their sum.`, { ...O, label: 'Vibe and Pi readers', phase: 'Build' })
const closed = await close3

const review = await agent(`${RULES}

YOU ARE THE REVIEWER of the closing work on phase 003 and of T001 to T013 of phase 004. ${REVIEW} You may repair any file of phases 003 and 004 when the defect needs it.
Reports: ${j(closed)} ${j(readers)}
Attack it: a Pi session file that is a link, that sits under another project folder with the same end of its name, that is replaced while it is read, that is cut in the middle of a line, or that is resumed with old steps before the start offset. A Pi home folder that does not exist. A sandboxed Pi run. A Vibe stream whose last assistant message is discarded, whose text holds a question block, or that ends without an answer. A Vibe run with exit code 3 in the export. Live steps off for both runtimes: is the command line the one of today? previousContent must never reach a record. Does any secret of several lines still pass findSecretLiteral, and does ordinary text with a common line now get refused?
Check the requirements of ${P}/spec.md that T001 to T013 carry, and REQ-002 and REQ-015 of phase 003, one by one with evidence. Then run npm run typecheck, the whole suite as 4 shards at once, and node ${W}/.skilled/skills/sk-code/sk-code-quality/scripts/quality-gate.cjs --files <the changed code files> from ${W}. Report the exact numbers per shard and their sum.`, { ...V, label: 'review phase 003 closing and 004' })
return { closed, readers, review }
