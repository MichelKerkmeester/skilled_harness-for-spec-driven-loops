# Skill fit: the loop skill and the bots runtime (phases 004 and 006)

Read only study on 2026-12-22. Nothing was run. "Inferred" marks what follows from the code but was not seen happening.
Short paths: `004`, `005` and `006` are the phase folders. `C` is `shared-contract.md`. `lib/` is `.skilled/skills/system-skilled-bots/runtime/lib/`. `tui/` is `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/`. `deep/` is `.skilled/skills/system-deep-loop/`.

## 1. What already fits

**Reused well**

- Queue and drain: the feeder calls `enqueueRequest` and `drainQueue` and names one request per drain (`004/plan.md:94`). It builds no queue of its own.
- Retry: the settle rule (`004/plan.md:166`) gives the attempt count one owner. It uses `claimRequest` and `quarantineRequest` and changes nothing in `lib/`.
- A settled resume does not block the bot later. `itemAwaitingResume` counts a resume only while it is in the inbox or claimed (`lib/needs-you.ts:808-835`).
- Answers: `answer` calls `answerItem`. The app's answer only stores and queues too, so both ways meet in step 6 of the cycle.
- Question expiry: the runtime owns the clock. The factory refuses to start when its own number differs (`004/plan.md:195`).
- Memory is off in all four bots, with a reason (`005/plan.md:88`). Nothing leaks from one ticket to the next.
- Launcher: the factory uses the start command of the deep loop and adds the lock there, once (`C:27`).

**New for a good reason**

- Chains: they carry no text and do not go on after an answer. Phase 001 settled this as gap G10. `lib/request-drain.ts:586-597` and `:869-873` still show it.
- `/deep:loop` as carrier: phase 001 settled this too. `loop.cjs` starts nobody and wants a person or an agent to dispatch (`deep/deep-loop/SKILL.md`, "Run the Loop").
- `/deep:review` as reviewer: phase 001 calls it too heavy for one pull request and keeps it for later.
- Counts per ticket and per day: the runtime has no such count (gap G11). Its spend window limits cost and not runs (`lib/spend-window.ts:5-12`).
- ClickUp poll: the built-in one follows a cursor and can get stuck. The plan asks for the trigger state and has no cursor (`004/plan.md:241`).
- `findingKey`: the `content_hash` of deep review holds the line range (`deep/deep-review/references/state/state-reducer-registry.md:74`). A fix moves lines, so that hash would lose the finding. A key without the line is right here.

**Same discipline as the loop skill**

- A fixed cap and an early stop without progress: `fix-attempts-spent` and `finding-survived` (`006/plan.md:199-200`).
- A test run before the first edit: `red-base` in the ticket and upkeep bodies.
- The bot's word never decides. The publisher reads the tree and the verdict comes from the severities (`005/plan.md:300`).

## 2. Problems, most important first

### P1. The terminal app can start a bot in the clone and the feeder does not see it. Phase 004

- The command menu of the app offers `run` for the bot it shows (`tui/state/palette.rs:186-193`). The app starts it at once in a thread (`tui/data.rs:387-409`).
- `bots run` writes no request. The hold of step 9 reads items, question files, queue folders and `jobs/` only (`004/plan.md:127`).
- The runner's lease is per bot, so it does not stop a second bot in the same clone.
- What goes wrong (inferred): a person presses `run` on `factory-ticket`. The next cycle sees no hold and resets the clone under a working bot.
- A second effect: a manual run approves a changed definition by itself (`lib/runner.ts:1972-1987`). That goes around the typed yes of `factory.cjs approve` (`004` REQ-019).
- `bots enable` does the same for a bot without a schedule (`lib/installer.ts:1828-1846`) and the hold word `bot-disabled` tells the person to run it (`004/plan.md:181`). Let that message say: "This also approves the current definition. Run `factory.cjs approve` first to see what changed."
- The plan knows the start itself. It rates it Low and trusts a line in the README (`004/spec.md:219`). It names neither effect.
- Smallest change, `004/plan.md` step 9: "Stop with `run-outside-feeder` while `liveRunFiles` (`lib/run-control.ts:94`) names a live run of this identity that no item owns." The function is exported and skips a run whose owner is dead.
- Add the word with exit 0 to the hold table and add one test with a live side file.
- Raise the risk row to Medium and say in it that `run` in the app also approves the definition. The app itself stays out of scope.
- What stays open: a run that starts just after step 9. The README line is still needed for that.

### P2. The off switch and the pause switch are only half read. Phase 004

- The app offers `pause` and `disable` in the same menu (`tui/state/palette.rs:186-193`).
- Step 12 reads the `disabled` switch only (`004/plan.md:130`). The word `paused` stands nowhere in the plans of 004 to 007.
- The runner refuses a paused bot as `paused` (`lib/runner.ts:2324`). The drain puts every unknown refusal in quarantine (`lib/request-drain.ts:298-299`).
- What goes wrong (inferred) in three cases:
  - A person pauses the ticket bot. The next ticket ends `failed` in place of waiting.
  - A person pauses the fixer. The claim has raised `fixAttempts` before the refusal, so a fix is spent without a run.
  - A bot is off or paused when an answer arrives. Step 6 jumps to step 15 and passes step 12. The approved plan ends `failed`.
