# Second review of the cloud mode state at c6705d4

Scope: the last two commits as one state. That is 9b104e5 and c6705d4. Judged against the phase 20 spec, the build contract, and section 7 of parent-skills-nested-packets.md. The verb was read in the f2 copy at 5dd657d. Its code stands for reading there. Absence of the verb from this copy is not raised as a finding.

Proof artifacts under .git/review/: repairs-probe.py and repairs-probe.out. pending-probe2.cjs with pending-f2.out and pending-local.out. routing-probe2.py with routing-head2.txt and routing-before2.txt. bridges-check2.out.

## Repair verification for the first report

### P1-1 pending verb gate. Holds

- The test at .skilled/skills/system-skilled-bots/backend/tests/command-assets.vitest.ts:96 now decides built state by parsing a cloud call. The spec at lines 106 to 114 is built from usage lines once a cloud call parses. The pending skip at line 284 and the owner waiver at line 333 go quiet once the verb exists. The count check at line 368 is no longer reduced by a pending size.
- Proof: pending-f2.out runs the same logic against the f2 verb. parseArgs for cloud setup parses with no error. cloudSpec returns check, file, json, key, name, server and yes. That set equals the parser allowedFor union in the f2 bots.cjs. Real assets give forward problems none and reverse problems none. Renaming start --file to --bogus in both YAML files gives a forward problem in each file. Renaming every --file mention to --gone gives a reverse problem that names cloud --file. The spec key count is 32 and owners plus CLI only is also 32.
- Caveat worth recording: the reverse check counts an option named anywhere in a step text. Dropping only the command form while prose mentions stay does not fail. That matches the test header wording about naming by a step. The usage derived spec also only works while usage cloud lines carry every option. Both hold for the f2 verb today. pending-local.out shows the dormant state in this copy. CLOUD_BUILT is false here because this copy has no cloud verb yet.

### P1-2 corpus rows and baseline. Holds

- command-prompts.jsonl now has cmd-bots-cloud-typed-01, cmd-bots-cloud-plain-tune-01 and cmd-bots-cloud-plain-holdout-01 for /bots:cloud. The baseline has a /bots:cloud entry with typed rows 1 top1 1, plain tune rows 1 top3 1, and plain holdout rows 1 with top1 0 and top3 0.
- sha256 of the corpus file in repairs-probe.out equals the baseline corpusSha256 aa606cf334e76b21484783264d197f9b5d3c78030c505be67e602f5b8bbb4b0b. The test comment records that capturedAtSha is not compared.
- bridges-check2.out shows status agreement with NODE_PATH pointed at the backend node_modules for the yaml module. Counts are live 68 and generated 68 with no missing, extra or mismatched rows.
- Every non-cloud change from 669edcf to HEAD is listed here with its cause. Cause for all of them is one new typed cloud row, one new tune cloud row and one new holdout cloud row, plus one new command bridge.
  - bridgeCounts.commandMetadata 31 to 32. bridgeCounts.generated 67 to 68. bridgeCounts.typescriptActive 51 to 52. bridgeCounts.pythonActive 57 to 58. doctorRoutes stays 36.
  - capturedAtSha 70ecc7a6558 to 9b104e5aa36. corpusSha256 changes to the hash above.
  - metrics.typed_recall_at_1 correct 29 to 30 and total 49 to 50.
  - metrics.typed_reach_top3 correct 33 to 34 and total 49 to 50.
  - metrics.plain_recall_at_1 tune total 52 to 53 with correct still 16. Holdout total 49 to 50 with correct still 3.
  - metrics.plain_reach_top3 tune correct 20 to 21 and total 52 to 53. Holdout total 49 to 50.
  - metrics.agreement correct 4 to 5 and total 11 to 12.
  - attachedMetrics.typed own 29 to 30, combined 48 to 49 and total 49 to 50.
  - attachedMetrics.plain tune attached 16 to 17, combined 32 to 33 and total 52 to 53. Holdout total 49 to 50.
  - attachedMetrics.plain_stages tune total 52 to 53, ownerLed 21 to 22, routed 21 to 22, withCommand 16 to 17 and attached 16 to 17.
  - attachedMetrics.plain_stages holdout total 49 to 50 and neither 39 to 40.
  - attachedMetrics.plain_by_family bots tune attached 1 to 2, combined 2 to 3 and total 5 to 6. Holdout total 4 to 5.
