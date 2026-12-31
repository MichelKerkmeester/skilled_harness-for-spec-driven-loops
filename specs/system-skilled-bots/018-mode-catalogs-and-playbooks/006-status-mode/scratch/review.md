# Review — m-status r2, skilled-bot-status uncommitted pages

Model: mistral-5-flash (read from session meta.json `model_name`; no env var exposes it). Reviewer changed no repository file. Probes live in /srv/agents/lead/m-status/try/.

## Findings

| # | Grade | Page:line | What is wrong | Proof | Repair |
|---|---|---|---|---|---|
| 1 | P1 | feature-catalog/status/inbox-joined-read.md:18 and :40 | "Every part is a read. The call writes nothing" is false for the status and activity parts | Lane probe on a fresh state root: `bots inbox --json --with status,activity` exit=0 and state files went 0 to 1, index/status.sqlite built. bots.cjs:5004 refreshVerb builds parts with jsonPart, not readOnlyPart (boardVerb:4813 does use it); backend/lib/status.ts:597 openSnapshot builds the index when readOnly is not true | Scope the sentence to the checkout and name the index build, or pass readOnlyPart in refreshVerb and re-prove |
| 2 | P1 | feature-catalog/status/inbox-joined-read.md:34 | "`show` or `chat` without `--bot` reads `--with show needs --bot`" is wrong for chat | Lane probe: `inbox --json --with chat` prints detail `--with chat needs --bot`. bots.cjs:855-856 names the part found in WITH_BOT_NAMES (line 527); cli-run.vitest.ts:2105 tests only the show case | Write both messages, show and chat |
| 3 | P2 | feature-catalog/status/inbox-joined-read.md:30 | "one process never makes the same read twice" is unqualified | bots.cjs:5031: under `--all` with `list`, known.inbox is set to undefined, so the board reads the inbox again without `--all` | Name the `--all` exception |
| 4 | P2 | manual-testing-playbook/status-and-inbox/ask-what-bots-need.md:135 | Semicolon in prose, against the no-semicolon rule | The line itself: "run the reads; the mode's rules forbid every write verb" | Split into two sentences |
| 5 | P2 | manual-testing-playbook/status-and-inbox/ask-what-bots-need.md, section 3 | Declared conversation scenario carries no `json conversation` block, so the two turns are prose nothing can replay | sk-doc conversation template: "Use one `json conversation` block per scenario file"; playbook SKILL.md section 6: a conversation carries one in section 3. The strict validator passes because it checks blocks only when present | Add one json conversation block with both turns, or state why the prose form stands |
| 6 | P2 | report.md (writer's claims) | Cites bots-list-groups.md:92 for the dropped `--state urgent` scenario; the covering line is 94 | grep: Expected bullet at bots-list-groups.md:94, command at :82. The page does cover the subject | Cite line 94 |

Writer's reported fault, confirmed: references/status-and-inbox.md:76 says `--with` refusals print "nothing on stdout". False under `--json`: usageExit (bots.cjs:706-712) writes one JSON object on stdout, and my refusal probe showed that object on stdout with stderr empty. The writer was right to report it and right to leave it (out of write scope).

## Scenarios run (block-lane, from the repo root)

| Scenario | Verdict |
|---|---|
| BOT-330 inbox-with-joins-reads.md (new) | PASS, every Expected line matched, BLOCK_EXIT=0 |
| BOT-331 runs-lists-history.md (new) | PASS, order, broken-record line and child exit all matched |
| BOT-332 follow-refused-in-bot-run.md (new) | PASS, all four lines and exits matched exactly |
| BOT-333 ask-what-bots-need.md (new) | PASS, 39=39 files, state unchanged true, checkout changes 0 |
| BOT-219 bots-list-groups.md (changed) | PASS, notice parked and dismissed, five groups, `--state urgent` exit=2 |
| BOT-220 bots-show-timeline.md (changed) | PASS, `follow saw the task while the run slept: true`, follow exit=0 |
| BOT-041 inbox-json-item-fields.md (changed) | PASS, 27 keys counted by hand, copied row reads expired with grants null |

Each block would fail if the behaviour broke: BOT-330 compares parts byte for byte and checks five refusals, BOT-331 checks newest-first order and the named broken record, BOT-332 checks exact refusal lines and exits, BOT-333 diffs md5 snapshots, BOT-219/220/041 check exact rows, keys and exits.

Extra probes (not page scenarios): a fresh-root probe showed plain inbox, list, show, runs and a routines-only joined read write 0 files, so BOT-333's and BOT-331's "writes nothing" claims hold; the write is specific to the status and activity parts (finding 1). A refusal probe confirmed every message on feature page line 34 except the chat case (finding 2).

## Checks (block-lane /srv/agents/lead/bin/checks.md, BLOCK_EXIT=0)

- Playbook: `PASS package=system-skilled-bots/skilled-bot-status tier=FAIL_CLOSED scenarios=16 categories=2 operator=16 routing_gold_excluded=0 violations=0 warnings=0`. Every bots package PASS. Root package PASS violations=0 warnings=7, all on other packages' pages.
- Catalog: exit=0, `PACKAGE system-skilled-bots/skilled-bot-status: PASS tier=fail violations=0`, every package PASS.
- Broken links of the bots skill: none printed.

## Dropped pages and repaired claims

All five dropped subjects are really covered: Run History at status-and-inbox-report.md:51, `--state urgent` at bots-list-groups.md:94, unknown bot at bots-show-timeline.md:100, follow exit=0 at bots-show-timeline.md:102, routines at routine-block-renders.md:3 (BOT-035). Repairs verified in code: runner.ts:4267 (local-only failure notice), answer.ts:364 (dismiss review), needs-you.ts:352 (validGrant refuses a grants object without kind/action/rung and accepts null), runsVerb at bots.cjs:5247.

## Not checked

- External variants of BOT-149/150/151 and BOT-195/196 (unchanged pages; the lane has no network or pnpm).
- The Rust screen app's runtime behavior; only that it issues the joined call (app/src/cli/mod.rs:357, references/terminal-screen.md:443).
- Whether refreshVerb's index build is intended code behavior or a code fault; finding 1 proves the page false either way.
- Pre-existing pages beyond the changed lines and the cited coverage lines.
- BOT-333's Turn 1 and Turn 2 agent behavior: prose only, nothing executes it (finding 5).

Open: P0 0, P1 2, P2 4
