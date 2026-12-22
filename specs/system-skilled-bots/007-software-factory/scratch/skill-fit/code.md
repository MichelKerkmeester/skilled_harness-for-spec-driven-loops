# Skill fit: code and review skills (phases 005, 006 and 009)

Read on 2026-12-22. "Ran" marks a command I ran myself. "Inferred" marks what I did not see happen. No bot and no model was run.
Short paths: `005`, `006`, `007` and `009` are the phase folders. `C` is `.skilled/skills/sk-code`. `core` is `C/sk-code-review/references/review-core.md`. `shared` is `C/shared/references`.

## 1. Short answers

- **Severity.** The same scale. The reviewer body sends the bot to `core` section 2 (`005/plan.md:180`, table at `:280`) and the parser takes P0, P1 and P2 only (`runtime/factory/rules/review.ts:17`).
- **Verdict.** The same decision in other words. P0 or P1 gives `changes-requested`, else `clear` (`review.ts:136`). sk-code says `REQUESTED_CHANGES` and `APPROVED` or `COMMENTED` (`.claude/agents/review.md:138-142`). Keep the factory words. The factory approves nothing (`review.ts:203`) and the word `APPROVED` under a pull request would say the opposite.
- **A repository without a Skilled folder.** Not supported by design. `007/plan.md`, "Steps a person takes", starts with "Skilled is in the repository" and setup itself runs from `.skilled/bin/bots.cjs`. A linked folder is enough. No change needed.
- **How rules reach a worker.** Three routes exist:
  - A Codex bot gets the absolute path of each pinned `SKILL.md` in the runtime tree (`runtime/lib/dispatch.ts:757`).
  - The locked reviewer gets copies in `job/input/` (`005/plan.md:91`).
  - Both kinds get `bots/<id>/AGENTS.md` inside the prompt (`runtime/lib/runner.ts:2434-2442`). Approval covers that file (`runtime/lib/approval.ts:97-102`).
- **What a bot has to read in a foreign repository.** `quality-gate.cjs --explain` on a `.py` and a `.mjs` file outside the hub gave the surface `UNKNOWN` and one checklist, `shared/universal/code-quality-standards.md` (ran). So the list is short:

| Bot | Files |
|-----|-------|
| Ticket, upkeep | `workflow-implement.md`, `workflow-verify.md`, `code-quality-standards.md` and what the gate output lists |
| Fixer | `workflow-debug.md`, `workflow-verify.md`, `code-quality-standards.md`, `fix-completeness-checklist.md` |
| Reviewer | `review-core.md` and the three checklists its floor names |

## 2. What already fits

- Reach, evidence, one case per finding and "P2 never blocks" are taken from `core` and not rewritten.
- The verdict is worked out by code, so no answer can contradict its findings. sk-code needs a checker script for that.
- The two sk-code checker scripts are left out for a measured reason (`005/plan.md`, "Why the two sk-code checkers are not used"). Settled.
- `head-reviewed` does what the M-1 gate does (`C/sk-code-review/references/pr-state-dedup.md`). M-1 needs git and a cache write, which the reviewer lacks. No rebuild worth removing.
- The fixer names `workflow-debug.md` and `workflow-verify.md` in the pinned folder. Its reproduce, cause and rerun steps repeat `shared/workflow-debug.md:52-60` in four lines. That is fine, because the body outranks a pinned skill.
- The red base test of the ticket and upkeep bots is the Baseline of `shared/workflow-implement.md:67`. Two fix rounds are stricter than the three of `workflow-debug.md`.
- Phase 009 asks sk-code's own `resolveChecklists` which file a rule governs. It builds no second detection.

## 3. Problems, most important first

### P1. A change in Markdown only can never end as `done`