- A fourth case is about order. Step 12 stops the whole cycle and the fix rule is asked first. A fixer that is off keeps every ticket from starting while one pull request needs a fix.
- Smallest change, `004/plan.md` steps 11 and 12: "A proposal for a bot whose `disabled` or `paused` switch is set becomes a skip with `bot-disabled` or `bot-paused` and the next rule is asked. Before the drain of a resume the same check holds and keeps the item."
- `readSwitch` takes both kinds today (`lib/switches.ts:26`). T020 needs a paused bot, a resume of a paused bot and a ticket that starts while the fixer is off.

### P3. A provider outage over six hours fails the ticket or spends a fix. Phase 004, then 006

- `004` REQ-015 (`004/spec.md:171`) says: "A provider outage waits and spends no attempt". `006/plan.md:228` says the same.
- The runtime ends each wait at six hours from the enqueue (`lib/request-queue.ts:65`, `lib/request-drain.ts:847-850`). The reason is `wait-bound`.
- `004/plan.md:168` knows it and ends the item `failed`. This contradicts REQ-015.
- When the provider names a reset time, the request waits for that time (`lib/request-drain.ts:272-283`). The item fails when no time is named and the outage lasts. It also fails when the provider refuses once more after six hours.
- What goes wrong (inferred): a quota ends in the evening. In the morning the approved plan is `failed` and a person has to start over. On a pull request two such waits end as `fix-attempts-spent` without one full run.
- Smallest change, one row in the recovery table: "Request in `quarantine` with `wait-bound` and a detail that starts with `provider-unavailable`: keep the claim and queue the same request again."
- Both ways to queue again exist. A first run uses `forgetSeenMarker` and `enqueueRequest`, as the second row of that table does. A resume uses `answerItem` with the same text, which queues a quarantined resume again (`lib/answer.ts:675-699`).
- Change the sentence in line 168 to match and add a case to T023 with a clock past six hours.

### P4. A pull request nobody could review stays silent. Contract, built in phase 005

- After two failed reviews of one head the rule stops with `review-failed-twice` and the plan says "A person reviews" (`005/plan.md:344`). `diff-too-large` says the same (`:343`).
- A `pr-` item gets a comment only when it ends `failed` or `waiting` (`C:168`). Here it stays in `review` (`C:216`).
- The fix rule does nothing on a head with green checks and no review (`006/plan.md:210`).
- What goes wrong: the reason stands only in the skips of `factory.cjs status`. The person sees a pull request without a comment and cannot tell "not yet" from "never".
- Smallest change, `C` section 5, "Where an ending is told": "It also gets one comment when the review rule gives up on a head, with `review-failed-twice` or `diff-too-large`." The item stays in `review`, so the fixer can still repair a failed check.
- The marker line `Factory ref:` of `postComment` already keeps a comment from going out twice. Use the head commit as its last part.

### P5. The second fix does not know why the first one failed. Phase 006

- A fix that timed out, crashed or gave no result line goes back to `review` and the next cycle may try again (`006/plan.md:228-229`).
- The next bot starts in a new tree at the same head. Its inputs are the failed check and the findings (`006/plan.md:293`). The job file gives the attempt number and no reason (`C:171`).
- The note in `tasks.md` (body, step 7) helps only after a publish. Here it lies in a tree that nobody published.
- What goes wrong (inferred): the second and last attempt repeats the first one, up to an hour long.
- The loop skill records each failure with its exit code and a short output tail (`deep/deep-loop/SKILL.md`, "Run the Loop", step 4).
- Smallest change, `006/plan.md` "When the fixer starts": "When the last ending of the item is a failed fix on this head, the prompt says its word and reason from `lastEnding`." The field exists (`C`, section 5). No new file or record is needed.

### P6. Phase 006 describes a retry that phase 004 removed. Phase 006

- `006/plan.md:212` says: "The drain may start one request up to three times after a crash" and counts these as one attempt.
- `004/plan.md:166` settles every request whose run had started, so it never starts twice after a failure. Only a request that never ran or that met an outage is started again.
- What goes wrong: a builder of 006 writes a test for three starts or loosens the settle rule to make it pass.
- Smallest change: replace the two last sentences of line 212 with "The settle rule of phase 004 holds: a request whose run failed is never started again. A request that waits for a provider keeps its attempt."
- Keep the runtime tests of `workCommit` through a retry and a recovery (`006` REQ-002). Other bots still use them.

## 3. Where two mechanisms touch the same state

| State | Writers | Verdict |
|-------|---------|---------|
| Files of the clone | Feeder, publisher, one bot, `run` in the app | Conflict, P1 |
| Bot switches | App, runtime after repeated failures. The feeder only reads | Read half, P2 |
| Waiting request | Feeder holds the claim, runtime ends the wait | Conflict, P3 |
| Attempt count | Item file only, once the settle rule is built | Fine, text of P6 |
| Question and answer | Runtime only. The feeder reads and goes through `answerItem` | Fine |
| Definition approval | `factory.cjs approve`, but also `run` and `enable` in the app | Part of P1 |
| Finding identity | Factory only. Deep review keeps its own in another folder | Fine |
