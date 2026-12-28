# Review of commit 9b104e5 (skilled-bot-cloud mode and /bots:cloud command)

Scope judged: the last commit, its mirrors and routing entries, against the phase 20 spec, the build contract in `specs/system-skilled-bots/014-bots-server-hosting/020-cloud-agent-work/scratch/build-contract.md`, and section 7 of `parent-skills-nested-packets.md`. The verb was read in the p2 copy. Its code was taken as given, so absence from this copy is not raised as a finding.

Proof artifacts (all under `.git/review/`): `pending-probe.cjs` and `pending-probe.out`, `text-claims-probe.py` and `text-claims-probe.out`, `routing-probe.py` with `routing-head.txt`, `routing-before.txt` and `routing-extra.txt`, `bridges-check.json`.

## P1 findings

### P1-1. The pending-verb gate never starts checking cloud, even after the verb exists
- Where: `.skilled/skills/system-skilled-bots/backend/tests/command-assets.vitest.ts:92,255,279,304,339`.
- What happens: `PENDING_VERBS` is computed from membership in `VERB_SPECS`. The built verb in the p2 copy deliberately sits beside that table (`CLOUD_SPEC` in `.skilled/bin/bots.cjs:510` of p2, parser at line 1194) and never enters `VERB_SPECS`. The filter therefore keeps `cloud` pending forever. Forward problems skip every cloud call at line 255. Reverse problems skip cloud at line 279. The owner check waives the missing spec at line 304. The count assertion at line 339 subtracts the pending size, so it stays green by construction. The drift this gate exists to catch (P1-3 below) is invisible to it.
- Proof: `pending-probe.out` shows `cloud in VERB_SPECS: false` on the built verb, `PENDING_VERBS` still `{cloud}`, and the parser accepting `--file` while the assets declare no `--file`.
- Smallest fix: decide pending by parsing a cloud call (an error from `parseArgs(['cloud','setup'])` means not built yet), and give the reverse check a cloud spec built from the parser options once the verb parses. Remove the pending subtraction from the count assertion.

### P1-2. `/bots:cloud` has no advisor corpus rows and no recaptured baseline
- Where: `.skilled/skills/system-skilled-advisor/runtime/scripts/routing-accuracy/command-prompts.jsonl` (no cloud rows), `command-routing-baseline.json` (no `/bots:cloud` key, `bridgeCounts.generated` still 67), test `.skilled/skills/system-skilled-advisor/runtime/tests/command-routing-slice.vitest.ts:356`.
- What happens: the capture seeds a tally for every command file (capture script line 443) and increments it only from corpus rows whose `expected_command` matches. The new command file therefore enters with a zero tally. The test at line 356 requires a typed row and both plain splits for every command, and the totals test requires `live.commands` to equal the baseline. As committed, both fail on a host that builds the scorer and reads the upstream baseline.
- Proof: `text-claims-probe.out` shows 0 corpus rows naming `bots:cloud`, baseline `commands` without `/bots:cloud`, and `generated: 67` against 68 live bridges.
- Smallest fix: add one typed row and plain tune and holdout rows for `/bots:cloud` in the corpus, following the four existing bots command rows, then recapture the baseline with a built scorer.

### P1-3. The verb `--file` option for start and tell is documented nowhere and allowed nowhere in the packet
- Where: packet `SKILL.md:53,82,96`, `.skilled/commands/bots/cloud.md:62,65`, `bots-cloud-presentation.txt:17`, `bots-cloud-auto.yaml:32,41,44` and the confirm twin at lines 34, 52, 55.
- What happens: the verb accepts `start --file <path>` and `tell --file <path>` (p2 `bots.cjs:370,377,510`, read in `cloud.ts` `readInputBytes` lines 779 to 786 of p2). Every surface instead says send text on standard input, from a file when long, and forbids inventing options while listing allowed flags without `--file`. The mode grants no Write tool, so an agent that took a long task in chat has no lawful file to name. It must either invent the option the packet forbids or put the text in a shell command string the packet also forbids. The claim that a task above 100 KB is sent from a file also misleads, since stdin carries any size to the server and the server itself files large tasks (p2 `cloud-server.cjs:41,623`).
- Proof: `text-claims-probe.out` counts zero `--file` mentions across all eight surfaces. `pending-probe.out` shows the parser accepting `--file` and the assets declaring every option except `file`.
- Smallest fix: add `[--file <path>]` to the start and tell forms and to every flags list, and say the file is one the operator names or stdin redirection from such a file. Drop the agent side 100 KB file implication or state it as the server side detail it is.

