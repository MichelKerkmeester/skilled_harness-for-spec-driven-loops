---
title: "Needs-you answer"
description: "Records the operator's answer on a needs-you item and queues one resume request so the parked run continues."
trigger_phrases:
  - "needs-you answer"
  - "bots answer"
  - "answer the bot"
  - "resume a parked bot run"
version: 1.0.20.0
---

# Needs-you answer (bots answer)

## 1. OVERVIEW

Records the operator's answer on a needs-you item and queues one resume request so the parked run continues.

`bots answer <item-id> <text>` belongs to the run mode, and the item id comes from `bots inbox`. The answer itself starts nothing: the drain picks up the resume request and runs the bot again with the question and the answer in its prompt. An item with several questions takes `bots answer <item-id> --answers <json>` instead with one entry per question and no positional text. A text alone for such an item refuses `batch-needs-answers` and the list form on a single question item refuses `answers-need-batch` and both forms together refuse in the CLI parser.

---

## 2. HOW IT WORKS

An expired item, an unknown item, a missing text or a different answer to an answered item is refused. The answer is checked for secret literals first, because it reaches the resumed run's prompt. It is then written on the item, a `resume` request keyed by the item id is enqueued and the generation stamp advances. Writing the answer before the enqueue means that by the time any drain claims the request, the item no longer holds the bot. A crash between the two leaves an answered item with no request, and running the same answer again sends it. Because the key is the item id, sending it twice stores it once.

An item that asks for an approval, and a notice or proposal item, carries one `grants` object holding `kind`, `action`, `rung`, `scope`, `grantedBy` and `grantedAt`. The first three are set when the item is written and the last three are null while it is open. The answer writes `grants.scope`, `grants.grantedBy` and `grants.grantedAt` in the same write as the answer itself, so `grants.scope` always equals `answer.scope`, `grantedBy` equals `answer.by` and `grantedAt` equals `answer.answeredAt`. A decision item that asks for an answer carries `grants: null` instead, before its answer and after it, and an item written before the field existed reads `grants: null` too. All of these still list in `bots inbox`.

`--scope` takes `once`, `deny`, `always` or `bypass`, and the scope given always stands. A question either asks for approval of an action or for an answer, decided once when the bot asks and stored as `asks`. An approval takes `once` with the text `approve` or `yes` only, so other words exit 4 with `bots: approval-needs-yes`. With `--scope deny` the text says why, and the no starts a run for every kind. With no `--scope` the word `deny` records `deny` on an approval, and a bare `no`, `n` or `reject` from the terminal exits 4 with `bots: answer-scope-required`. In a chat a NO to an approval records `deny`. On a question that asks for an answer any text is the answer, `no` among them, it records `once` and it approves nothing. A review item decides its own scope, so on a memory-proposal item `reject` records `deny` and `confirm` records `once` whatever `--scope` says. A `failure-notice` item takes only `dismiss`, which closes it and queues no run, and any other answer is refused `review-answer-invalid`. `--scope conversation` exits 2 with `bots: grant-scope-unsupported: a conversation scope is not supported, answer with --scope once, deny, always or bypass`. Any other value exits 2 with `bots: --scope takes once, deny, always or bypass`. `--as <name>` records who answered, and a name other than the operator's own exits 2 with `bots: --as needs a tty` where stdin is not a tty.

A yes is given to what was shown. It is refused `approval-masked` when the action holds a hidden secret and `approval-not-shown` when it comes from a chat whose message did not hold the whole action, when the run changed files or for a `confirm` on a skill or a fixture, whose text no chat shows. More than 2,000 characters are refused `answer-too-long`. `--shown <digest>` with a `confirm` on a skill or a fixture is refused `proposal-changed` when the file is not the one that was shown.

### Taking back and holding an answer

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

The terminal screen records its answers through this same verb, with `--hold 10` so a wrong yes can be taken back. See [../../../feature-catalog/terminal-screen/terminal-screen.md](../../../feature-catalog/terminal-screen/terminal-screen.md).

The resumed run's prompt is the prompt of the first run of the chain, then each older question with its answer, which approves nothing any more, then the newest question and answer. The memory blocks inside that first prompt are swapped for the blocks the two memory files hold when the answer arrives, found by position before the decision line, and everything from the decision line on stays word for word. When the newer facts would push the prompt past its limit the run goes on with the facts it parked with, and its record says so in the exit detail. Only the newest answer writes an action line: `Approved action` for a yes, `Declined action` for a no and none for a plain answer, whose run is told that it is no approval. A run that starts cold also gets the last answer of the run that parked, before the newest question. It is at most the last 2,000 characters with stored secrets hidden, stands on one line and says that it approves nothing and must be checked. A run that reopens its harness session gets no such block, because the session holds that work. The block is left out whole when the prompt would come within 1,000 characters of its limit or when the old answer does not read. The resumed run binds the same spec folder and reopens a kept worktree. A resumed run whose posture changed since it parked is refused as `resume-posture-changed`, and one whose answer holds a secret is refused naming the key. A resume is an unattended run, so a `BOT.md` or `bots/config.json` changed since approval refuses it as `definition-drifted`.

From the answer until the resume has run, the bot's scheduled and queued runs wait as `awaiting-resume-hold`, and the drain puts such a request back for a later pass. The resume therefore finds the lease free and no newer question in its way.

---

## 3. SOURCE FILES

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

---

## 4. SOURCE METADATA

- Group: Operator loop
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `operator-loop/needs-you-answer.md`

Related references:
- [needs-you-items.md](needs-you-items.md) - the item an answer resolves
- [../requests/queue-drain.md](../requests/queue-drain.md) - the pass that runs the resume request
