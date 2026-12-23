export const meta = {
  name: 'b8-now',
  description: 'Build the parts of the finished design that wait for nothing: proposals, approval text, measured change, small fields, the card model, shown text and the footer rule, and write the goal of the phase',
  phases: [{ title: 'Build' }],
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
  "id": "R4",
  "model": "sonnet",
  "waits": [],
  "extra": "",
  "phase": "Build"
 },
 {
  "id": "R5",
  "model": "opus",
  "waits": [],
  "extra": "",
  "phase": "Build"
 },
 {
  "id": "R7",
  "model": "opus",
  "waits": [],
  "extra": "",
  "phase": "Build"
 },
 {
  "id": "R8",
  "model": "sonnet",
  "waits": [],
  "extra": "The work on lib/run-steps.ts it waits for is finished and reviewed.",
  "phase": "Build"
 },
 {
  "id": "A1",
  "model": "opus",
  "waits": [],
  "extra": "The module lines of your new file come with A0, which has not run. So write and test your file as a pure module: add no module line yourself and run its tests in a tiny crate of your own in your scratch folder that includes your file by path, with a target folder of its own. Do not touch another source file.",
  "phase": "Build"
 },
 {
  "id": "A2",
  "model": "sonnet",
  "waits": [],
  "extra": "The module lines of your new file come with A0, which has not run. So write and test your file as a pure module: add no module line yourself and run its tests in a tiny crate of your own in your scratch folder that includes your file by path, with a target folder of its own. Do not touch another source file.",
  "phase": "Build"
 },
 {
  "id": "A3",
  "model": "sonnet",
  "waits": [],
  "extra": "The module lines of your new file come with A0, which has not run. So write and test your file as a pure module: add no module line yourself and run its tests in a tiny crate of your own in your scratch folder that includes your file by path, with a target folder of its own. Do not touch another source file.",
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

const goal = () => agent(`You write the goal of the phase and one decision. ${BRIEF}${RULES}
1. ${P8}/goal.md is named by ${PK}/goal.md and does not exist. Read ${W}/.skilled/skills/sk-doc/ROUTER.md, then what it names for a goal of a child phase, the goal files of two sibling phases and ${P8}/spec.md. Write it by that template. Refresh the generated metadata of ${PK} and ${P8} with the tool the spec-kit names for it. Then run bash ${W}/.skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh on both folders with --strict and repair what it names.
2. Add three decisions of the lead to ${PK}/decision-record.md in the form the file uses, each taken under the standing order of the operator for this night to take the recommended option, open for the operator to change: (a) "don't ask again" for a command covers this exact command for this bot and not a whole kind, because a whole kind would allow a command nobody saw, and the contract keeps "covers: kind" for a wider choice. (b) The permission store and the live view get their reviews in the review rounds of phase 008 and not a round of their own before it, because phase 008 changes the same files. (c) A chat can answer a question that needs words: the typed reply goes out as a plain answer and never as an approval.`, o('8 goal', 'Build', 'opus', 'medium'))
phase('Build')
const both = await parallel([...ITEMS.map(i => () => run(i)), goal])
return both
