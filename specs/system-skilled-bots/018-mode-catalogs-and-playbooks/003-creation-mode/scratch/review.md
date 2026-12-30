# Review - m-creation r2 (skilled-bot-creation docs)

Model: mistral-5-flash (session meta.json config.active_model). I changed no repository file.

## Findings

| # | Grade | Page and line | What is wrong | Proof | Repair |
|---|---|---|---|---|---|
| 1 | P2 | feature-catalog/feature-catalog.md:3 | Frontmatter description still lists only the definition contract, the checker and the recipes, while the H1 intro now also names the acceptance stub and the workflow file | Line 3 vs line 13 of the same file | Extend the frontmatter description like the intro |
| 2 | P2 | manual-testing-playbook/manual-testing-playbook.md:3 | Frontmatter description still says "writing a BOT.md", while section 7 now covers the files beside it too | Line 3 vs lines 71-73 | Extend the frontmatter description |
| 3 | P2 | feature-catalog/definition/acceptance-stub.md:38 and :51, feature-catalog/feature-catalog.md:81 | "The create mode may write the stub" is anchored to skilled-bot-creation/SKILL.md, which never mentions acceptance.json; its contract covers BOT.md only | No `acceptance` hit in that SKILL.md; row :51 cites it as the source | Soften the claim to what the contract supports, or add the stub to the create contract |

No P0 and no P1. Every other factual sentence of the eight pages checked out against the code: acceptance.ts (full), workflow.ts (full), chain.ts, installer.ts:2506 approveWorkflow, bot-check.cjs:232-261 and :362-370, bots.cjs:6036-6095 acceptanceRunVerb, :5662-5716 workflow verbs, :3626 workflowBarRefusal, :6526-6535 usage gates, recipe-instantiate.cjs, run-context.ts:39 EXIT_CODES, runner.ts:281 RunRequest kinds, request-drain.ts:696 chain start, the cited tests and fixtures, assets/bot-template.txt, commands/doctor/bots.md, commands/bots/create.md:19 and bots-create-auto.yaml:43.

## Scenario runs (block-lane, from the repository root)

| Scenario | Verdict | Compared with Expected |
|---|---|---|
| BOT-260 acceptance-bad-outcome-refused.md | PASS | First check `PASS: acceptance: bots/pb-acc/acceptance.json states what one run of pb-acc should produce`, no FAIL line, exit=0; second `FAIL: acceptance-invalid: bots/pb-acc/acceptance.json: expect.outcome must be completed, awaiting-decision or refused`, exit=1. Exact match; fails if the checker stopped refusing bad outcomes. |
| BOT-261 workflow-file-check.md | PASS | `PASS: workflow: bots/pb-pair.workflow.yaml parses as pb-pair with 2 step(s)`, `PASS: workflow-steps: ...`, `PASS: workflow-chain: ... the drain follows 2 step(s) from one under the step cap of 8, once an operator approves the file's sha256`, exit=0; then `FAIL: workflow.needs-cycle: bots/pb-pair.workflow.yaml: needs-cycle (one -> two -> one)`, exit=1. Exact match. |
| BOT-262 create-writes-bot-and-names-doctor.md | PASS | tail prints `Summarize the notes folder in five lines.`; checker prints `PASS: definition: bots/note-digest/BOT.md parses as note-digest`, `PASS: executor-bounds: ... runtime cli-codex within the executor's bounds`, `PASS: isolation: bots/note-digest/BOT.md: shared`, no FAIL line, exit=0. Exact match. Block only; see below. |
| BOT-009, BOT-010, BOT-011 (unchanged pages, writer claims in runs.md) | PASS | All three re-run and match runs.md: id-invalid exit=1 then pass exit=0; the three named FAIL lines exit=1 with strict identical; executor-kind-native exit=1 and run exit=4. |
| try2.md, try3.md (writer's fault proofs) | reproduced | try3: a fill through a linked recipe folder WROTE the bot, exit=0. try2: the gate over a folder holding only a link prints `FAIL: recipes-missing`, exit=2. |

## Dropped pages and reported faults

- Private recipe folder: covered by BOT-206 manual-testing-playbook/factory/private-recipe-folder.md (title line 2, --recipes-dir fill line 58, WROTE/COMMAND/exit=0 in Expected). Confirmed.
- AGENTS.md over its limit: covered by BOT-167 skilled-bot-execution/manual-testing-playbook/bot-identity/agents-md-approval-and-bounds.md:108 (`FAIL: agents-md-too-large: bots/pb-chat/AGENTS.md holds 9001 bytes, over 8192`, check exit=1) and :107 (run exit=4). Confirmed.
- Double alias: covered by BOT-164 .../alias-uniqueness-and-status.md:97 (`FAIL: duplicate-alias: bots/pb-two/BOT.md reuses alias ada from bots/pb-one/BOT.md`, exit=1). Confirmed.
- Recipe folder that is a link: drop reason confirmed. recipe-instantiate.cjs:107-109 loadRecipe joins and reads with no lstat (my try3 run wrote through a link, exit=0); the gate at :300-308 filters isDirectory(), so a linked folder is skipped, not refused (my try2 run: FAIL recipes-missing exit=2); the refusal exists only in the agent route, bots-create-auto.yaml:43 and create.md:19, which no bash block can execute. Both reported faults confirmed with file and line and reproduced in the lane.

## What the checks printed (block-lane /srv/agents/lead/bin/checks.md, BLOCK_EXIT=0)

- Playbook check: `PASS package=system-skilled-bots/skilled-bot-creation tier=FAIL_CLOSED scenarios=6 categories=1 operator=6 routing_gold_excluded=0 violations=0 warnings=0`; every bots package PASS; the remaining warnings are pre-existing PROMPT_UNSYNCED and BACKTICK_PATH_UNRESOLVED on hub and execution pages, none on creation.
- Catalog check: `catalog check exit=0`, `PACKAGE system-skilled-bots/skilled-bot-creation: PASS tier=fail violations=0`, all bots packages PASS; two pre-existing ignored_path_absent notes (app/target/release/bots-ui).
- Broken links of the bots skill: none printed.

## What I did not check

- No live create-mode conversation ran. BOT-262's conversation half is prose plus a block, the format the dispatch prescribed (r1.md:18,41); its block cannot fail if the mode's /doctor:bots handoff broke, so that claim rests on the writer's prose.
- `bots run <id> --acceptance --yes` and a live drain following an approved chain were not executed (they start executors); verified by code reading only.
- BOT-206, BOT-164, BOT-167 were read for coverage, not re-run in the lane. The agent route (bots-create-auto.yaml) cannot run in bash; read only.
- Language: the prose of all eight pages has no semicolon, no em dash, no packet, phase, task or finding label, and no real address or key (semicolons appear only inside bash blocks; the only email is the accepted playbook@example.invalid stand-in on the unchanged BOT-011 page).

Open: P0 0, P1 0, P2 3
