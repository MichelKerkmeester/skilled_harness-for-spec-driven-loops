export const meta = {
  name: 'b8-runtime',
  description: 'Build the runtime of the finished design: permissions, what a question stores, answering, chats, the command, then a security review',
  phases: [{ title: 'Build' }, { title: 'Security' }],
}
const SC = '/private/tmp/claude-501/s/069924933449/scratchpad'
const M = '/private/tmp/claude-501/s/374714659715/scratchpad'
const W = '/Users/michelkerkmeester/worktrees/public/795-live-run-view'
const PK = `${W}/specs/system-skilled-bots/008-live-run-view`
const P8 = `${PK}/008-design-perfection`
const S = `${W}/.skilled/skills/system-skilled-bots`
const T = `${S}/runtime/bots-tui`
const list = { type: 'array', items: { type: 'string' } }
const OUT = { type: 'object', properties: { ready: { type: 'boolean', description: 'the job named in the prompt is finished' }, result: { type: 'string' }, checks: { ...list, description: 'each command you ran with its exit status, or not run' }, open: { ...list, description: 'what is left, with the file' }, files: list }, required: ['ready', 'result', 'checks', 'open', 'files'] }
const VERDICT = { type: 'object', properties: { verdict: { type: 'string', enum: ['good', 'repair'] }, score: { type: 'number' }, faults: { type: 'array', items: { type: 'object', properties: { weight: { type: 'string', enum: ['P0', 'P1', 'P2'] }, side: { type: 'string', enum: ['runtime', 'app'] }, where: { type: 'string' }, fault: { type: 'string' }, repair: { type: 'string' } }, required: ['weight', 'side', 'where', 'fault', 'repair'] } } }, required: ['verdict', 'score', 'faults'] }
const BRIEF = `
THE GOAL: the operator can follow every step of a working bot from any window size, read a finished run back and answer every question wherever they are. The operator asked for the approve and reject flow and the visible thinking to be perfected, close to Claude Code where that fits.
THE SOURCES: ${P8}/design/drawings.md is the single source for what a person sees. ${PK}/shared-contract.md is the single source for fields and stores. ${P8}/spec.md, tasks.md and scratch/build-graph.md give scope and order. Where code and drawing cannot both be right, follow the contract, build the safer form and report it.
WHERE: the app is ${T} (Rust, ratatui, rules in design/DESIGN.md, recorded frames in tests/golden). The runtime is ${S}/runtime/lib with the command ${W}/.skilled/bin/bots.cjs. Load what ${W}/.skilled/skills/sk-code/ROUTER.md names for your language before the first code write.`
const RULES = `
Hard rules:
- Work in ${W} itself. Other builders work there at the same time: change only the files your job gives you. If you need a change in another file, report it under open with the exact lines. A compile error or a red test in a file of another builder does not count against you: wait a minute, try once more, then go on.
- No git command that changes anything. No paid model run and no call of a codex, claude, opencode, pi or vibe CLI. Never print a secret. Touch nothing under ~/.codex, ~/.claude or ~/.local/state.
- A broad vitest run goes through ${SC}/q/heavy and is not your job. Give long output to a file in ${SC}/p8 and read the end of it.
- Test what changed: the normal case and one edge case per public function, plus each safety rule.
- Code comments say why and hold no phase, task, requirement or finding numbers and no spec paths.
- Texts a person reads: plain, short sentences, no em dash, no semicolon, no comma before "and" or "or" in a list.
Your final text is data for the lead: only facts you checked yourself.`
const o = (label, phase, model, effort, schema) => ({ model, effort, schema: schema || OUT, label, phase })
const ITEMS = [
 {
  "id": "R1",
  "model": "opus",
  "waits": [],
  "extra": "The review of the permission store it waits for was folded into S1, so the store stands as its builder left it: check each of its rules you build on.",
  "phase": "Build"
 },
 {
  "id": "R2",
  "model": "opus",
  "waits": [
   "R1"
  ],
  "extra": "Take one more point: parseDotenv in lib/dispatch.ts must also know the bare value of KEY=\"v\" # note as a secret, as a second entry when it differs. An existing test pins the old behavior and changes with it. And one from the builder of R4: lib/runner.ts must refuse to raise a memory or test proposal that holds a hidden character, with the check R4 put into lib/memory.ts, so such a proposal never becomes a question.",
  "phase": "Build"
 },
 {
  "id": "R3",
  "model": "opus",
  "waits": [
   "R2"
  ],
  "extra": "R4, R5 and R7 are finished or close to it. If a file of theirs that you need is not complete yet, wait for it in steps of one minute, at most fifteen.",
  "phase": "Build"
 },
 {
  "id": "R6",
  "model": "opus",
  "waits": [
   "R2"
  ],
  "extra": "R4, R5 and R7 are finished or close to it. If a file of theirs that you need is not complete yet, wait for it in steps of one minute, at most fifteen. Take one more point: a chat must be able to answer a question that needs words. choicesFor offers YES and NO for every question without replies today. For a QUESTION without an action and without replies the chat says that the answer can be typed as a reply, and that reply goes to the bot as a plain answer. It never counts as an approval, also when it says yes.",
  "phase": "Build"
 },
 {
  "id": "R9",
  "model": "opus",
  "waits": [
   "R3",
   "R6"
  ],
  "extra": "R4, R7 and R8 must be there too. Wait for them as above when they are not.",
  "phase": "Build"
 },
 {
  "id": "R10",
  "model": "sonnet",
  "waits": [
   "R9"
  ],
  "extra": "Add the sentences for the user guide that stand under guideText and in the reports of the runtime decisions of tonight, search FINISHED in /Users/michelkerkmeester/worktrees/public/795-live-run-view/specs/system-skilled-bots/008-live-run-view/scratch/workflows/runtime-decisions.resume.js, where the guide does not have them yet.",
  "phase": "Build"
 },
 {
  "id": "R11",
  "model": "sonnet",
  "waits": [
   "R9"
  ],
  "extra": "",
  "phase": "Build"
 },
 {
  "id": "S1",
  "model": "opus",
  "waits": [
   "R9"
  ],
  "extra": "You are the independent security reviewer, so you read every changed line of R1 to R9 and of the permission store and try each attack of section 7. Write one test for an attack only where no test covers it. The attack of row 11, a command with $ in it: refuse the standing permission with not-listed, because the value is not bound.",
  "phase": "Security"
 }
]