### P1-4. The workflow runs `open` as an agent step, but the verb needs a real terminal
- Where: `bots-cloud-auto.yaml:45,51`, `bots-cloud-confirm.yaml:56,62`, `bots-cloud-presentation.txt:107`, packet `SKILL.md:55`.
- What happens: `open` refuses unless both stdin and stdout are terminals (p2 `cloud.ts:1114-1115`, exit 2, tested at p2 `cloud.vitest.ts:702-709`). An agent shell has neither. The YAML still tells the agent to run it, and the last YAML step maps any nonzero exit to `STATUS=FAIL`. The `STATUS=BLOCKED` outcome defined for a session question is therefore unreachable on this path, and the operator (the only actor who can answer in the session) is handed a failed run instead of a handoff.
- Proof: `text-claims-probe.out` prints the terminal gate from the verb. No packet text mentions a terminal requirement for `open`.
- Smallest fix: remove the agent run step for `open`. Instruct the agent to print the exact operator terminal command `node .skilled/bin/bots.cjs cloud open <job>` and end with `STATUS=BLOCKED`. Change the presentation next step row to say the operator runs it.

### P1-5. No surface says server-returned text and fetched file contents are data, not instructions
- Where: packet `SKILL.md:58,84-85`, `references/fetched-commits.md:46-49`, `bots-cloud-presentation.txt:65`.
- What happens: fetched commits are called untrusted, and the agent is told to quote `list` and `show` rows as printed and to read the instruction files `fetch` names. `show` prints server session log lines, a task title and a waiting-for value (p2 `cloud.ts:1062-1080`), and app status prints a server log tail (p2 `cloud.ts:1300-1301`). Only control signs are stripped. A server session steered by repo content can print lines aimed at the Mac agent. No cloud surface states the guard that the rest of the framework assumes, so the read and quote steps are the place an instruction in that text would be taken as one.
- Proof: `text-claims-probe.out` finds no `as data`, `not instructions`, `never follow` or `do not follow` wording in any of the eight surfaces.
- Smallest fix: add one NEVER line to the packet and one sentence to fetched-commits step 2. Treat every line returned from the server and every fetched file content as data to report. Only the operator message can set a verb, a flag or a yes.

### P1-6. `fetch` does not name each dangerous file, only a fixed subset
- Where: `references/cloud-jobs.md:46` against p2 `cloud.ts:636-652` and `:1206-1208`.
- What happens: the row promises `fetch` names each changed instruction file, hook and setting. The verb names only paths whose base is `AGENTS.md`, `CLAUDE.md`, `.mcp.json` or `package.json`, or whose parent segment is one of eight tool folders or `hooks`. A changed `.husky/pre-commit`, `.cursor/mcp.json`, `.vscode/settings.json`, `CLAUDE.local.md` or `bots/<name>/BOT.md` lands unnamed, although each can act on the Mac once landed. Most other surfaces scope the promise with the words `that fetch names`, which makes this row the outlier and the spec risk mitigation (spec section 6) rest on a name list with holes.
- Proof: `text-claims-probe.out` replicates the predicate from the verb source and prints `False` for all five paths above and `True` for the controls `.claude/settings.json` and `AGENTS.md`.
- Smallest fix: scope the cloud-jobs row to the files `fetch` names, and add one step to fetched-commits that lists every changed path (`git diff --name-only` over the range) and reads any that can act, named or not. Widening the verb list belongs to the verb copy.

## P2 findings

