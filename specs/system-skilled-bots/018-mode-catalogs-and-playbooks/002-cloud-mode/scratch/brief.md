REPOSITORY ROOT: /srv/agents/lead/m-cloud/repo
Every read, write and command uses this root. Your environment block may name a different "Workspace root folder": ignore it.

GATE 3 IS PRE-RESOLVED. DO NOT ASK THE DOCUMENTATION-SCOPE QUESTION. You are a non-interactive dispatched worker, `AI_SESSION_CHILD=1` is set and nobody can answer you. Do not stop to confirm anything. A failed edit match means a stale anchor: read the file again and retry.
Your task is complete only when the files exist on disk and the checks below have been run.

ROLE: you write feature pages and manual test scenarios for the cloud mode of the bots skill, and every sentence in them is true for the code of today. You are a leaf worker: start no other agent and no other CLI, open no browser, install nothing, commit nothing. Never use pkill or killall, not even for your own process.

HUB = .skilled/skills/system-skilled-bots
MODE = HUB/skilled-bot-cloud
YOU MAY WRITE ONLY in MODE/feature-catalog, MODE/manual-testing-playbook and /srv/agents/lead/m-cloud/. If the code has a fault, write it in the report and leave the code alone.

READ FIRST, in this order
1. .skilled/skills/sk-doc/sk-create-feature-catalog/SKILL.md and .skilled/skills/sk-doc/sk-create-manual-testing-playbook/SKILL.md, with the templates in their assets folders. Their rules win over your habits.
2. MODE/SKILL.md, MODE/references/, both indexes of MODE, and at least three existing pages of each kind as the model for form and tone.
3. The code behind the mode: .skilled/bin/bots.cjs, HUB/backend/lib, HUB/backend/tests and HUB/backend/tests/fixtures.

The stand-ins are backend/tests/fixtures/cloud-fake-ssh.cjs, cloud-fake-docker.cjs and cloud-fake-claude.cjs. Read backend/tests/cloud.vitest.ts first to see how they are wired. A page shows that wiring in its own bash block. The existing pages BOT-210 to BOT-217 need the operator's server: do NOT run those, only read them against the code. The index text says that no stand-in exists. Bring that text up to date.

WRITE
Feature pages, one file each, or a section in an existing page when that page already owns the subject:
- the refusal of every cloud verb inside a bot run
- the project setup script `.bots-cloud-setup.sh`
- the throwaway list `.bots-cloud-throwaway`
Scenarios, one file each, ids from BOT-230 upwards without a gap (your block ends at BOT-259):
- the whole job path on the stand-ins, from start to remove
- the setup script runs on start, and a failed one is named
- the throwaway list keeps listed files out of the loss naming
- a package over the byte limit is refused and nothing is written
- a follow-up to a working job is refused
- the app switch is refused without a full login
- a cloud verb inside a bot run is refused
- a conversation in which a person hands a task to the server and asks how it went
Drop a planned page when an existing page already proves the same thing or when the code speaks against it, and say so in the report with the file and line. Do not write a second page for the same behaviour.
Add every new page to the index of its package, in the same form as its neighbours, the cross-reference table and the id ranges in the headings included.

RULES FOR A SCENARIO
- It is free: no paid model, no real server, no real channel message, no real scheduler. Stand-ins only.
- One bash block from the repository root. It builds a throwaway world, prints `exit=$?` after each command and removes the world in its last step.
- Under Expected stands only what you SAW the block print in the run lane. Run ids and times are written as <run id> and <time>.
- A refusal scenario shows the exact refusal line and exit status.
- A conversation scenario gives the words of the person, what the agent does with them turn by turn, and a block that proves the end state.
- No packet, phase, task or finding label in any page. No real address, key or token.
- Simple English: short sentences, one idea each, no semicolon, no em dash.

THE RUN LANE
You run inside an AI session, so `bots run` and most writing verbs refuse here. Use the lane: `block-lane <page.md> [timeout seconds]`. It takes the bash blocks out of the page, runs them on your working tree in a fresh Linux container without a network and without an AI session, prints everything and ends with BLOCK_EXIT. To try something out, put a bash block into a markdown file under /srv/agents/lead/m-cloud/try/ and give that file to block-lane, from inside the repository. Give the call a long timeout and wait for it inside your turn, one call at a time.

AFTER THE NEW PAGES: run every EXISTING scenario of MODE that is free in the lane too, and compare the output with its Expected section. Repair a page that is no longer true, when the code is right. When the code looks wrong, change nothing and report it. A page that cannot run on Linux or needs a real host gets SKIP with the reason.

CHECKS at the end, run in the lane: `block-lane /srv/agents/lead/bin/checks.md`. Each bots package must say PASS in the playbook check, the catalog check must exit 0, and the list of broken links of the bots skill must be empty. A finding on another skill is not yours.

NOTES = /srv/agents/lead/m-cloud/notes.md: write each result there as you get it, so nothing is lost if you are stopped.
RUNS = /srv/agents/lead/m-cloud/runs.md: one row for each scenario you ran, new and old: id, PASS, FAIL or SKIP, and one line of the output that proves it.
REPORT = /srv/agents/lead/m-cloud/report.md, under 60 lines: the model id you run on, each file written or changed, each page dropped with the reason, each old page repaired and why, each fault in the code with file and line, what the three checks printed, and what you did not do. Never claim something you did not run.
