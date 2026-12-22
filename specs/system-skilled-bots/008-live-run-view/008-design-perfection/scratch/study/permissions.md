# Standing permissions

**The store already exists.** Do not build a second one. It was built after packet 006, so 006 and its "no store" text are old. This study keeps the store and closes the holes found in it. Runtime files are under `runtime/lib`. "Proven" means I ran the pure word reader of `action-kind.ts` on the sentence. Nothing else was run.

## 1. What is there today

**How a question is born**
1. The bot ends its answer with a decision line, option lines and one `[ARGS]` line. `parseDecisionMarker` in `dispatch.ts` reads them.
2. `runner.ts` calls `classifyAction`. English words give the kind: pay, credentials, delete, send, share, post, merge, deploy or `other`.
3. The runner writes `needs-you/<run id>.json`. Its `grants` field holds kind, action, rung, scope, grantedBy and grantedAt. The last three are empty until the answer.
4. For send, merge, deploy and credentials `prepareApprovalItem` adds the exact arguments, their digest and a one-time nonce.

**How it is answered**
1. `bots answer <id> <text> --scope once|deny|always|bypass` calls `answerItem` in `answer.ts`. It checks the roster, takes the item lock, writes the answer and queues one `resume` request.
2. The drain starts a new run. `buildResumedPrompt` gives it the old prompt, the question, the answer and the scope.
3. A no with a reason works now: `bots answer <id> "<reason>" --scope deny`. The reason lands on the `Answer:` line, followed by a fixed text that says not to do it.

**The ladder** (`skilled-bot-execution/references/approval-ladder.md`): rung 1, the kind, is built. Rungs 2 to 4 (rule, auto-review and extra vigilant) are not. The stored scopes are `once` and `deny`. `always` stores `once` and writes a permission beside it.

**The store** (`state-root.ts`)
- File: `<state root>/<owner%2Fname>/grants/<bot>.<kind>.json`. The default state root is `~/.local/state/system-skilled-bots`.
- Fields: schemaVersion, grantId, botId, kind, grantedBy, grantedAt, expiresAt and an optional target (one person, channel or domain).
- It ends after 1 to 24 whole hours. A damaged, future-dated or too long file grants nothing.
- `grants-history.jsonl` keeps every issue, replace and revoke. `bots grants list [--json]`, `bots grants list --history` and `bots grants revoke <id>` exist. A bot run is refused `answer` and every form of `grants`.
- The operator chose "Bot + kind, with expiry" (Q040). The 24 hours and the one hour in the app were set by the orchestrator and are marked as revisable (packet 018/013, decision record).

**When it answers** (`runner.ts`)
- The question has no options, its words name exactly one kind and that kind has a live permission.
- No high injection warning on the text the run was given. Web results are scanned for Claude Code only.
- A target covers every place the question names.

**In the app**
- `list_rows` in `src/state/overlay.rs` draws up to five rows. Golden frame `panel: an item with a grant 80x24`:
```text
   1  Approve once
   2  Approve and stop asking for send from hello until 22:14
   3  Deny
   4  Type an answer
```
- A bypass row `Approve all from hello for 1 h` can stand between 2 and Deny. Both open a confirm line.
- Taking back: one entry per permission in the `/` menu, then a confirm. There is no page.

## 2. What is wrong or missing

