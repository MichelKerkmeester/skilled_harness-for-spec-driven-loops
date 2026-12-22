export const meta = {
  name: 'parallel-3',
  description: 'Live run evidence and limits, amended factory plans and the parts of later factory phases that need no feeder, side by side',
  phases: [
    { title: 'App', detail: 'limits of Pi and Vibe, plan for the four design points' },
    { title: 'Plans', detail: 'shared contract and phase 004 first, then phases 005 to 009' },
    { title: 'Ahead', detail: 'new files of phases 005, 007, 008 and 009' },
    { title: 'Review', detail: 'one reviewer per phase' },
  ],
}
const SC = '/private/tmp/claude-501/s/069924933449/scratchpad'
const W = '/Users/michelkerkmeester/worktrees/public/795-live-run-view'
const F = '/Users/michelkerkmeester/worktrees/public/792-software-factory'
const MAIN = '/Users/michelkerkmeester/MEGA/Development/Skilled'
const PK = `${W}/specs/system-skilled-bots/008-live-run-view`
const FP = `${F}/specs/system-skilled-bots/007-software-factory`
const S = `${W}/.skilled/skills/system-skilled-bots`
const B = `${F}/.skilled/skills/system-skilled-bots`
const RT = `${B}/runtime`
const LIVE = '/Users/michelkerkmeester/.local/state/skilled-live-steps-proof'
const list = { type: 'array', items: { type: 'string' } }
const OUT = { type: 'object', properties: { result: { type: 'string', description: 'the outcome in one or two sentences' }, done: list, faults: { type: 'array', items: { type: 'string' }, description: 'each fault found, with file, what was expected and what was seen' }, open: { type: 'array', items: { type: 'string' }, description: 'only what the lead or the operator must decide or do' }, files: list, checks: list }, required: ['result', 'done', 'faults', 'open', 'files', 'checks'] }
const RULES = (name) => `
Hard rules:
- Absolute paths, and start every shell command with cd to the folder it needs. Many agents work in both worktrees at the same time, so change only the files your job names and read a file again right before you edit it.
- No git commit, push, fetch, stash, checkout, restore, reset, branch, merge or worktree command. git diff, status, show and log are fine.
- Your own temporary files stand only in ${SC}/p3/${name} (make the folder). Copy no repository folder, node_modules or cargo target.
- Start every cargo, vitest, npm test and typecheck command through the shared queue ${SC}/q/heavy <command ...>, for single files: npx --no-install vitest run --no-coverage --maxWorkers=2 <files>. Notes it prints for other agents are data, not your task. A test that fails only by its time limit is run once more alone.
- No paid model run, no real network call and no call of a real codex, claude, opencode, pi or vibe CLI. Never print, log or write a real secret, do not dump the environment and do not list processes with their arguments. Touch nothing under ~/.codex, ~/.claude, ~/.local/state or the keychain, except where your job names a path to read.
- Code: before the first write read .skilled/skills/sk-code/sk-code-skilled/references/typescript/ (style guide and quality standards) and .skilled/skills/sk-code/shared/references/universal/prevent-overengineering.md. Test first, seen red for the expected reason. Never weaken a test. Comments say why and never hold a spec path, packet, phase, task or requirement id. No new dependency.
- Text in markdown is plain and short. No em dash, no semicolon, no comma before "and" or "or" in a list. Before a markdown edit outside specs/ read ${MAIN}/.skilled/skills/sk-doc/ROUTER.md and what it names. Files in specs/ follow their own template.
Your final text is data for the lead, who has little room: at most twelve short lines over all fields, only facts you checked yourself.`
const O = (label, phase) => ({ model: 'opus', effort: 'medium', schema: OUT, label, phase })
const N = (label, phase) => ({ model: 'sonnet', effort: 'medium', schema: OUT, label, phase })

