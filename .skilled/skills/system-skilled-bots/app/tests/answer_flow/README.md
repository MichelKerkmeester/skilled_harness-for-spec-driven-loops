---
title: "bots-tui tests/answer_flow: the answer flow test modules"
description: "The modules of the answer_flow integration target, which prove what a card sends, what it never sends and what it says after."
trigger_phrases:
  - "bots-tui answer flow tests"
  - "answer overlay test modules"
version: 1.0.0.0
---

# bots-tui tests/answer_flow: the answer flow test modules

---

## 1. OVERVIEW

These files are modules of one integration target, `answer_flow`. The target root `../answer_flow.rs` loads each one through a `#[path = "answer_flow/..."]` line, because an integration test file is a crate root and cannot own a folder of its own. No test needs a terminal.

`support.rs` builds one page with its questions, presses keys on it and draws the card after each key, the way the loop does. The other modules add the cases. Most of them read the effects a card gives. `writes.rs` and `quit.rs` hand those effects to the worker of the app, which runs the fake CLI, and compare its log with the exact call.

---

## 2. FILES

| File | What it proves |
|---|---|
| `../answer_flow.rs` | The tests in the crate root: a timed-out write that names the command to re-run, a read cancelled at quit, a payload without its envelope key and the first poll that draws no foreign rows. |
| `support.rs` | No test. It holds the page, the questions, the keys, the frames and the fake CLI for the others. |
| `batch.rs` | A parked run asks several questions at once. Tabs keep each pick. One review sends the whole set once. A refusal keeps every pick. |
| `card.rs` | Nothing is chosen when a card opens, a yes takes two presses, a burst chooses and does not send, a permission carries its end and its place, and `Esc`, `Tab` and `Ctrl+N` leave the card with the words kept. |
| `click.rs` | Two clicks send one answer, a press let go elsewhere and a release alone do nothing, `Change` lets go of the choice and a card without the mouse has no buttons. |
| `fold.rs` | One key folds the open card away. The same key brings it back. Neither way sends an answer. Typed words stay with the card. |
| `lock.rs` | No yes before the whole command and each changed file name stood on the screen, no page is skipped, a hidden part takes the yes for good and no key answers while an answer is out. |
| `no_write.rs` | What never answers: `↑ Enter`, a sentence and a number on a card that opened by itself, a paste, `Ctrl+C`, stray letters and a question that ran out. |
| `typing.rs` | Words on a permission are a No, a typed `yes` only chooses, digits turn into text, the line is edited like a shell line and too many words are not sent. |
| `refusal.rs` | What a card says after a refusal, after no reply and after an answer that came too late, and how a card that was left comes back when its answer failed. |
| `resize.rs` | A resize over the open question sends nothing. An early Enter sends the answer that stood on the send line once. A click sends only where the send line now stands. |
| `switch.rs` | Switching bots while a card is open sends nothing. The typed words stay with their item. The question still waits. Going back shows the words again. |
| `take_back.rs` | The newest answer is taken back for ten seconds and after them while its run waits, words keep the key from acting and each reply is kept. |
| `writes.rs` | Each answer reaches the CLI with its scope, its wait and its place, and the reply closes the card or stands on it. |
| `quit.rs` | A quit never waits for the answer child, and a queued answer starts detached with its streams null. |

---

## 3. HOW A TEST RUNS

`open` reads one question onto the page of its bot, presses `Ctrl+N` and draws the card. `press` resolves a key in the key table, hands it to the reducer, draws the card and tells it what that frame showed. `press_blind` leaves the frame out, which is how keys behave that arrive together: an answer leaves only on what a frame showed before the key.

`desk` calls `fixture(name, scenario)` from `../common/fixture.rs`, which makes a temp folder named after the process and the test and a `Program` that runs the fake CLI at `../fixtures/bots`. `Desk::run` submits each effect to `data::Worker`, waits for the reply and hands it to the reducer. The fake CLI logs its own call before it answers, so the log holds one line per call.

```text
test body
  -> open(fields), press(state, key)   support.rs
  -> on_overlay_action                 src/update/overlay.rs
  -> Effect::SendAnswer(call)
  -> Desk::run -> Worker::submit       src/data.rs
  -> bash ../fixtures/bots answer --scope once --hold 10 --repo <dir> -- <id> <text>
  -> Msg::Answered -> update::update   src/update/mod.rs
```

`--` stands before the item id and the text, so words that begin with a dash still reach the CLI as words. `words_that_begin_with_a_dash_stay_words` proves that.

---

## 4. VALIDATION

Run from the repository root.

```bash
cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --test answer_flow
```

Expected result: every target prints a `test result: ok` line and cargo exits 0.

```bash
cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --test answer_flow refusal::
```

A module path filters the run, so this one runs the tests under `refusal` only.

---

## 5. RELATED

- [`../README.md`](../README.md) the crate integration tests
- [`../common/README.md`](../common/README.md) the shared helpers
- [`../fixtures/README.md`](../fixtures/README.md) the fake bots CLI
