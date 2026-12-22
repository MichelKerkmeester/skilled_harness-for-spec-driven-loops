export const meta = {
  name: 'factory-skill-fit',
  description: 'Study how the planned factory bots fit the existing skills and how their context is built, then rank and attack the improvements',
  phases: [{ title: 'Study', detail: 'six readers, one area each' }, { title: 'Rank', detail: 'one ranked list of small amendments' }, { title: 'Attack', detail: 'refute each amendment against the code' }],
}
const F = '/Users/michelkerkmeester/worktrees/public/792-software-factory'
const FP = `${F}/specs/system-skilled-bots/007-software-factory`
const K = `${F}/.skilled/skills`
const OUTDIR = `${FP}/scratch/skill-fit`
const list = { type: 'array', items: { type: 'string' } }
const OUT = { type: 'object', properties: { result: { type: 'string', description: 'the outcome in one or two sentences' }, points: { type: 'array', items: { type: 'string' }, description: 'at most six, the most important first, one line each' }, open: { type: 'array', items: { type: 'string' }, description: 'only what the lead or the operator must decide' }, file: { type: 'string' } }, required: ['result', 'points', 'open', 'file'] }
const RULES = `
The operator said today: no bot and no loop runs yet. The factory is refined from code, context engineering, research and how the existing skills and systems work together. So this is a study of what stands on disk.
Hard rules:
- Read only, in ${F}. The only file you write is the one named in your job. Other agents build in this worktree right now, so half-finished files in runtime/factory are normal.
- No git command that changes anything, no test suite, no build, no paid model run, no call of a codex, claude, opencode, pi or vibe CLI, no web search. Never print a secret and do not dump the environment.
- Read ${FP}/spec.md and ${FP}/shared-contract.md first, then only the parts of the phase plans (003 to 009) your area needs. The earlier research stands in ${FP}/001-research-software-factory-loop-bots. Do not repeat what it already settled, name it.
- A claim counts only with a file and a line you opened. Mark what you infer. "The plan already does this well" is a good finding: say it in one line.
- A proposal is the smallest change that solves a problem you can show in the code or the plan: which file and which sentence or function, what goes wrong without it and which phase owns it. No new layer, option or abstraction for a need nobody has yet. Prefer using what a skill already offers over building it again, and say when the plan rebuilds something that exists.
- Plain, short sentences in the file. No em dash, no semicolon, no comma before "and" or "or" in a list. At most 150 lines.
Your final text is data for the lead: short lines, only facts you checked yourself.`
const AREAS = [
  ['code', 'the code and review skills', `Compare the ticket, review, fixer and alignment bots (phases 005, 006 and 009) with ${K}/sk-code and its modes (implement, quality, review, the surface packets), the review agent in .claude/agents and the rules files. What does a bot do itself that sk-code already states? Which files must a bot really read to work by these rules in a foreign repository that has no Skilled folder, and how does the text reach a locked worker that gets no project instructions? Is the severity scale and the verdict form of the review bot the one sk-code uses?`],
  ['spec-docs-git', 'the documentation and git skills', `Compare the plan stop, the spec folder question, the pull request text, the branch names and the commit rules of the factory with ${K}/system-spec-kit, ${K}/sk-doc and ${K}/sk-git with the .sk-git folder. What happens when a bot writes in a repository that has Skilled hooks and one that has none? Where does the factory state a rule a second time that can drift from the skill's?`],
  ['loops', 'the loop skill and the bots runtime', `Compare the feeder, the review rotation, the fix rounds, the limits and the stop rules (phases 004 and 006) with ${K}/system-deep-loop (research, review and loop modes, fan-out, convergence, the ledger) and with what ${K}/system-skilled-bots already has: queue, drain, retry, needs-you items, memory, chains, schedules, channels. What is rebuilt, what is reused well and where would two mechanisms fight over the same state?`],
  ['context', 'the context each bot gets', `Trace what text reaches the model for each planned bot, from the BOT.md body through ${K}/system-skilled-bots/runtime/lib (dispatch, prompt building, memory, notes, inputs) to the command line, for the locked Codex and Claude starts. For each bot list the pieces in order with their measured size in characters where they exist on disk. Judge them as a context engineer: is the task first and exact, is the stop condition checkable, is untrusted ticket and comment text marked and bounded, does the bot get the files it must read by name or must it search, is anything said twice or against another piece, what is missing that a person would need, and what would a retry know about the failed attempt? Propose concrete wording for the two weakest places.`],
  ['design', 'the design skills and the Figma path', `Compare phase 008 with ${K}/sk-design (above all the measured Style Reference), the frontend references in ${K}/sk-code and ${K}/mcp-tooling with its Figma transport and ${K}/mcp-browser-use. What of the capture, the measured values and the comparison exists already? Does the plan's list of what counts as a difference match how these skills measure?`],
  ['routing', 'routing, commands and settings', `Find out how a bot of the factory finds the right skill when no hook runs in its locked start: the skill advisor in ${K}/system-skilled-advisor, the command surfaces in .skilled/commands (above all bots:create, bots:run and the doctor commands), the runtime mirrors and the environment switches. How would a person set up a factory in a second repository with the commands that exist, step by step, and at which step do they get stuck? Which text in the skill's own README, SKILL.md, router and catalog must name the factory so that it is found?`],
]
phase('Study')
const studies = await parallel(AREAS.map(([id, what, job], i) => () => agent(`You study one area of a planned software factory: ${what}.${RULES}

Your job: ${job}
Write ${OUTDIR}/${id}.md: first what already fits, then each problem with evidence and the smallest amendment, the most important first.`, { label: `fit: ${id}`, phase: 'Study', model: id === 'context' || id === 'loops' || id === 'code' ? 'opus' : 'sonnet', effort: 'medium', schema: OUT })))
phase('Rank')
const ranked = await agent(`You rank the results of six studies of a planned software factory.${RULES}

The studies are the files ${AREAS.map(([id]) => `${OUTDIR}/${id}.md`).join(', ')}. Read them, open the evidence of every point you keep and drop what does not hold, what repeats an amendment that stands in the phase plans already and what solves no shown problem.
Write ${OUTDIR}/ranked.md: one numbered list of at most fifteen amendments, the most useful first. Each has: the problem in one sentence, the evidence, the exact change (file, place, new wording or function), the phase that owns it, the size (lines) and whether it changes a file that is built already. Then a short list of what you dropped and why. Then how the parts connect: at most twelve lines that say which skill does what for which bot.`, { label: 'fit: ranked list', phase: 'Rank', model: 'opus', effort: 'medium', schema: OUT })
phase('Attack')
const attacked = await agent(`You try to refute each amendment of ${OUTDIR}/ranked.md.${RULES}

For each number: open the named files and check that the problem is real today, that the change would solve it, that it breaks nothing in ${FP}/shared-contract.md or the built code in ${K}/system-skilled-bots/runtime/factory and its tests, and that a smaller change would not do. Default to refuted when the evidence does not carry it.
Write ${OUTDIR}/verdicts.md: per number hold, change (with the better wording) or refuted, with the evidence. In your report name the numbers per verdict and the five that matter most.`, { label: 'fit: attack', phase: 'Attack', model: 'opus', effort: 'medium', schema: OUT })
return { studies, ranked, attacked }
