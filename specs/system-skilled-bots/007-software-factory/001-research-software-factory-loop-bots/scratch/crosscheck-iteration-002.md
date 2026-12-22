# Cross-check of iteration 2

Independent read-only check by an Opus 5.6 agent. Where it disagrees with the iteration, reopen the named line.

Checked by reading code at the current checkout. Nothing was run.

Paths below are relative to `/Users/michelkerkmeester/MEGA/Development/Skilled/.skilled/skills/system-skilled-bots/`; bare `.ts` names are in its `runtime/lib/`. The CLI is `/Users/michelkerkmeester/MEGA/Development/Skilled/.skilled/bin/bots.cjs`.

**Three facts change the plan:**
1. No bot can declare a GitHub or Linear event start.
2. `postcheck` is killed after 60 seconds.
3. While a bot waits at a gate, new tickets for it are quarantined, not queued.

## Findings

**1. Partly wrong.**
- The allow-lists are as stated (`event-adapters.ts:95,119,134`), and polling renders the same two ClickUp fields.
- "A GitHub run" cannot happen from an event. `definition.ts:43` has `EVENT_SOURCES = ['clickup']`, and `:352` refuses any other source.
- `eventBots` (`event-intake.ts`) skips a bot whose trigger source is not the provider.
- Corrected: only ClickUp events start bots. The GitHub intake verifies events, and its one other effect is matching an opened pull request to a delegated run (`mapDelegatedPullRequest`).

**2. Partly wrong.**
- The 32,000 character cap and refusal are right (`dispatch.ts:557`).
- The runner's `buildBotPrompt` call never passes `requestSource` (`runner.ts`, about 2611-2632), so request text is always wrapped as untrusted. The "unless it is an answer" branch is unused there.
- A resume reuses the parked prompt and adds the answer unwrapped (`needs-you.ts:850`).
- The list omits the checkout, skill reference and recovery lines.
- Conversation prompts may be cut to fit rather than refused.
- Request text holding a secret literal refuses the run as `body-secret`.

**3. Partly wrong.**
- `--prompt` is written to the request (`bots.cjs`, `enqueueVerb`). `enqueue` is in the refused list (`:515`), enforced at `:5669`.
- "Cannot" is too strong. The comment above `isBotChild` (about `:667`) says the marker is "not an authentication: a child that clears the marker is not stopped by it".

**4. Confirmed.** `request-drain.ts:591` onward passes only `workflowId`, `source`, `key`, `origin` and `target`. A step could still read shared memory or files in a shared checkout, as the `artifact-hand-off` recipe does.

**5. Confirmed.**
- Only a completed outcome calls `followChain` (`request-drain.ts:873`), and `:639` returns nothing for a non-`run` kind.
- The "unless the source is chain" escape is unreachable, because `request-record.ts:309` refuses a resume whose source is not `answer`.
- The test at `runtime/tests/chain.vitest.ts:787` asserts it for a plain resume. I saw no test of a parked chain step.

**6. Partly wrong.**
- The base is checkout HEAD (`isolation.ts:506`), and resume is the only reopen path.
- The branch is `worktrees/NNN-bot-<bot-id>`, not `worktrees/NNN-<bot-id>` (`isolation.ts:346,535`). A search for a bot's branches must use that form.

**7. Confirmed, for local runs.**
- `pull-request.ts:571-619` matches the claim. The title falls back to `<bot>: run <id>` when the subject is empty.
- An existing pull request gets the push only; its title and body are not updated.
- Delegated cloud runs skip this step and record `pending` (`runner.ts:3360`).

**8. Confirmed.** `runner.ts:2165` and `dispatch.ts:824-826`. A body could still tell the child to create a packet, but "Write no spec documents" would contradict it.

**9. Partly wrong, and the error matters.**
- The working folders are right (`runner.ts:2327,3173`).
- Both checks use `PRECHECK_TIMEOUT_MS = 60_000` (`runner.ts:197`). The only override I saw is the caller input `precheckTimeoutMs`; `bot-definition.md` documents no key for it.
- A failed or timed-out postcheck marks the run failed, blocks the pull request (`run-not-completed`) and quarantines the request without retry (`NO_RETRY_FAILURES`, `request-drain.ts`).
- Corrected: `postcheck` suits a check that ends within 60 seconds. A full test suite needs another place, or a new timeout key.

**10. Confirmed.** The eight `bot.txt` files show one event trigger. My search for `deliver`, `base:` and `chain` in them found no such key. `assets/recipes/README.md` agrees.

**11. Partly wrong.**
- The gate, same-tree resume and later pull request work as described (`runner.ts:2498`, `parkedTreeFor` at `:1342`).
- The UNKNOWN is resolved: `timeoutSeconds` has a maximum of 3600 (`system-deep-loop/runtime/lib/deep-loop/executor-config.ts:99`) and a default of 900. The run bound is the smaller of that and `maxDurationMinutes`. Each resume gets a fresh bound, so a gate also splits the work into two windows.
- "No runtime change" holds only for one ticket at a time with a verify under 60 seconds. See G2 and the missed items.
- It also needs the `github` block in `bots/config.json`, or delivery ends `github-unconfigured`.

## Gaps and fixes

