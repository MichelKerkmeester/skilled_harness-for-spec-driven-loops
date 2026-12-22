export const meta = {
  name: 'build-step-recorder',
  description: 'Build and review the step recorder and bots show --follow (phase 003)',
  phases: [
    { title: 'Build', detail: 'units A, C and D beside each other, then B' },
    { title: 'Review', detail: 'a separate reviewer per unit' },
  ],
}
const W = '/Users/michelkerkmeester/worktrees/public/795-live-run-view'
const PK = `${W}/specs/system-skilled-bots/008-live-run-view`
const P = `${PK}/003-step-recorder-and-follow`
const R = `${W}/.skilled/skills/system-skilled-bots/runtime`
const SCR = '/private/tmp/claude-501/s/415266061443/scratchpad'
const RULES = `
You are one builder in a team. Work ONLY in the git worktree ${W} (branch worktrees/795-live-run-view). Use absolute paths, and start every shell command with cd to the folder it needs. The runtime is ${R}.
Read first, in this order: ${PK}/shared-contract.md, ${P}/plan.md, ${P}/spec.md, ${P}/tasks.md, and the prototype ${PK}/scratch/live-view/proto/steps.mjs with the notes and samples beside it. The plan is approved and frozen: build what it says, with the exact names of "Interfaces between the units". Line numbers may have moved, so find places by their words. When the plan is wrong or impossible, do the smallest thing that keeps the requirement and report the deviation with the reason.
Before the first code write, read the TypeScript rules in ${W}/.skilled/skills/sk-code/sk-code-skilled/references/typescript/ (style-guide and quality-standards) and ${W}/.skilled/skills/sk-code/shared/references/universal/prevent-overengineering.md. Match the surrounding code.
Hard rules:
- No git commit, push, stash, checkout, restore, reset, branch or worktree command. git diff, git status and git show are fine. Other builders work in the same worktree at the same time: change only the files of your own unit (table "Units and their files" in plan.md). The folder runtime/bots-tui and phase folder 002 belong to another team, never touch them. When you need another unit's file, do not edit it, report it.
- Write the test first and see it fail for the expected reason. Never weaken a test to make it pass.
- Comments say why and never hold a spec path, packet, phase, task, requirement or decision id.
- No new package. No paid model run and no call of a real codex, claude, opencode, pi or vibe CLI. Tests use the stubs and temporary folders only.
- Never print, log or write a real secret. Test values are invented. Do not dump the environment and do not list processes with their arguments.
- Test command: npx --no-install vitest run --no-coverage <files>. Run independent test files in parallel, with at most 4 workers. The whole suite takes about 10 minutes and other teams share the computer, so run it only when your job says so, then as 4 shards at once with --shard=i/4 --maxWorkers=3.
- Put temporary files in ${SCR} only and remove them.
- When you finish a task, mark it [x] in ${P}/tasks.md with one short result line in plain words. Others edit that file too, so read the line again right before you change it and change only your own lines. Do not edit spec.md, plan.md, acceptance-criteria.md or implementation-summary.md.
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

const lineA = agent(`${RULES}

YOUR JOB: Unit A, T004 to T009: run-steps.ts, the readers, the cleaning and the cutting. createSecretRedactor already exists in lib/secret-matcher.ts with one repeated character lines and armor lines left out. Do not change that file. Work T001 is already done by the lead.`, { ...O, label: 'A: readers and cleaning', phase: 'Build' })
  .then((a) => agent(`${RULES}

YOU ARE THE REVIEWER of Unit A. ${REVIEW}
The builder reported: ${j(a)}
The one promise that matters most: no form of a known secret ever stands in a record. Attack it: a colour code, a zero-width character, a soft hyphen, a combining mark or a carriage return inside the value, the value split by the cut at the start and at the end of a body, the value in an id, a path, a plan item, a model name, a number field, a key of an object, a nested object the contract does not name, several-line values with line numbers, with a diff prefix of plus or minus, JSON-escaped twice, base64 wrapped, percent-encoded with small letters, a password in a stored address, a secret added late, a value of exactly 8 characters, a tooLong head and tail. Also check that a hostile event (deep nesting, a huge array, a __proto__ key, wrong types) never throws out of line(), that seq has no hole, that later records of one id carry only changed fields, that no tool stays running, that shares match the contract, and that the cleaning cost grows in line with the text for every expression used (try 1 MB of repeated near-matches).`, { ...V, label: 'review A' }).then((r) => ({ build: a, review: r })))

const buildC = agent(`${RULES}

YOUR JOB: Unit C, T010 to T026: the arguments per runtime, the final answer, the side effects and the live_steps switch. With the switch off or liveSteps absent every command line must be byte for byte the one of today.`, { ...O, label: 'C: arguments and answer', phase: 'Build' })

const lineD = agent(`${RULES}

