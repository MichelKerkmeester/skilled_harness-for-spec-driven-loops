---
title: "Security review: permissions, the pass and answers from a chat"
description: "The twenty attacks on the permission store and the answers, what stops each one, the faults that were found and repaired and what stays open."
trigger_phrases:
  - "live run view security review"
importance_tier: "normal"
contextType: "implementation"
---
# Security review: permissions, the pass and answers from a chat

The reviewer is an agent that wrote none of the reviewed code. It read the changed code of the runtime for the permission store, the answers, the chats, the proposals and the changed files. "Run" means a test of the four files named under Checks covers the attack. "Read" means the code was read and a test of another file covers it, which this review did not run again.

## 1. The attacks

| No | Attack | Result | What stops it | Proof |
|---|---|---|---|---|
| 1 | A yes to a send, then a plain question | holds | `buildResumedPrompt` starts from `basePrompt` and older questions carry no action line | read, `approval-run-path.vitest.ts` |
| 2 | A second program or a file write behind a delete | holds | `isListedCommand` | run, `command-kinds.vitest.ts` |
| 3 | `Delete the old build?` beside `npm run deploy` | holds | `clashOf` gives `other`, `standingReach` says `kind-always-asks` | the refusal run, the row read |
| 4 | A yes from a chat to a hidden, cut or too long action | holds | `yesRefusal` builds the message again | run, `answer.vitest.ts` and `approval-text.vitest.ts` |
| 5 | A No with a reason for send, merge, deploy and credentials | holds | `isDeclined` skips the approval and the prompt has the declined action and the words | read, `approval-run-path.vitest.ts` |
| 6 | A permission of version 1, without `covers` or for another digest | holds | `readGrant`, `grantCovers` and `isCovered` | other digest run, the rest read |
| 7 | A take back while the run starts | holds | `takeWaitingRequest` and the drain use the same rename, so only one gets the request | read, `take-back.vitest.ts` |
| 8 | A draft that changes after it was shown | holds | `readDraft` checks the digest of the bytes it then installs | run, `answer.vitest.ts` |
| 9 | Tag, zero-width and right to left characters | repaired, F5 | a chat names them, a memory, a skill and a test refuse them | the chat run, the wider list tried on four texts |
| 10 | Git settings a bot wrote in its tree | holds | git runs in the main checkout alone and without `core.fsmonitor`, filters or fetches | read, `run-changes.vitest.ts` |
| 11 | A `$` in a command | decided: refused | any `$` gives `not-listed` | run, `command-kinds.vitest.ts` and `standing-permission.vitest.ts` |
| 12 | `answer`, `--take-back` and `grants` inside a bot run | holds | `CHILD_REFUSED_VERBS`, `grantsBarRefusal` and `insideBotRun` | read, `cli-questions.vitest.ts` and `take-back.vitest.ts` |
| 13 | A changed bot, a second checkout or place, question 21, an unsafe state folder, full access | holds, see O1 | `permissionEnded`, `recordGrantUse` under its lock and `placeBlock` | run, `standing-permission.vitest.ts` |
| 14 | Two permissions of one bot | holds | the store lists the folder, `revokeBotGrants` ends all | run, `standing-permission.vitest.ts` |
| 15 | A permission taken back or given again while its answer waits | holds | `answeringGrantStands` compares the moment it was given and the action or place | run, `standing-permission.vitest.ts` |
| 16 | A run that read a text with a high injection warning | holds | `endOf` in `decideStanding` serves permission and pass | permission run, pass read |
| 17 | A letter that only looks like a to z | holds | `hasOddLetters` and `hasOddCommandLetters` | run, `standing-permission.vitest.ts` |
| 18 | The pass on a masked or cut action, on a question for words and on a kind that always asks | repaired, F3 and F4 | `bypassBlock` | run, `standing-permission.vitest.ts` |
| 19 | `git --git-dir=x clean -f` and `rm *(e:'./x.sh':)` | holds | `isListedCommand` | run, `command-kinds.vitest.ts` |
| 20 | A `confirm` of a skill or a test from a chat | holds | `isTextUnseenInChat`, and the chat offers `reject` alone, so a typed 1 is that | the answer run, the typed number read |

## 2. Found and repaired

| Id | Level | Fault | Repair |
|---|---|---|---|
| F1 | P1 | A listed command could change which `rm` runs. `for PATH in ./bin`, `printf -v PATH`, and in zsh `continue 'PATH=5'`, `test -t 'PATH=5'` and `test -v 'path[PATH=5]'` each set `PATH`. The two forms of `test` were tried in this review and started a program from the folder of the bot | `for` and `printf` are off the list, `continue` stands alone and `test` takes one file question with one path |
| F2 | P1 | `git clean` starts the program that `core.fsmonitor` names, and a folder of the bot can hold a repository with its own settings. Tried with a dry run | `git clean` is off the list |
| F3 | P1 | The pass said yes to `timeout 60 terraform apply` and to details that name a deploy | `programMentions` looks for a program at every place, `namesAlwaysAsked` reads the values of details |
| F4 | P1 | A bot could word its approval as the question the runtime asks after failures. Such an item skipped the checks of a yes | `isFatigueItem` reads the mark the runtime stores and not the words |
| F5 | P2 | The list of hidden characters missed the block behind the tag characters and four letters that draw as nothing | they are in `HIDDEN_CHARACTER` |
| F6 | P2 | `sendTo` and `#releases general` could name a second receiver | the field name is split into words and a receiver is one word |

## 3. Open, none of them P0 or P1

| Id | Level | What stays |
|---|---|---|
| O1 | P2 | `stateRootWritableByRun` knows the checkout and the temp folder of the environment. A bot whose own sandbox also opens `/tmp` could write in a state folder there. Nobody gets one there without choosing it |
| O2 | P2 | The pass reads the values of details and not their names, so `{"deploy":"production"}` beside a question that names nothing is answered. Closed after the review: names are read too, and a text beside a receiver always asks |
| O3 | accepted | A permission for one place says nothing about the text or a file that goes there. The card and the page say that nobody sees it first |
| O4 | accepted | A command binds its text. What a pattern such as `dist/2025-*` matches can change |
| O5 | accepted | Nothing binds a yes to the changed files as they stood on the card. A chat measures them again, the app does not |

## 4. Checks

- `tests/command-kinds.vitest.ts`, `tests/standing-permission.vitest.ts`, `tests/approval-text.vitest.ts` and `tests/answer.vitest.ts`: 4 files and 310 tests passed, exit 0.
- `tsc --noEmit` for the runtime: exit 0.
- Not run: every other test file, the whole suite and the app.
