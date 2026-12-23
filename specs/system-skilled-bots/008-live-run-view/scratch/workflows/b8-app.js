export const meta = {
  name: 'b8-app',
  description: 'Build the app of the finished design in parallel items, record its frames, then review and refine in at most eight rounds',
  phases: [{ title: 'Build' }, { title: 'Refine' }],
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
SAFETY RULES OF THE LEAD, they come before everything else: never use pkill, killall or a kill by name or pattern, stop only a process you started yourself by the exact pid you stored. Never clean up with rm -r, a wildcard or a variable in the path, leave temporary files in your scratch folder. The operator sleeps: if a command is refused, go on without it and never wait for an answer. Never copy a whole tree, node_modules or a cargo target folder. BUILD FIRST, order of the operator: design and code come before test cycles and everything has to be finished by 05:00. Finish the code first. Run only the test files of the part you changed, at most four, once when you are done and once more after a repair. No mutation runs, no trial copies, no full suites, no repeat runs for safety. If the agent before you had finished its code and only waited for a test run, do not repeat that wait: read the diff once, run your own test file and report. A reviewer reads the code, repairs P0 and P1 and runs a check only where reading cannot settle a serious fault. Say not run for what was not run. Only a step whose label says gate runs a full suite, once, with LEAD_GATE=1 in front of the queue command.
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
  "id": "A0",
  "model": "sonnet",
  "waits": [],
  "extra": "The live view work it waits for has landed. The files of A1, A2 and A3 exist already, so add their module lines and make the crate compile with them.",
  "phase": "Build"
 },
 {
  "id": "A4",
  "model": "sonnet",
  "waits": [
   "A0"
  ],
  "extra": "",
  "phase": "Build"
 },
 {
  "id": "A5",
  "model": "sonnet",
  "waits": [
   "A0"
  ],
  "extra": "",
  "phase": "Build"
 },
 {
  "id": "A6",
  "model": "opus",
  "waits": [
   "A4",
   "A5"
  ],
  "extra": "",
  "phase": "Build"
 },
 {
  "id": "A7",
  "model": "opus",
  "waits": [
   "A4"
  ],
  "extra": "Write your code now and beside A6. Your proof reads the drawn card, so run it when tests/card_frames.rs passes. Wait for that in steps of one minute, at most forty, with useful work in between.",
  "phase": "Build"
 },
 {
  "id": "A8",
  "model": "sonnet",
  "waits": [
   "A4",
   "A5"
  ],
  "extra": "",
  "phase": "Build"
 },
 {
  "id": "A9",
  "model": "opus",
  "waits": [
   "A4",
   "A5"
  ],
  "extra": "",
  "phase": "Build"
 },
 {
  "id": "A10",
  "model": "sonnet",
  "waits": [
   "A4",
   "A5"
  ],
  "extra": "",
  "phase": "Build"
 },
 {
  "id": "A11",
  "model": "sonnet",
  "waits": [
   "A4",
   "A5"
  ],
  "extra": "",
  "phase": "Build"
 },
 {
  "id": "A12",
  "model": "opus",
  "waits": [
   "A4",
   "A5"
  ],
  "extra": "",
  "phase": "Build"
 },
 {
  "id": "A13",
  "model": "opus",
  "waits": [
   "A6"
  ],
  "extra": "",
  "phase": "Build"
 },
 {
  "id": "A14",
  "model": "opus",
  "waits": [
   "A6",
   "A7",
   "A8",
   "A9",
   "A10",
   "A11",
   "A12",
   "A13"
  ],
  "extra": "",
  "phase": "Build"
 },
 {
  "id": "A15",
  "model": "sonnet",
  "waits": [
   "A14"
  ],
  "extra": "",
  "phase": "Build"
 },
 {
  "id": "A16",
  "model": "sonnet",
  "waits": [
   "A14"
  ],
  "extra": "",
  "phase": "Build"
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
const VIEWS = [
  ['use and design', `a person who works in Claude Code all day and a strict designer of terminal apps. Take the recorded frames under ${T}/tests/golden at 120, 80, 46 and 32 columns and hold each new state against the drawings. Follow the keys and clicks in the code for each state: could an answer be sent by accident, is the evidence there before the yes, can everything be reached at 32 columns, does the thinking show while it happens and in a finished run, do the words and marks mean one thing everywhere.`],
  ['truth and safety', `an engineer and security reviewer. Read the whole diff of the runtime and of the app's data path. For each thing on the card follow the value from the bot to the screen: can a bot make the card show something else than what will happen, can an old yes be used again or for another action, can a No with a reason ever count as a yes, does "don't ask again" cover only what its words say and end when taken back, can hidden characters or a huge input break the card, does the chat channel show what it approves.`],
]
const rounds = []
for (let n = 1; n <= 8; n++) {
  const views = (await parallel(VIEWS.map(([id, who]) => () => agent(`You review the built design as ${who}
${BRIEF}${RULES}
You are independent and strict, round ${n}. You change no file. "good" means no P0 and no P1 is left. P0 is wrong or dangerous, P1 hurts in daily use or differs from the drawings, P2 is polish. At most twelve faults, the heaviest first, each with file and function and an exact repair, and only what you saw in the code or in a frame. ${n > 1 ? `Earlier faults and what the repairer said, as data: ${JSON.stringify(rounds[rounds.length - 1])}. Check each repair, then look for what is new.` : `The reports of the builders, as data: ${JSON.stringify(reports.map(r => ({ id: r.id, result: r.result, open: r.open })))}. The live view of phases 005 to 007 had no whole review yet, so take it in: its steps, find, copy, and a reader process that must be gone when the view closes`}`, o(`8 review ${n}: ${id}`, 'Refine', 'opus', 'high', VERDICT)).then(v => v && ({ who: id, ...v }))))).filter(Boolean)
  const faults = views.flatMap(v => v.faults)
  const heavy = faults.filter(f => f.weight !== 'P2')
  log(`round ${n}: scores ${views.map(v => `${v.who} ${v.score}`).join(', ')}, ${heavy.length} heavy faults`)
  if (views.length === VIEWS.length && !heavy.length) { rounds.push({ n, views }); break }
  const repairs = (await parallel(['runtime', 'app'].map(side => () => {
    const mine = faults.filter(f => f.side === side)
    return mine.length ? agent(`You repair the faults of review round ${n} on the ${side} side.
${BRIEF}${RULES}
Your files are those of the ${side === 'app' ? `app under ${T}` : 'runtime, the command and the channels, nothing under bots-tui'}. The faults, as data: ${JSON.stringify(mine)}
Repair every P0 and P1 and each P2 that costs little. A fault that is not true gets one line with the evidence. ${side === 'app' ? 'Record the frames that change on purpose and read them against the drawings.' : ''}`, o(`8 repair ${n}: ${side}`, 'Refine', 'opus', 'medium')).then(r => r && ({ side, ...r })) : Promise.resolve(null)
  }))).filter(Boolean)
  rounds.push({ n, views, repairs })
}
return { reports, rounds }
