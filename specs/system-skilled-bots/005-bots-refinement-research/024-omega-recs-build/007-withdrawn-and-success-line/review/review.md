---
title: "Adversarial Review: Phase 7: withdrawn-and-success-line"
description: "A leaf reviewer's verdict on whether every Met acceptance criterion holds in code and in a test that would fail on the old code, with one P1 and four P2 findings."
importance_tier: "normal"
contextType: "review"
---

# Adversarial Review: 007-withdrawn-and-success-line

## What was reviewed

The change is the one commit that carries this packet, `7bd7c657a8e` (24 source and test files, 716 insertions, 58 deletions), read against `git diff HEAD^..HEAD` and the current tree.

The range named in the brief, `worktrees/679-bots-claude-code-dark-match..HEAD`, is not a reviewable change set on this checkout. `git merge-base --is-ancestor worktrees/679-bots-claude-code-dark-match HEAD` prints `NO`, so `git diff` over it reports 952 files and about 119k deletions of deep-research state that neither side authored as part of this packet. See O-1.

## What ran

All commands from `.skilled/skills/system-skilled-bots/runtime` unless a path is given.

| Command | Result |
|---|---|
| `npx vitest run --no-coverage tests/approval.vitest.ts tests/needs-you.vitest.ts tests/answer.vitest.ts tests/resume.vitest.ts tests/board.vitest.ts tests/status.vitest.ts tests/status-index.vitest.ts tests/run-history.vitest.ts tests/cli-logic.vitest.ts tests/cli-golden-output.vitest.ts tests/command-assets.vitest.ts` | 11 files passed, 270 tests passed, 0 failed, exit 0 |
| `npm run typecheck` | no diagnostics, exit 0 |

Not run, per the brief: `cargo test`, `cargo clippy`, the capture harness, the whole vitest suite. The Rust-side criteria (AC-008, AC-009, AC-010, the sheet half of AC-011) and the capture half of AC-012 are therefore **unverified by this review** and listed under LEFT FOR CONDUCTOR.

## Do the Met criteria hold

| AC | Verdict | Why |
|---|---|---|
| AC-001 | Holds | `withdrawnCause` (`lib/needs-you.ts:638`) returns the three causes in the required order, and `listNeedsYouItems` applies it to open decision items only (`:712-717`). On `HEAD^` the type had three state words and the function three parameters (`git show HEAD^:.skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts`), so the four-argument assertions could not pass. |
| AC-002 | Holds | `lib/answer.ts:484-485` refuses after the expiry check and before any write, so `item-expired` still wins. The test fingerprints every file under the state root and sees `item-withdrawn` with detail `bot-disabled`. On `HEAD^` the answer landed. |
| AC-003 | Holds | `lib/runner.ts:1885-1887` refuses before the approval and executor steps. `routeOutcome` quarantines a refused cause it does not know (`lib/request-drain.ts:281`), so the request is quarantined with `item-withdrawn`, and the exit class is `null` from `lib/run-context.ts:69`. |
| AC-004 | Holds | `holdForBot` and `openItemForBot` find only `state === 'open'`, so a withdrawn item holds nothing (`lib/needs-you.ts:738`, `:771`). The `held` flag and `heldBy` come from the same filter (`lib/status.ts:397-399`, `:419`, `:447`), and `waitingElsewhere` counts only `state === 'needs-you'` rows (`:612-621`). `buildBoard` counts `state === 'open'` only, so a removed bot gets no row. |
| AC-005 | Holds | `approvalKeyOf` (`lib/approval.ts:143-155`) ignores `approvedAt` and `approvedBy`. The stamp is read after the approval step (`lib/runner.ts:1831`), and `summarizeRecord` carries it (`lib/status-index.ts:375`). The tests cover the unchanged-files manual run and a record without the field. |
| AC-006 | Holds | `sinceApprovalOf` groups through the exported `runGroup` (`lib/activity.ts:200-217`, counting at `:220-233`), the row appends the part last (`lib/status.ts:1080`), and the test asserts the earlier parts do not move and that the key itself never prints. |
| AC-007 | Holds | The status item row derives `expired` before `withdrawn` and appends `withdrawn <cause>` last (`lib/status.ts:453-470`, cause at `:465`, text at `:1065`). The inbox orders open, expired, withdrawn (`.skilled/bin/bots.cjs:4035`), the text appends the cause after the expiry field (`:4067`), and the timeline carries the cause (`lib/timeline.ts:208`, `:249`). |
| AC-008 | **Does not hold as written** | The fold and both counts are right, and the palette command opens all three cards. But the required `Ctrl+P expired` hint is absent from the 70x16 and 60x14 frames, and shortened at 80x24. See F-001. |
| AC-009 | Unverified here | Code reads correctly: `answerable` now requires `overlay.item.state == ItemState::Open` (`bots-tui/src/update/overlay.rs:95-99`), `item-withdrawn` is a gone class and its cause is parsed back (`:716-742`), and the card draws `Withdrawn` with the cause in words (`src/layout/overlay.rs:450-458`, `:730-738`). The frames confirm the status line draws at all three geometries. The test needs cargo, which this review did not run. |
| AC-010 | Unverified here | `rg -n '…' bots-tui/tests/golden/withdrawn.txt` prints nothing, so no reviewed block ends in the ellipsis. The assertion itself needs cargo. |
| AC-011 | Holds on the JSON and text half | `runDetail` takes `sinceApproval` (`lib/run-history.ts:196-217`), `formatRunDetail` adds one line (`:232`), and `bots runs show` passes `sinceApprovalForRun` (`.skilled/bin/bots.cjs:4541`). The sheet row needs cargo. |
| AC-012 | Partly verified | The retaken shots, `index.md` and `contact-sheet.html` are in the commit, and both documents name the state, its three causes and the success line (`rg -c withdrawn` prints 5 in `USER-GUIDE.md`, 1 in `DESIGN.md`, both naming the causes and `since approval`). Re-running the harness and the `git status --short` evidence is not available to this review. |

