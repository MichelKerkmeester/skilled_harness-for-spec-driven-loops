---
title: "Axes of the plan against the tests"
description: "Each value of the five matrix axes of plan.md with the test that covers it or the reason why there is none."
trigger_phrases:
  - "design perfection axes"
importance_tier: "normal"
contextType: "implementation"
---
# Axes of the plan against the tests

Read on 2026-12-23. The tests were read and not run. Their result is that of the last gate: green on 2026-12-23 at commit 25c56fda56f: type check exit 0, 6,015 runtime tests passed, 10 skipped and 0 failed, and format, lints, tests and release build exit 0, 1,613 app tests passed, 2 ignored and 0 failed. Files stand in `runtime/tests/`, and those that end in `.rs` in `runtime/bots-tui/tests/`.

## 1. Each value

| Axis | Value | Test |
|---|---|---|
| Kind of action | send, merge, deploy, credentials | `approval-run-path.vitest.ts`: `starts a run on a no with a reason for %s, and approves nothing`, one case each |
| | delete, post | `standing-permission.vitest.ts`: `offers a delete for its exact command and a message for its one place` |
| | pay | `standing-permission.vitest.ts`: `refuses %s and leaves the question open`, case `a payment`, and `reaches no payment and no question with a look-alike letter` |
| | other | `standing-permission.vitest.ts`: `says %s`, case `kind-unknown` |
| | share | None in the tests of the card and the permission. It stands with `send` and `post` in `PLACE_KINDS` and has no branch of its own there. `action-kind.vitest.ts` covers how it is recognized |
| What was shown | command | `card_frames.rs`: `a_command_stands_as_drawn_at_each_width` |
| | details | `card_frames.rs`: `details_show_each_leaf_and_a_place_can_be_named` |
| | plan | `card_frames.rs`: `a_plan_has_a_mark_for_each_step`. `standing-permission.vitest.ts`: `says %s`, case `plan` |
| | change | `card_frames.rs`: `a_change_names_its_files_first`. `answer_flow/lock.rs`: `a_yes_waits_for_the_changed_files` |
| | nothing | `card_frames.rs`: `what_cannot_be_allowed_for_good_says_why`. `standing-permission.vitest.ts`: `says %s`, case `not-shown` |
| Scope | once | `answer.vitest.ts`: `stores a yes for approve and yes alone, whatever the scope says` |
| | always | `cli-questions.vitest.ts`: `holds a yes back, gives its permission for that action alone and takes both back` |
| | deny | `approval-run-path.vitest.ts`: `starts a run on a no with a reason for %s, and approves nothing` |
| Where the answer came from | app | `answer_flow/writes.rs`: `each_answer_reaches_the_cli_as_the_card_said`. The app calls the command, so the runtime sees a terminal |
| | terminal | `cli-questions.vitest.ts`: `holds a yes back, gives its permission for that action alone and takes both back` |
| | chat | `answer.vitest.ts`: `takes a yes from a chat only when its message held the whole action and nothing else changed` |
| Older answer in the chain | none | `approval-run-path.vitest.ts`: the four cases of a no with a reason |
| | an older yes | `approval-run-path.vitest.ts`: `keeps an approved action out of the third run of a chain`. `needs-you.vitest.ts`: `builds each resume from the first prompt, so an older yes approves nothing in the third run` |

## 2. Values together

Not every combination has a test, and that is on purpose. One function decides for each axis, whatever the others say.

| Pair | Test or reason |
|---|---|
| Kind and scope always | `standing-permission.vitest.ts`: `says %s` and `refuses %s and leaves the question open` |
| Chat and scope always | `standing-permission.vitest.ts`: `refuses %s and leaves the question open`, case `a linked chat` |
| Chat and a changed tree | `answer.vitest.ts`: the chat test above, case `a run that may have changed the checkout` |
| Older yes and each kind | Tested for `send` alone. The prompt is built from `basePrompt` for every kind and does not look at the kind |
| Older no and a later question | No test. Only a stored yes could hand an action over, and the older questions go into the next prompt with the same sentence for each answer |
