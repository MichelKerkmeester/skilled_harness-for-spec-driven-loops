---
title: "Bot Runs: The Approval Ladder"
description: "The four rungs that decide whether a bot asks before it acts, the six kinds of action that ask in every edition, the two scopes an answer can grant and the one token a bot may declare."
trigger_phrases:
  - "approval ladder"
  - "why did the bot ask"
  - "grant scope"
importance_tier: normal
contextType: reference
version: 1.0.15.0
---

# Bot Runs: The Approval Ladder

A bot asks the operator before it acts when the ladder says the action is worth asking about. This reference names the four rungs in order, the six kinds of action that ask in every edition, the two scopes an answer can grant and the one token a bot may put in its question to raise the rung.

---

## 1. OVERVIEW

### Purpose

Give the run mode one place that names why a bot asks before it acts, so a reader can tell which rung decided a question and what an answer may grant.

### When to Use

- Reading why a bot parked a question instead of acting.
- Checking which kind of action a question names.
- Reading what an answer may grant.

---

## 2. THE ORDER

The first answer wins: a kind beats a rule and a rule beats auto-review. A later rung never overrides an earlier one, so a rule that allows an action cannot silence a kind that asks about it.

1. A kind of action. The question names one of the six kinds, so the bot asks.
2. A rule. A stored rule matches the action and answers allow or deny.
3. Auto-review. A reviewer reads the action before it runs.
4. Extra vigilant. The bot asks about everything it would otherwise do.

---

## 3. RUNG 1, KINDS OF ACTION

A kind asks in every edition, so no setting turns rung 1 off. The kinds are tested in table order over the whole question, and the first kind found wins.

| Kind | Words that recognize it |
|------|-------------------------|
| `pay` | pay, payment, buy, purchase, checkout, refund, transfer, payout, withdraw, withdrawal, charge, order, invoice, payroll, subscribe, subscription, upgrade, downgrade, plan change |
| `credentials` | password, passphrase, credential, credentials, two-factor, 2fa, api key, secret key, access token, security setting, sign in as |
| `delete` | delete, trash, destroy, erase, purge, wipe, discard, remove, archive |
| `send` | send, reply, forward, respond, notify, broadcast, invite, comment, message, email |
| `share` | share, sharing, shared link, permission, permissions, collaborator, collaborators, grant access, add people |
| `post` | post, publish, tweet, repost, release, go live |

A payment that also deletes reads as `pay`. A benign first sentence cannot hide a delete, because the whole question is read and not just its opening. Words match as whole words only, so a word inside a longer word does not count. No kind found reads `other`.

---

## 4. RUNGS 2 TO 4

- **Rule.** A stored rule matches the action and answers allow or deny. It is not implemented, because no rule store supplies one.
- **Auto-review.** A reviewer reads the action and answers before it runs. It is not implemented, because no store supplies an auto-review switch.
- **Extra vigilant.** The bot asks about everything it would otherwise do. It is not implemented, because no store supplies an extra-vigilant switch.

No store supplies these three rungs, so they are never recorded. A grant names rung 1 or the fallback and nothing else.

---

## 5. THE FALLBACK

When no kind of action is found, the bot asks at the `bot` rung. It is where the ladder ends rather than a fifth rung, so a question with no recognizable kind still asks and still records a grant.

---

## 6. THE TWO SCOPES

### Approval or answer

The runtime decides once, when the bot asks, what a question wants, and stores it as `asks`. The first line that fits wins:

| The question | `asks` |
|--------------|--------|
| Shows an action on an `[ARGS]` line | `approval` |
| Offers replies | `answer` |
| Opens with which, what, who, when, where, why or how, or offers a choice with `or` | `answer` |
| Names or declares a kind of action | `approval` |
| Anything else | `answer` |

An answer approves nothing, and the next run is told so. The words `checkout`, `message`, `comment`, `invoice`, `archive`, `permission` and `permissions` are as often a thing as a deed, so they alone ask for no approval.

### The scopes

An answer grants one of two scopes.

- `once` records that the action may run this time only.
- `deny` records that the action must not run.

The scope you give always stands. An approval takes `once` with the text `approve` or `yes` only, so other words are refused `approval-needs-yes`. To say no, pass `--scope deny` and write what the bot should do instead. A no starts a new run for every kind, and that run is told which action was declined.

With no `--scope`, the single word `deny` on an approval records `deny`. A bare `no`, `n` or `reject` from the terminal on an approval is refused `answer-scope-required`. In a chat, a NO to an approval records `deny`. On a question that asks for an answer any text is the answer, `no` among them, and it records `once`. On a memory-proposal review item, `reject` records `deny` and `confirm` records `once` whatever the answer asks for.

A yes is given to the action that was shown. A yes on an action with a hidden secret is refused `approval-masked`. A yes from a chat is refused `approval-not-shown` when its message could not hold the whole action or the run changed files.

### The standing permission

`always` is not a third scope. `bots answer <item-id> yes --scope always --expires <hours>` records `once` on the item and also writes a standing permission. The commands and the files call it a grant. A permission skips a question. It gives a bot no new access, and it does not check that the next run does only what was asked. It ends after 1 to 24 whole hours.

It covers what was on the card and never a whole kind:

| What the question shows | Permission |
|-------------------------|------------|
| A command built from the safe list, which in practice is a delete | That exact command |
| Details of a `send`, `share` or `post` that name one place | Every message to that one place. Nobody reads the next text first |
| `pay`, `credentials`, `merge` or `deploy` | Never. The bot asks every time |
| Nothing, a plan, a script or other details | None |

