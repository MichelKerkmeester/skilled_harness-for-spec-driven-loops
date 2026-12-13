---
title: "Review: 005-channel-verb-policy"
description: "Independent review of the built child before merge."
trigger_phrases:
  - "005-channel-verb-policy review"
importance_tier: "normal"
contextType: "general"
---
# Review: 005-channel-verb-policy

## Code Review Summary

**Files reviewed**: 14 code and reference files (`git diff e7c3f6813d3..HEAD`, commit `81e8002c1a8`), about 330 lines changed outside the spec folder
**Overall assessment**: APPROVED
**Baseline used**: sk-code (`sk-code-review`)
**Surface evidence used**: SKILLED
**Quality gate evidence**: absent
Rule sources: none. Overrides: none. Refused: none. Ignored: none. Conflicts: none

No P0 or P1 finding. The tier check is on every path where a channel message can start a run, store a chat line or answer a prompt. No shipped channel lost a verb. The `tier` input cannot be set from a message or from config, and the refusal line leaks nothing. Five P2 items follow.

## Findings

| ID | Severity | File:line | What is wrong | Why it matters | Suggested fix |
|----|----------|-----------|---------------|----------------|---------------|
| F1 | P2 | `.skilled/skills/system-skilled-bots/runtime/lib/channel.ts:1006` | The edit to the `REPLIES` doc comment left a doubled marker: `* * and it answers a run start where M14 answers an answer.` At BASE the line read `* and it answers ...` (line 955). The commit's only change to that line added the stray `* `. | The rendered JSDoc shows a stray bullet. It is a cosmetic regression in a line this child did not need to touch. | Restore the line to ` * and it answers a run start where M14 answers an answer.` |
| F2 | P2 | `runtime/lib/channel-approval.ts:498,618`, `runtime/lib/conversation.ts:865,871` | The `tier?` field the tests use is on the production input types of `answerFromChat` and `storeChannelMessage`. A value passed there replaces the descriptor's tier, so it can raise a channel to a stronger tier as well as lower it. | No real caller can set it today (see "Verified" below). A later transport that builds these inputs by spreading an event or options object could still widen a weak channel to tier a without any type error. This is a permission seam on an exported authorization function. | Let the override only narrow: take the weaker of `input.tier` and the descriptor's tier (with `e` weakest). Or move the override behind a test-only seam. Add one test showing that `tier: 'a'` on a tier e descriptor still refuses. |
| F3 | P2 | `.skilled/skills/system-skilled-bots/ARCHITECTURE.md:302,540,700`; `feature-catalog/operator-loop/messaging-channels.md:18` | Three places still describe the gate as roster-only: the "trust gates" paragraph, the flow diagram (`mayStartFromChat: is the actor on the roster?`) and the trust-gate summary. The feature catalog says "only a person the roster names may answer or start a run". The builder lists this as Known Limitation 3. | Readers of the architecture doc and the catalog will not learn that the channel's tier is checked first. Line 302 also cites `channel-link.ts:121`, which has moved to line 128. | In a follow-up doc pass, add one sentence at each place: the channel's tier is checked first, then the roster. Update the line citation. |
| F4 | P2 | `runtime/lib/channel-approval.ts:612-621`; `runtime/tests/channel-link.vitest.ts:568-620` | No test drives the `answer` refusal branch, because no tier in `TIER_VERBS` refuses `answer` to a linked chat. No transport-level test shows that an `@bot` line on a tier c channel gets `verbRefusedReply` and queues nothing, because no tier c transport exists yet. REQ-002 is proven at the `mayStartFromChat` plus `verbRefusedReply` level, and the transport wiring rests on the IO-02 source-literal pin. | When the first tier c, d or e transport lands, its behaviour end to end (reply sent, nothing queued, seen record written) is untested unless that child adds the test. The builder notes the unreachable branch as Known Limitation 1. | Record this as a required test for the first weak-tier transport child (email or ntfy answers): an `@bot` line that gets the refusal line and has no request in the queue. Optionally, run one transport fixture with a stubbed tier c descriptor now. |
| F5 | P2 | `runtime/lib/channel-telegram.ts:627-635` (same shape in slack, signal and whatsapp) | The `start` gate runs before the reset command. On a channel without `start`, `reset` is refused with `This <channel> chat lacks the start verb, so no run was started.` | Not reachable today: every shipped channel is tier a or b. On a future answer-only channel the reply would be accurate but would not mention the reset. A chat channel without `chat` also has no conversation file to reset, so it does no harm. | Leave as is, or move the reset branch so it is not gated by `start` when the first weak-tier chat transport lands. |

## Verified, and how

