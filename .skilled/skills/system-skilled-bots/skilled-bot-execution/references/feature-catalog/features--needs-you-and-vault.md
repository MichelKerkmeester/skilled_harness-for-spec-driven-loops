---
title: "skilled-bot-execution: NEEDS YOU AND VAULT"
description: "Feature catalog for OPERATOR LOOP and VAULT."
version: 1.0.23.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "needs-you items"
  - "bot needs a decision"
  - "parked bot run"
  - "NEEDS-DECISION marker"
  - "needs-you answer"
  - "bots answer"
  - "answer the bot"
  - "resume a parked bot run"
  - "secret vault"
  - "bots secret"
  - "store a bot secret"
  - "redact a secret from run output"
---

# skilled-bot-execution: NEEDS YOU AND VAULT

## Needs-you items

Parks a run that needs a human decision as an item under the user-level state root, and holds the bot's later runs until it is answered or expires.

An unattended run that needs a human ends instead of waiting, and no process waits for the answer. The item lives where a run can neither forge nor clear one. `bots inbox` lists open, expired and withdrawn items, and `bots answer` continues the run. A local-only bot's first failure in a row also raises one `failure-notice` item, which tells the operator and waits for no run.

### How It Works

The prompt tells the child to print one `[NEEDS-DECISION] ` block per question and stop. A block carries its question and optionally `[OPTION] ` lines for its choices and one `[DETAIL] ` line after an option line for what that choice means. When the runner reads those blocks in the child's final answer, it writes one item holding the question, the options, the parked prompt and the bound spec folder, then ends the run as `awaiting-decision` with exit 5. Up to eight blocks park as one batch item with one stored question per block in print order. A block that asks for approval and a block with a fixed factory question refuse a batch whole and park nothing. A parked worktree is kept for the resumed run. An empty question is an author failure and writes no item. A timeout or budget stop keeps its own class even when the marker was printed first.

An item's state (`open`, `answered`, `expired` or `withdrawn`) is derived from its fields every time it is read and never stored, so it cannot disagree with them. An item expires after the repository's needs-you expiry, seven days by default. An expired item is listed as expired without being rewritten. An open decision item reads withdrawn once its bot can no longer keep the question: the bot's BOT.md is gone from an existing checkout, its disabled switch is set, or the approval in force differs from the one its parked run ran under. The listing then carries the cause as `withdrawnCause`, `bots inbox` sorts it after the expired items, and `bots answer` refuses it as `item-withdrawn`. A withdrawn item holds no bot. An answered or expired item keeps its own state, so only an open decision item is withdrawn.

An open decision item holds every later run of its bot, which is refused before dispatch, and a scheduled fire it holds is recorded as held. A review item and a failure notice hold no bot. An item file that does not read also holds the bot unless it still names another bot, and a needs-you folder that cannot be listed holds every bot, because a hold that fails open would let a bot run past a question. The hold lifts once the item is answered, expires or is withdrawn.

#### Fields

`grants` is one object on the item, naming the action the question asks about and the scope the answer granted. `grants.kind` is the kind of action the question asks about, one of `pay`, `credentials`, `delete`, `send`, `share`, `post`, `merge`, `deploy` or `other`. The eight are tested in that order over the whole question and the first found wins, so a payment that also deletes reads as `pay` and a benign first sentence cannot hide a delete. No kind found reads `other`. A bot may put one `[ACTION: <kind>]` token in its question, and that token is a floor rather than an override: the grant records the stricter of the declared kind and the kind the word lists find, where stricter means earlier in the order, so `[ACTION: other]` on a question naming a delete records `delete`.

`grants.action` is the question clipped to 120 characters, never the answer, so no secret the operator typed reaches the grant. `grants.rung` is the rung of the approval ladder that made the bot ask: `kind` when a kind of action was found and `bot`, the fallback, when none was. The ladder has four rungs in this order and the first answer wins: a kind of action, a rule, auto-review, extra vigilant. Rungs 2 to 4 are not implemented in this phase, because no store supplies them, and are never recorded.

