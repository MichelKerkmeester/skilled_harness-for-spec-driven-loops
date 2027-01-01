---
title: "decision-capture-transcript-sweeps -- Decision capture transcript sweeps"
description: "This scenario validates the decision-capture transcript sweeps for `decision-capture-transcript-sweeps`. It focuses on recovering answered questions from Claude and OpenCode sessions into the queue exactly once."
trigger_phrases:
  - "decision capture sweep"
  - "opencode session sweep"
version: 1.0.8.0
---

# decision-capture-transcript-sweeps -- Decision capture transcript sweeps

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors, and metadata for `decision-capture-transcript-sweeps`.

---

## 1. OVERVIEW

This scenario validates the decision-capture transcript sweeps for `decision-capture-transcript-sweeps`. It focuses on recovering answered questions from Claude and OpenCode sessions into the queue exactly once.

The save step runs one sweep per runtime before it writes decisions. `sweep-transcript.mjs` reads a Claude JSONL transcript and also lists plain chat questions. `sweep-opencode.mjs` reads OpenCode's SQLite store read-only. Each appends what it finds to the same queue, and a key already queued is never written twice.

### Why This Matters

The live hooks on Claude and OpenCode only see answers while they are registered and loaded, so an answer given while a hook was off or failing reaches the queue only through a sweep. The sweeps are what make a save complete, so a sweep that misses an answer, keeps a Gate 3 question or writes a duplicate puts the wrong thing in the decision record.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `decision-capture-transcript-sweeps` and confirm the expected signals without contradictory evidence.

- Objective: Prove the two sweeps recover answered product questions from redacted real samples, drop process questions and rejected calls, and append nothing on a second run, and that the Claude sweep attaches an evidence object to each chat candidate.
- Real user request: `Before I save, can you make sure the sweeps pick up the questions I answered in Claude and OpenCode, and don't double up if I run them twice?`
- Prompt: `Run the decision-capture sweeps on their sample sessions and tell me whether each answered question is queued once and the Gate 3 question is left out.`
- Expected execution process: Run the commands in section 3 from the repository root. The CLI step runs from a scratch folder, so its queue lands there and not in the repository.
- Expected signals: the two sweep suites report `fail 0`; the chat-candidate evidence step prints the four rows section 3 lists, in that order.
- Desired user-visible outcome: A PASS or FAIL verdict with the recovered counts, the two queued answers and the four evidence rows.
- Pass/fail: PASS if every expected signal is observed, FAIL if a count differs, a Gate 3 question is queued, an evidence row is missing or differs, or a queue appears inside the repository.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Run the decision-capture sweeps on their sample sessions and tell me whether each answered question is queued once and the Gate 3 question is left out.`

### Commands

1. `node --test .skilled/hooks/decision-capture/bin/sweep-transcript.test.mjs .skilled/hooks/decision-capture/bin/sweep-opencode.test.mjs`
2. Print the evidence the Claude sweep attaches to each chat candidate in the labelled chat fixture, from a scratch folder:

```bash
R="$PWD"; C="$(mktemp -d)"
(cd "$C" && node "$R/.skilled/hooks/decision-capture/bin/sweep-transcript.mjs" --transcript "$R/.skilled/hooks/decision-capture/bin/fixtures/claude-chat-questions.jsonl" | jq -r '.chat_candidates[] | [.question_turn_id, .evidence.questionType, .evidence.optionMatch, .evidence.contentOverlap, .evidence.imperativeOpening, .evidence.topicShift] | @tsv')
```

### Expected

Step 1 ends with `fail 0`. Step 2 prints four rows: `fixture-a1 yes_no false 0 true false`, `fixture-a3 alternative false 0 true false`, `fixture-a6 numbered_list not_applicable 3 false false` and `fixture-a7 numbered_list not_applicable 0 true false`. Only `fixture-a6` is a real answer; the evidence describes each reply and decides nothing.

### Evidence

Capture, for every step in the Commands sequence above:

- The exact command or tool call issued, its full output, and its exit status.
- The output lines that carry each expected signal listed in the Scenario Contract.
- Any deviation from the expected result, quoted verbatim from the output.
- The resolved path of every file or log the run reads or writes.

### Pass / Fail

- **Pass**: Every expected signal in the Scenario Contract is observed in the captured output.
- **Fail**: The Pass condition above is not met, or any command in the sequence errors unexpectedly.

### Failure Triage

1. A failing OpenCode test: check the table checks in `loadOpenCodeParts`, since a store may hold only one of `part` and `session_message`.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |

Feature catalog: [Operator decision capture](../../references/feature-catalog/features--ux-hooks.md#operator-decision-capture)

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/hooks/decision-capture/bin/sweep-transcript.mjs` | Claude transcript sweep and chat candidates |
| `.skilled/hooks/decision-capture/bin/sweep-opencode.mjs` | OpenCode SQLite reader |
| `.skilled/hooks/decision-capture/bin/fixtures/` | Redacted real Claude, Codex, OpenCode and Pi samples |
| `.skilled/hooks/decision-capture/bin/sweep-transcript.test.mjs` | Regression suite |

Provenance: .skilled/hooks/decision-capture/bin/sweep-transcript.test.mjs

---

## 5. SOURCE METADATA

- Group: Plugins And Hooks
- Playbook ID: decision-capture-transcript-sweeps
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `plugins-and-hooks/decision-capture-transcript-sweeps.md`
