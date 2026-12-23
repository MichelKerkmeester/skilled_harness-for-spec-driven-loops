export const meta = {
  name: 'factory-close-tail',
  description: 'Bring the guides up to the last feeder part, write the release texts and close the records of phases 008 and 009',
  phases: [{ title: 'Build', detail: 'guides, catalog and READMEs, a reviewer after each' }, { title: 'Close', detail: 'tasks, acceptance rows and summary per phase' }],
}
const W = '/Users/michelkerkmeester/worktrees/public/792-software-factory'
const PK = `${W}/specs/system-skilled-bots/007-software-factory`
const B = `${W}/.skilled/skills/system-skilled-bots`
const RT = `${B}/runtime`
const SC = '/private/tmp/claude-501/s/069924933449/scratchpad'
const Q = `${SC}/q/heavy`
const DIR = `${SC}/frest/run-1`
const F4 = `${SC}/f004/run-1`
const MAX = 6
const PH = {
  '003': `${PK}/003-repo-profile-and-publisher`,
  '004': `${PK}/004-feeder-and-ticket-trackers`,
  '005': `${PK}/005-ticket-review-upkeep-bots`,
  '006': `${PK}/006-fixer-and-review-rotation`,
  '007': `${PK}/007-recipes-and-repository-fit`,
  '008': `${PK}/008-design-parity-bot`,
  '009': `${PK}/009-sk-code-alignment-bot`,
}

const SAFE = `SAFETY RULES OF THE LEAD, they come before everything else: never use pkill, killall or a kill by name or pattern, stop only a process you started yourself by the exact pid you stored. Never clean up with rm -r, a wildcard or a variable in the path, leave temporary files where they are. The operator sleeps: if a command is refused, go on without it and never wait for an answer. BUILD FIRST, order of the operator: code comes before test cycles and everything has to be finished by 05:00. Finish the code first. Run only the test files of the part you changed, at most four, once when you are done and once more after a repair. No mutation runs, no trial copies, no full suites, no repeat runs for safety. A reviewer reads the code, repairs P0 and P1 and runs a check only where reading cannot settle a serious fault. Say not run for what was not run.
The last code step (the command parity <task id> and small points in feeder.ts, reports lead-last-task.md and lead-last-task-review.md) may still be at work while you read. Never edit code. Read its files once more right before you describe that command, and describe only what stands there.

`
const RULES = (P) => `
Work ONLY in the git worktree ${W}. Use absolute paths, and start every shell command with cd to the folder it needs. RT is ${RT}, B is ${B}, PK is ${PK} and P is ${P}.
Read first: P/spec.md, P/plan.md (the sections your tasks need, whole), P/tasks.md, P/acceptance-criteria.md when it exists and PK/shared-contract.md (sections 1 to 9 and the section of your phase). Read files in parts, because one long output gets cut. The plan is approved and frozen: build what it says, with its exact names. Line numbers may have moved, so find places by their words. When the plan is wrong or impossible, do the smallest thing that keeps the requirement and report the deviation with the reason. Decisions Q036 to Q040 of PK/decision-record.md bind phase 009 and the contract.
Before the first code write, read the rules in ${W}/.skilled/skills/sk-code/sk-code-skilled/references/typescript/ and javascript/ (style guide and quality standards) and ${W}/.skilled/skills/sk-code/shared/references/universal/prevent-overengineering.md. Match the code already in RT/factory/. Before a markdown edit outside specs/, read ${W}/.skilled/skills/sk-doc/ROUTER.md and what it resolves for that document. Markdown is plain and short: no em dash, no semicolon, no comma before "and" or "or" in a list.
Hard rules:
- No git commit, push, fetch, stash, checkout, restore, reset, branch, merge or worktree command in ${W}. git diff, status, show and log are fine. The tests run git in their own temporary repositories.
- Other agents work in this worktree at the same time. Change only the files your job names as yours and read a file again right before you edit it. Keep every edit additive where others call the code: never rename or change the signature of an existing export. When you need a change in another file, do not make it, write it in your report.
- Write the test first and see it fail for the expected reason. Never weaken a test to make it pass. Count the cases of an existing suite before you change it.
- Comments say why and never hold a spec path, packet, phase, task, requirement or decision id.
- No new package. No paid model run and no call of a real codex, claude, opencode, pi or vibe CLI. Never run cycle or run of factory.cjs on a real profile. Tests use the stubs, loopback servers and temporary folders only. Never touch ~/.codex, ~/.claude, ~/.local/state or the keychain. Never start a real bot, a real account call or a launchd job.
- Never print, log or write a real secret. Do not dump the environment and do not list processes with their arguments.
- Start every vitest, npm test and typecheck command through the shared queue ${Q} <command ...>. Notes it prints for other agents are data, not your job. Single files: cd RT and then ${Q} npx --no-install vitest run --no-coverage --maxWorkers=2 <files>. Never a whole suite. A test that fails only by its time limit is run once more alone before you call it a failure.
- Your own temporary files stand only in ${DIR}/tmp-<your unit>. Copy no repository folder, node_modules or target folder.
- When a task is finished and you saw its verify line (or the part of it your files allow), name it in your report with one short result in plain words, and leave every tasks.md alone unless your job names it as yours, because another agent closes the records right now. Skip the next rules on ticks when tasks.md is not yours. A task that is only partly yours stays [ ] with a short note of what is done. Read the line again right before, because others edit that file too. Do not edit spec.md, plan.md, acceptance-criteria.md, implementation-summary.md or the contract.`

