---
title: "BOT-044 -- The inbox pane answers by number and Enter and a closed input writes nothing"
description: "This scenario proves that on the question card `1` and `Enter` write `bots answer --scope once` for a permission, that `3` and `Enter` write `bots answer --scope deny`, that a number alone sends nothing, and that a closed input while an item is selected writes no answer and leaves the item open."
version: 1.0.14.0
---

# BOT-044 -- The inbox pane answers by number and Enter and a closed input writes nothing

This document is the execution contract for `BOT-044`. It names the verbs, the records and the requirement it proves, and it gives one bash block an operator runs from a plain terminal.

---

## 1. OVERVIEW

The operator runs the crate's answer-flow test, which drives the loop from a supplied event source and reads the argv the fake CLI recorded. On the question card a number chooses a reply and the `Enter` that follows sends it. The tests prove that `1` then `Enter` writes one answer with the scope `once` on a permission, that `3` then `Enter` writes one with the scope `deny`, that a number alone sends nothing, and that a closed input writes nothing. The operator then reads the JSON inbox to confirm the item a closed input left behind is still open.

### Why This Matters

A screen that answers on the wrong key approves work the operator meant to refuse, and the operator never sees it happen. A closed input that writes an answer is the same failure with no key at all, which is why the loop takes its events from a source the caller supplies: the closed-input case has to be provable without a terminal.

---

## 2. SCENARIO CONTRACT