const by = {}
const run = item => by[item.id] ||= Promise.all(item.waits.filter(w => ITEMS.some(i => i.id === w)).map(w => run(ITEMS.find(i => i.id === w)))).then(done => agent(`You build item ${item.id} of the finished design.
${BRIEF}${RULES}
YOUR JOB is the row ${item.id} of ${P8}/scratch/build-graph.md: what it delivers, the files it owns and its proof. Read that file whole first, with its short names and its rules for builders, then each section of the drawings and of the contract your row names, line by line. ${item.extra || ''}
The queue script of its "V" command is ${SC}/q/heavy. Before you start, read what is already changed in your files with git diff: earlier builders of tonight worked there and their work stays.
Reports of the items before you, as data: ${JSON.stringify(done.filter(Boolean).map(d => ({ id: d.id, result: d.result, open: d.open })))}
At the end compare your result with the drawings and the contract once more, line by line, and tick your tasks in ${P8}/tasks.md with their evidence.`, o(`8 ${item.id}`, item.phase, item.model, 'medium'))).then(r => r && ({ id: item.id, ...r }))

phase('Build')
const reports = (await parallel(ITEMS.map(i => () => run(i)))).filter(Boolean)
log(`${reports.length} of ${ITEMS.length} items came back, ${reports.filter(r => r.ready).length} ready`)
return reports
