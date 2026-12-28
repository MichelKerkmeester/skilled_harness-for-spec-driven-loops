# Third review of the cloud mode state at ae18003

Scope: the last commit only (ae18003, 11 files), judged finding by finding against the second report at ../r3b/.git/review/report.md. Verb facts were read in the f2 copy (5dd657d plus d4e781d, the node-eval fix). Per the brief, the absence of the fetch diff line from the verb is not a finding, because that verb repair is still being written.

## Repair verification for the second report

### Earlier repairs (P1-1 to P2-7 of round one). Untouched and still holding

- The last commit touches none of the surfaces those repairs stand on (pending test gate, corpus and baseline, --file wording, open-in-terminal rules, server-text-is-data guards, fetch naming, typed-yes scoping, app-switch consequence, start confirmation, packet router phrases). Spot checks hold: "it knows" at cloud-jobs.md:46,74, `git diff --name-only over the fetched range` gone everywhere (see P2-5 below), advisors corpus and bridges untouched by this commit.
- P2-6 (four modes in the hub guides) remains planned open work for the later guides step, exactly as round two recorded it. Not counted.

### P1-1 Write grant. Holds

- mode-registry.json:107-108 now allows Read, Bash, Grep, Glob and forbids Write, Edit, Task. SKILL.md:4 and cloud.md:4 carry the same list with no Write. README.md:21 says "No write or edit tool". The changelog line naming the Write tool is deleted.
- Grep for Write and for "private temp" over the whole packet, cloud.md, both YAML files and the presentation returns no cloud hit (only the separate bots:create surfaces mention Write). No surface still sends a chat task to a temp file for --file.
- parent-skill-check on the hub ends OK with 0 warnings. The .claude command mirror is a symlink to cloud.md and matches. The Codex, Pi and Vibe prompts are thin generated pointers that name cloud.md as the single source and carry no tool list of their own.

### P2-1 refused tell STATUS path. Holds

- Both YAML files now end the tell refusal in BLOCKED: bots-cloud-auto.yaml:51 and bots-cloud-confirm.yaml:62 add "or a tell refusal that names open, which ends with STATUS=BLOCKED" to the exception clause, beside the remove exception.
- The verb matches: cloud.ts:1325 and 1328 in f2 throw exit 2 naming open for a working or asking job.

### P2-2 setup wording. Holds in part, with one new residue

- The two named defects are repaired on every surface: "--check changes nothing and reports the first missing piece in order" and storing only "with --server, without --check and with a key file that exists" (SKILL.md:52, README.md:43, cloud-jobs.md:39, both YAML setup steps, presentation.txt:115). Verb proof in f2: no-server return at cloud.ts:1146, missing connection return at 1153, key-file-withheld store at 1116-1137.
- The residue is new finding P2-1 below: the repair also added a `missing container` sentence that the verb never prints.

### P2-3 presentation asks command. Holds

- presentation.txt:108 now suggests `node .skilled/bin/bots.cjs cloud open <job>` for the asks row, matching the YAML open steps and SKILL.md:55.

### P2-4 confirm stops once. Holds

- cloud.md:88 and presentation.txt:43 no longer say "once". The later stops (open BLOCKED, remove yes, app-on consequence, landing) stay named in the confirm YAML.

### P2-5 fetched range undefined. Holds

- fetched-commits.md:48 now writes the exact shape once: `fetch` prints the line `git diff --name-only <base>..refs/cloud/<job>` with the real values. Every other surface now says "run the line fetch prints" (12 places). No surface still says "over the fetched range". The verb absence is not counted, per the brief.

## New findings

### P1-1 The packet promises a job runs without the project's MCP servers, on a reason the verb contradicts