- No other command row changed. No other family changed. repairs-probe.out lists 60 changed leaves from 669edcf to HEAD. Twenty five carry a cloud key. The thirty five above are the rest.

### P1-3 --file for start and tell. Holds

- --file is present in SKILL.md, README.md, cloud-jobs.md, cloud.md, both YAML files and the presentation. Counts are in repairs-probe.out. The 100 KB claim and the words from a file when it is long are gone from every surface.
- The f2 parser accepts --file for start and tell only. Bots.cjs lines 370 and 377 in f2 show both forms. cloud.ts readInputBytes reads the named file or standard input.

### P1-4 open runs in a terminal. Holds with one wording residue

- Both YAML files now say do not run open and print the operator terminal command with STATUS=BLOCKED. SKILL.md lines 55 and 69 and the NEVER line at line 100 say the same. No surface tells the agent to run open.
- One residue is new finding P2-3 below about the presentation next step table.

### P1-5 server text is data. Holds

- SKILL.md lines 58, 86 and 97 state the guard. Fetched-commits.md line 48 states it. Cloud-jobs.md line 88 states it with singular wording. Both YAML files state it in the invariant and in the fetch step.

### P1-6 fetch naming. Holds

- Cloud-jobs.md lines 46 and 72 now scope the promise with it knows. The diff step is present in SKILL.md, README.md, both references and both YAML files.
- The f2 verb also widened its predicate. repairs-probe.out replicates it. The five first round paths .husky/pre-commit, .cursor/mcp.json, .vscode/settings.json, CLAUDE.local.md and bots/x/BOT.md all return True now. Controls .claude/settings.json and AGENTS.md also return True.
- One residue is new finding P2-5 below about the undefined range.

### P2-1 remove typed yes. Holds

- The universal refusal claim is gone. SKILL.md line 59, cloud-jobs.md lines 47 and 74, fetched-commits.md line 65, both YAML files and the presentation scope the refusal to agent shells. Each notes the typed yes path in an operator terminal. Each maps the agent shell loss case to STATUS=BLOCKED.
- The f2 verb matches. Cloud.ts lines 1563 to 1570 print the named loss and throw exit 2 with nothing removed when no yes is confirmed. A terminal stdin typed yes confirms.

### P2-2 setup --check and OpenCode warning. Holds in substance with one residue

- Every flag listing surface now says --check changes nothing, stores only with --server and without --check, and calls a missing OpenCode Go login a warning with only the Claude login blocking. The escalation line in SKILL.md line 107 matches.
- One residue is new finding P2-2 below about early exit branches and a bad key file.

### P2-3 app switch consequence. Holds

- The consequence sentence appears before the yes in SKILL.md lines 60 and 92, README.md lines 49 and 74, cloud-jobs.md line 80, cloud.md line 21, both YAML app steps and the presentation next step row. The f2 verb prints that sentence at cloud.ts line 1614 after switching. The packets now warn before asking.

### P2-4 start confirmation and dirty checkout. Holds as repaired

- SKILL.md lines 53 and 83, both YAML start steps and the presentation name the job and say only the committed state goes along before start. The confirm checkpoint still gates the command path. The auto path treats the operator request for exactly this start as its yes. The f2 verb prints the uncommitted note at cloud.ts line 1209 before pushAndStart at line 1212.

### P2-5 packet router phrases. Holds

- Packet ROUTER.md lines 40 and 68 now carry bots cloud fetch, bots cloud remove, hand this task to the server, list the jobs on the server, run this task on the server, start a job on the server, what is running on my server and put this task on the server. Fetch forms load the fetched-commits leaf through the FETCH intent.

### P2-6 four mode surfaces. Still open on purpose

- Hub README.md line 471 still heads a section THE FOUR MODES. ARCHITECTURE.md lines 32, 149, 442, 990 and 1003 still say four modes. INSTALL-GUIDE.md line 1438, USER-GUIDE.md lines 3186 and 3197 and feature-catalog.md lines 25 and 485 still say four modes or four commands. Hub SKILL.md line 5 is still version 1.9.0.0 with no cloud changelog entry.
- The brief states that a later step writes the guides. This is recorded as planned open work and not counted as a new finding.

### P2-7 stage disagreement on put this task on the server to run. Holds at the compiled stage

- routing-head2.txt shows compiled route single to skilled-bot-cloud for put this task on the server and for put this task on the server to run. routing-before2.txt at 9b104e5 shows compiled defer for both phrases with advisor command-bots-cloud at 0.66 for the longer phrase. The advisor value is unchanged. The compiled stage now agrees.