The safe list is `rm`, `rmdir`, `mkdir`, `cd`, `ls`, `du`, `echo`, `cat`, `true`, `test` with one file question such as `test -d x` and `continue` alone. A redirect, a bracket, a `$` or a backtick takes a command off the list, apart from `2>/dev/null` and `>/dev/null`.

Name a place with `--target <type>:<value>`: `recipient:<email or @handle>`, `channel:#<name>` or `domain:<host>`, lower-cased. A permission for one exact command takes no `--target`. `bots inbox --json` gives what a card may offer in `standing`, with `covers` (`action` or `place`) and `target`. When it offers nothing, `standing.because` says why.

A permission is bound to the bot as it was approved, the checkout you gave it in and the question it came from. Its id is `<bot>.<kind>.<first 12 characters of a digest>`, so one bot can hold several of one kind. It answers a later question only when one is offered for that question too and the kind is the same and either:

- the shown action has the same SHA-256 digest, or
- the question and its details name exactly the same one place.

The question and the command are read together. So none is offered when the question has replies, names two actions, holds a letter that only looks like a to z or says another thing than the command does. None is offered to a bot with full access or when the state folder lies inside the checkout or the temp folder. A high injection warning on the text the run read stops every permission.

These refusals leave the item open:

| Refusal | When |
|---------|------|
| `grant-kind-always-asks` | The kind is `pay`, `credentials`, `merge` or `deploy` |
| `grant-kind-too-wide` | The kind is `other` or only a word with a second meaning named it |
| `grant-target-required` | The question and details name no one place, the details hold a field that is no known receiver or text field, or `--target` is missing or names another place |
| `grant-target-invalid` | `--target` stands on a permission for one exact command |
| `grant-question-unclear` | Nothing was shown, part of the action is hidden or cut, the command is not on the list or differs from the question, or the question names two actions or holds an odd letter |
| `grant-expiry-required`, `grant-expiry-over-cap` | `--expires` is missing or passes 24 hours |
| `grant-answer-is-no` | The text is a bare NO |
| `grant-terminal-only` | The answer came from a chat. Only the terminal and the app give a permission |
| `grant-item-unsupported` | The item is a review, asks for an answer or is answered, the state folder is unsafe, the bot has full access or its definition is not approved |

A malformed target exits 2 with `bots: --target: grant-target-invalid`, and `--target` without `--scope always` exits 2.

`--scope bypass` covers one bot and every question a plain yes can settle, except `pay`, `send`, `merge`, `deploy` and `credentials`, also when only the command names the kind. It never answers a question with replies, a question word or a choice, a hidden or cut action, a command that differs from its question, two actions in one question or a letter that only looks like a to z. It ends after 20 answers too.

A permission ends when its time is up, after 20 uses or when you take it back. It stops working when the bot changes and that change is approved. `bots enable` after a disable removes every permission of that bot. `bots grants list --all` shows the ended ones and why.

`bots grants revoke <grant-id>` takes one back. Every question it answered opens again when its run has not started, and the command names each one. A run that started goes on, and `bots stop <bot>` ends it. Giving the same command or place again replaces its permission. Every issue, replace, use and revoke adds one line to `grants-history.jsonl` in the identity folder, and `bots grants list --history` prints them.

`conversation` is refused `grant-scope-unsupported`, because no store holds a conversation-wide allow. Any other value is refused as a scope that takes `once`, `deny`, `always` or `bypass`.

### Taking an answer back

`bots answer <item-id> --take-back` undoes an answer and a permission given with it until the new run has started. It prints `reopened`, `already-started` or `expired`. `--hold <seconds>`, 0 to 60, makes the new run wait so there is time for it. Only the terminal and the app take an answer back, never a bot run.

---

## 7. THE STRICTEST RULE WITHIN RUNG 2

Rung 2 is not implemented, because no rule store supplies a rule. The rule is written so the order is complete.

When more than one rule matches one action, the strictest rule wins, so a deny rule beats an allow rule. A standing allow attaches to a kind of action and never to a phrase, so the same words in another context do not inherit it. A standing allow on an action whose kind is `other` is refused `grant-kind-too-wide`, because there is no narrower kind to attach it to; the standing grant of section 6 uses the same refusal.

---

## 8. WHAT A BOT MAY DECLARE

A bot may put `[ACTION: <kind>]` tokens in its question, each naming one of the seven kinds. The seven are the six kinds of action and `other`. Every token is checked, and the strictest one is the floor.

The token is a floor and never an override. The grant records the stricter of the declared kind and the kind the word lists find, where stricter means earlier in the order. `[ACTION: other]` on a question naming a delete records `delete`, so a declaration cannot lower a kind.

Any token naming a kind outside the seven fails the run `action-kind-invalid` and writes no item, a later token as well as the first.

A standing permission for the bot and the question's kind answers at this rung for the operator, so the bot does not wait. The item is written answered `approve`, it names the permission in `grantId` and its resume is queued. The timeline always shows such an item, because nobody saw the question. Section 6 gives the rules.

A kind that only the `[ACTION: <kind>]` token reached earns no permission. The words `order`, `transfer`, `charge`, `upgrade` and `release` place a question in a kind but never earn it one.

A permission binds the text of a command and not what a file holds, so keep in mind what the folders it names may contain. `USER-GUIDE.md` section 4.3 gives the rules an operator needs.