- **Every path that starts a run or a chat from a channel goes through the tier check.** I searched the non-test code under `.skilled/` with `rg` for `isApprover(`, `mayStartFromChat(`, `storeChannelMessage(`, `answerFromChat(`, `enqueueFromCheckout(` and `enqueue*(`.
  - The four chat transports (`channel-telegram.ts:627`, `channel-slack.ts:622`, `channel-signal.ts:454`, `channel-whatsapp.ts:531`) call `mayStartFromChat(..., CHANNEL_DESCRIPTORS[CHANNEL], 'start')`. The call comes before the reset command, the address check, `storeChannelMessage` and their single `enqueueFromCheckout(`. IO-02 in `channel-conformance.vitest.ts` pins that order and the single enqueue.
  - `storeChannelMessage` (`conversation.ts:871-874`) checks `chat` before it reads secrets or writes a line. An unknown channel name fails closed to tier e.
  - `answerFromChat` checks `answer` on both the typed-reply path and the press path (`channel-approval.ts:649,710`), including the Signal group path (`channel-signal.ts:344`).
  - The other enqueue sites are not channel-message entry points. They are the host CLI (`bin/bots.cjs:1044` enqueue verb, `:1642` `bots chat`), the terminal channel (`channel-terminal.ts:361`, actor is the OS user, tier a), event intake (`event-intake.ts`, GitHub and ClickUp events), chain and drain follow-ups (`runner.ts:2119`, `request-drain.ts:530`), the answer resume (`answer.ts:580`, reached only through the answer seam after the verb check) and needs-you (`needs-you.ts:658`).
  - `isApprover` is still called directly only from `answer.ts:365`, the roster check inside the answer seam, and from `startLink` (`channel-link.ts:414`, host-side). Neither is reachable from an inbound chat without first passing the verb check above.
- **No verb on a shipped channel changed.** The descriptors put terminal, telegram, slack and signal at tier a and whatsapp at tier b (`channel.ts:254-258`). `TIER_VERBS` grants a and b all three verbs. The new test "keeps every verb of every existing channel" pins `approver` and `not-approver` for every `CHANNEL_NAMES` entry and every verb. "declares a tier on every channel descriptor" pins the tier map. In the transports, the `M24` and `M17` branches are unchanged for `not-approver` and `roster-missing`. The one changed test expectation is the IO-02 source-text literal, which pins code shape, not behaviour.
- **The test-only `tier` cannot be set from a real message or config.** `rg -n tier` over `channel-*.ts`, `conversation.ts` and `answer.ts` finds no transport that passes `tier`. No `answerFromChat({...})` or `storeChannelMessage({...})` literal spreads another object into its input. `readChannelConfig` carries no tier. `CHANNEL_DESCRIPTORS` and `TIER_VERBS` are `Object.freeze`d constants. The widening risk is for future callers only (F2).
- **The refusal leaks nothing.** `verbRefusedReply` uses only the channel name (the transport's `CHANNEL` constant, or the store's `input.channel`, also a constant) and the verb. The tier check runs before the roster, so the reply does not depend on whether the actor is on the roster. It also runs before the address check, so it says nothing about which bots exist. An unlinked sender never reaches `mayStartFromChat` in any transport.
- **The order of the checks.** The tier is checked first. The roster check and the per-item lock still run for every allowed verb and are never replaced (`channel-link.ts:135-137`, and the answer seam is unchanged). This matches the spec's risk row and research recommendation #4.
- **Tests run in the build worktree** (run only the child's test files, as the coordinator asked):
  - The combined run of `tests/channel.vitest.ts tests/channel-link.vitest.ts tests/channel-approval.vitest.ts tests/conversation.vitest.ts tests/channel-conformance.vitest.ts` failed twice, 4 failed and 155 passed out of 159, exit 1. Different tests failed in each run, with `ENOSPC: no space left on device` and `git init`/`git add` failures in temp checkouts. `df -h` showed 942 MiB free on the data volume. These are environment faults, not code faults.
  - Run again file by file once space freed: `tests/channel-approval.vitest.ts` 22 of 22 passed, exit 0. `tests/channel-conformance.vitest.ts` 50 of 50 passed, exit 0.
  - The acceptance filters:
    - `tests/channel.vitest.ts -t tier`: 3 passed, exit 0 (REQ-001).
    - `tests/channel-link.vitest.ts -t verb`: 4 passed, exit 0. These are the "answer only" (REQ-002), "tier e" (REQ-004) and existing-channels (REQ-003) cases.
    - `tests/channel-approval.vitest.ts -t verb`: 1 passed, exit 0.
    - `tests/conversation.vitest.ts -t verb`: 2 passed, exit 0.
    - `tests/channel-conformance.vitest.ts -t IO-02`: 1 passed, exit 0.
- **The tests fail if the fix is reverted.** At BASE, `mayStartFromChat` ignored the channel and returned `approver` for a roster owner. The tier c, d and e assertions expect `verb-refused`, so they would fail. The conversation tests expect `channel-verb-refused` with no file written, and at BASE the store would reach `bot-unknown`. The `answer` refusal branch itself has no reverting test (F4).
- **Comment hygiene.** `git diff -U0 e7c3f6813d3..HEAD -- .skilled | rg '^\+.*(021-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0|specs/)'` printed nothing (exit 1).

Not checked: `npm run typecheck` and the whole runtime suite, because the coordinator limited this review to the child's own test files on a loaded machine. The builder reports typecheck exit 0 and 2064 of 2064 passing; I did not re-observe either.

Review status: APPROVED
COUNTS p0=0 p1=0