## New findings

### P1-1 The mode grants unrestricted Write while its contract allows only a private temp file

- Where: .skilled/skills/system-skilled-bots/skilled-bot-cloud/SKILL.md:4. .skilled/skills/system-skilled-bots/mode-registry.json:107. .skilled/commands/bots/cloud.md:4. Against README.md:21, cloud.md:72 and bots-cloud-auto.yaml:21.
- What happens: the repair moved Write from forbidden to allowed in the cloud registry entry. The packet frontmatter and the command frontmatter grant the same tool. The prose at README.md:21 says Write only for a private temp file outside the repository and says no edit tool. Cloud.md:72 says the mode carries Write only for that file and never edits repository files. The YAML invariant at bots-cloud-auto.yaml:21 allows only the named cloud verbs and the named files. A Write grant has no path scope in any of these files. The agent in this mode can create or overwrite tracked files such as a BOT.md or a settings file. That bypasses the bots-cli design of this hub. The three other bots-cli modes forbid Write at mode-registry.json lines 48, 68 and 88. Only the template scaffold mode allows Write and it forbids Bash. The registry also carries no writeScopeNote. The checker at parent-skill-check.cjs lines 742 to 752 recognises that field as the declaration for a scoped Write. Sk-code uses it for its review cache mode. Cloud declares mutatesWorkspace true so the checker passes it. That is why parent-skill-check is green while the contract text is not held by the grant.
- The intended use is also not made private by any allowed step. No cloud surface mentions chmod, a mode or mktemp. The registry bashAllowlist at mode-registry.json:110 holds only the cloud command. A Write created temp file takes default permissions. The word private in the prose therefore promises more than the steps deliver.
- Proof: repairs-probe.out prints the registry rows for all five modes and the frontmatter lines. Grep for chmod, 0600 and mktemp across the packet, cloud.md and both YAML files returns no hits.
- Smallest fix: remove Write from the cloud allowed list and put it back in forbidden in mode-registry.json. Remove it from SKILL.md line 4 and cloud.md line 4. Delete the Write-only claims at README.md:21, cloud.md:72 and the packet changelog line that names the Write tool. The heredoc standard input path and an operator named --file path already stand in every surface and need no Write tool.

### P2-1 A refused tell has no STATUS path in the YAML files

- Where: .skilled/commands/bots/assets/bots-cloud-auto.yaml:44,51,56 and bots-cloud-confirm.yaml:55,62,68. Against f2 cloud.ts:1325 and 1328.
- What happens: the tell step says tell refuses while the job works or asks a question and names open. The verb throws exit 2 with a message that names open. The last step then maps every non-zero exit to STATUS=FAIL. The only exception named there is a remove call without --yes. The output block on line 56 defines STATUS=BLOCKED for a session the operator must answer by running open. An agent that follows the last step literally reports FAIL for a defined refusal that the output block calls BLOCKED. The report step on line 50 also says asks hands the operator the open command.
- Proof: line by line from the three lines in each YAML file and the two throw lines in the f2 verb.
- Smallest fix: add a tell refusal that names open to the exception clause in the last step of both YAML files, in the same words as the remove exception.

### P2-2 Setup wording promises each missing piece and omits the bad key case

- Where: .skilled/skills/system-skilled-bots/skilled-bot-cloud/SKILL.md:52. references/cloud-jobs.md:39. README.md:43. Against f2 cloud.ts:1116,1146,1153.
- What happens: the texts say --check names each missing piece. The verb returns at missing settings before any connection or login check when no server is stored at cloud.ts:1146. It returns at missing connection before any login check at cloud.ts:1153. Those branches name one missing piece only. The texts also say setup stores the target only with --server and without --check. The verb also withholds the store when the --key file does not exist at cloud.ts:1116. An agent that gave a bad key path tells the operator the target is stored. A later start then fails with no settings stored.
- Proof: line by line from the verb branches above. repairs-probe.out prints the checkOnly and keyFileBad lines.
- Smallest fix: change the setup sentences to say --check changes nothing and reports the first missing piece in order. Add that setup stores only with --server, without --check and with a key file that exists.

### P2-3 Presentation next step for asks names a slash command for a terminal step