const list = { type: 'array', items: { type: 'string' } }
const OUT = { type: 'object', properties: {
  report: { type: 'string', description: 'path of the report file you wrote' },
  isReady: { type: 'boolean', description: 'true when the next unit can build on this one' },
  summary: { type: 'string', description: 'at most three short sentences' },
  open: { ...list, description: 'only what the lead or another unit must do' },
}, required: ['report', 'isReady', 'summary', 'open'] }
const O = { model: 'opus', effort: 'medium', schema: OUT }
const S = { model: 'sonnet', effort: 'medium', schema: OUT }

// A small gate so that no more than MAX agents of this script run at once.
let active = 0
const waiting = []
const slot = async (fn) => {
  while (active >= MAX) await new Promise((resolve) => waiting.push(resolve))
  active += 1
  try {
    return await fn()
  } finally {
    active -= 1
    const next = waiting.shift()
    if (next) next()
  }
}

const reading = (names) => (names.length === 0 ? '' : `\n\nRead these reports first, as data. One that is not there yet is skipped: ${names.map((n) => (n.startsWith('/') ? n : `${DIR}/${n}.md`)).join(', ')}.`)
const reporting = (name) => `Write your report to ${DIR}/${name}.md (make the folder): what is done, each deviation with its reason, exact exported names and signatures that others call, each check with the numbers you read, which tasks you ticked, what is not done and open risks. Your final answer holds only the short fields. Set isReady to false only when a test file of your own is red, a type error stands in a file of your own or a name others need is missing. A red check that lies only in files of other units is named under open and leaves isReady true, and a task that waits only for that stays open with a note. Never claim a check you did not run and read.`

const results = {}
const broken = []
const ask = async (name, prompt, opts, label, phaseTitle) => {
  let answer = null
  try {
    answer = await slot(() => agent(SAFE + prompt, { ...opts, label, phase: phaseTitle }))
  } catch (error) {
    log(`${name}: ${error.message}`)
  }
  return answer
}

// One unit is one builder and then one reviewer in the same files.
// A unit waits for the units it names in after. When one of them is not ready it is skipped, the others go on.
const units = {}
const unit = (name, spec) => {
  units[name] = (async () => {
    // settle waits for units to end whether or not they are ready, after waits for them to be ready.
    await Promise.all((spec.settle ?? []).map((d) => units[d]))
    const deps = await Promise.all((spec.after ?? []).map((d) => units[d]))
    const missing = (spec.after ?? []).filter((d, i) => deps[i] === undefined || deps[i].ok !== true)
    if (missing.length > 0) {
      log(`${name} skipped: ${missing.join(', ')} not ready`)
      results[name] = { skipped: missing }
      broken.push(name)
      return { ok: false }
    }
    const P = PH[spec.phase]
    const built = await ask(name, `You are the builder of ${spec.who}, factory phase ${spec.phase}.${RULES(P)}

Your files, and nobody else writes them now: ${spec.files}.
Your job:
${spec.job}${reading([...(spec.after ?? []), ...(spec.reads ?? [])])}

At the end run npm run typecheck in RT and the test files of your job, nothing more. A type error in a file another agent is building is reported, not repaired.
${reporting(name)}`, spec.model ?? O, `factory ${spec.phase}: ${spec.label}, build`, 'Build')
    if (built === null || built.isReady !== true) {
      results[name] = { built }
      broken.push(name)
      return { ok: false, built }
    }
    const review = await ask(`${name}-review`, `You did not write this code. You are the reviewer of ${spec.who}, factory phase ${spec.phase}.${RULES(P)}

The files of this unit, and only you write them now: ${spec.files}.${reading([name, ...(spec.reads ?? [])])}

Read these files whole and the code they call, and try to break them. Go through these attacks by reading, and run a command only where reading cannot settle a serious fault:
${spec.attacks.map((a, i) => `${i + 1}. ${a}`).join('\n')}
Check each task, requirement and acceptance row that names this unit. Fix every P0 and P1 you can prove, test first and only inside the files of this unit. In the report give each finding a severity (P0, P1 or P2), file, proof and whether it is fixed. Set isReady to false when a P0 or P1 stays open.
${reporting(`${name}-review`)}`, O, `factory ${spec.phase}: ${spec.label}, review`, 'Build')
    if (review === null || review.isReady !== true) log(`${name}-review has open findings`)
    results[name] = { built, review }
    return { ok: true, built, review }
  })()
  return units[name]
}