- Where: .skilled/skills/system-skilled-bots/skilled-bot-cloud/references/cloud-jobs.md:54. New in this commit.
- What happens: the sentence reads "A job runs without the MCP servers of the project, because nobody on the server could approve them." No verb code excludes project MCP servers, and the stated reason is false: the server program itself records the workspace trust approval for the job folder before every start. trustJobFolder at cloud-server.cjs:319-323 (f2) sets hasTrustDialogAccepted true and is called at :1066 before the session starts, with a retry at :1087. The launch arguments at cloud-server.cjs:1077-1082 carry no --strict-mcp-config or other MCP restriction. The job copy is the full committed tree, so a tracked .mcp.json travels with it. An operator who relies on this sentence believes project MCP servers cannot run on the server, while the contract in fact approves the folder and restricts nothing.
- Proof: line by line from cloud-server.cjs:319-323, :1066 and :1077-1082 above. Grep for strict-mcp-config across cloud.ts and cloud-server.cjs returns no hits.
- Smallest fix: delete the sentence, or, if exclusion is the design intent, add the restriction in the verb (server launch) first and then keep the sentence. The packet must not promise what no code delivers.

### P2-1 Setup is said to report `missing container`, a line the verb never prints

- Where: SKILL.md:52, README.md:43, references/cloud-jobs.md:39, bots-cloud-auto.yaml:40, bots-cloud-confirm.yaml:51, bots-cloud-presentation.txt:115. New in this commit.
- What happens: every setup surface now says that when the server answers but the container does not run, setup reports `missing container` and the next step is to start the agents container. The verb has no such line. In f2 cloud.ts the check call runs inside the container, so a stopped container fails the call and setup prints `missing connection: could not reach ...` at :1153 and :1164 (plus the missing-vault line when the locked-vault shape matches). On success it prints `ok container: agents is running` unconditionally at :1169. An agent following the packet waits for a line that never comes and has no packet instruction for the line that does come.
- Proof: grep for "missing container" over the f2 backend returns zero hits. The three branches are cloud.ts:1153, :1164 and :1169 above.
- Smallest fix: delete the missing-container sentence from the six surfaces. If the container-down case needs its next step named, name it under the `missing connection` line the verb actually prints.

### P2-2 A job is said to wait for a login, a state no surface of the verb knows

- Where: .skilled/skills/system-skilled-bots/skilled-bot-cloud/references/cloud-jobs.md:68. New in this commit.
- What happens: the sentence "A job can also wait for a login, and `show` names what it waits for" invents a job condition. The verb maps session states working and blocked only (:778-779 in f2 cloud.ts); `waitingFor` is free text carried from the session row (:841, server side cloud-server.cjs:448) and printed by show at :1285, with the test fixture example "permission to run a command" (cloud.vitest.ts:722). Logins surface at setup (`missing Claude login`, cloud.ts:1173) and at the app switch (full login required, :1603), not as a waiting job. No login wait appears in the verb, its tests or the phase 20 spec. The second half of the sentence is right (show prints whatever waitingFor holds); the first half has no support anywhere.
- Proof: the lines above, plus grep for login across cloud.ts returning only the setup and app-switch lines.
- Smallest fix: delete "A job can also wait for a login, and" from cloud-jobs.md:68, keeping the show sentence if wanted.

## Checked and found right

- Write sweep: registry, packet frontmatter, command frontmatter, README tools row and changelog all agree Write is forbidden (see P1-1 above). No other cloud surface grants it.
- Task-from-chat wording matches what start and tell accept: the verb reads --file or standard input (f2 cloud.ts:958-963, used at :1189 for start and :1308 for tell). Every surface now routes chat text to a quoted heredoc on standard input and reserves --file for a file the operator names. No surface puts task text as a shell argument.
- Generated files match their generators: derive-command-bridges.cjs --check (with NODE_PATH at the backend node_modules) reports fresh, 68 generated, changed []. compiled-route-status for the hub reports fresh true with currentPolicyHash f09dbe4a20617ed28dfe99c56f25441742bfb10336444895c63c2da89612c5ac, the hash committed in manifest.json. parent-skill-check ends OK, 0 warnings.
- Refused tell ends STATUS=BLOCKED in both YAML files (P2-1 above), and the asks presentation row now names the terminal command (P2-3 above).

## Limits of this review

The verb was read in the f2 copy, not run: no server, container or login was contacted. Full vitest suites were not run in this checkout. Whether Claude Code loads project MCP servers in a trusted headless folder was judged from the verb code only (trust recorded server-side, no exclusion flag); the finding against the packet sentence needs only that the stated reason and the unconditional promise are not what the code does. No tracked file was changed; this report is the only write, under .git/review/.

OPEN: 0 P0, 1 P1, 2 P2
