---
title: "skilled-bot-execution: Requests and skills"
description: "Feature catalog for requests and skills."
version: 1.0.20.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "request queue"
  - "bots enqueue"
  - "enqueue a bot run"
  - "bot request dedupe"
  - "queue drain"
  - "bots drain"
  - "drain the bot queue"
  - "bot request quarantine"
  - "commit-triggered requests"
  - "git-hook bot trigger"
  - "post-commit bots enqueue"
  - "gitHookTrigger"
  - "bot skills"
  - "skills key"
  - "bots skill propose"
  - "skill body in the prompt"
---

# skilled-bot-execution: Requests and skills

[All features](feature-catalog.md) · [Request queue](#request-queue) · [Queue drain](#queue-drain) · [Commit-triggered requests](#commit-triggered-requests) · [Bot skills](#bot-skills)

---

## Request queue

Use this to queue run requests for a bot and let the drain run them later.

### How it works

#### Producers and the entry point

- Every producer writes the same request record, so the drain reads one shape and dedupe works the same way for all of them.
- The producers are a typed enqueue, an answered needs-you item, a commit, a chat message, a workflow step the drain queues, the next run of a routine that continues and one provider's event intake.
- The operator's entry point is `bots enqueue <id> --source <name> (--event-id <id> | --key <key>)`.
- It refuses with exit 2 the three sources that belong to their own producers, `chain`, `answer` and `git-commit`, and a second positional word.

#### The request record

- A queued request is a file under the user-level state root.
- A request is a `run` or a `resume`.
- Its idempotency key comes from the event source and that source's own event id, or from a key the caller supplies.
- It is never a hash of the body, because a producer that re-sends one event with a changed payload must still land on the same key.
- The request id is derived from the bot and the key, so a re-sent event names the request that is already queued.
- Each request records its target repository identity and checkout path.

#### The queue folders

- The queue lives under the identity's request folder in sibling folders: `inbox`, `tmp`, `claimed`, `done`, `quarantine` and `seen`.
- Every state change is one rename between siblings on one filesystem, so a request is in exactly one folder and only one consumer can win a claim.
- Temp files are written in `tmp/`, so the watched inbox holds only complete requests, because a launchd queue agent keeps firing while anything sits there.
- Finishing a request also removes any quarantine copy of it and its reason file.
- A resume that was quarantined, requeued and then finished is neither listed as quarantined nor dispatched again by a later answer once retention prunes its done file.

#### The injection scan

- Every request's text is scanned as the record is built for an attempt to redirect the bot.
- Each rule it trips is written on the request as `injectionWarnings`, a list of `{rule, severity}`: `override-instructions`, `prompt-exfiltration`, `fake-role-tag` and `remote-exec` at high, `role-hijack` and `conceal-from-operator` at medium.
- The drain carries the list into the run record as `request.injectionWarnings`, and `bots runs show` prints it on one `warning` line.
- A request with no warning carries no key, and a malformed list read back from a folder is refused `request-field-invalid`.

#### The seen marker

- A seen-key marker, created exclusively, makes a re-sent event a duplicate instead of a second run.
- The marker holds one JSON object with the request id, the request's source and when it was enqueued.
- A marker in the older one-line form still reads, with no source and no instant.
- A crash after the marker and before the rename loses the event rather than running it twice.
- Enqueue refuses while the repository identity is unknown, before it writes anything.
- A prune removes the markers of a source that signs a timestamp once they are older than `retention.seenMarkerDays`.
- It keeps every marker of a source that signs none, because that marker is its only replay defence.

#### Priority

- A request may carry an optional `priority` of `high`, `normal` or `low`, written only by `bots enqueue --priority <level>`.
- An absent field means `normal`.
- The priority does not change the request id or the dedupe key, so the same event sent twice with another priority is still one request and the first send wins.
- A value outside the three is refused `request-field-invalid` with detail `priority`, and the CLI refuses it with exit 2 and `--priority takes high, normal or low`.

### Limits

- The scan is audit only and refuses nothing, because the roster and the signature check decide who may send and its false alarm rate on real traffic is not known.
- Chat, event, commit and chain producers write no priority in this phase.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/request-record.ts` | Code | Request shape, idempotency key, request id, the seen marker text and the injection warnings written at build |
| `.skilled/skills/system-skilled-bots/backend/lib/injection-scan.ts` | Code | The six injection rules and the warning list check, audit only |
| `.skilled/skills/system-skilled-bots/backend/lib/request-queue.ts` | Code | Enqueue, seen markers and their prune, claim, finish, retry and quarantine renames |
| `.skilled/bin/bots.cjs` | Code | The `enqueue` verb |
| `.skilled/skills/system-skilled-bots/backend/tests/request-record.vitest.ts` | Test | Request record shape and key derivation |
| `.skilled/skills/system-skilled-bots/backend/tests/injection-scan.vitest.ts` | Test | The rules, a clean message with no warning, the list on the request and the record, a flagged request still run and the `runs show` line |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/request-queue/injection-warning-audit-only.md` | Playbook | A request that tries to redirect the bot runs and carries its warning on the request, the record and `runs show` |
| `.skilled/skills/system-skilled-bots/backend/tests/request-queue.vitest.ts` | Test | Folder layout and rename transitions |
| `.skilled/skills/system-skilled-bots/backend/tests/dedupe.vitest.ts` | Test | A re-sent event is stored once |
| `.skilled/skills/system-skilled-bots/backend/tests/queue-priority.vitest.ts` | Test | The priority field, the cost guess, the order helper and the drain reorder |
| `.skilled/skills/system-skilled-bots/backend/tests/identity-refusal.vitest.ts` | Test | Enqueue refuses an unknown identity |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/request-queue/enqueue-dedupe-and-drain.md` | Playbook | Scenario that names this feature |

### Related

- [Queue drain](#queue-drain) - the pass that claims and runs queued requests
- [Commit-triggered requests](#commit-triggered-requests) - the commit producer that writes into this queue

---

## Queue drain

Use this to run every request that waits in the queue. The installed drain job runs the same pass whenever the inbox holds something, so a request queued by a commit or an answer runs without the operator starting it.

**Example:** `bots drain`

### How it works

- `bots drain` is one pass over the watched inbox, and every request leaves it.

#### Routing

- Each request is claimed by rename and handed to the bot runner.
- A completed run or a run parked on a question is done.
- A refusal is quarantined with its cause, because running it again would be refused the same way.
- The exceptions are `lease-held`, `awaiting-resume-hold` and `disk-low`, "not now" refusals that cost no attempt.
- Each one goes back to the inbox with one more deferral and a `notBefore` 30 seconds out, doubling with each deferral up to 15 minutes.
- A chat request waits the same way.
- The second means an answered question of the same bot still waits for its resume, and it lifts once that resume runs.
- The third means too little disk space is free, and it lifts once space is there.
- A request still busy 6 hours after it was enqueued is quarantined as `wait-bound`, and its reason file names the cause and the deferral count, as in `lease-held after 4 deferrals`.
- A request for a bot whose definition nobody approved, or whose `BOT.md` or `bots/config.json` changed since approval, is quarantined as `definition-unapproved` or `definition-drifted`.
- A request for a paused bot or for a bot held by an open question is quarantined too, with the reason `held-needs-you` for the hold.
- It is not replayed when the pause lifts or the question is answered.
- A request whose target repository does not match the drain's is quarantined as `target-mismatch`.
- A request already in `claimed/` when a pass begins is checked against its owner record.
- The owner record names the drain's pid and when that process started, so a pid a later process reuses does not read as alive.
- A record with no start time keeps the pid-only rule, and one whose start time cannot be read counts as alive.
- When the drain that claimed it is gone, when its pid now belongs to a later process or when the claim is older than its five-minute grace, the drain looks for evidence that a run of it started.
- With none it goes back to the inbox with one more attempt.
- With some it is quarantined as `claim-orphaned`, unless the bot's `BOT.md` sets `recovery: true`, which runs it again as a recovery at most twice in 24 hours.
- A dead run's executor child still working in its own group keeps the claim in place until it ends.
- The CLI prints `bots: <name> was already claimed when this pass began; it is not redispatched`.

#### Retry Bound

- A run failure counts an attempt and goes back to the inbox until the retry bound, then to quarantine with the reason `retry-bound` and a reason file.
- Each retry waits first: 30 seconds after the first failure and 60 after the second.
- Two failures never count an attempt.
- A run the model provider refused, `provider-unavailable`, goes back to the inbox under that cause.
- It waits at least 10 minutes, or the reset time the provider stated when that time is further out and within 7 days.
- A run whose gateway did not answer, `gateway-unavailable`, also counts no attempt and waits the ordinary deferral.
- Neither is quarantined at once.
- A request that came from a chat is never retried, because a second dispatch would answer the conversation twice.
- One that would retry is quarantined at once under its own cause and never reaches `retry-bound`.
- Fourteen failure reasons skip the retry as well.
- Each one is quarantined at once under its own reason.
- `postcheck-failed` means the run's work already ran and its check failed, and `stopped-by-operator` means the operator ended the run on purpose.
- `result-event-unrecorded` means the run already ran and its work is on disk, so a second dispatch would do the work twice.
- `decision-marker-empty` is the definition's own error and repeats on every attempt, and `args-invalid` is the definition's error too.
- `runner-killed` means the run's own process was told to end by a reinstall, a bootout, a logout or a service stop, and that signal may come again.
- `lease-fenced` means another host holds the lease and the run may have done part of its work before it was fenced.
- `cost-capped` means the request reached the spend cap its bot declared, and every attempt would draw on that same cap.
- `stuck-repeating-error` means the run kept reporting one tool error, and it would loop on it again.
- `output-capped` means its output log reached the ceiling its bot set, and a second run would write that output again.
- `seatbelt-nested` and `seatbelt-unavailable` mean the host cannot confine the run.
- Every attempt fails the same way there.
- `action-too-long` means the question shows an action too long to hand to the run after the answer.
- `answer-unreadable` means the run finished cleanly but its final answer could not be read.
- Two further branches quarantine at once as well.
- `maxDurationReached` means the run used its whole time budget, often after it edited files, so it is never run again.
- `timeout` means the executor timed out before the budget ran out, and it is quarantined too, unless the bot sets `retry_timeout: true`, which retries it within the bound.
- A pass handles only what was in the inbox when it started, so a request retried in this pass waits for the next one.
- It also peeks at each inbox entry before claiming one, so a request whose `notBefore` has not come is skipped with no line and waits for a later pass.
- A malformed request is quarantined as `malformed-request`.

#### Declared Chain

- After a run it dispatched completes, the drain follows a declared workflow.
- A plain queued run of a workflow's first step starts a chain run named by that run's id.
- The drain queues each step whose needs are all complete as a request with source `chain`, while the workflow file still hashes to the digest an operator approved with `bots workflow approve <workflow-id>`.
- One chain run starts at most 8 steps, the first step included, each step once.
- A failed or parked run moves nothing on.
- An edit to the file stops the chain until the operator approves it again.
- The drain sets the run record's `workflow` group on every run it queued for a chain.
- The bot child never queues a step.

#### Priority Order

- A bot with `maxWindowCostUsd` runs its waiting requests in priority order when at least one of them carries a priority of `high` or `low`.
- The spend left in its window must also be less than the guessed total cost of all its waiting requests.
- The guess is the highest metered or gateway cost of one finished run of that bot inside the current window, read from run records.
- When the window holds no such run the cost is unknown and counts as not covered.
- The requests are ordered `high`, then `normal`, then `low` inside the same inbox slots the bot already holds, with ties in send order.
- A `low` request older than 6 hours counts as `normal`.
- The waiting requests of one conversation keep their mutual send order and rank as one block by the highest priority in the block.
- Another bot keeps its places.
- When the window spend cannot be read or the spend-window state record is damaged, the drain keeps the order of before and does not fail the pass.
- A pass over requests that all carry `normal` or no priority reads no spend, no run record and no definition it did not read before.

#### Setup Failures And Backoff

- Only a fault that would hit every request alike stops the pass: no identity, no usable run folder or `executor-unavailable`, an executor that is not on the PATH the runs get.
- A refusal that started no run stops it the same way when its cause is `process-stopping`, and so does a run refused with `host-not-active` or `host-file-invalid`.
- A standby host never reaches a request, because the pass itself is refused `host-not-active` before it claims anything, and an invalid host file is refused `host-file-invalid` the same way.
- The claimed request is put back and no attempt is counted, so a broken setup never burns the queue.
- `bots drain` then exits 1.
- The installed drain job throttles its fires and backs off with a growing delay after repeated failed passes.

#### Output

- The pass prints one line per request with its id and outcome (`ran`, `retry`, `deferred`, `quarantined` or `lost-claim`).
- It prints one more after a `ran` line when a chain step could not be queued or waits for work a run handed off to a vendor cloud.
- That line is `chain step lost: <reason>`, which names no request id.
- A request skipped for its `notBefore` prints no line.
- When requests are left in the watched folder for a later pass, `bots drain` reports the count and exits 1.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/request-drain.ts` | Code | The drain pass and outcome routing |
| `.skilled/skills/system-skilled-bots/backend/lib/request-queue.ts` | Code | Claim, finish, retry, release and quarantine with reason files |
| `.skilled/skills/system-skilled-bots/backend/lib/chain.ts` | Code | The workflow reader with its sha256, the chain progress file and its lock, and the step planner |
| `.skilled/skills/system-skilled-bots/backend/lib/installer.ts` | Code | The scheduled drain job with throttle and backoff, and the workflow approval |
| `.skilled/bin/bots.cjs` | Code | The `drain` verb |
| `.skilled/skills/system-skilled-bots/backend/tests/queued-run.vitest.ts` | Test | A queued request runs through the drain |
| `.skilled/skills/system-skilled-bots/backend/tests/quarantine.vitest.ts` | Test | Refusals and holds go to quarantine with a reason |
| `.skilled/skills/system-skilled-bots/backend/tests/retry.vitest.ts` | Test | Failures retry until the bound, a run that already ran or an author error quarantines at once and a missing executor stops the pass without an attempt |
| `.skilled/skills/system-skilled-bots/backend/tests/busy-wait.vitest.ts` | Test | A busy bot defers a request with a growing wait and no attempt, the age bound quarantines it and a failed run still waits and still counts its attempt |
| `.skilled/skills/system-skilled-bots/backend/tests/resume.vitest.ts` | Test | A request queued behind an answer waits for the resume, then runs |
| `.skilled/skills/system-skilled-bots/backend/tests/approval.vitest.ts` | Test | Unapproved and drifted queued runs are refused |
| `.skilled/skills/system-skilled-bots/backend/tests/race.vitest.ts` | Test | Concurrent drains leave exactly one run record joined to each request |
| `.skilled/skills/system-skilled-bots/backend/tests/pid-reuse.vitest.ts` | Test | A claim whose owner pid belongs to a later process reads as orphaned, a sidecar with no start token keeps the pid rule and a fresh claim reads as live |
| `.skilled/skills/system-skilled-bots/backend/tests/chain.vitest.ts` | Test | A chain follows an approved workflow step by step, stops on drift, a failed or parked step and the step cap, and survives two drains racing |
| `.skilled/skills/system-skilled-bots/backend/tests/queue-property.vitest.ts` | Test | The queue laws hold over random sequences of enqueue, claim, crash, retry and drain |
| `.skilled/skills/system-skilled-bots/backend/tests/queue-priority.vitest.ts` | Test | The priority order rule, the cost guess and the damaged-state fallback |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/request-queue/drain-quarantines-paused-bot.md` | Playbook | BOT-019 A request for a paused bot is quarantined, not run |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/request-queue/busy-bot-request-waits.md` | Playbook | BOT-091 A request for a busy bot waits for the bot instead of going to quarantine |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/request-queue/reused-pid-claim-and-lease.md` | Playbook | BOT-093 A reused pid leaves an orphaned claim and a stale lease recoverable |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/run-control/workflow-approve.md` | Playbook | BOT-222 bots workflow approve approves one workflow file by its hash |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/run-control/retry-timeout-opt-in.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/request-queue/priority-with-short-window.md` | Playbook | Scenario that names this feature |

### Related

- [Request queue](#request-queue) - the folders and renames the drain moves requests through
- [Commit-triggered requests](#commit-triggered-requests) - a producer whose requests the drain runs

---

## Commit-triggered requests

Use this to queue a bot run when a commit lands in a repository that opts in. The hook only writes requests and never runs a bot, so a commit never waits on an agent. The drain runs them later.

### How it works

#### When the leg runs

- The post-commit hook fires in every repository on the machine, so its bots leg is opt-in, cheap to skip and unable to block a commit.
- The leg runs only when `bots/config.json` exists and sets `gitHookTrigger` to true, no `SKILLED_BOT_RUN_ID` run marker is set, the trusted source root holds the bots CLI and `node` is present.
- The file test comes first, so a repository without bots starts no process.
- The `bots-enqueue` hook flag, set off by `SYSTEM_BOTS_ENQUEUE_DISABLED=1`, switches the leg off, and so does the master switch `SYSTEM_HOOKS_DISABLED=1` or its legacy name `MK_HOOKS_DISABLED=1`, which turns off every hook.
- A commit made inside a bot run is skipped, so a bot cannot enqueue itself, and the CLI is reached only through the trusted source root and never through `PATH`.

#### What it enqueues

- The leg calls `bots enqueue --git-commit <sha>`.
- The CLI rereads the config and stays the authority on whether anything is queued.
- It finds every bot whose definition parses, whose folder matches its id and whose trigger kind is `git-hook`.
- It writes one `run` request per bot with the source `git-commit` and the commit sha as the event id.
- Recommitting the same sha is therefore a duplicate.
- A refused enqueue prints one line on stderr in the form `bots: enqueue refused for this commit (exit <code>)[: <CLI detail>]. Set SYSTEM_BOTS_ENQUEUE_DISABLED=1 to switch this leg off.`
- The optional detail is the CLI's first stderr line with its leading `bots: ` removed.

### Limits

- The hook always exits 0, so a refusal does not block the commit.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/scripts/git-hooks/post-commit` | Code | The opt-in bots enqueue leg of the post-commit hook |
| `.skilled/skills/system-skilled-bots/backend/lib/request-queue.ts` | Code | Finds commit-triggered bots and enqueues one request each |
| `.skilled/skills/system-skilled-bots/backend/lib/request-record.ts` | Code | The `git-commit` source and key derivation |
| `.skilled/skills/system-skilled-bots/backend/tests/post-commit-leg.test.sh` | Test | Commits through the real hook in temp repositories and checks the refusal line while each commit still exits 0 |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/request-queue/commit-enqueues-request.md` | Playbook | A no-identity refusal uses one `bots:` line, includes the off switch and leaves the commit at exit 0 |
| `.skilled/scripts/git-hooks/README.md` | Document | The hook set and the bots leg's place in it |

### Related

- [Request queue](#request-queue) - where the commit requests land
- [Queue drain](#queue-drain) - the pass that runs them

---

## Bot skills

Use this when a bot repeats a procedure the repository already documents. The bot names that skill instead of copying it into its own body. A finished run can also become a draft skill, which is how a procedure that worked once becomes one the next run can name.

### How it works

#### The skills key

- `skills` is a frontmatter key on a bot definition and holds a list of skill names.
- An absent key reads as an empty list, so a bot written before skills existed keeps its definition.
- Each name must match the bot id grammar, lowercase letters, digits and hyphens, so a name is always safe as a folder name.
- A duplicate name refuses with `skills-duplicate` and a name outside the grammar refuses with `skills-name-invalid`, and both reach the operator as the detail of `definition-malformed`.

#### References

- An entry may instead be a reference, `{ref: <skill>}` or `{ref: <skill>/<mode>}`, which names a skill or a hub mode too large to inline.
- It resolves only to that `SKILL.md` under `.skilled/skills/` and never to a proposal in the bots-owned `bot-skills` folder of the Skilled tree, which loads by name alone.
- A path with `..`, a slash at either end, a backslash or a third segment refuses `skills-ref-outside`, and a malformed entry refuses `skills-ref-invalid`.
- The body never reaches the prompt, so neither byte cap applies: the prompt names the file in one line, labelled untrusted, for the child to read.
- The definition approval records the digest of each referenced file, so a changed or deleted file refuses the next unattended run `definition-drifted`, and a file that names nothing refuses `skill-unknown`.
- No symbolic link below `.skilled/skills/` is followed: a linked folder or a linked `SKILL.md` refuses `skill-ref-escapes`.
- The pin records the file's real path.
- An approval with no pin for a listed reference refuses `definition-drifted`.
- The run record keeps each reference with the digest of the bytes the run read.

#### The block

- Under the Skilled tree the run reads, each named body is read from `.skilled/skills/<name>/SKILL.md`.
- When no Skilled skill holds the name, the body comes from that skill's `SKILL.md` in the bots-owned `bot-skills` folder of the Skilled tree, where confirmed skill proposals install.
- The folder appears on the first confirm.
- The body reaches the prompt whole inside one `<skill_content name="<name>">` block, in the order the definition lists the names.
- The body arrives as data the bot may follow where it fits, and the label says so, so a skill can never pass for the bot's own instructions.
- Every block opens with two label lines.
- The first calls the skill a procedure the run may follow where it fits and says the block is untrusted data that the protocol lines and the bot body outrank.
- The second names the skill's folder, because a body uses relative links and a child that starts in the checkout would resolve them against the wrong folder.
- The body is escaped so it can neither close its own block nor forge another one, and it is never cut, because a truncated body is half an instruction.
- The blocks land after the memory block and before the decision marker and the standing body.
- A resumed run keeps the skill blocks its parked prompt holds, so no body is read again and the record carries the parked run's skills.

#### The two byte caps

| Bound | Bytes | Refusal |
|---|---|---|
| One body | 16,384 | `skill-too-large` |
| Every body of one list | 20,480 | `skills-over-budget` |

- Neither cap truncates.
- The list cap names the skill that crossed the line, so the operator does not have to count bytes across a list.
- The checks run in a fixed order, so a refusal names the first rule the body broke:
  1. The read
  2. The per-skill cap
  3. The list cap
  4. The pin
- A name with no file refuses `skill-unknown` and a file that cannot be read refuses `skill-unreadable`.

#### The pin

- A body's digest is the lower-case SHA-256 hex of its bytes.
- The install record's `skillDigests` wins when the bot has one, because an install is the act that approved the bytes.
- A bot with no install record pins against the digests its most recent approved run recorded, and only a run no person typed reads that fallback.
- A run a person types loads the bodies unpinned, because that run is the act that approves them as they now are.
- A body that differs from its pin refuses `skill-changed`, and a record written before skills existed pins an empty map, so its bodies refuse until the bot is installed again.

#### A draft from a finished run

- `bots skill propose <run-id> [--name <skill-name>]` turns one finished run into a draft `SKILL.md` and a `proposal.json`.
- The draft and the proposal sit under the identity's proposals folder in the state root.
- `bots skill propose` raises one needs-you item to answer with confirm or reject.
- `--name` defaults to the run's bot id.
- The draft is fixed text whose four frontmatter keys and five section headings are the skill validator's requirement, and every slot is filled from the run record.
- The draft names its run by id and points the operator at `bots show <bot-id>`, which lists it, rather than at the run's absolute folder, so a committed skill carries no home path.
- A draft written before that change still names the folder, and a `confirm` refuses it `proposal-run-folder` until the folder is edited out.
- Its description is a placeholder sentence, and a `confirm` refuses `proposal-placeholder` until the operator rewrites it.
- A `confirm` on the review item installs the reviewed draft as `SKILL.md` in its own folder under the bots-owned `bot-skills` folder of the Skilled tree.
- The bots loader reads it there, while unreviewed content never lands in the repository.
- The bots-owned folder sits outside `.skilled/skills/`, so the advisor never routes to a draft written from one run, and a name a Skilled skill already holds refuses `skill-exists`.
- A repeated `confirm` whose bytes already sit in either folder, including a skill installed under `.skilled/skills/` before installs moved, prints `unchanged`.
- `bots answer` then prints `bots: skill <name> installed at <path>`.
- Every check runs before the first write, so a refusal leaves the state root byte for byte unchanged.
- The draft is refused when it holds a known secret literal or a character a terminal would not show.
- The review item carries the reserved bot id `skill-proposals` and the kind `skill-proposal`.
- Its answer is pinned to the revision of the target the proposal read, so a target that changed since refuses `proposal-stale` and leaves the item open.
- The answer records the decision beside the proposal and queues no run, and a second settle that would write the same bytes writes nothing.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/bin/bots.cjs` | Code | The `skill` verb group: `propose`, its `--name` check and its refusals |
| `.skilled/skills/system-skilled-bots/backend/lib/skills.ts` | Code | The name grammar, the two byte caps, the digest pin and the labelled block |
| `.skilled/skills/system-skilled-bots/backend/lib/skill-proposal.ts` | Code | The draft, the proposal record, the review item and the answer seam |
| `.skilled/skills/system-skilled-bots/backend/lib/definition.ts` | Code | Parses `skills` into a list of names and refuses a duplicate or a bad name |
| `.skilled/skills/system-skilled-bots/backend/lib/runner.ts` | Code | Resolves the pins, loads the bodies and refuses before dispatch |
| `.skilled/skills/system-skilled-bots/backend/lib/dispatch.ts` | Code | Places the skill blocks after the memory block and before the body |
| `.skilled/skills/system-skilled-bots/backend/lib/answer.ts` | Code | Settles a skill proposal answer and checks the pin first |
| `.skilled/skills/system-skilled-bots/backend/lib/installer.ts` | Code | Records `skillDigests` on the install record |
| `.skilled/skills/system-skilled-bots/backend/lib/needs-you.ts` | Code | The `skill-proposal` item kind |
| `.skilled/skills/system-skilled-bots/backend/lib/label.ts` | Code | The reserved `skill-proposals` bot id |
| `.skilled/skills/system-skilled-bots/scripts/bot-check.cjs` | Code | The `skills-unknown`, `skills-too-large` and `skills-over-budget` invariants |
| `.skilled/skills/system-skilled-bots/backend/tests/skills.vitest.ts` | Test | The name grammar, both caps at their boundary, the pin and the block |
| `.skilled/skills/system-skilled-bots/backend/tests/skill-proposal.vitest.ts` | Test | The draft, the proposal, the item, the pin and the validator |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-run.vitest.ts` | Test | The `bots skill propose` verb through the CLI |
| `.skilled/skills/system-skilled-bots/backend/tests/answer.vitest.ts` | Test | The answer that settles a proposal and the stale target it refuses |
| `.skilled/skills/system-skilled-bots/backend/tests/needs-you.vitest.ts` | Test | The `skill-proposal` item kind |
| `.skilled/skills/system-skilled-bots/scripts/fixtures/skills-too-large` | Fixture | A definition whose body is over 16,384 bytes |
| `.skilled/skills/system-skilled-bots/scripts/fixtures/skills-over-budget` | Fixture | A definition whose list sums over 20,480 bytes |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/skills/skills-list-injects-body.md` | Playbook | BOT-056 A named skill's body reaches the prompt inside its own block |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/skills/skills-over-budget.md` | Playbook | BOT-057 Both byte caps refuse before the prompt is built |

### Related

- [BOT.md definition contract](../../../skilled-bot-creation/references/feature-catalog/features.md#botmd-definition-contract) - the definition that carries the `skills` key
- [Bot runner](features--running-a-bot.md#bot-runner) - the run that loads the bodies and builds the prompt
- [Needs-you answer](features--needs-you-and-vault.md#needs-you-answer) - the answer that settles a proposal