YOUR JOB: Unit D, T027 to T040: the contracts first, then run-follow.ts, the command in .skilled/bin/bots.cjs, its tests and the documents. The exact output, exit codes and stderr lines stand in plan.md under "The follow command". Unit A is being written at the same time in lib/run-steps.ts. You only import types from it, so wait with the typecheck until the file is there.
Before the first markdown write read ${W}/.skilled/skills/sk-doc/ROUTER.md and load what it names for README and guide files. Write short, plain sentences. No em dash, no semicolon and no comma before "and" or "or" in a list. You are the only builder who edits USER-GUIDE.md and ARCHITECTURE.md now.`, { ...S, label: 'D: command and documents', phase: 'Build' })
  .then((d) => agent(`${RULES}

YOU ARE THE REVIEWER of Unit D. ${REVIEW}
The builder reported: ${j(d)}
Attack the follower and the command: a half line at the end that is completed later, a multi-byte character split over two reads, a file replaced while it is read, a file that shrinks, a link swapped in after the start, a fifo, a folder in place of the file, a broken line in the middle, a run that ends without an end record, a runner that dies and a recycled process id, a slow or closed stdout pipe with EPIPE, SIGINT and SIGTERM, --after past the end, --run with path characters such as ../, a bot name with path characters, the child refusal through every spelling of the options, control characters in readable output, --json together with --follow. Compare each exit code and each first stderr line with the table in plan.md word for word. Read every changed document and contract line against the code. Check that bots show without --follow behaves as before.`, { ...V, label: 'review D' }).then((r) => ({ build: d, review: r })))

const [a, c] = await Promise.all([lineA, buildC])
const reviewC = agent(`${RULES}

YOU ARE THE REVIEWER of Unit C. ${REVIEW} Unit B is being built at the same time in runner.ts, run-steps-recorder.ts, run-record.ts and request-drain.ts. Do not touch those and do not rename anything Unit C exports.
The builder reported: ${j(c)}
Attack it: is the command line really unchanged with the switch off, for all five runtimes, in the sandbox, on a resumed session, with a seatbelt wrap and with an existing --settings? Can a Codex answer be lost or an old answer file of an earlier attempt be read as the answer of this run? What if the answer file is a link, huge, or empty? Does the login probe keep its old reading? Is every run token handed out before the child starts, on every path? Does skipWarnings ever hide a real repeated failure? Does the tool result scan miss a hostile result because of a different item shape?`, { ...V, label: 'review C' })

const b = await agent(`${RULES}

Units A and C are built and A is reviewed. Reports: ${j(a)} ${j(c)}
A reviewer checks Unit C beside you and may still change small things in dispatch.ts, sandbox.ts, gateway.ts, stuck-judge.ts, tool-result-scan.ts, definition.ts and repo-config.ts without renaming exports.

YOUR JOB: Unit B, T041 to T050 and T059: the recorder with its worker, the runner wiring, endSteps in writeTerminal, the unreadable answer and the JSON-escaped scan forms. This is the hardest unit. A recorder must never change how a run ends. Read all of "Rules a builder must know" in plan.md before you write.
At the end run npm run typecheck, then the whole suite as 4 shards at once. A failure that belongs to Unit C or D while it is still being edited is reported, not repaired.`, { ...O, label: 'B: recorder and runner', phase: 'Build' })
const rc = await reviewC
const d = await lineD

const rb = await agent(`${RULES}

YOU ARE THE REVIEWER of Unit B and of the whole phase put together. ${REVIEW} All units are finished now, so you may repair any file of this phase when the defect needs it.
Reports: B ${j(b)}. Review of C ${j(rc)}. D ${j(d)}.
Attack the wiring: every path that closes a run (normal, parked, refused before the folder exists, refused after, thrown, signalled, lease lost, cost cap, output cap, stall, later close of a killed run, a retry of the same request, a resumed run) must give exactly one end record or no file at all. Kill the worker in the middle, fill the disk path with an unwritable folder, replace events.jsonl by a link, let the end-of-run scan rename the file, let the worker still write after stop, let two runs share a folder, let the runner get SIGTERM while the worker cleans slow text. Check that the worker cannot keep the process alive, that no listener or port leaks over many runs, that tokens reach addSecret before output, that no step text reaches a delivery, a notice, a next prompt or the memory, and that a run with live_steps false is the run of today. Check REQ-001 to REQ-012 and REQ-014 one by one with evidence.
Then run T051 to T054: typecheck, the whole suite as 4 shards at once, the scope check and the comment check, plus node ${W}/.skilled/skills/sk-code/sk-code-quality/scripts/quality-gate.cjs --files <the changed code files> from ${W}. Report the exact numbers per shard and their sum.`, { ...V, label: 'review B and the whole phase' })
return { a, c, rc, d, b, rb }