`grants.scope`, `grantedBy` and `grantedAt` are null while the item is open. The answer writes them in the same write as the answer itself, so `grants.scope` always equals `answer.scope`, `grantedBy` equals `answer.by` and `grantedAt` equals `answer.answeredAt`.

An item written before the field existed reads `grants: null` and still lists. Every writer of an item fills it: the needs-you gate, the memory-proposal branch, the fatigue item, the failure notice and the answer.

The item's own `kind` is a different vocabulary, one of `decision`, `memory-proposal`, `skill-proposal`, `ticket-proposal`, `failure-notice` or `fixture-candidate`, so a reader that means the action says `grants.kind`. A `failure-notice` tells the operator a local-only bot's run failed, holds no bot and is answered only by `dismiss`.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/needs-you.ts` | Shared | Item shape, derived state, expiry, listing, the hold rule and the resumed prompt |
| `.skilled/skills/system-skilled-bots/backend/lib/dispatch.ts` | Shared | The decision and option markers and their parser |
| `.skilled/skills/system-skilled-bots/backend/lib/runner.ts` | Shared | Parks the run, writes the item and checks the hold before the lease |
| `.skilled/skills/system-skilled-bots/backend/lib/action-kind.ts` | Shared | The nine action kinds and their word lists, the `[ACTION: <kind>]` floor and the 120-character clip |
| `.skilled/skills/system-skilled-bots/backend/lib/approval-ladder.ts` | Shared | The four rungs, the rungs no store supplies and the `bot` fallback |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/tests/needs-you.vitest.ts` | Vitest | Item validation, state derivation and expiry |
| `.skilled/skills/system-skilled-bots/backend/tests/runner.vitest.ts` | Vitest | Parking per executor kind, the hold and its release, expired listing |
| `.skilled/skills/system-skilled-bots/backend/tests/runner-hardening.vitest.ts` | Vitest | Unreadable items and an unlistable folder hold the bot |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/manual-run/needs-you-park-and-hold.md` | Manual playbook | BOT-014 A run that asks a question parks and holds the next run |

### Related

- [Needs-you answer](#needs-you-answer) - how an item is answered and the run continues
- [Run delivery](features--messages-and-tickets.md#run-delivery) - the notice a parked run sends

## Needs-you answer

**Needs-you answer (bots answer)**

Records the operator's answer on a needs-you item and queues one resume request so the parked run continues.

`bots answer <item-id> <text>` belongs to the run mode, and the item id comes from `bots inbox`. The answer itself starts nothing: the drain picks up the resume request and runs the bot again with the question and the answer in its prompt. An item with several questions takes `bots answer <item-id> --answers <json>` instead with one entry per question and no positional text. A text alone for such an item refuses `batch-needs-answers` and the list form on a single question item refuses `answers-need-batch` and both forms together refuse in the CLI parser.

### How It Works

An expired item, an unknown item, a missing text or a different answer to an answered item is refused. The answer is checked for secret literals first, because it reaches the resumed run's prompt. It is then written on the item, a `resume` request keyed by the item id is enqueued and the generation stamp advances. Writing the answer before the enqueue means that by the time any drain claims the request, the item no longer holds the bot. A crash between the two leaves an answered item with no request, and running the same answer again sends it. Because the key is the item id, sending it twice stores it once.

An item that asks for an approval, and a notice or proposal item, carries one `grants` object holding `kind`, `action`, `rung`, `scope`, `grantedBy` and `grantedAt`. The first three are set when the item is written and the last three are null while it is open. The answer writes `grants.scope`, `grants.grantedBy` and `grants.grantedAt` in the same write as the answer itself, so `grants.scope` always equals `answer.scope`, `grantedBy` equals `answer.by` and `grantedAt` equals `answer.answeredAt`. A decision item that asks for an answer carries `grants: null` instead, before its answer and after it, and an item written before the field existed reads `grants: null` too. All of these still list in `bots inbox`.

`--scope` takes `once`, `deny`, `always` or `bypass`, and the scope given always stands. A question either asks for approval of an action or for an answer, decided once when the bot asks and stored as `asks`. An approval takes `once` with the text `approve` or `yes` only, so other words exit 4 with `bots: approval-needs-yes`. With `--scope deny` the text says why, and the no starts a run for every kind. With no `--scope` the word `deny` records `deny` on an approval, and a bare `no`, `n` or `reject` from the terminal exits 4 with `bots: answer-scope-required`. In a chat a NO to an approval records `deny`. On a question that asks for an answer any text is the answer, `no` among them, it records `once` and it approves nothing. A review item decides its own scope, so on a memory-proposal item `reject` records `deny` and `confirm` records `once` whatever `--scope` says. A `failure-notice` item takes only `dismiss`, which closes it and queues no run, and any other answer is refused `review-answer-invalid`. `--scope conversation` exits 2 with `bots: grant-scope-unsupported: a conversation scope is not supported, answer with --scope once, deny, always or bypass`. Any other value exits 2 with `bots: --scope takes once, deny, always or bypass`. `--as <name>` records who answered, and a name other than the operator's own exits 2 with `bots: --as needs a tty` where stdin is not a tty.

A yes is given to what was shown. It is refused `approval-masked` when the action holds a hidden secret and `approval-not-shown` when it comes from a chat whose message did not hold the whole action, when the run changed files or for a `confirm` on a skill or a fixture, whose text no chat shows. More than 2,000 characters are refused `answer-too-long`. `--shown <digest>` with a `confirm` on a skill or a fixture is refused `proposal-changed` when the file is not the one that was shown.

#### Taking back and holding an answer

`--hold <seconds>` makes the resume wait. It takes a whole number of seconds from 0 to 60, and anything else exits 4 with `bots: hold-invalid: --hold takes a whole number of seconds from 0 to 60` while the item stays open. The hold is stored as the resume request's not-before time, that many seconds out. A drain waits for a request whose not-before time falls inside a 15-second window at the start of its pass, in half-second slices, and a request still waiting when the pass ends stays in the inbox while the drain exits 1 with `bots: <n> request(s) remain in the watched folder for the next pass`.

`bots answer <item-id> --take-back` removes the answer, and a permission given with it, until the new run has started. It drops the resume request that is still waiting in the inbox, and it prints one JSON document whose `result` is `reopened`, `already-started` or `expired`: `reopened` while the resume has not started, `already-started` once the resumed run has begun and `expired` when the item expired. A second take-back on the reopened item prints `reopened` again and changes nothing. Answering again after a take-back reuses the same request id, because the key is the item id. Both forms run from the terminal only and never inside a bot run, where they are refused `bots: child-write-refused` with exit 2.

`--scope always --expires <hours>` approves the item once and writes a standing permission for 1 to 24 whole hours. The commands call it a grant. It covers the exact command on the card, or every `send`, `share` or `post` to the one place the question and its details name, given with `--target <recipient:|channel:|domain:>`. It never covers a whole kind. While it lasts, a later question with the same action or place is answered `approve` for the operator, the answer names the permission in `grantId` and no notice goes out. The verb prints `bots: grant <grant-id> lets <bot> <kind> without asking until <instant>` before its resume line and, for a command, a line naming it. The permission is written before the answer, so every refusal leaves the item open.

- **Kinds.** `pay`, `credentials`, `merge` and `deploy` exit 4 with `bots: grant-kind-always-asks`, and an unclear kind with `bots: grant-kind-too-wide`.
- **Question.** Nothing shown, a hidden or cut action, a command off the safe list or one that differs from the question, two actions or an odd letter exit 4 with `bots: grant-question-unclear`. A review item, a question that asks for an answer and an answered item exit 4 with `bots: grant-item-unsupported`. So do a state folder inside the checkout or the temp folder and a bot with full access.
- **Length.** No `--expires` exits 4 with `bots: grant-expiry-required` and more than 24 hours with `bots: grant-expiry-over-cap`.
- **Who.** Only the terminal and the app give one. A chat exits 4 with `bots: grant-terminal-only`. A bare NO beside it exits 4 with `bots: grant-answer-is-no`.
- **End.** It stops after 20 uses, when the approved bot changed or in another checkout. `bots enable` after a disable removes it.

`--scope bypass --expires <hours>` approves the item once and lets the bot act without asking on every question a plain yes settles, except on `pay`, `send`, `merge`, `deploy` and `credentials`. It has the same limits on letters, place, length and uses, and it never answers a plan, a hidden or cut action, a command that differs from its question, two actions in one question or details with a field name it does not know or a list of texts that are not files.

`bots inbox --json` gives each item `asks`, `asked`, `yesNo`, `masked`, `commandKinds`, `kindShown`, `clash`, `where`, `notice`, `changedKeys`, `askedAgainAt` and `proposal` beside `actionKind`, `args`, `standing` and `askedAgain`. `bots grants list [--json]` prints the active permissions, `--all` adds the ended ones with the reason and `--history` prints every issue, replace, use and revoke. `bots grants revoke <grant-id> [--json]` takes one back and opens the question it answered when that run has not started. Both grant verbs and this answer are refused inside a bot run. The full rules are in the approval ladder reference of the run mode.

The answer's identity is its text and its scope together, so a second answer with another text or another scope exits 4 with `bots: item-answered-differently: answered at <instant>`. The recorded answer stands. If the item's resume request was quarantined and no copy is in inbox, claimed or done, answering again queues a fresh copy with the same request id. The quarantine file stays in place. An item a standing grant answered is treated the same way: when its resume request is missing, the operator's answer queues the resume. Once that copy is queued or done, another answer is a duplicate. The write takes an exclusive lock file beside the item, `<item-id>.lock` in the needs-you folder, holding the writer's pid, a nonce and its creation instant. A lock is reclaimed if the owner pid is gone or if it is older than 60 seconds, so a killed process never blocks the next answer. A lock held by a live process is waited on for up to 2,000 ms. Then the answer exits 4 with `bots: item-busy: held by pid <pid> since <instant>`. Retrying the same answer is safe. Two answers that race leave one answer in place. The loser is refused `item-answered-differently`.

The terminal screen records its answers through this same verb, with `--hold 10` so a wrong yes can be taken back. See [Terminal screen](../../../references/feature-catalog/features--terminal-screen.md#terminal-screen).

The resumed run's prompt is the prompt of the first run of the chain, then each older question with its answer, which approves nothing any more, then the newest question and answer. The memory blocks inside that first prompt are swapped for the blocks the two memory files hold when the answer arrives, found by position before the decision line, and everything from the decision line on stays word for word. When the newer facts would push the prompt past its limit the run goes on with the facts it parked with, and its record says so in the exit detail. Only the newest answer writes an action line: `Approved action` for a yes, `Declined action` for a no and none for a plain answer, whose run is told that it is no approval. A run that starts cold also gets the last answer of the run that parked, before the newest question. It is at most the last 2,000 characters with stored secrets hidden, stands on one line and says that it approves nothing and must be checked. A run that reopens its harness session gets no such block, because the session holds that work. The block is left out whole when the prompt would come within 1,000 characters of its limit or when the old answer does not read. The resumed run binds the same spec folder and reopens a kept worktree. A resumed run whose posture changed since it parked is refused as `resume-posture-changed`, and one whose answer holds a secret is refused naming the key. A resume is an unattended run, so a `BOT.md` or `bots/config.json` changed since approval refuses it as `definition-drifted`.

From the answer until the resume has run, the bot's scheduled and queued runs wait as `awaiting-resume-hold`, and the drain puts such a request back for a later pass. The resume therefore finds the lease free and no newer question in its way.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/answer.ts` | Shared | Secret check, answer write, resume enqueue and generation stamp |
| `.skilled/skills/system-skilled-bots/backend/lib/needs-you.ts` | Shared | Builds the resumed prompt from the answered item, writes the block with the parked run's last answer and finds an answered item still waiting for its resume |
| `.skilled/skills/system-skilled-bots/backend/lib/runner.ts` | Shared | Decides whether a resumed run reopens its session or starts cold, and adds the block to a cold one |
| `.skilled/skills/system-skilled-bots/backend/lib/standing-permission.ts` | Shared | Decides whether a permission may be offered, given or used, and opens a question again when one is taken back |
| `.skilled/bin/bots.cjs` | Handler | The `answer`, `inbox` and `grants` verbs |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/tests/answer.vitest.ts` | Vitest | Repeated answers, answer-before-enqueue order, failure notice dismiss, refusals and quarantined resume requeue |
| `.skilled/skills/system-skilled-bots/backend/tests/standing-permission.vitest.ts` | Vitest | Each rule that keeps a permission from answering, taking one back and the JSON the app reads |
| `.skilled/skills/system-skilled-bots/backend/tests/resume.vitest.ts` | Vitest | Two resume sends drain into one run, a failing resume retries to the bound, other runs wait for the resume and a cold resume carries the parked run's last answer |
| `.skilled/skills/system-skilled-bots/backend/tests/session-resume.vitest.ts` | Vitest | A resumed run reopens its harness session and then gets no such block |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/manual-run/quarantined-resume-requeued.md` | Manual playbook | A quarantined resume is requeued once with the same request id |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/hub-routing/run-answer-question.md` | Manual playbook | Routes an answer request to the run mode |

### Related

- [Needs-you items](#needs-you-items) - the item an answer resolves
- [Queue drain](features--requests-and-skills.md#queue-drain) - the pass that runs the resume request

## Secret vault

**Secret vault (bots secret set, list, forget)**

Stores a named secret in the OS keychain or a 0600 file, hands it to one bot as an environment key and redacts it from everything a run prints.

A bot body never holds a credential. The operator stores the value once and the bot names it in `secrets`, so the value reaches the child under one prefixed key. Every stored value also guards every run, because a child that prints its environment is the commonest way a value leaves a machine, and any bot child runs as the same OS user.

### How It Works

`bots secret set <name>` reads the value from a prompt with echo off or from one piped line and never from an argument, so the value enters no shell history and no process listing. `--store` picks the keychain or a 0600 file, and the keychain is the default when the host has one. `bots secret list` prints each name with its store and its two timestamps and never a value, and `bots secret forget <name>` drops the name from the index and then from both stores, so a second forget of the same name exits 0 and reads `was not held`. A name outside the grammar is refused `secret-name-invalid` with exit 2. An empty value is refused `secret-empty` and a closed stdin is refused `secret-no-input`. A store that cannot be read is refused `secret-store-unreadable` with exit 4 rather than read as empty.

The keychain holds one item per name under the service `skilled-bots`, filed under the account `<name>@<scope>` where the scope is a hash of the secrets folder's real path, so two identities never read each other's item. The value is stored as the lowercase hex of its UTF-8 bytes, because the macOS read prints a printable password as it is and any other as hex. The file store writes `<name>.value` at 0600 inside the identity's `secrets` folder, and the 0600 `index.json` beside it records the backend, both timestamps and who set the entry. A set writes the value, reads it back and only then records it, so a row never claims a value the backend did not keep. Both writers hold `index.lock`, and a lock whose owner is gone or older than a minute is reclaimed. Every keychain call is killed after ten seconds, and a macOS value whose keychain line would pass 4095 bytes is refused with a pointer to `--store file`.

`secrets` in a `BOT.md` names one entry. The runner resolves it after the precheck and passes the value to the child as `SKILLED_BOT_SECRET_<NAME>`, the name upper-cased with each hyphen turned into an underscore. It records the name on `posture.secretsUsed` and never the value. A name the store does not hold is refused `secret-unknown` before dispatch, and a name outside the grammar is refused `secret-name-invalid` when the definition is read. After the run, every stored value is searched for in the child's two streams, in every file of the run and receipt folders and in the decoded answer. The search covers the plain, hex, base64, URL-encoded and JSON-escaped forms, and each stretch becomes `[redacted: <name>]`. A value of several lines is also found line by line, for each line of 16 or more characters, and with either line end, as plain text and JSON-escaped. A run that matched records `secret-in-output` and its delivery is withheld. A body, a memory block or a resumed question that holds a stored value is refused `body-secret` before any child starts. A value shorter than eight characters is never searched for. `bots secret set` stores it and warns on stderr that it is not hidden, and a run that uses one opens its steps with a note that names the secret and never holds its value. A bot child may run `bots secret list` but not `set` or `forget`, which exit 2 with `child-write-refused`.

A bot that sets `secret_max_age` in its `BOT.md` also gets an old-secret note in `bots status --ready`. The key is off when it is absent, `null` or `false`. `true` means 365 days and a whole number from 1 to 3650 sets the limit. Any other value is refused `secret_max_age-invalid`. When the vault row of the bot's `secrets` name is older than the limit, the report adds a note that starts with `secret-old` and names the secret, its age in whole days and the limit. The note ends with `bots secret set <name>`. It is built from the index row alone, so no value is read for it, and like every note it never changes ready, the gaps or the exit code.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/bin/bots.cjs` | Handler | The `secret` verb group: set, list and forget, the stdin reader and the child-write refusal |
| `.skilled/skills/system-skilled-bots/backend/lib/secrets.ts` | Shared | The vault store: the name grammar, the keychain and file backends, the index and its lock |
| `.skilled/skills/system-skilled-bots/backend/lib/secret-matcher.ts` | Shared | The one-pass multi-value matcher the literal check and the post-run scan share |
| `.skilled/skills/system-skilled-bots/backend/lib/runner.ts` | Shared | The `secrets` resolution, the prefixed environment key and the post-run redaction |
| `.skilled/skills/system-skilled-bots/backend/lib/dispatch.ts` | Shared | The known-secret map and the secret-literal detector |
| `.skilled/skills/system-skilled-bots/backend/lib/definition.ts` | Shared | The `secrets` and `secret_max_age` fields and their refusals |
| `.skilled/skills/system-skilled-bots/backend/lib/readiness.ts` | Shared | The readiness report and its old-secret note |
| `.skilled/skills/system-skilled-bots/backend/lib/state-root.ts` | Shared | The identity's `secrets` folder |
| `.skilled/skills/system-skilled-bots/backend/lib/delivery.ts` | Shared | The withheld delivery a `secret-in-output` run records |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/tests/secrets.vitest.ts` | Vitest | The name grammar, both backends, the index, the lock, the injection, the refusals and the post-run scan |
| `.skilled/skills/system-skilled-bots/backend/tests/readiness.vitest.ts` | Vitest | The readiness report, its gaps, its notes and the old-secret note |
| `.skilled/skills/system-skilled-bots/backend/tests/secret-matcher.vitest.ts` | Vitest | The one-pass matcher against a per-value scan |
| `.skilled/skills/system-skilled-bots/backend/tests/runner.vitest.ts` | Vitest | The `secret-in-output` record and the `body-secret` refusal |
| `.skilled/skills/system-skilled-bots/backend/tests/dispatch.vitest.ts` | Vitest | The secret-literal detector over the environment and the dotenv files |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/vault/secret-set-and-list.md` | Manual playbook | BOT-053 Secret set reads stdin, list prints no value and forget is idempotent |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/vault/secret-reaches-child.md` | Manual playbook | BOT-054 A named secret reaches the child environment and the record names it |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/vault/secret-in-output-redacted.md` | Manual playbook | BOT-055 A secret printed by the child is redacted and the run is not delivered |

### Related

- [Executor posture and secret guard](features--running-a-bot.md#executor-posture-and-secret-guard) - the guard that refuses a body holding a stored value
- [Messaging channels](features--messages-and-tickets.md#messaging-channels) - the channel credentials the vault holds