- The bodies say "Run every command the job file names, then node ... quality-gate.cjs --worktree. If something fails, you have 2 fix rounds" and then `gave-up` (`005/plan.md:140` and `:226`, `009/plan.md:175`).
- The gate exits 2 with `NOTHING_CHECKED` on a Markdown file (ran on `007-software-factory/spec.md` and on a README). Exit 4 is `UNVERIFIED`. Neither is a failed check (`C/sk-code-quality/references/runner-contract.md:84-88`).
- `shared/workflow-verify.md:59-60` already says what to do with both. It names the Markdown-only change. The body outranks it.
- What goes wrong: `stale-docs` is a shipped chore and its normal result is a Markdown change. The bot sees a non-zero exit, spends both rounds and ends `gave-up` (inferred). Two of those pause the chore for 7 days. A docs ticket has the same end.
- The fixer can meet exit 4. It runs the gate from the runtime tree, so a required check of the repository's own config reads as untrusted there (`C/sk-code-quality/references/quality-config.md:207-213`).
- Smallest change, phase 005 T006 and T008, phase 006 T022 and phase 009 T012, one sentence after the gate command: "Exit 0 is good. Exit 2 means it had no code to check and exit 4 names what it could not check. Neither is a failure, so say it in your answer. Exit 1 and 3 are failures."
- The sentence "every command passed" at the end of each body then needs "or the gate ended with 2 or 4".

### P2. The reviewer gets the floor by name and not by content

- The only rule file it gets is `review-core.md` and it is told to follow sections 2, 3, 5 and 6 (`005/plan.md:180`, `:353`, T030).
- Section 6 names two families in two lines (`core:102-109`). The content sits in checklists that `core:158-165` calls floor too: security sections 2 to 6, code quality sections 2, 4 and 5 and test quality sections 2 and 4, plus the items that make a test unable to fail.
- The review router loads the security and code quality checklists on every review (`C/sk-code-review/ROUTER.md`, `DEFAULT_RESOURCES`).
- The body asks for a rule id in each finding. The ids stand in section 8, which it does not name. The only id it shows is the one in the example.
- What goes wrong: "changed behavior with no test" is a P1 in sk-code (`C/sk-code-review/assets/test-quality-checklist.md:61`) and nothing the bot reads says so. The rule id is also part of `findingKey` (`006/plan.md:263`), so an invented id weakens the match between two reviews (inferred).
- Smallest change, phase 005 T030: copy `security-checklist.md`, `code-quality-checklist.md` and `test-quality-checklist.md` from the runtime tree beside `review-core.md`. All four are 55 KB (ran `wc -c`). They are read as files, so the prompt limit does not move.
- T007, replace the sentence at `:180`: "Follow sections 2, 3, 5 and 6 of review-core.md and the floor table in section 8, with the checklist sections that table names. Take the rule id from there. Leave the default lens out, because you cannot see what this repository switched off."

### P3. The fixer can run the quality gate on the wrong tree

- The body says "Run the quality gate of the pinned sk-code-quality skill from that skill's own folder on the files you changed" (`006/plan.md:303`). Phase 008 has the same sentence (`008/plan.md:276`).
- The gate takes its root from the working directory. Started in the skill's folder with a file of another project, it stopped with `FILE_OUTSIDE_ROOT`, exit 3 (ran).
- What goes wrong: a bot that reads "from" as "go there" gets an error for every fix. With `--worktree` it would check the runtime tree and not the fix (inferred).
- Smallest change, phase 006 T022 and phase 008 with its recipe: "Stay in your working folder and run node <folder of the pinned sk-code-quality skill>/scripts/quality-gate.cjs --files <the files you changed>."

### P4. An unknown surface may stop the bot in most foreign repositories

- A Python, Go or plain Node repository has the surface `UNKNOWN` (`shared/stack-detection.md:42`, `:59` and `:181-182`). I ran it on two files outside the hub.
- For that case sk-code tells the reader to ask for the commands before changing code (`shared/workflow-debug.md:52`) or claiming anything (`shared/workflow-verify.md:55`). The bodies turn every question into `blocked`.
- What goes wrong: a careful bot ends `blocked` although the job file holds the commands (inferred). REQ-008 of phase 007 wants a second language to work with no change to a body, so it would show up there at the latest.
- Smallest change, one sentence in the bodies of 005, 006 and 009: "The commands in the job file are the verification commands sk-code asks for, so an unknown surface is no reason to stop."

### P5. The bots run the gate and skip the half it cannot decide