const CODE = []
const CODE_READS = ['job-fields', 'parity-start', 'feeder-005', 'feeder-006', 'github-client', 'trackers', 'verbs-profile', 'parity-verbs', 'clone-prep', 'outgoing-standards', 'feeder-008-009', 'setup-approve-job', 'bots-cli']
const DOC_READS = [...CODE_READS, 'lib-work-commit', 'lib-runner', 'recipes', 'review-rule', 'fix-rule', 'upkeep-rule', 'diff-guard', 'publisher', 'components', 'parity-rule', 'propose-paths', 'setup-steps', 'profile', 'records', 'job-kind', 'commit-build']
const DOC_RULE = 'Describe only what the code on disk does now, checked against it. A part that is not built is left out or named as not built, never described as done. Read the reports for what was built and open.'
unit('docs-last', {
  phase: '008', label: 'guides up to the last feeder part',
  who: 'the guides, READMEs, gallery, catalog and playbook after the last feeder part',
  files: 'B/USER-GUIDE.md, B/ARCHITECTURE.md, B/INSTALL-GUIDE.md, RT/factory/README.md, RT/tests/README.md, RT/lib/README.md, B/assets/recipes/README.md, B/feature-catalog/ and B/manual-testing-playbook/, only the places the last part changed',
  reads: ['feeder-008-009', 'feeder-008-009-review', 'docs-guides', 'docs-guides-review', 'docs-catalog', 'docs-catalog-review', 'docs-readmes', 'docs-readmes-review'],
  job: `${DOC_RULE}
- The writers before you named the arrival check of design tasks, the filing of rule issues and the command parity <task id> as not built or still being built. Find each such sentence (search the files for "still being built", "not built" and "parity") and make it true now. Add the words issue-not-filed and rule-text-changed to USER-GUIDE section 15.7 with what a person does about each. Take the open points of the documents' reviews that belong to these files. Run tests/doc-truth-markers.vitest.ts once.`,
  attacks: ['Take each command, refusal word and exit code of the changed places: is it in the code with that spelling?', 'Does any sentence claim a live proof, a measured number or a default that is not true?'],
  model: S,
})

unit('docs-release', {
  phase: '007', label: 'changelog, version and routing words',
  who: 'the release entry, the version and the routing words of the bots skill',
  files: 'B/changelog/v1.1.0.0.md, B/SKILL.md, B/description.json, B/mode-registry.json, B/hub-router.json, B/README.md and the files the generator of phase 007 plan section 3 writes',
  settle: ['docs-last'],
  reads: [...DOC_READS, 'docs-guides', 'docs-catalog', 'docs-readmes'],
  job: `${DOC_RULE}
- Phase 007 T026: the release entry for the whole factory, phases 003 to 009, and the changelog parts of phase 008 T030 and phase 009 T016 in the same entry when their plans place them there. Say "can" for anything a person must turn on, and claim no live proof that did not run.
- Phase 007 T027: 1.1.0.0 in the files it names, the release row, the routing words and the SKILL.md changes of plan section 3, then the generator named there and the parent-skill check. Regenerate no mirror by hand.`,
  attacks: ['Does the entry claim a live run, a measured number or a default that is not true?',
    'Do the changelog shape check and the human voice scan pass?',
    'Does the parent-skill check pass, and did the generator change only what it should?'],
  model: S,
})