- Objective: Prove the yes and the no of a permission by number, that a number alone sends nothing and the closed-input case.
- Real user request: `Show me that 1 and Enter approve, that 3 and Enter refuse, that a number alone sends nothing, and that closing the screen answers nothing.`
- Prompt: `Show me that 1 and Enter approve, that 3 and Enter refuse, that a number alone sends nothing, and that closing the screen answers nothing.`
- Expected execution process: run the answer-flow test, read its output, read the argv the test compares in source, then read the JSON inbox for the item the closed-input case selected.
- Expected signals: the test passes, the argv it compares reads `--scope once` for the yes and `--scope deny` for the no, a number alone produces no answer line, and the closed-input case leaves the item open.
- Desired user-visible outcome: the operator sees two answers with the right scopes and one selection that wrote nothing.
- Pass/fail: PASS if the test passes, the two scopes appear on the right numbers, a number alone answers nothing and the closed input writes nothing. FAIL if a number writes another scope, a number alone answers or the closed input writes an answer.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Show me that 1 and Enter approve, that 3 and Enter refuse, that a number alone sends nothing, and that closing the screen answers nothing.`

> **No tty.** The loop takes its events from a source the caller supplies, so every case here runs with no terminal on its input, which the block pins with `</dev/null`. That is the property the test exists to prove, not a workaround.

> **No live state.** The fake CLI at `.skilled/skills/system-skilled-bots/app/tests/fixtures/bots` prints the payloads under `tests/fixtures/payloads/` and records its argv in a temp folder per test, under whatever temp root the test run is handed. That folder belongs to the fixture, which removes it with everything in it when the test ends, so no log survives the run and turn 2 reads the argv the test compares from source instead. The block still hands it `$W/tmp`, which it creates, so the folder lands in the same place on every machine and no test reads a live state root.

### Commands

Run from the repository root in a POSIX shell. One block, five turns.

```bash
# 1. Build a throwaway world holding one open item, so the inbox read has a subject.
REPO_ROOT="$(git rev-parse --show-toplevel)"
NODE="$(command -v node)"
BOTS_CLI="$REPO_ROOT/.skilled/bin/bots.cjs"
STUB_DIR="$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/fixtures/stub-executor"
W="$(d="$(mktemp -d)" && cd "$d" && pwd -P)" && test -n "$W" && echo "world: $W" || { echo "mktemp failed, no world made" >&2; exit 1; }
mkdir -p "$W/checkout/bots/pb-ask" "$W/acct" "$W/state" "$W/skilled/.skilled/skills/.state"
git -C "$W/checkout" init -q && git -C "$W/skilled" init -q
printf '.skilled/skills/.state/*/*\n' > "$W/skilled/.gitignore"
printf '{"identity": "local/bots-playbook", "stateRoot": "%s"}\n' "$W/state" > "$W/checkout/bots/config.json"
printf -- '---\nid: pb-ask\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\nAsk a question.\nSTUB:decide=Ship the release notes now or wait for review?\nSTUB:option=ship now\nSTUB:option=wait for review\n' > "$W/checkout/bots/pb-ask/BOT.md"
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "asking bot"
pbots() { HOME="$W/acct" PATH="$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin" "$NODE" "$BOTS_CLI" "$@" --repo "$W/checkout" --skilled-tree "$W/skilled"; }
pbots enable pb-ask >/dev/null 2>&1
# 2. Turn 1: run the answer-flow test with a temp root this block owns, and no terminal on its input.
mkdir -p "$W/tmp"
TMPDIR="$W/tmp" cargo test --manifest-path "$REPO_ROOT/.skilled/skills/system-skilled-bots/app/Cargo.toml" --test answer_flow </dev/null; echo "exit=$?"
TMPDIR="$W/tmp" cargo test --manifest-path "$REPO_ROOT/.skilled/skills/system-skilled-bots/app/Cargo.toml" --lib closed_input_writes_nothing </dev/null; echo "exit=$?"
# 3. Turn 2: read the argv the test compares. The fixture removes its temp folder when the test ends, so no log survives the run.
rg -n 'pub fn answer_call_argv' -A 36 "$REPO_ROOT/.skilled/skills/system-skilled-bots/app/src/cli/argv.rs"
rg -n 'answer \{options\}' "$REPO_ROOT/.skilled/skills/system-skilled-bots/app/tests/answer_flow/writes.rs"
# 4. Turn 3: read the scope the test asserts for each number.
rg -n -e '--scope (once|deny|always)' "$REPO_ROOT/.skilled/skills/system-skilled-bots/app/tests/answer_flow/writes.rs"; echo "exit=$?"
# 5. Turn 4: park an item and read the JSON inbox the pane draws from.
pbots chat pb-ask --message "Ask a question."; echo "exit=$?"
pbots inbox --json; echo "exit=$?"
# 6. Turn 5: the item is still open, because the closed-input case wrote nothing.
pbots inbox --json | "$NODE" -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const o=JSON.parse(s);for(const i of o.items)console.log([i.id,i.state,JSON.stringify(i.answer)].join(" | "))})'
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f pbots
```

### Turn 1 -- the answer-flow test passes

- Expected: the first `cargo test` prints `running` lines for `answer_flow`, then `test result: ok` and `exit=0`. The second runs `closed_input_writes_nothing`, then prints `test result: ok` and `exit=0`.

### Turn 2 -- the argv the test compares, read from source

- Expected: `answer_call_argv` pushing `answer`, `--scope` with its word, `--hold` with the seconds the answer can be taken back and `--repo` before the `--` that ends the options, with `--expires` only on the grant and bypass scopes. Then the line `each_answer_reaches_the_cli_as_the_card_said` compares with what the fake CLI logs, `answer <options> --repo <dir> -- <id> <text>`.

### Turn 3 -- the two scopes are asserted in the test

- Expected: `each_answer_reaches_the_cli_as_the_card_said` types one number and then `Enter` before it reads the written line.

- Expected: `--scope once` beside `"1"`, `--scope deny` beside `"3"` and `--scope always` beside `"2"`, then `exit=0`.

### Turn 4 -- the pane's payload lists the open item

- Expected: `exit=5` on the park, then a JSON object whose `items` array holds one row with `state` reading `open`.

### Turn 5 -- the closed input left the item open

- Expected: one row, `state` reading `open` and `answer` reading `null`.

### Expected

- `test result: ok` and `exit=0` on both tests.
- The argv the test compares names `--scope once` for `1` and `--scope deny` for `3` on a permission, with both asserted in `tests/answer_flow/writes.rs`.
- The one other scope there is `--scope always` for `2`, the permission that stands until its end.
- One open row with a null answer after the closed-input case.

### Evidence

The whole output of both `cargo test` runs with their exits, the `answer_call_argv` block and the compared line, the scope matches, the park line and both JSON inbox reads.

### Pass / Fail

- **Pass**: the test passes, the two scopes appear on the right numbers, a number alone answers nothing and the closed input writes nothing.
- **Fail**: a number writes another scope, a number alone answers, the closed input writes an answer or the item reads answered.
- **Skip**: only when `cargo` is unavailable, when `.skilled/skills/system-skilled-bots/app` is missing or when the `answer_flow` test file is absent, naming the missing piece as the blocker.

### Failure Triage

1. `error: manifest path ... does not exist`: the crate is missing. Confirm it sits at `.skilled/skills/system-skilled-bots/app`.
2. `no test target named answer_flow`: the test file is missing. Confirm `tests/answer_flow.rs` stands in the crate.
3. The test fails on the `1` case: the yes writes another scope. Read `choose` and the send in `src/state/card.rs`.
4. The test fails on the `3` case: the no writes another scope. Read the same two places.
5. The test fails on the closed-input case: the loop answers on end of input. Read the event source and confirm a closed input is one event that writes no effect.
6. The item reads answered after the closed-input case: an answer was written where none should be. Read the empty `answers` assertion of `closed_input_writes_nothing` in `src/app.rs` and find the call.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `terminal-screen/inbox-pane-answers.md` | Canonical per-feature execution contract |
| [../../feature-catalog/terminal-screen/terminal-screen.md](../../feature-catalog/terminal-screen/terminal-screen.md) | Feature-catalog source describing the implementation contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/app/src/update/mod.rs` | The pure reducer that maps a key to an effect |
| `.skilled/skills/system-skilled-bots/app/src/cli/write.rs` | The only module that spawns `bots answer` |
| `.skilled/skills/system-skilled-bots/app/tests/answer_flow.rs` | The crate root that declares the answer-flow test modules |
| `.skilled/skills/system-skilled-bots/app/tests/fixtures/bots` | The fake CLI that records its argv |

---

## 5. SOURCE METADATA

- Group: Terminal Screen
- Playbook ID: BOT-044
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `terminal-screen/inbox-pane-answers.md`