- Exit 0 says only that no blocker was found. The agent still owns each item of `judgment_required` (`runner-contract.md:16`).
- The quality mode loads each checklist the verdict lists (`shared/workflow-implement.md:119`). No body says so and the ticket and upkeep bots do not pin that mode.
- On a foreign file the gate listed `code-quality-standards.md` and left input validation, silent failures and four more to the agent (ran).
- What goes wrong: those P0 rules are first looked at by the reviewer. Each miss then costs one of two fix attempts (inferred).
- Smallest change, in the same sentence as P1: "Read each checklist it lists and judge the items it leaves to you."

### P6. The fixer repairs the cited line and not its twins

- sk-code turns a finding into a fix with `C/sk-code-review/assets/fix-completeness-checklist.md`: search for the same mistake and for the users of what changed. The instance-only path is closed for security, path and schema findings (`:46-55`).
- The fixer body says "Fix the cause and nothing else" (`006/plan.md:301`) and never names that list. The finding format drops `findingClass` and `scopeProof` of `core:126-127`, so nothing hints at twins.
- What goes wrong: the second review finds the same mistake in another file. That is a new key, so `finding-survived` does not fire. It takes the second attempt and the item ends `fix-attempts-spent` (inferred).
- Smallest change, phase 006 T022, step 4: "For a finding, follow sk-code-review/assets/fix-completeness-checklist.md in the same skill folder and repair the same mistake wherever this pull request brought it in."
- Do not add the two fields to the format. The fixer can search and the reviewer has no shell.

### P7. Phase 009 leaves out the one rule file every repository shares

- It takes rule files only from `modes[].quality.checklists` (`009/plan.md:73`, REQ-001). That list has 18 rows: 16 for the surface SKILLED, one for workflows and one for frontend files (ran).
- `code-quality-standards.md` governs every path. It is declared in `C/sk-code-quality/assets/quality-defaults.json` and not in the registry. A repository's own checklists come from its quality config (`quality-config.md:96`).
- What goes wrong: in a Python or Go repository only the workflow rules are left. Those files are protected, so the bot can report and fix nothing there. In Skilled the universal floor is never checked against the code.
- Smallest change, phase 009 T005 and REQ-001: take the rows with the seats `default`, `repo-config` and `hub-surface` that `resolveChecklists` already returns. A finding on a repository's own checklist stays a report.
- That changes the scope of a requirement, so the operator or the lead decides.

### P8. Two smaller sentences for the reviewer

- **Missing work.** `005/plan.md:181` makes missing required work a P1. The next line makes a finding without an input or caller a P2. A bot can follow either one. Add in T007: "For missing work the case is the sentence of the spec that is not met."
- **Second look.** The review agent must try to disprove each P0 and P1 before it reports it (`.claude/agents/review.md:365-384`). Here a false P1 starts a paid fix. Add in T007: "Before you report a P0 or P1, try to disprove it from the code. If you are still unsure, lower it to P2 and say why."

### P9. Skill text comes from two places in one prompt

- The ticket, upkeep and standards bots pin `sk-code` in the runtime tree and then read `workflow-*.md` under `.skilled/` of the clone (`005/plan.md:138` and `:225`, `009/plan.md:175`). The fixer reads both from the pinned folder (`006/plan.md:295`).
- What goes wrong: with a linked folder both are the same file. With a committed copy of another version the bot follows two versions of one skill. It can also write the second one.
- Smallest change, phase 005 T006 and T008 and phase 009 T012: use the fixer's sentence for the sk-code files. The spec-kit commands stay as they are.

### P10. Name the route for house rules of the locked reviewer

- Whether `--restricted` also drops the repository's `CLAUDE.md` is UNKNOWN. I found no measurement in phases 002 and 003.
- No new part is needed. The prompt already carries `bots/factory-review/AGENTS.md`.
- Smallest change, one line in the guide of phase 007: "House rules for the reviewer go in bots/factory-review/AGENTS.md, because its locked start may not read your project instructions."

## 4. Looked at and left alone

- No factory copy of the sk-code rules. The bodies and the job folder are enough.
- No `sk-code-review` pin for the reviewer. Its file tools probably cannot reach the runtime tree (`003/spec.md:291`, not tested there).
- No resolver run by the feeder for repository overrides. The reviewer keeps to the floor, which no override may change (`core:153`).
