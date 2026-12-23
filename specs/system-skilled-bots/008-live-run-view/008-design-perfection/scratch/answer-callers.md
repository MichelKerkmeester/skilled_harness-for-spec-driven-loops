---
title: "Callers of answerItem and readers of the action"
description: "Every caller of answerItem and every reader of the stored action, looked at one by one on 2026-12-23."
trigger_phrases:
  - "answer item callers"
importance_tier: "normal"
contextType: "implementation"
---
# Callers of answerItem and readers of the action

Read on 2026-12-23 on 974819a754f, by search and reading. No test was run. The searches are `rg answerItem` and `rg 'approvedArgs|shownArgs'` over `.skilled/bin/bots.cjs` and the runtime with its factory folder. Line numbers are left out, because the files still change.

`answerItem` in `lib/answer.ts` holds every check: the roster, the lock, the masked action, the yes that must be `approve` or `yes`, what a chat showed and who may give a permission. So the question for each caller is what it hands over.

## 1. Callers

| Caller | Surface | What it hands over | Result |
|---|---|---|---|
| `bots.cjs`, `answerVerb` | `terminal` | text, scope, target, hours, hold and digest as typed. The only caller that can give a permission | Fits. `tests/cli-questions.vitest.ts` runs it |
| `bots.cjs`, `enable` | `terminal` | `enabled` for the question after repeated failures, `resume: false` | Fits. That question carries no action and no run starts |
| `bots.cjs`, `resume` | `terminal` | `dismiss` for the notice of a spend stop, `resume: false` | Fits. A notice takes `dismiss` alone |
| `lib/channel-discord.ts`, `lib/channel-email.ts`, `lib/channel-imessage.ts`, `lib/channel-matrix.ts`, `lib/channel-ntfy.ts`, `lib/channel-signal.ts`, `lib/channel-slack.ts`, `lib/channel-sms.ts`, `lib/channel-teams.ts`, `lib/channel-telegram.ts`, `lib/channel-webpush.ts`, `lib/channel-whatsapp.ts` | `channel:<name>` | text and linked person, no scope, target or hours | Fits, 12 callers with the same fields. The surface makes `answerItem` check again what the message showed. None can give a permission |
| `lib/channel-terminal.ts` | `channel:terminal` | the same fields | Fits. It counts as a chat, so the same limits hold |
| `factory/feeder.ts`, `queueResume` | `terminal` | the stored answer again: its text, scope and person | Fits. It only queues the run of an answer that is stored already. Other words would be refused as `item-answered-differently` |
| `factory/person-verbs.ts`, `answerQuestion` | `terminal` | the text of a named person, no scope | Fits for the questions the factory recipes ask. They carry replies and no `[ARGS]`, so they are an `answer` and approve no action. See section 3 |

That makes 18 callers: 3 in `bots.cjs`, 13 chats and 2 in the factory. The factory came with main.

## 2. Readers of the action

| Reader | What it does with it | Result |
|---|---|---|
| `lib/needs-you.ts` | stores, checks and reads it through `itemAction`, and builds the next prompt from it | One reader for all others |
| `lib/runner.ts` | parses `approvedArgs` when a run starts on a yes and refuses changed ones | Fits, `refuses a tampered stored approvedArgs approval-args-mismatch with no child started` |
| All others | call `itemAction` or `askedQuestion` and read neither field | No second reading of the action |

## 3. To watch

A factory question with an `[ARGS]` line would be an approval. `answerQuestion` gives no scope, so a bare `no` would then be refused with `answer-scope-required`, and that command has no way to give one. No recipe asks such a question today. This is read from the code and was not run.