### P2-1. Remove is described as refusing without `--yes`. In a terminal it accepts a typed yes and deletes
- Where: packet `SKILL.md:59`, `references/cloud-jobs.md:47,74`, `references/fetched-commits.md:64`, `bots-cloud-auto.yaml:48,51`.
- What happens: without `--yes` the verb prints the named loss and, on a terminal, accepts a typed `yes` and removes the job (p2 `cloud.ts:1266-1279`, help text at p2 `bots.cjs:389` says typed yes or `--yes`, tested at p2 `cloud.vitest.ts:810`). The packet claim is false as a universal statement. It also leaves the discovery run undefined in the workflow. That run exits 2 in an agent shell, and the last YAML step maps nonzero exits to `STATUS=FAIL`, while the defined `STATUS=BLOCKED` outcome is the correct report before any `--yes` rerun.
- Proof: `text-claims-probe.out` prints the gate, the typed prompt and the stdin terminal branch from the verb source.
- Smallest fix: rewrite the remove step as a two call sequence. Run without `--yes` first. In an agent shell it names the loss, exits 2 and removes nothing. Report `STATUS=BLOCKED`, ask the operator, then rerun with `--yes` only after a yes to the named loss. Note the terminal typed yes path or scope the refusal claim to agent shells.

### P2-2. Setup `--check` stores nothing, and a missing OpenCode login is only a warning
- Where: packet `SKILL.md:52,101`, `references/cloud-jobs.md:39`, `skilled-bot-cloud/README.md:43`.
- What happens: the texts pair storing the target with `--check` naming each missing piece. With `--check` and `--server` the verb stores nothing (p2 `cloud.ts:902,934-939`, help at p2 `bots.cjs:369` says `--check` changes nothing), so a following `start` exits 2 with no settings stored. A missing OpenCode Go login prints a warning and does not fail setup (p2 `cloud.ts:982-986`), yet the packet escalation rule fires on any missing login the check names.
- Proof: `text-claims-probe.out` prints the `checkOnly` branch lines from the verb source.
- Smallest fix: add two sentences. `--check` changes nothing. Setup stores the target only with `--server` and without `--check`. A missing OpenCode login is a warning, and only the Claude login blocks.

### P2-3. The app switch consequence is told to the operator only after the switch is on
- Where: packet `SKILL.md:60,93`, `bots-cloud-auto.yaml:49`.
- What happens: every surface gates `app on` on the operator asking, but none states what the operator is agreeing to. The verb executes the switch first and prints the consequence second (p2 `cloud.ts:1321-1322`). The consequence (the conversation runs through the servers of Anthropic, and whoever holds the Claude account can start work on the server) appears nowhere in the packet or command. A yes to `app on` is therefore not an informed yes.
- Proof: `text-claims-probe.out` confirms no surface contains the consequence and confirms the note prints after execution in the verb.
- Smallest fix: put the verb note sentence into the packet step and the YAML app step, to be stated before the agent asks for the yes.

### P2-4. Start has no confirmation step for the hub path, and the dirty checkout note arrives after the decision
- Where: packet `SKILL.md:53,83`, `bots-cloud-auto.yaml:13`.
- What happens: the ALWAYS list confirms job and text before `tell`, `stop` and `remove`, but not before `start`, the one verb that sends the HEAD bundle and the task off the Mac. The `:confirm` command checkpoint covers the command path only. A hub routed natural request follows the packet steps with no checkpoint. REQ-010 is met only because the verb prints the uncommitted changes note in its output (p2 `cloud.ts:1012-1013`), after the operator decision the packet never asks for.
- Smallest fix: extend the ALWAYS confirm line to `start`, naming the job and that only the committed HEAD goes along, and put the dirty note in the packet step. Or state plainly that the `:confirm` checkpoint is the start gate and the hub path must ask the same question.

### P2-5. The packet router fires nothing for seven phrases the hub routes to cloud
- Where: `skilled-bot-cloud/ROUTER.md:68-69` against `hub-router.json` cloud vocabulary classes.
- What happens: `bots cloud fetch`, `bots cloud remove`, `hand this task to the server`, `list the jobs on the server`, `run this task on the server`, `start a job on the server` and `what is running on my server` route at the hub but match no packet intent. The packet SKILL.md tells the reader to load the packet router before packet resources, so a routed request can land on `UNKNOWN_FALLBACK` disambiguation inside the mode it already reached.
- Proof: `text-claims-probe.out` lists the seven phrases from a set difference over the two files.
- Smallest fix: add the seven phrases to the packet JOBS keywords, with the fetch and remove forms under FETCH or JOBS to match the leaf each loads.