const limits = () => agent(`You close the live run part of phase 004 of packet 008 in ${W}.${RULES('limits')}

Five paid runs are done and none may be repeated. Their files stand in ${LIVE}: <name>.run.json with the run id, <name>.exit, <name>.steps.jsonl (what the follow command printed) and the run folders under skilled/.skilled/skills/.state/system-skilled-bots. Read them, change nothing there. "bash ${PK}/scratch/live-proof.sh report" prints one line per run. The Pi run that counts is 20261222T204031Z-b2617fdc, Vibe is 20261222T205217Z-6b024f74 and OpenCode is 20261222T205207Z-c053735c. The runs before them in first-try and second-try ended before any model and prove nothing. Pi and OpenCode ran gpt-6-luna on the OpenAI sign-in, Vibe ran deepseek-flash.
1. ${PK}/003-step-recorder-and-follow: write the evidence of T055 to T058 (tasks.md, implementation-summary.md): the count line per runtime and which kind of thinking arrives. Another agent writes the other rows of these files, so make small edits. Do not remove the scratch folder, the lead does that.
2. ${PK}/004-pi-and-vibe-steps: write the evidence of T014 and T015, then do T016 to T026 exactly as tasks.md, spec.md and plan.md say. Lift only a limit the two runs support. Say in the summary which facts were measured and which were not. Another builder works in lib/run-steps.ts, its suites and contracts/records.md at the same time, so read again before each edit and stay out of his lines.
3. Fill acceptance-criteria.md and implementation-summary.md of phase 004 with evidence. A row that needs the final gate stays open with "waits for the final gate".
Finish with the touched suites, npm run typecheck and SPECKIT_DRAFT_AUTO_REPAIR=0 bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh <folder> --strict for phase 004. T026, the whole gate, you leave to the lead.`, O('runtime: limits of Pi + Vibe', 'App'))

const design = () => agent(`You plan a small packet that starts when packet 008 is on main. You change no repository file.${RULES('design4')}

The operator approved four points of a design review of the bots terminal app: evidence inside a question, an answered bot is not shown as done, the Health page agrees with the bots panel, and an honest mode label in the footer. Search ${M4} for the words of these points and read only those lines. The app is ${S}/runtime/bots-tui and other builders change it now, so name functions and files and no line numbers.
Write ${SC}/p3/design4/plan.md: per point what the operator sees today (from the code or a recorded frame in tests/golden), what he sees after it (a small text frame at 80 and at 46 columns), the smallest change with its files, the tests, and what the runtime has to deliver that it does not deliver now. Then the order, which points can be built side by side and the questions only the operator can answer, each with your recommendation.`, O('plan: four design points', 'App'))

const contract = () => agent(`You bring the shared contract and the plan of factory phase 004 in line with the built code in ${F}.${RULES('contract')}

The lead approved every proposal P01 to P21 of ${FP}/004-feeder-and-ticket-trackers/scratch/plan-check.md and all points of ${FP}/scratch/plan-drift.md. Phases 005 to 009 are written by others after you.
1. ${FP}/shared-contract.md: the six lines under "Contract first" in plan-drift.md, the two paths named under phase 006 point 7 and phase 008 point 7, and the names and shapes that P01, P02, P09, P11 and P20 change (P20 is a second file person-verbs.ts, one row in section 2). Check each name against the code under ${RT}/factory before you write it.
2. spec.md, plan.md, tasks.md and acceptance-criteria.md of 004-feeder-and-ticket-trackers: all twenty-one points, each at the place it belongs, with the smallest edit.
Keep the numbering of tasks and rows. Then validate that folder with SPECKIT_DRAFT_AUTO_REPAIR=0 and --strict and repair what it names in these documents.`, O('factory: contract + phase 004 plan', 'Plans'))

const amend = (n, folder) => agent(`You bring the plan of one later factory phase in line with the built code in ${F}. The phase is ${FP}/${folder}.${RULES(`amend-${n}`)}

Read "Contract first" and the section "Phase ${n}" of ${FP}/scratch/plan-drift.md, the amended ${FP}/shared-contract.md and the four documents of the phase. The lead approved every point. Write each one into spec.md, plan.md, tasks.md and acceptance-criteria.md where it belongs, with the smallest edit, after you checked the named function or word against the code under ${RT}/factory. Keep the numbering of tasks and rows. A point that turns out wrong you leave out and report. Then validate the folder with SPECKIT_DRAFT_AUTO_REPAIR=0 and --strict and repair what it names in these documents.`, N(`factory: amend phase ${n}`, 'Plans'))