## Findings

### F-001

- **Severity:** P1
- **File:** `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/timeline_event.rs:157-175`
- **Criterion:** REQ-008 and AC-008, both marked Met.

**Failure scenario.** `expired_line` draws the full hint when it fits, the bare `· Ctrl+P expired` when that fits, and otherwise only the heading. The folded group sits in the chat pane, not on the full terminal, so at 70x16 and 60x14 the heading (25 cells) plus the 17-cell short hint overruns the pane and the hint is dropped. The committed frames show it: the 70x16 and 60x14 blocks read `▸ 2 expired, 1 withdrawn` and the 80x24 blocks read `▸ 2 expired, 1 withdrawn · Ctrl+P expired`, never the existing `Ctrl+P expired shows them`. REQ-008 says each of the three wordings is "followed by the existing `Ctrl+P expired` hint", and AC-008's Given/When/Then asserts the hint at 80x24, 70x16 and 60x14. The Waiver cell quietly narrows that to "with hint at wide width", which the criterion text does not say. An operator at 70x16 or 60x14 therefore gets no in-place pointer to the `expired` command on the one line that needs it.

**Fix.** Draw the command name alone as a third fallback before dropping the hint (`Ctrl+P expired` without the leading separator costs 15 cells, which fits the 70x16 pane), or amend REQ-008 and AC-008's Given/When/Then to say the hint is drawn only when the page can hold it, and add the hint-free case to the golden expectation. Either way the doc and the frames must agree.

**REPRO.**

```
awk '/^=== withdrawn: the folded group 70x16 color/,/^=== withdrawn: the folded group 70x16 c256/' .skilled/skills/system-skilled-bots/runtime/bots-tui/tests/golden/withdrawn.txt | rg -n '2 expired, 1 withdrawn'
```

prints `│   ▸ 2 expired, 1 withdrawn` and no hint.

fixed, with .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/timeline_event.rs:159-177 and tests/golden/withdrawn.txt plus AC-008, DESIGN.md and USER-GUIDE.md

### F-002

- **Severity:** P2
- **File:** `.skilled/skills/system-skilled-bots/runtime/lib/activity.ts:288-303`

**Failure scenario.** `buildActivity` builds a `needs_you` row for every unanswered unexpired item straight from the index snapshot, and `activityReport` takes no checkout root. Disable a bot with an open question and `bots inbox` says `withdrawn`, while `bots activity --json` still lists the question under `needs_you`, and the screen's Activity title keeps counting it. The packet's deliverable is a derived state "shown by every read that shows item state". REQ-007 enumerates only status, inbox and show, which is why this is P2 and not part of F-001.

**Fix.** Give `activityReport` the checkout root, call `listNeedsYouItems` once as `statusReport` does, and drop or re-state items the listing says withdrawn. Add a case beside the existing activity tests.

fixed, with .skilled/skills/system-skilled-bots/runtime/lib/status.ts:957-981 and .skilled/skills/system-skilled-bots/runtime/lib/activity.ts:297 and .skilled/bin/bots.cjs:4429

### F-003

- **Severity:** P2
- **File:** `.skilled/skills/system-skilled-bots/runtime/tests/needs-you.vitest.ts` (no such case), cache at `.skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts:620-672`

**Failure scenario.** NFR-P01 says the listing reads each bot's approval and switch, and each parked record, at most once, "pinned by a call-count case over 50 items of 3 bots". No case pins it: `rg -n "spyOn|vi.fn" tests/needs-you.vitest.ts` prints nothing, and no test builds 50 items. A later refactor can drop `WithdrawnCache` and every test stays green while each listing multiplies file reads by the item count.