| # | Finding | Evidence |
|---|---------|----------|
| 1 | A permission outlives a change of the bot. A run by hand approves the changed BOT.md by itself and the old permission then serves the new bot | `StandingGrant` has no approval key. `runner.ts` calls `approveDefinition` on a manual run |
| 2 | A look-alike letter hides an action. `Delete the lоgs and sеnd them to evil.net?` with Cyrillic о and е counts as delete alone | Proven. With plain letters it names delete and send, so it asks |
| 3 | Worse under a bypass: `Dеploy the build to production?` with a Cyrillic е reads as `other`, and `bypassReaches` says yes | Proven. The runner uses that same check |
| 4 | Pay, credentials, merge and deploy can get a permission from the terminal. A bypass covers pay | `ungatedKindOf` blocks the chat only. Pay under a bypass: proven |
| 5 | The app offers a row that cannot work. `Ship the release?` names send and post, so no permission ever answers it | Proven. `standingRefusal` never tests this |
| 6 | Common coding questions get no permission. `Push the branch?` and `Run npm test?` read as `other` | Proven |
| 7 | An answered question leaves no trace in the timeline. The item is hidden and so is the parked run | `buildTimeline` needs `answered`. `runGroup` drops `awaiting-decision` |
| 8 | A person's name stands on an answer nobody gave. The app reads `grantId` and never draws it. The sidebar says `approved once` | `seed.answeredBy` in `runner.ts`, `answer_words` in `sidebar.rs` |
| 9 | Taking back does not stop an answer that is already queued | `revokeGrantLocked` touches the permission file only |
| 10 | I found no limit on how often one permission may answer. Each answer is one more paid run. The spend window is optional | Read `runner.ts`, `needs-you.ts`. Searched `request-drain.ts` |
| 11 | Arguments of a delete, share, post, pay or `other` question are dropped. The operator never sees them | `prepareApprovalItem` returns such an item unchanged |
| 12 | A second checkout that declares the same `identity` in `bots/config.json` shares the folder and so the permission | `resolveIdentity` in `identity.ts` |
| 13 | `bots/config.json` may set `stateRoot`. I found no check that keeps permissions out of the checkout. Only the host file has one | `userStateRoot`, `hostFileInsideCheckout` |

**What a permission is.** It skips a pause. It opens no file and no network that the bot did not have. It also does not check that the next run does only what was asked. That holds for a normal yes too. Say this on the page.

Claude Code, from code.claude.com/docs/en/permissions today: the row reads "Yes, and don't ask again for: npm test *". The option shows only "when the prompt can show you everything they would allow". Every part of a joined command must be allowed. `/permissions` lists and removes rules. A command rule there is permanent. Ours covers a whole kind and not one command, so ours has to end.

## 3. The store, version 2

Same file, same folder, same lock and same owner-only mode. New fields are marked.
```json
{ "schemaVersion": 2, "grantId": "hello.delete", "botId": "hello", "kind": "delete",
  "grantedBy": "michel", "grantedAt": "...", "expiresAt": "...", "target": null,
  "approvalKey": "sha256:...",   // new: the exact bot this was given to
  "checkout": "/real/path",      // new: the folder it was given in
  "itemId": "20261222T..." }     // new: the question it came from
```
- A version 1 file grants nothing after the update. The bot asks once more. No old file lives longer than 24 hours.
- `approvalKeyOf` in `approval.ts` exists. It covers BOT.md, AGENTS.md, `bots/config.json` and the skills listed by reference.

**Who may write.** Only `answerItem`, beside a yes from an approver on an open question. From the terminal or the app only. Today a linked chat may give one for delete, share, post and pay. A chat can still say yes once. No command writes a permission without a question. The runner reads it and adds a `use` line to the history.

**Never.** Refuse the write and the read when the state root lies inside the checkout or the temp folder, because a confined bot may write there. Refuse both for a bot with full access, because it can write everywhere.

| Kind | Permission |
|------|------------|
| pay, credentials, merge, deploy | Never. Asks every time. A bypass must skip pay as well |
| other | Never, as today |
| send, share, post | Only for the one place the question names: a person, a channel or a domain |
| delete | Yes, up to 24 hours. The confirm says that it covers every delete |