**G1. Partly wrong; the fix fails as written.**
- Rendering dotted paths does nothing until `github` joins `EVENT_SOURCES`.
- `renderEventFields` treats names as literal own keys, and `runtime/tests/request-record.vitest.ts:62` asserts that for `task.name`. Try the own key first, then `readEventPath`, to keep that test.
- Touches: `definition.ts`, `event-adapters.ts`, `request-record.ts`, tests and `bot-definition.md`. `scripts/bot-check.cjs:268` reads the list itself.
- A start filters on event types plus one field only, so "CI failed on branch X" may need a second filter.

**G2. Gap confirmed; the v1 fix is unverified.**
- The secret reaches the child as an environment variable.
- Network access is the open question. The Codex builder passes only `--sandbox <mode>` (`fanout-run.cjs:4595`). I searched `.codex/` and `.skilled/skills/` for `network_access`, `writable_roots` and `sandbox_workspace_write` and found nothing. Whether Codex can then reach ClickUp is UNKNOWN; one live run would settle it.
- The later fix touches `event-intake.ts` and the poll. The webhook handler is synchronous, so a fetch there needs a redesign, or belongs in the drain. The intake process would also need the API token.

**G3. Gap confirmed; the fix is partly wrong.**
- A phase parent works. A bare track does not: `checkSpecFolder` (`definition.ts:893`) needs a `spec.md`, and `scripts/bot-check.cjs:425` fails without one.
- The goal slice comes from the parent, not the ticket's child packet. `spec_validate` checks the parent, also under 60 seconds.
- The later request field touches `RECORD_KEYS` (`request-record.ts:111`, which refuses unknown keys), the drain and the runner.
- It also changes concurrency: `leaseKey` includes the spec folder (`runner.ts:497`), so one bot could run two tickets at once.

**G4. Confirmed; v1 is sound.**
- It must fit the time bounds in finding 11.
- The later fix touches `chain.ts`, `request-drain.ts` and `request-record.ts`. `readChainProgress` returns only five named fields, so a new work item is silently dropped until the reader is extended.

**G5. Gap confirmed; the later fix fails as written.**
- `reopenBotWorktree` only checks path and branch. The runner calls it only for a resume whose tree was kept for an answer.
- A step that leaves no commits or files has its tree and branch removed (`finishBotWorktree`).
- The kept git config baseline is deleted after each non-parked run (`runner.ts:3438`), so a later delivery judges config more strictly.
- The original `baseCommit` must travel too, or commits are miscounted. Parallel steps would share one tree.
- Touches: `runner.ts`, `isolation.ts`, `chain.ts`, `request-drain.ts`.

**G6. Confirmed; the fix is workable but incomplete.**
- Both the needs-you item and the request record have fixed key lists, so both schemas change, plus `answer.ts`, `answerByGrant` in `needs-you.ts`, and `runner.ts`.
- The first step has no chain link, because its request is a plain run. It needs separate handling.
- A resumed run that parks again must carry the link forward.
- The existing resume test stays green if an absent link still returns nothing.

**G7. Partly wrong.**
- One status entry seen by both webhook and poll is already deduplicated (`enqueueStatusEntryOnce`, `event-intake.ts`).
- A second, different event does make a second run once the first has finished. During the first run it is deferred (`lease-held`). While the first is parked it is quarantined.
- The v1 body check needs GitHub access from the child. The ticket id must be in the commit subject, since nothing else in the pull request names it.
- A permanent key per bot and ticket would block a ticket that legitimately re-enters the status. ClickUp seen markers are never pruned (`timestampSignedSources`). "Reopen" hits the G5 limits.

**G8. Confirmed; the fix is workable with care.**
- `createBotWorktree` takes no base input. Touches: `isolation.ts` and its call in `runner.ts`.
- I saw no fetch there, so `origin/<base>` can be stale.
- Specs or bot files not yet pushed would be missing from the tree.
- `git branch -d` (`isolation.ts:732`) may refuse for an empty run whose base is not in checkout HEAD, leaving stray branches.
- `runtime/tests/isolation.vitest.ts:199` asserts HEAD, so keep that as the default when `deliver` is absent.

## Important things the findings missed

- **A parked gate loses other tickets.** An open question refuses every other run of that bot (`runner.ts`, about 2100), and the drain quarantines the request as `held-needs-you` (`request-drain.ts:293`). It does not wait. Per-ticket gates need a change here, or an operator requeue step.
- **A bot cannot update an existing pull request through `deliver`.** Every run gets a new branch, and lookup is by that branch (`pull-request.ts:606`). A CI fixer or a review-and-fix bot would open a second pull request instead of fixing the first.
- **Parked work can be withdrawn.** Disabling the bot or changing its approval makes the question unanswerable (`needs-you.ts:652`). Questions expire after 7 days by default (`repo-config.ts:186`).
- **`continue` also drops the ticket.** Continuation requests carry no prompt (`runner.ts`, about 3474) and get a new tree.
- **Timeouts are not retried by default.** A timed-out run is quarantined unless `retry_timeout: true`. A run that used its whole `maxDurationMinutes` is never rerun.
- **Executor choice is limited.** Kinds without an OS sandbox are refused for write runs unless the config sets `seatbelt: required` on macOS (`posture.ts`, `validatePosture`).
- **Commits from a Codex worktree are unproven.** A linked worktree's git folder lies outside the tree. The seatbelt profile adds those folders (`dispatch.ts:1375`); the Codex command does not. Whether Codex can commit there is UNKNOWN, and delivery needs a commit. Test this first.
- **`precheck` cannot see the ticket.** It gets only the common environment, not the event (`runner.ts:974`).
