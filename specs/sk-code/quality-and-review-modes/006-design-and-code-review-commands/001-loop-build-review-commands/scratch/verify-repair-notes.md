---
title: "Verify repair notes"
description: "What each repaired verify must prove, after the verify review of 2027-01-01 failed seven of eight."
trigger_phrases:
  - "verify repair notes"
importance_tier: "normal"
contextType: "general"
---
# Verify repair notes

The verify review failed seven of eight verifies. Only `land` passed. Nothing is pinned. Each row below is the proposed repair of the verify cell and its evidence bar in loop.md. Every check stays one inline command (`node -e '...'` or `python3 -I -c '...'`), as goal decision D3 asks. A pipe inside a cell is written `\|`. The long copies of the old verifies in spec.md and tasks.md become "the verify of <item> in loop.md exits 0".

| Item | The repaired verify proves |
|---|---|
| review-contract | The file names review-core.md, P0, P1, P2, `Review status:`, `Not checked:`, `Figma: NOT RUN` and the spec folder rule. Its question table has a row for each command. The fenced sample under the heading EXAMPLE REPORT passes check-review-final-line.js and check-review-findings.js. ROUTER.md, SKILL.md, README.md, quick-reference.md and the hub leaf-manifest.json name the file. validate_document.py prints no warning. |
| review-design-agent | The parsed `permission` block equals the one of review.md and denies write, edit, patch and task. The description says read-only, design and review. The body names review-contract.md, sk-code-frontend and LEAF. The parsed registry holds exactly one record review-design with tier LEAF and dispatcher /review:design. sync-agent-roster.cjs --check passes, and the three sk-doc checkers as today. |
| review-agent-update | The CORE WORKFLOW section loads review-contract.md. The OUTPUT FORMAT section says the form is the same with and without a spec folder. The registry record of review lists /review:code. The checkers as today. The real proof of the form is the trial. |
| review-commands | The yaml files are parsed. review-design.yaml `agents` is figma_reader (general-purpose, transport mcp-figma) then reviewer (review-design). review-code.yaml `agents` is one reviewer (review). No file of /review:code holds the word figma in any case. generate-command-routers.cjs --check passes, and the checkers as today. |
| routing-mirrors-docs | Counts are computed from disk and compared: the group rows of .skilled/commands/README.txt, each `**Group (n).**` line of README.md, the spelled totals of commands, groups and agents. README.md says Design (3) today and disk holds 4. Link targets are resolved with realpath. Content is checked with check-agent-mirror-sync.cjs, sync-agents.cjs, the three prompt sync scripts with --check and both doctor mirror checks. README.md, both agent READMEs and both orchestrate.md files name the agent. |
| trial-both-commands | Each PASS line carries `session=ses_...`. The verify runs `opencode session export <id>` itself and reads the runtime's own log. The first user message holds the current body of the command file. A `subagent` call names review-design or review, and its `<background-result>` says completed. The last text of the child session passes both report checkers and has at least one finding. No question tool call. No folder: no write or edit call, and every `snapshot.files` is empty. With folder: one write, to `<spec-folder>/scratch/review-<kind>-<date>.md`, and its content passes both checkers. The design run with a folder gets a Figma link, so a call to `general` comes before the reviewer, and the report holds Figma facts or `Figma: NOT RUN (`. |
| local-alignment | The bar becomes: the last run over the whole change came after the last shipped edit and left no open finding in scope. scope.json lists every shipped file of the Watch Set. findings.json has no finding without `outside_scope` or a `disposition` with a note. report.md is newer than each shipped file. |
| land | Passed. Unchanged. |