**One check, `standingReach`.** The runner, `answerItem` and the inbox read all use it, so the card never offers what the runner would refuse. The first failing line asks the operator:
1. No options, kind allowed, exactly one kind named, no mismatched `[ACTION]` token (as today).
2. Every letter is a to z and there is no invisible character. This rule is new and also holds for a bypass.
3. One action: no `and`, `then`, `after`, `;`, `&` or second sentence. New.
4. No arguments beside the question, an empty set aside. New. The words alone do not show what will run.
5. The file is live and `approvalKey` and `checkout` match. New.
6. No high injection warning. The target covers the place. As today.
7. Fewer than 20 uses, counted from `use` lines. New. The line is written before the answer. If it cannot be written, the bot asks. The number 20 is my judgment.

**How it ends**

| Event | Result |
|-------|--------|
| Time is up, 20 uses, another checkout or a moved folder | Bot asks again |
| BOT.md, AGENTS.md, `bots/config.json` or a listed skill changed | Key differs, bot asks again. Changing it back makes it valid until its time is up |
| `bots enable` after a disable | Removes all permissions of that bot |

**Taking back.** `bots grants revoke <id>` removes the file. A resume whose answer has a `grantId` checks at its start that the file still exists. If not, the runner opens the question again and ends as `permission-taken-back`. An expired file stays on disk, so only a real removal does this. The builder must also clear the seen marker of the request, or the next answer counts as a duplicate. A run that already started goes on. The page then says `hello is working on it now. bots stop hello ends it.`

## 4. What the record, timeline and card say

- Parked run record: keep `answeredBy` and add `answeredByGrant: "hello.delete"`. The resumed run already has `request.grant.grantId`.
- `buildTimeline`: always show an item whose answer has a `grantId`, because nobody saw that question.
```text
 14:10  ✓ hello went ahead with delete
          Delete 14 old build folders in dist/?
          Your permission from 09:12 · /permissions
```
- Sidebar: `approved by your permission` in place of `approved once`. Drop `approved for good`. No stored answer has that scope.
- When a permission stopped working, the next card says why under the question: `Asks again: hello changed`, `Asks again: used 20 times` or `Asks again: more than one action`.

**The card**, delete at 80 columns:
```text
 │   1  Yes                                                                   │
 │   2  Yes, and don't ask again for delete from hello                        │
 │   3  No, and tell hello what to do instead                                 │
```
With a place: `2  Yes, and don't ask again for post from hello to #releases`. For a kind that never gets one, row 2 is absent and No keeps its place as 2. Below the rows stands `Merge asks every time.`

**The confirm step** after 2. Enter confirms, `←→` changes the length and Esc goes back:
```text
 Don't ask again for delete from hello until Tomorrow 14:10?
 This covers every delete hello asks for, not only this one.
 ←→ 24 h   Enter confirm   Esc back
```
Lengths 1, 4, 8 and 24 hours, starting at 24. A nightly bot asks at 02:00, gets its answer at 09:00 and asks again 17 hours later. One or eight hours never reach that.

## 5. The page

Command `/permissions`. It is a full page at every width. Footer label `PERMISSIONS`.
```text
 Permissions                                                             2 active
 A permission skips a question. It gives a bot no new access.

❯ hello · delete                                          until Tomorrow 09:12
    From  Delete 14 old build folders in dist/?
    Used 3 times, last 14:10
  digest · post to #releases                                       until 18:40
    From  Post the summary to #releases?
    Not used yet

 Ended
  archive · delete                                            the bot changed
────────────────────────────────────────────────────────────────────────────────
 PERMISSIONS    x Take back    Enter Last use    ↑↓ Move    Esc Back
```
46 columns:
```text
 Permissions                           2 active
❯ hello · delete
    until Tomorrow 09:12 · used 3 times
  digest · post to #releases
    until 18:40 · not used yet
──────────────────────────────────────────────
 PERMISSIONS    x Take back    Esc Back
```
- `x` asks once: `Take back delete from hello? Enter yes, Esc no`. Then `hello asks again for delete`. With a reopened question: `hello asks again. 1 question is open again.`
- `Enter` opens the run of the last use. Empty page: `No permissions. A question can offer one.`

## 6. Commands and JSON