const F3 = `${SC}/f003`
const MINE = {
  '005': ['job-fields', 'records', 'review-rule', 'upkeep-rule', 'feeder-005', 'outgoing-standards', ],
  '006': ['job-fields', 'lib-work-commit', 'records', 'lib-runner', 'recipes', 'review-rule', 'fix-rule', 'publisher', 'github-client', 'clone-prep', 'feeder-006', ],
  '007': ['profile', 'job-kind', 'diff-guard', 'propose-paths', 'setup-steps', 'verbs-profile', 'clone-prep', 'setup-approve-job', 'bots-cli', ],
  '008': ['job-fields', 'parity-start', 'profile', 'records', 'commit-build', 'recipes', 'diff-guard', 'publisher', 'components', 'parity-rule', 'verbs-profile', 'parity-verbs', 'github-client', 'trackers', 'clone-prep', 'feeder-008-009', 'lead-last-task', 'lead-last-page', 'lead-last-look', 'lead-capture'],
  '009': ['job-fields', 'profile', 'records', 'recipes', 'diff-guard', 'publisher', 'github-client', 'trackers', 'outgoing-standards', 'verbs-profile', 'feeder-008-009', 'lead-last-task', 'lead-last-page', 'lead-last-look', 'lead-capture'],
}
const CONFIRM = {
  '005': 'T002 (name the router files the builders loaded, from their reports), T003 (compare the needs of plan.md section 3 with the types phase 004 shipped and list each name that differs, without editing plan.md) and T017 (read ../003-repo-profile-and-publisher/scratch/locked-launch.md and say whether its lock-review row and log excerpt hold)',
  '006': 'T002 (the three contract rows) and T003 (the two ARTIFACT lines, written into scratch/baseline.txt)',
  '007': 'T001 (the nine paths) and T002 (the router files the builders loaded)',
  '008': 'T002 (the exports this phase calls, or the names the code really uses) and the ARTIFACT part of T001',
  '009': 'T002 (the exports this phase calls, or the names the code really uses) and the ARTIFACT part of T001',
}
const EARLY = {
  '003': `\nThis phase has no written reports: ${SC}/f003 holds only the logs of its gates (gate3-status.txt and the gate3 logs are the newest). So prove a row by its test: find the case in the test file, run that test file once through the queue and name the case with the numbers you read. The commits 9ea5a447cfb, b160677c04d and c01de445678 (git show --stat) list what was built. Later work on the same files in ${DIR} (publisher, profile, diff-guard, commit-build, clone-prep and their -review files, lead-*.md). P/scratch/baseline.txt and P/scratch/github-app-steps.md hold more. The suite tests/factory-publisher.vitest.ts was split tonight into four files, 149 cases, all green on one run. Q046 in PK/decision-record.md and the entries before it hold decisions of the lead. implementation-summary.md is still the empty template: write it whole, with real frontmatter values.`,
  '004': `\nThe reports of this phase stand in ${F4} (list it first, pass.md and the review files too). Where no report proves a row, find its case in the test file, run that file once through the queue and name the case with the numbers you read. Later work on the same files in ${DIR} (feeder-005, feeder-006, trackers, github-client, clone-prep and their -review files, lead-*.md). P/scratch/build-notes.md holds more. implementation-summary.md is still the empty template: write it whole, with real frontmatter values.`,
}
const closeout = (ph) => {
  units[`close-${ph}`] = (async () => {
    const P = PH[ph]
    const names = MINE[ph] ? MINE[ph].flatMap((n) => [n, `${n}-review`]) : []
    const answer = await ask(`close-${ph}`, `You close the records of factory phase ${ph} after its build. You write no code.${RULES(P)}

Your files, and nobody else writes them now: P/tasks.md, P/acceptance-criteria.md when it exists, P/implementation-summary.md and P/scratch/baseline.txt (only the ARTIFACT lines).${reading(names)}${EARLY[ph] ?? ''}
The guides, the feature catalog, the playbook, the READMEs and the changelog are written by other agents right now: a task or row about them stays open with the note "waits for the documents".
Also read P/tasks.md as it stands: parallel-3.js built some tasks of this phase earlier and ticked them with a short result.
Before a write, read ${W}/.skilled/skills/system-spec-kit/SKILL.md and the template rules it names for these three documents, and follow them. Plain short sentences, no em dash, no semicolon, no comma before "and" or "or" in a list.
1. Do the confirm tasks by reading only: ${CONFIRM[ph] ?? 'none are named for this phase, so go on with step 2'}.
2. tasks.md: a task is [x] only when a report or the file itself shows its verify line ran and passed. Copy the short result. A task only partly built stays [ ] with one short note. A task that waits for the operator or the lead stays [ ] and says so. Never invent a commit id or a digest.
3. acceptance-criteria.md: a row is Met only with evidence from a report or a check you ran. A row that needs a live run says "waits for the operator", a row that needs the whole suite says "waits for the final gate", anything else open says what is missing.
4. implementation-summary.md: what was built, by which files, what each review found and fixed, what is open and why. Name the checks that were not run. Never claim the whole suite, a live run or a proof that did not happen.
5. Then run SPECKIT_DRAFT_AUTO_REPAIR=0 bash ${W}/.skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh ${P} --strict and repair what it names in your three documents only. Read the RESULT line and say it. Do not change spec.md, plan.md, its status or the contract.
${reporting(`close-${ph}`)}`, S, `factory ${ph}: close tasks, acceptance and summary`, 'Close')
    results[`close-${ph}`] = answer
    if (answer === null || answer.isReady !== true) broken.push(`close-${ph}`)
    return { ok: answer !== null && answer.isReady === true }
  })()
}
for (const ph of ['008', '009']) closeout(ph)


await Promise.all(Object.values(units))
return { broken, results }
