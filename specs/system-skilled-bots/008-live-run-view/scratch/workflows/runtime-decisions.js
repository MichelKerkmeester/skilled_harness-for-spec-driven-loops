export const meta = {
  name: 'runtime-decisions',
  description: 'Close the open decisions of the runtime part of packet 008 and review the wiring',
  phases: [{ title: 'Build', detail: 'five decisions, tests first' }, { title: 'Review', detail: 'the wiring and the decisions' }],
}
const SC = '/private/tmp/claude-501/s/069924933449/scratchpad'
const W = '/Users/michelkerkmeester/worktrees/public/795-live-run-view'
const PK = `${W}/specs/system-skilled-bots/008-live-run-view`
const RT = `${W}/.skilled/skills/system-skilled-bots/runtime`
const J = '/Users/michelkerkmeester/.claude/projects/-Users-michelkerkmeester-MEGA-Development-Skilled/e2f51805-960d-48de-b64e-2586de77427a/subagents/workflows/wf_0b54ce29-24b/journal.jsonl'
const list = { type: 'array', items: { type: 'string' } }
const OUT = { type: 'object', properties: { done: list, notDone: list, deviations: list, files: list, checks: list, risks: list, sentencesForUserGuide: list }, required: ['done', 'notDone', 'deviations', 'files', 'checks', 'risks', 'sentencesForUserGuide'] }
const REV = { type: 'object', properties: {
  findings: { type: 'array', items: { type: 'object', properties: { severity: { type: 'string', enum: ['P0', 'P1', 'P2'] }, file: { type: 'string' }, problem: { type: 'string' }, proof: { type: 'string' }, fixed: { type: 'boolean' }, how: { type: 'string' } }, required: ['severity', 'file', 'problem', 'proof', 'fixed', 'how'] } },
  requirementsChecked: list, checks: list, open: list }, required: ['findings', 'requirementsChecked', 'checks', 'open'] }
const RULES = `
You work in the git worktree ${W}, in the TypeScript runtime ${RT}. Other builders work in the app crate runtime/bots-tui, which you never touch. It holds uncommitted work of several phases, so git diff shows more than your part.
Read first: ${PK}/shared-contract.md, and spec.md and plan.md of ${PK}/003-step-recorder-and-follow, 004-pi-and-vibe-steps and 007-step-search-and-depth as far as your job needs them. Reports of the agents before you stand in ${J}, one JSON object per line: "started" gives agentId and label, "result" gives agentId and result. The most useful label is "land + wire runtime units".
Before the first code write read ${W}/.skilled/skills/sk-code/sk-code-skilled/references/typescript/ (style-guide and quality-standards) and ${W}/.skilled/skills/sk-code/shared/references/universal/prevent-overengineering.md. Match the surrounding code.
Hard rules:
- Absolute paths, and start every shell command with cd to the folder it needs. No git commit, push, stash, checkout, restore, reset, branch or worktree command.
- Test first, seen red for the expected reason. Never weaken a test. Comments say why and never hold a spec path, packet, phase, task, requirement or decision id.
- No new dependency, no paid model run, no call of a real codex, claude, opencode, pi or vibe CLI. Never print, log or write a real secret, do not dump the environment and do not list processes with their arguments. A test secret is put together from parts, because the quality gate blocks whole literals.
- Start every vitest, npm test and typecheck command through the shared queue ${SC}/q/heavy <command ...>, for single files: npx --no-install vitest run --no-coverage --maxWorkers=2 <files>. Start what could take longer than nine minutes in the background with its output in a file under ${SC}/f008 (make the folder, give your files a name of your own because others share the place). Copy no folder. A test that fails only by its time limit is run once more alone.
- Do not edit spec.md, plan.md, acceptance-criteria.md, implementation-summary.md or USER-GUIDE.md.
Your final text is data for the lead: be exact and short, name files and numbers, and never claim a check you did not run and read.`