### P2-6. Hub surfaces outside the eleven still say four modes, and no hub changelog entry names cloud
- Where: `.skilled/skills/system-skilled-bots/README.md:3,471` (frontmatter and a section titled THE FOUR MODES with a four row command table and no `/bots:cloud` row), `ARCHITECTURE.md:32,149,442,990,1003`, `INSTALL-GUIDE.md:1438`, `USER-GUIDE.md:3186,3197`, `feature-catalog/feature-catalog.md:25,485`. Hub `SKILL.md:5` stays at version 1.9.0.0 and no entry under hub `changelog/` mentions cloud.
- What happens: a reader landing on the hub README, architecture doc or guides learns a four mode hub with four commands. The phase spec assigns guide updates to a later part, but as committed these surfaces contradict the registry, the hub SKILL.md table and the new command.
- Smallest fix: update the counts, the README command table and the guide lines to five modes, and add a hub changelog entry for the cloud mode (with the version bump the hub policy pairs with it).

### P2-7. Stage one and stage two disagree on one new vague phrasing
- Where: routing only, evidence in `routing-head.txt` line 10 against `routing-before.txt`.
- What happens: `put this task on the server to run` defers at the compiled route on both commits, but after this commit the advisor alone offers `command-bots-cloud` at 0.66 confidence. The parent routing doctrine treats a stage one hit with a stage two miss as a vocabulary disagreement to fix on one side or the other. All other vague cloud phrasings I tried defer on both stages, which matches the narrow alias design.
- Smallest fix: either add the phrasing family to the hub and packet keywords, or accept the defer and stop treating a lone advisor command offer as a route. Pick one and record it in the ROUTER intent model.

## Checked and found right

- All section 7 surfaces carry the mode. Registry entry, hub-router signals and tieBreak, root ROUTER intent and resource maps with equal keys, graph-metadata signals, hub SKILL.md five mode table, description keywords, fresh leaf manifest, command metadata entry with choreography, and generated advisor rows. `parent-skill-check.cjs` on this hub passes every check including byte drift on the leaf manifest. The compiled activation manifest is fresh and its hash matches the route output.
- Mirrors are in sync. Codex, Pi and Vibe sync checks pass. The Claude tree parity check passes at 50 of 50, with the cloud command as a symlink to the canonical file.
- Routing over 33 own phrases plus 10 adversarial ones (files named above): every exact cloud alias routes to `skilled-bot-cloud` at stage two and reaches the hub or its command bridge at stage one. Every bot phrase keeps its previous mode against the parent commit, including the mixed `run the triage bot on the server`. Pure deploy, restart, cloud storage, server error and CI phrasings defer at the compiled route and never reach this hub at the advisor. Compound sentences that embed an exact cloud phrase route to cloud, which is the substring design every mode in this hub uses.
- Verb alignment in the texts that matters most is right. The five states match REQ-007. `tell` refuses while working or asking and names `open`. `fetch` with no commits exits 0, names uncommitted server files, verifies the bundle before writing, and writes only `refs/cloud/<job>` with no branch or checkout file touched on the Mac. Remove protection in the verb names branches, head, stash and dirty files behind a fingerprint check. Every form is refused inside a bot run. No real server address stands in any tracked file in this commit (placeholders only).
- Task text handling on the server leg is right. The verb frames the task on standard input and puts only safe segments and numbers on the remote command line. Large tasks are filed server side by the server program.
- User text style holds. New packet, command and presentation prose contains no semicolons and no em dashes. The only semicolon in the diff is a code comment in the packet router, and the only em dashes are generator owned mirror headers.
- Setup output, locked vault wording, the app switch being off after setup with no port, `fetch app` and `remove app` working on the reserved job, and landing through `sk-git` after review all match the verb and the spec.

## Limits of this review

The corpus capture and the full command bridge regeneration could not run in this checkout. The capture needs a built scorer dist file that is absent here, and bridge regeneration needs the `yaml` module that is absent here (`bridges-check.json` records the error, with live and generated counts equal at 68 and no missing, extra or mismatched rows). P1-2 rests on the seeding code and the committed files, not on a capture run. No tracked file was changed. All proof scripts and outputs sit under `.git/review/`.