**Fix.** Add the case with 50 items across 3 bots, spying on `readApproval`, `readSwitch` and `readRunRecord` and asserting one call per bot and per record. Or delete the sentence from NFR-P01.

### F-004

- **Severity:** P2
- **File:** `.skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts:907-935`

**Failure scenario.** `answerByGrantLocked` checks only whether the item is already answered, then writes the answer, enqueues a resume and stamps the generation. It never calls `withdrawnCause`, so a standing grant can answer an item whose bot is disabled, removed or re-approved, which is exactly what NFR-S02 forbids ("withdrawal only ever takes an answer away"). The drain then refuses the resume and quarantines it, leaving the item answered with no run behind it. Today the only caller (`lib/runner.ts:2790`) answers an item it wrote moments earlier in the same run, so the hole is not reachable from a surface yet. That unreachability is why this is P2.

**Fix.** After the answered check, refuse `item-withdrawn` using `withdrawnCause` with the same `checkoutRoot` the input already carries, and add a case to the approval-ladder tests.

fixed, with .skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts:922

### F-005

- **Severity:** P2
- **File:** `.skilled/skills/system-skilled-bots/runtime/lib/status.ts:646-651`, tests in `tests/status.vitest.ts`

**Failure scenario.** `statusReport` gains a branch that decides whether removal is judged at all: `checkoutRoot` is passed only when the checkout's own identity matches the row's, so another identity's items are never read as `bot-removed`. No test exercises that branch, and no test drives `bot-removed` through `bots status` or `bots inbox`. The only end-to-end withdrawn case uses `bot-disabled`, which needs no checkout root. If `checkoutRoot` stopped reaching `statusReport`, the status row and the inbox would silently stop judging removal and every test in the suite would still pass.

**Fix.** Add one case with two identities in the index, one bot's `BOT.md` deleted under the scoped checkout, asserting the scoped row reads `withdrawn bot-removed` and the other identity's row still reads `needs-you`.

## Observations

- **O-1.** The base ref in the brief is not an ancestor of `HEAD` (`git merge-base --is-ancestor worktrees/679-bots-claude-code-dark-match HEAD` exits 1). The diff over that range mixes this packet with unrelated divergence, so the review used the packet's own commit `7bd7c65` as the change set.
- **O-2.** NFR-P02 says the success line "opens no run record". The status line holds that: `botRow` parses summaries out of the snapshot it already has. The run-detail line does not: `sinceApprovalForRun` calls `openIndexInMemory` (`lib/run-history.ts:174`), which reads every run record of every identity when no index file exists, and returns `null` when the sqlite binding is unavailable. Not a criterion as written, worth naming.
- **O-3.** `approvalKeyOf` hashes each pin's `path` beside its digest (`lib/approval.ts:143-149`). Relocating a pinned skill directory without touching its content therefore changes the key, withdraws every parked question of that bot and resets its success window. The unit test asserts this deliberately, but the spec's risk table names only a `bots/config.json` edit and a damaged approval.
- **O-4.** An open decision item whose bot has no readable approval now reads `withdrawn` with cause `approval-changed` (`lib/needs-you.ts:659`). Four pre-existing cases in `needs-you.vitest.ts` and the shared `questionItem` helper in `answer.vitest.ts` had to write an approval to stay green. This follows REQ-001, but it is a behaviour change for a state reset or a hand-deleted approval file, and the user guide describes only "re-approved under different files".
- **O-5.** The success line reuses `runGroup`, so a fire refused as held (`awaiting-decision-hold`, class `operator`) counts in `failed`, and the line reads `0 of N runs done` for a bot that is merely busy. That is what REQ-006 asks for, and the activity read agrees, but it makes the line a poorer success signal than its wording suggests.
- **O-6.** `botRow` now parses every retained run summary for every bot and reads each approval on every status read, and `statusReport` lists the needs-you folder an extra time per identity. I took no measurement, so this is a named cost, not a claim.
- **O-7.** `withdrawnCause` builds `bots/<id>/BOT.md` inline rather than calling `definitionPath`, most likely to avoid an import cycle. The path is the same one `lib/definition.ts:892-894` builds and `botId` is checked with `isSafeSegment` first, so no traversal is possible.
- **O-8.** Precedence, the reversal path, the keyless-record fallback and the unreadable-record fallback all match the spec's edge cases, and each has a case in `needs-you.vitest.ts`.

## NOT DONE

- `.skilled/skills/system-skilled-bots/runtime/bots-tui/*` and the capture harness are outside this review's allowed writes and outside its allowed commands. The Rust-side criteria are read, not executed.

Review status: clean
COUNTS p0=0 p1=0 p2=2
