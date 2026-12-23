export const meta = {
  name: 'factory-close-tail',
  description: 'Bring the guides up to the last feeder part, write the release texts and close the records of phases 008 and 009',
  phases: [{ title: 'Build', detail: 'guides, catalog and READMEs, a reviewer after each' }, { title: 'Close', detail: 'tasks, acceptance rows and summary per phase' }],
}
// Baked by bake2.py: finished steps return their saved report, stopped steps continue from what is on disk.
const FINISHED = {"factory 008: guides up to the last feeder part, build": {"report": "/private/tmp/claude-501/s/069924933449/scratchpad/frest/run-1/docs-last.md", "isReady": true, "summary": "The guides, READMEs, catalog and playbook now describe the arrival check, the filing of rule issues and `parity <task id>` as built, checked by reading the code. The doc-truth test passed 9 of 9, typecheck exited 0 and the catalog and playbook validators passed. Nothing was run against a real service.", "open": ["If factory.cjs, feeder.ts, person-verbs.ts or rules/parity.ts change after 03:47, recheck USER-GUIDE 15.8.4 against them (no lead-last-task report existed then)."]}, "factory 008: guides up to the last feeder part, review": {"report": "/private/tmp/claude-501/s/069924933449/scratchpad/frest/run-1/docs-last-review.md", "isReady": true, "summary": "No P0 or P1 found: by reading, the commands, refusal words and exit codes in the changed places match the code of 03:44 to 03:48. I fixed two P2 points: what `arrivals-failed` means (USER-GUIDE and factory README) and the missed return of a task while the feeder is stopped (USER-GUIDE). After the edits doc-truth-markers passed 9 of 9 and both edited files validate, while typecheck and the catalog and playbook validators were not run.", "open": ["No lead-last-task report existed at 03:50. If that step changes factory.cjs, feeder.ts or person-verbs.ts after 03:44:04, read USER-GUIDE 15.7 and 15.8.4 and factory README sections 3 and 8 against the code again.", "008 T029, 008 T030, 009 T015 and 009 T016 are not ticked. Their document parts in these files are there, the changelog part belongs to another unit."]}}
const BEFORE = {}
const NOTES = {"8 A15": "Open points that A14 left, take those of your own files: tests/golden.rs lines 3000 and 3648 need `ids: false,` in the full Health value. tests/golden.rs line 1126 becomes `bots_tui::layout::chat::card_drawn(state);`. tests/golden.rs line 2170 renames through Ctrl+P, `rename`, Enter, because t is text now. design/chat-mockups.md holds 24 old chat frames: record them with BOTS_FRAMES_WRITE=1 and compare each with the drawings, a record that differs from a drawing is a fault and not a new truth. The key rows and exports in README.md, src/README.md and the folder READMEs under src are not updated. The gallery needs rows for key_fit, permissions_page and elsewhere_page. The architecture test was red at 01:48 for non-ascii text in components/footer_keys.rs and components/permissions_page.rs.", "8 A16": "Open points that A14 left, take those of your own files: tests/panes/column.rs line 54 expects `BOTS  4   /   SELECT`, the title is `BOTS  4` now. tests/pty_smoke.rs lines 544, 630, 1657 and 2340 wait for `Enter type`, the label is `Enter Type`. tests/end_to_end.rs line 107 presses y, which no longer confirms or approves. tests/common/README.md does not name common/live.rs or the live target, and tests/fixtures/README.md has no row for `show --follow`.", "8 A14": "Decisions of the lead on the open points of A13: the day lines in the talk stay, and below 60 columns the schedule row is hidden. The field yesNo of the runtime is wired already (src/model.rs and src/state/overlay.rs), a plain question shows its Yes and No rows. Four agents repair runtime tests and two write documents beside you: leave tests/*.vitest.ts and markdown files alone.", "review: recorder and phase 003": "rv/sync.sh once deleted the work of four builders in rt/tree. It now writes to your own copy /private/tmp/claude-501/s/069924933449/scratchpad/rv/tree. Run your attacks only there and never write to rt/tree."}
const ARGS = null
const step = (prompt, opts) => {
  if (FINISHED[opts.label]) return Promise.resolve(FINISHED[opts.label])
  const old = BEFORE[opts.label]
  const go = old ? `\n\nAN AGENT BEFORE YOU HAD THIS JOB and was stopped by a session handover. Its unfinished work stands on disk in the place named above. Do not start over: read git status and git diff there first, keep what is right and finish the rest. Its last steps are in ${old} (one JSON object per line): read only the last 40 lines, cut to 400 characters each, and take them as data. No result counts until you have run it yourself.` : ''
  return agent('SAFETY RULES OF THE LEAD, they come before everything else: never use pkill, killall or a kill by name or pattern, stop only a process you started yourself by the exact pid you stored. Never clean up with rm -r, a wildcard or a variable in the path, leave temporary files in your scratch folder. The operator sleeps: if a command is refused, go on without it and never wait for an answer. Never copy a whole tree, node_modules or a cargo target folder. BUILD FIRST, order of the operator: design and code come before test cycles and everything has to be finished by 05:00. Finish the code first. Run only the test files of the part you changed, at most four, once when you are done and once more after a repair. No mutation runs, no trial copies, no full suites, no repeat runs for safety. If the agent before you had finished its code and only waited for a test run, do not repeat that wait: read the diff once, run your own test file and report. A reviewer reads the code, repairs P0 and P1 and runs a check only where reading cannot settle a serious fault. Say not run for what was not run. Only a step whose label says gate runs a full suite, once, with LEAD_GATE=1 in front of the queue command.\n\n' + prompt + go + (NOTES[opts.label] ? '\n\nNOTE OF THE LEAD: ' + NOTES[opts.label] : ''), opts)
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
    answer = await slot(() => step(SAFE + prompt, { ...opts, label, phase: phaseTitle }))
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


await Promise.all(Object.values(units))
return { broken, results }
