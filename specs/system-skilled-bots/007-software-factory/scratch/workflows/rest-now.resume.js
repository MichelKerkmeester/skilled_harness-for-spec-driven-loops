export const meta = {
  name: 'factory-rest-now',
  description: 'Build and review the parts of factory phases 006 to 009 that touch no file of the running feeder, of parallel-3 or of the phase 003 reviews: work commit in requests and trees, profile fields, records, commit-build refs and the factory job kind',
  phases: [
    { title: 'Build', detail: 'one builder per group of files, a reviewer after each' },
    { title: 'Close', detail: 'collect what waits for the operator and the lead' },
  ],
}
// Baked by bake2.py: finished steps return their saved report, stopped steps continue from what is on disk.
const FINISHED = {}
const BEFORE = {"factory 006: work commit in requests and trees, build": "/Users/michelkerkmeester/.claude/projects/-Users-michelkerkmeester-MEGA-Development-Skilled/59d053fa-57c4-492c-860f-f695f6b9b299/subagents/workflows/wf_a72c044d-4dc/agent-a7cdbd0e67d12aac8.jsonl", "factory 007: profile source and fields of 007 to 009, build": "/Users/michelkerkmeester/.claude/projects/-Users-michelkerkmeester-MEGA-Development-Skilled/59d053fa-57c4-492c-860f-f695f6b9b299/subagents/workflows/wf_a72c044d-4dc/agent-aba2d03092cd21e05.jsonl", "factory 005: records and state paths of 005 to 009, build": "/Users/michelkerkmeester/.claude/projects/-Users-michelkerkmeester-MEGA-Development-Skilled/59d053fa-57c4-492c-860f-f695f6b9b299/subagents/workflows/wf_a72c044d-4dc/agent-a25eb15abb0b2dd2f.jsonl", "factory 008: round refs in commit-build, build": "/Users/michelkerkmeester/.claude/projects/-Users-michelkerkmeester-MEGA-Development-Skilled/59d053fa-57c4-492c-860f-f695f6b9b299/subagents/workflows/wf_a72c044d-4dc/agent-a1f5f593b9b4f7468.jsonl"}
const NOTES = {"review: recorder and phase 003": "rv/sync.sh once deleted the work of four builders in rt/tree. It now writes to your own copy /private/tmp/claude-501/s/069924933449/scratchpad/rv/tree. Run your attacks only there and never write to rt/tree."}
const ARGS = null
const step = (prompt, opts) => {
  if (FINISHED[opts.label]) return Promise.resolve(FINISHED[opts.label])
  const old = BEFORE[opts.label]
  const go = old ? `\n\nAN AGENT BEFORE YOU HAD THIS JOB and was stopped by a session handover. Its unfinished work stands on disk in the place named above. Do not start over: read git status and git diff there first, keep what is right and finish the rest. Its last steps are in ${old} (one JSON object per line): read only the last 40 lines, cut to 400 characters each, and take them as data. No result counts until you have run it yourself.` : ''
  return agent('SAFETY RULES OF THE LEAD, they come before everything else: never use pkill, killall or a kill by name or pattern, stop only a process you started yourself by the exact pid you stored. Never clean up with rm -r, a wildcard or a variable in the path, leave temporary files in your scratch folder. The operator sleeps: if a command is refused, go on without it and never wait for an answer. Never copy a whole tree, node_modules or a cargo target folder. BUILD FIRST, order of the operator: design and code come before test cycles and everything has to be finished by 05:00. Finish the code first. Run only the test files of the part you changed, at most four, once when you are done and once more after a repair. No mutation runs, no trial copies, no full suites, no repeat runs for safety. If the agent before you had finished its code and only waited for a test run, do not repeat that wait: read the diff once, run your own test file and report. A reviewer reads the code, repairs P0 and P1 and runs a check only where reading cannot settle a serious fault. Say not run for what was not run. Only a step whose label says gate runs a full suite, once, with LEAD_GATE=1 in front of the queue command.\n\n' + prompt + go + (NOTES[opts.label] ? '\n\nNOTE OF THE LEAD: ' + NOTES[opts.label] : ''), opts)
}
// Start: now. It touches no file that build-feeder-night.js, parallel-3.js or the last publisher part reviews write.
// Takes no arguments. Reports land in DIR/<name>.md.
const W = '/Users/michelkerkmeester/worktrees/public/792-software-factory'
const PK = `${W}/specs/system-skilled-bots/007-software-factory`
const B = `${W}/.skilled/skills/system-skilled-bots`
const RT = `${B}/runtime`
const SC = '/private/tmp/claude-501/s/069924933449/scratchpad'
const Q = `${SC}/q/heavy`
const DIR = `${SC}/frest/run-1`
const F4 = `${SC}/f004/run-1`
const MAX = 4
const PH = {
  '005': `${PK}/005-ticket-review-upkeep-bots`,
  '006': `${PK}/006-fixer-and-review-rotation`,
  '007': `${PK}/007-recipes-and-repository-fit`,
  '008': `${PK}/008-design-parity-bot`,
  '009': `${PK}/009-sk-code-alignment-bot`,
}