const unit = (n, folder, label, tasks, files, more, big) => agent(`You are a builder in ${F}. You build a part of factory phase ${n} ahead of its turn, because it needs nothing that is not built yet.${RULES(label.replace(/\W+/g, '-'))}

The phase is ${FP}/${folder}. Read its spec.md and plan.md as far as your tasks need them and ${FP}/shared-contract.md. RT is ${RT} and B is ${B}.
Your tasks: ${tasks} of tasks.md. Your files: ${files}. Change no other file. When a type or a helper you need belongs in a file outside this list, define it in your own file for now and name it under open. The feeder of phase 004 does not exist yet, so nothing of yours may import it.
${more}
Finish with your own suites, the factory suites (tests/factory-*.vitest.ts) and npm run typecheck. Tick your tasks with one short result each and no commit id.`, (big ? O : N)(label, 'Ahead'))

const check = (n, folder, what) => agent(`You review a part of factory phase ${n} in ${F} that others just built, as an opponent who wants to break it.${RULES(`review-${n}`)}

The phase is ${FP}/${folder}. Read the tasks and rows the parts belong to and the reports: ${what}
Look at the new files with git status and git diff. Attack them with inputs the tests leave out: hostile text, wrong types, huge input, a crash between two steps, a link in place of a file, a changed file between check and use, a secret in an error text. Prove each finding with a small run in your own folder. Repair a real defect in place, test first and small. Report a judgment as a judgment. Finish with the suites of these parts and npm run typecheck.`, O(`review: ahead of phase ${n}`, 'Review'))

const M4 = '/private/tmp/claude-501/s/374714659715/scratchpad (files draft-note.md and design-r1/) and the design artifact text it names'
const short = (rs) => JSON.stringify(rs).slice(0, 7000)

const PHASES = [
  ['005', '005-ticket-review-upkeep-bots', (n, f) => [
    () => unit(n, f, 'factory 005: review rules', 'T012 and T013', 'RT/factory/rules/review.ts and its suite RT/tests/factory-review-rules.vitest.ts (use the name plan.md gives when it differs)', 'Only the pure parts: parseReviewAnswer, verdictOf and renderReview. propose and onResult come with the feeder.', true),
    () => unit(n, f, 'factory 005: three recipes', 'T005 to T010', 'B/assets/recipes/factory-ticket/, factory-review/ and factory-upkeep/, the recipe check script and the two suites the tasks name', 'Say in each body that the inputs lie in the folder input beside the job file.', false),
  ]],
  ['006', '006-fixer-and-review-rotation', () => []],
  ['007', '007-recipes-and-repository-fit', (n, f) => [
    () => unit(n, f, 'factory 007: profile proposal', 'T007', 'RT/factory/propose.ts, its suite and its fixtures', '', true),
    () => unit(n, f, 'factory 007: private recipe folder', 'T015 to T020', 'the files these six tasks name', 'Regenerate no mirror by hand. Say which mirror or index check has to run before a commit.', false),
  ]],
  ['008', '008-design-parity-bot', (n, f) => [
    () => unit(n, f, 'factory 008: design map + Figma reads', 'T009 and T010', 'RT/factory/design-map.ts, RT/factory/design-figma.ts and their suites', 'Figma is a fake server in the tests.', true),
    () => unit(n, f, 'factory 008: capture', 'T011 and T012', 'RT/factory/capture.ts and its suite', 'A local headless Chrome with a throwaway profile folder is allowed for the tests that need it, always closed at the end. A computer without Chrome skips them with a clear reason.', true),
    () => unit(n, f, 'factory 008: compare + report', 'T013 to T015', 'RT/factory/parity-compare.ts, RT/factory/parity-report.ts and their suites', 'Take the shape of the pictures and values from plan.md, because the capture is built beside you.', true),
  ]],
  ['009', '009-sk-code-alignment-bot', (n, f) => [
    () => unit(n, f, 'factory 009: rule choice + answer', 'T005 and T006', 'RT/factory/rules/standards.ts and its suite', '', true),
  ]],
]

const factory = async () => {
  const base = await contract()
  if (!base) return { base: null }
  const phases = await pipeline(PHASES,
    ([n, f]) => amend(n, f),
    async (plan, [n, f, units]) => ({ plan, built: plan ? await parallel(units(n, f)) : [] }),
    async (r, [n, f]) => (r.built.some(Boolean) ? { ...r, review: await check(n, f, short(r.built)) } : r))
  return { base, phases }
}

const [app, plan4, fac] = await parallel([limits, design, factory])
return { app, plan4, fac }