- Where: .skilled/commands/bots/assets/bots-cloud-presentation.txt:108. Against bots-cloud-auto.yaml:45 and SKILL.md:55.
- What happens: the table row for a job in the asks state suggests /bots:cloud open with job. Its reason says the operator runs it in their own terminal. A slash command runs in the chat session. In that session the workflow only prints the terminal command and ends BLOCKED. An operator who follows the suggested command column in a terminal has no such command to run. An operator who follows it in chat gets the same BLOCKED print again.
- Proof: the presentation row against the YAML open step and the SKILL open step which both print the node terminal command.
- Smallest fix: replace the suggested command cell in that row with the node terminal command from the YAML step.

### P2-4 Confirm wording still says the workflow stops once

- Where: .skilled/commands/bots/cloud.md:88 and bots-cloud-presentation.txt:43. Against bots-cloud-confirm.yaml:56,58,59,60.
- What happens: both texts say the confirm workflow stops once at the checkpoint. The confirm YAML also stops to print the open command and end BLOCKED, stops to ask for a yes to a named remove loss, stops before app on for the consequence yes and stops before landing. The repair added those stops. The once wording now understates the operator stops in the confirm path. The direction is safe because the extra stops ask first.
- Proof: the two once lines against the four stop steps in the confirm YAML.
- Smallest fix: delete the word once in both places or list the later stops next to the checkpoint sentence.

### P2-5 The fetched range for the diff step is never named

- Where: .skilled/skills/system-skilled-bots/skilled-bot-cloud/references/fetched-commits.md:48,57. The same wording stands in SKILL.md:58,70, cloud-jobs.md:62,72, README.md:47,59,71 and both YAML fetch steps.
- What happens: every surface tells the agent to list changed paths with git diff --name-only over the fetched range. No surface writes the range. The fetch verb output at f2 cloud.ts:1444 to 1449 prints the ref, the commit count and the warning paths. It does not print the base. The base stands only in show output at f2 cloud.ts:1281. An agent must invent the range from a second command that no step names. A wrong range such as the last commit only would miss an acting file from an earlier fetched commit.
- Proof: grep for git diff --name-only gives the undefined wording in all nine places. The fetch output lines above contain no base.
- Smallest fix: write the range once in fetched-commits.md step 2 as the base from show to refs/cloud/job and keep the short wording elsewhere.

## Checked and found right

- Routing over 38 own phrases at HEAD against the same 38 at 9b104e5. Every exact cloud alias routes compiled to skilled-bot-cloud. Pure bot phrases keep their old modes at the compiled stage. Pure deploy, restart, cloud storage, server error and CI phrases defer at the compiled stage and never reach this hub from the alias. Advisor values for deploy and bot phrases are unchanged between the two states. The only compiled changes are the put alias phrases and compound sentences that contain an exact cloud alias beside a second intent. The holdout corpus phrase stays a recorded miss at both stages.
- Mirrors and generated files hold. Codex, Pi and Vibe sync checks pass at 50 prompts each once NODE_PATH points at yaml. Claude parity passes at 50 of 50. Command bridges agree at 68. Routing projection check is fresh. Parent-skill-check on this hub ends OK with 0 warnings. The leaf manifest is fresh by that gate. Compiled route answers carry the cloud resources.
- Verb alignment holds apart from the findings above. The five states match the verb. Tell refuses while working or asking and names open. Fetch writes only the ref and exits 0 with no commits. Remove names the loss behind the fingerprint and exits 2 in an agent shell. Start prints the dirty note before it sends the committed state. Setup stores an owner only settings file. The app switch text matches cloud.ts:1614.
- Task text handling holds on the server leg. Start and tell take standard input or a --file file. No surface puts task text as a shell argument to the verb. The heredoc path delivers text on standard input to the local command.
- User text style holds in the repair diff. Added packet, command, YAML and presentation lines contain no semicolon and no em dash. No real server address stands in a tracked cloud file. Placeholders only.
- No locked vault, login printing or instruction taking hole was found in the repaired texts. Server returned lines are now named data in the packet contract, the fetched-commits leaf and both YAML files.

## Limits of this review

The pending gate proof simulates the test logic against the f2 CLI. This copy has no cloud verb by the separate copies design. Full vitest suites were not run in this checkout. The cloud parts of the command-assets logic were run in the probe instead. Sync and bridge checks need the yaml module from the backend node_modules through NODE_PATH in this checkout. No tracked file was changed. All proof scripts and outputs sit under .git/review/.