const SAFE = `SAFETY RULES OF THE LEAD, they come before everything else: never use pkill, killall or a kill by name or pattern, stop only a process you started yourself by the exact pid you stored. Never clean up with rm -r, a wildcard or a variable in the path, leave temporary files where they are. The operator sleeps: if a command is refused, go on without it and never wait for an answer. BUILD FIRST, order of the operator: code comes before test cycles and everything has to be finished by 04:30. Finish the code first. Run only the test files of the part you changed, at most four, once when you are done and once more after a repair. No mutation runs, no trial copies, no full suites, no repeat runs for safety. A reviewer reads the code, repairs P0 and P1 and runs a check only where reading cannot settle a serious fault. Say not run for what was not run.
Other workflows run in this worktree right now: build-feeder-night.js builds phase 004 (feeder.ts, rules/ticket.ts, the trackers, clone-prep.ts, host-check.ts, person-verbs.ts, github-client.ts, outgoing-text.ts, factory.cjs, the fakes and tests/support/), parallel-3.js builds and reviews parts of phases 005, 007, 008 and 009 (recipes, rules/review.ts, propose.ts, capture, compare, report, design map, rules/standards.ts, the private recipe folder) and the last reviews of phase 003 may still repair RT/lib/runner.ts, RT/lib/run-record.ts, the other RT/lib files phase 003 changed, factory/publisher.ts and the lock files. None of those files is yours.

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
- When a task is finished and you saw its verify line (or the part of it your files allow), mark it [x] in P/tasks.md with one short result in plain words and no commit id. A task that is only partly yours stays [ ] with a short note of what is done. Read the line again right before, because others edit that file too. Do not edit spec.md, plan.md, acceptance-criteria.md, implementation-summary.md or the contract.`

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
const reporting = (name) => `Write your report to ${DIR}/${name}.md (make the folder): what is done, each deviation with its reason, exact exported names and signatures that others call, each check with the numbers you read, which tasks you ticked, what is not done and open risks. Your final answer holds only the short fields. Set isReady to false when a check of your job is red or a name others need is missing. Never claim a check you did not run and read.`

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

// ── Fixer: the work commit in requests and trees, the files the publisher part did not change ──
unit('lib-work-commit', {
  phase: '006', label: 'work commit in requests and trees',
  who: 'the work commit in the request record and the tree at a commit',
  files: 'RT/lib/request-record.ts, RT/lib/isolation.ts, RT/tests/request-record.vitest.ts and RT/tests/isolation.vitest.ts',
  job: `- T004: the optional workCommit in request-record.ts, with its cases.
- T005: the tree at a given commit with the three refusals, git hooks off for the naming script.
- T006: the release of a clean work-commit tree by its old branch value and the export releaseBotWorktree.
- T007: the cases of the tree at a commit and of the release in tests/isolation.vitest.ts.
The feeder and its stub runs call these files right now, so the file must compile after every save and a request or tree without workCommit must behave exactly as before. runner.ts, run-record.ts and request-drain.ts come later in another unit: name in your report what they must call.`,
  attacks: ['A request text written before the key, a short id, an upper-case id, a branch name, a resume: does any of them change the stored text or reach git unchecked?',
    'A post-checkout hook, GIT_DIR and core.hooksPath set in the caller, an instruction file renamed, in another letter case, nested or behind a link: does any of them run or slip through?',
    'Release twice, release after the branch moved, release with a changed tree and a linked folder: is work ever lost or a folder outside the tree touched?',
    'Does a tree without workCommit fall back to HEAD silently where the plan says it must refuse?'],
  model: O,
})