phase('Build')
const b = await agent(`You are the builder who closes five decisions of the lead in the runtime. The notes of the test queue named them before, and the builder before you rightly left them out, because they were not in its task. They are your task now.${RULES}

1. The recorder never writes half of a surrogate pair into events.jsonl. Replace /\\p{Surrogate}/gu with U+FFFD in its text cleaning (lib/run-steps.ts). A strict JSON reader such as the app's refuses the whole line otherwise.
2. Several-line keys from dotenv files are protected like other several-line secrets. The dotenv reader takes a quoted value up to its closing quote, also over real line breaks. collectKnownSecrets adds the decoded value, with written \\n turned into line breaks, beside the written one and never replaces it. Find every caller first, because the change decides which values are known everywhere. Tests: a key with written \\n and a key with real line breaks, each found line by line by the recorder, by the output cleaner and by findSecretLiteral. An ordinary dotenv file, one with an unclosed quote, one with a quote inside a comment and one of 1 MB read as today.
3. In lib/run-steps.ts widen LINE_START to a file prefix as grep prints it (path:number:, path: and path-number-) and to a quote mark ("> "), so a stored value whose lines are all short is removed there too. One test each, and one that ordinary text with such prefixes stays as it is.
4. The Vibe reader: an entry whose outcome type is 'discarded' gives no step, because the reader of the final answer skips it too. A subagent or skill call takes detail.display.summary as its title when that is set. One test each.
5. The sentence about \`patch\` and "# all changes so far" is missing in ${W}/specs/system-skilled-bots/003-openbot-parity-build/contracts/records.md section 20. Take it from ${PK}/shared-contract.md section 1. Read ${W}/.skilled/skills/sk-doc/ROUTER.md before you edit markdown.
Leave alone: the refusal of ordinary decoration lines, and hard links in a bot's tree.
Put the plain sentences that belong into the known limits of USER-GUIDE.md under sentencesForUserGuide: a value of short lines printed alone, a file that holds only a part of such a value, and what the stdout.log of Vibe now holds.
Finish with typecheck and the whole suite as 4 shards (--shard=i/4 --maxWorkers=2, two at a time) and compare with 3672 passed, 0 failed, 10 skipped.`, { model: 'opus', effort: 'medium', schema: OUT, label: 'runtime: five decisions', phase: 'Build' })

phase('Review')
const r = await agent(`YOU ARE THE REVIEWER of two things you did not write: the wiring of the runtime units in the main worktree (result of "land + wire runtime units" in the journal), and five later decisions. Fix every defect you can prove, test first. A finding needs a proof you ran.${RULES}

The builder of the five decisions reported: ${JSON.stringify(b)}

Attack the wiring: a Vibe run without an answer, with exit code 3 in its export, with a discarded last answer. A Pi run whose session file appears late, never, shrinks, is replaced, is a link, or stands there from an earlier run. The three stall rules: a healthy run must never be ended, also when the clock jumps. A run with live steps off must have the command line and the files of a run at the base commit. The file changes of a step: no secret with short lines, no patch without an own worktree, no delay of the run beyond the stated limits, a tree that is removed while the worker reads it. Two runs of one bot after each other. A stop in the middle of a diff.
Attack the decisions: which values are known now that were not before, and does an ordinary run, prompt or message get refused or blanked because of it? A dotenv file with a value of 3 characters, an empty quoted value, a value that is a common word on its own line, CRLF, export in front, single quotes. How long does reading 200 dotenv values take?
Check REQ-001 to REQ-012 of phase 004, REQ-001 to REQ-003 of phase 007 and REQ-002 of phase 003 one by one with evidence, apart from the parts that need a paid run. Break the main tests by changing the code and put it back exactly.
Finish with typecheck, the whole suite as 4 shards and node ${W}/.skilled/skills/sk-code/sk-code-quality/scripts/quality-gate.cjs --files <the changed code files> from ${W}.`, { model: 'opus', effort: 'medium', schema: REV, label: 'review: runtime wiring + decisions', phase: 'Review' })
return { b, r }