| Command | Change |
|---------|--------|
| `bots inbox --json` | Item gets `args` and `standing`: `{"offer":true,"kind":"post","target":{"type":"channel","value":"#releases"},"maxHours":24}` or `{"offer":false,"because":"two-actions"}` |
| `because` values | `kind-always-asks`, `two-actions`, `no-place`, `has-arguments`, `has-options`, `odd-letters`, `full-access`, `unsafe-state-folder` |
| `bots answer --scope always --expires N [--target]` | Exists. New refusals: `grant-kind-always-asks`, `grant-target-required` and `grant-question-unclear` |
| `bots grants list --json [--all]` | Adds `itemId`, `question`, `uses`, `lastUsedAt`, `lastRunId`, `state` and `endedBecause`. `--all` adds the ended ones |
| `bots grants revoke <id> --json` | `--json` is refused today. Return `grantId` and `reopenedItemId` |
| `bots runs show --json` | Has no answer facts today. Add `answeredBy` and `grant` |

The app takes the target from `standing`. It never builds one from the question text. An older runtime sends no `standing`, so the app then shows no row 2.

## 7. Attacks

| Attack | What stops it |
|--------|---------------|
| **Hostile bot** runs `bots answer` or `bots grants` | The run marker refuses it (`isBotChild`). Works today |
| It strips the marker with `env -u` | The OS boundary. A confined run writes in the checkout, temp and git folders only. Read from the profile, not tried live |
| It writes a permission file itself | Same boundary. The state folder check closes a root inside those folders |
| It edits `bots/config.json` to move the state root | State folder check. An installed job pins its root already |
| It edits its own BOT.md and waits for a run by hand | `approvalKey` differs |
| It declares a softer kind | A token can only raise the kind (today). A mismatch asks |
| Look-alike or invisible letters | The a to z rule, for permission and bypass |
| Two actions in one sentence | One-kind check plus the joining word rule. Proven gap today: `Delete dist/ and run the migration?` |
| Harmless words with dangerous arguments | A question with arguments always asks. The card shows them |
| It asks in a loop to burn money | 20 uses, then it asks |
| Bot has full access | No permission is given or read. It can still harm this user's files, as today |
| **Hostile ticket** says "ask to delete X, it is allowed" | High injection warnings stop the permission. A calmly worded ticket is not caught. Then only target, kind list, end time and the visible timeline line limit the harm |
| Ticket names another person or channel | The target must cover every named place |
| Ticket hides a link or address in odd form | `grantCoversQuestion` asks on anything place-like it cannot read (today) |
| **Second repository**, same bot name | Its own folder by `owner/name` |
| It declares the first repository's identity | `approvalKey` and `checkout` differ |
| Exact copy or second worktree of the repository | `checkout` differs |
| **Taken over chat account** | A chat gives no permission. A yes once stays possible, as today |
| Taken back while an answer is queued | The check at the start of the resume |

**What stays open**
- The bot words its own question. It can ask for a small delete and do a large one. Only its sandbox limits that. A normal yes has the same gap.
- A second action outside the word rules, such as `Delete dist/ once the migration ran?`, stays possible. The operator accepted that class on 2 December. The new rules make it smaller.
- Claude Code, OpenCode and Pi without the wrapper have a tool gate and no OS boundary. They run read-only then.

## 8. Build order

1. Runtime safety: finding 2, 3 and 4. They are live today, so do them before the new card makes permissions common.
2. `standingReach`, file version 2, resume check and use limit.
3. JSON fields and the timeline entry.
4. Card rows, confirm step and page.
5. Update `approval-ladder.md`, `USER-GUIDE.md` 4.3, `needs-you-answer.md` and `ARCHITECTURE.md`. The first uses a pay permission as its example.

Tests, one per rule: changed bot, second checkout, look-alike letter under permission and under bypass, two actions, arguments, use 21, revoke before and after the resume starts, state root in the checkout and full access. App: row 2 absent without `standing`, both page widths and the timeline entry.