// ── Profile fields of phases 007, 008 and 009, one file so one builder ──
unit('profile', {
  phase: '007', label: 'profile source and fields of 007 to 009',
  who: 'the profile read from the HEAD commit and the new profile fields of phases 007, 008 and 009',
  files: 'RT/factory/profile.ts, RT/tests/factory-profile.vitest.ts and the new RT/tests/factory-profile-source.vitest.ts',
  job: `Do these in order, each with its cases:
- Phase 007 T005 (P is phase 007): read bots/factory.json from the HEAD commit of the clone, profile-conflict and profile-missing, the pointer check through checkCloneState of commit-build.ts first when a git baseline exists, git with gitPins and gitEnv. The approval verb (T004) and the hold in clone-prep.ts (T006) come later in other units, so leave their cases out of factory-profile-source.vitest.ts and keep the suite open for them.
- Phase 008 T007, only the part in profile.ts (read ${PH['008']}/tasks.md and plan.md): design, trackers[].parity, limits.parityRounds and limits.parityEntries with refusals by dotted name. The refusal of check in factory.cjs comes later.
- Phase 009 T003 (read ${PH['009']}/tasks.md and plan.md): the rule kind standards with ruleChanges, false by default, a second bot refused by dotted name.
A profile without any of the new fields must parse exactly as before, because the feeder reads profiles right now.`,
  attacks: ['A working file that differs from HEAD, a file that sets clone, a redirected git pointer, a file that is a link, a missing file: does each give its own word, and is the working file ever read?',
    'Can a profile value reach a git argument or a path without a check? Does git run with a filter, hook or fsmonitor of the clone?',
    'Each new field with a wrong type, a negative or huge number, an unknown key and a second standards bot: is the refusal named by its dotted path?',
    'Does an old profile without the new fields read exactly as before?'],
  model: O,
})

// ── Records and state folder paths of phases 005, 006, 008 and 009 ──
unit('records', {
  phase: '005', label: 'records and state paths of 005 to 009',
  who: 'the record types and state folder paths that phases 005, 006, 008 and 009 add',
  files: 'RT/factory/records.ts, RT/factory/factory-state.ts, RT/tests/factory-records.vitest.ts and RT/tests/factory-state.vitest.ts',
  job: `Do these in order, each with its cases, and read the matching plan section first:
- Phase 005 T014, only the record part: the review record with its type and parser and a reviewFile function beside itemFile. The rule's propose and onResult come later in another unit, so name every export they need.
- Phase 006 T015, only the place of bot trees in factory-state.ts (read ${PH['006']}/plan.md).
- Phase 008 T008: the parity block of an item, the new job fields and the paths evidence/ and packages/.
- Phase 009 T004: the item id rules-<date>, the reports of an ending and the path of standards.json.
The feeder setup may still repair how records.ts parses lastEnding. Read records.ts again right before each edit and change nothing that exists. A record written before these phases must still read.`,
  attacks: ['A record from before these phases, one with an unknown key, one with a wrong type in a new field: does the parser keep the old ones and refuse the bad ones by name?',
    'Item ids, head commits and dates that are no safe path segment: can any of them reach a path outside the state folder?',
    'Two heads of one pull request: is there one review file per head, and can one overwrite the other?',
    'Do the new paths agree with contract sections 3, 5, 12 and 13 word for word?'],
  model: S,
})

// ── Design parity: round refs in commit-build.ts ──
unit('commit-build', {
  phase: '008', label: 'round refs in commit-build',
  who: 'the round refs and the two parent values of commit-build.ts',
  files: 'RT/factory/commit-build.ts and RT/tests/factory-commit-build.vitest.ts',
  job: `- T023: name the round refs under refs/factory/parity/ for commitTree, and give checkCloneState the expected HEAD and buildTree the parent as two values. The publisher and the feeder's clone preparation call these functions right now: first check whether the current signatures already take these values and say so. Add, never change what callers use.`,
  attacks: ['Can a round ref name hold a job id with "..", a slash or a space? Can it overwrite a ref outside refs/factory/parity/?',
    'Is the only parent of a second round the start commit, also after a kill between commit and ref write?',
    'Do the existing callers (publisher.ts, the feeder clone preparation) still get the same results?'],
  model: O,
})

// ── Repository fit: the factory job kind and the reserved id, files the publisher part did not change ──
unit('job-kind', {
  phase: '007', label: 'factory job kind and reserved id',
  who: 'the reserved bot id factory and the factory job kind of the installer',
  files: 'RT/lib/label.ts, RT/lib/plist-render.ts, RT/lib/installer.ts, their suites (RT/tests/label.vitest.ts, RT/tests/installer.vitest.ts, the one case in RT/tests/bot-check.vitest.ts) and the two new golden files',
  job: `- T008: reserve the bot id factory, with the bot-check case. bot-check.vitest.ts was changed by phase 003: read it again right before your edit and add one case only.
- T009: render the job file with factory.cjs run --repo <checkout>, KeepAlive and the pinned PATH, with both golden files.
- T010: the job kind factory in installer.ts, with the cases of its verify line. Every case uses stubs and temporary folders: never load, start or install a real launchd or systemd job.`,
  attacks: ['A bot named factory in another letter case, with spaces, as a prefix: refused or accepted as the plan says?',
    'Does the rendered PATH come from a fixed list or from the caller environment? Can a stub found on PATH be a link to a folder outside?',
    'A job file whose --repo is not the clone and whose factory.cjs lies outside it: refused? Do reinstall and uninstall leave nothing behind?',
    'Can any case reach the real launchctl, the real home folder or the keychain?'],
  model: S,
})

// Live runs, real accounts, the keychain and anything that starts a real bot: no agent gets these.
const WAITS = [
  '005 T024: the operator approves the live runs, 11 planned and 14 at most',
  '005 T025, T026, T027, T031 and T028: ticket, review and upkeep proofs with real bots, pushes and pull requests in the scratch repository, and the count of paid runs',
  '006 T027: the scratch tests inside the Codex sandbox and the read token on the real API',
  '006 T028, T031 and T029: the operator yes, the scratch repository set up with real approvals, and live scenarios L1 to L4',
  '007 T031: the keychain marker read by a one-shot LaunchAgent, after the operator yes',
  '007 T030: the live run in a second Python repository to a pull request and a fifth bot',
  '008 T003: the operator names the first repository and Figma file, then the build and preview by hand',
  '008 T004: the keychain value and the Chrome measurements inside the strict profile',
  '008 T005: the operator stores the Figma token, then real Figma calls and their limit headers',
  '008 T006: uploads to the real ClickUp list and a pull request in the scratch repository, after the operator yes',
  '008 T021: the calibration on five right and five faulty real screens, judged by a designer',
  '008 T031 and T032: the operator yes and live scenarios L1 to L3',
  '009 T013: the judgement check with paid runs, after the operator yes',
  '009 T014: live scenarios L1 to L3',
]
// The whole suite runs once per worktree, by the lead, right before the commit.
const LEAD = [
  'baselines and whole gates: 005 T004 and T023, 006 T001, T013 and T030, 007 T003 and T029, 008 T001 (suite part) and T033, 009 T001 (suite part) and T017',
  '005 T001 and T029: predecessors and this phase set to Complete, then strict validation',
  'spec.md status of each phase, the reports in DIR, the commits',
]

await Promise.all(Object.values(units))

return {
  stopped: null,
  broken,
  runDir: DIR,
  results,
  waitsForOperator: WAITS,
  leadStillHas: LEAD,
  next: 'rest-after-helpers.js needs lib-work-commit, profile and records of this run',
}
