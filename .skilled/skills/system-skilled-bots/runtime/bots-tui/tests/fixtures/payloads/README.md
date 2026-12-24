---
title: "bots-tui tests/fixtures/payloads: the sample JSON payloads"
description: "The sample JSON payloads the bots-ui tests parse and draw, the CI check that reads each, the four the copy diff keeps equal to their source and the chat and grant samples owned here."
trigger_phrases:
  - "bots-tui payload fixtures"
  - "sample JSON payloads for the terminal screen"
version: 1.0.0.0
---

# bots-tui tests/fixtures/payloads: the sample JSON payloads

---

## 1. OVERVIEW

This folder holds the JSON documents the crate's tests parse and draw. Each file is one payload the bots CLI prints, kept as bytes so a test reads the shape the runtime writes without starting the runtime, a state folder or a live schedule.

The folder is flat and holds no code. The crate's readers open a file by name, and the runtime suite that lists the folder skips every name it does not know, so this README beside the samples changes no test.

---

## 2. FILES

| File | Payload | CI check | Read by |
|---|---|---|---|
| `activity.json` | `bots activity --json` | crate job `cargo test`, copy diff | `tests/panes/support.rs` `activity_fixture`, `src/model.rs` `sample_payloads_parse`, the fake CLI `activity` |
| `board.json` | `bots list --json` | crate job `cargo test` | the fake CLI `list`, the unit tests of `src/update/reads.rs` |
| `chat-empty.json` | `bots chat --transcript --json` with no messages | crate job `cargo test`, runtime job `payload-contract.vitest.ts` | `tests/chat/support.rs` `frame_state` for `Chat, empty`, the fake CLI `chat-empty` |
| `chat-failed.json` | `bots chat --transcript --json` with a failed reply | crate job `cargo test`, runtime job `payload-contract.vitest.ts` | `tests/chat/support.rs` `frame_state` for `Chat, failed with its reason` |
| `chat-list.json` | `bots chat --list --json` with the two conversations of the hello bot, newest first, the bot's `alias` and each conversation's `title` and `titleSource` | crate job `cargo test`, runtime job `payload-contract.vitest.ts` | the fake CLI `chat --list`, `tests/cli_client.rs` |
| `chat-parked.json` | `bots chat --transcript --json` with a needs-you reply | crate job `cargo test`, runtime job `payload-contract.vitest.ts` | `tests/chat/support.rs` `frame_state` for `Chat, parked with its item id` |
| `chat-redacted.json` | `bots chat --transcript --json` with a redacted reply | crate job `cargo test`, runtime job `payload-contract.vitest.ts` | `tests/chat/support.rs` `frame_state` for `Chat, redacted reply` |
| `chat-reply.json` | `bots chat --transcript --json` with the reply appended | crate job `cargo test`, runtime job `payload-contract.vitest.ts` | `tests/chat/support.rs` `frame_state` for `Chat, reply arrived` |
| `chat-sending.json` | `bots chat --transcript --json` with the sent line and no reply yet | crate job `cargo test`, runtime job `payload-contract.vitest.ts` | `tests/chat/support.rs` `frame_state` for `Chat, sending` |
| `chat-transcript.json` | `bots chat --transcript --json` with human and bot lines across two bots | crate job `cargo test`, runtime job `payload-contract.vitest.ts` | `tests/panes/support.rs` `chat_fixture`, `tests/chat/support.rs` `frame_state`, `tests/chat/flow.rs`, the fake CLI `--transcript` |
| `chat-unanswered.json` | `bots chat --transcript --json` with a human line and no reply | crate job `cargo test`, runtime job `payload-contract.vitest.ts` | `tests/chat/support.rs` `frame_state` for `Chat, unanswered message` |
| `grants.json` | `bots grants list --json` with one live `send` grant of the hello bot | crate job `cargo test` | `tests/cli_client.rs`, the capture harness's `grants=file:grants.json` |
| `inbox.grant.json` | `bots inbox --json` with a `grants` object on each item | runtime job `payload-contract.vitest.ts` | `payload-contract.vitest.ts`, which holds it to what `bots inbox --json` prints. No crate test opens it |
| `inbox.questions.json` | `bots inbox --json` with every field a question card reads: a command with an offer, a settings notice with a place and a proposed skill | crate job `cargo test` | the fake CLI `inbox` under `questions`, `tests/cli_client.rs` |
| `permissions.json` | `bots grants list --all --json`: one permission that stands and one that ended | crate job `cargo test` | the fake CLI `grants list --all`, `tests/cli_client.rs` |
| `inbox.json` | `bots inbox --json` | crate job `cargo test`, copy diff | `tests/panes/support.rs` `inbox_fixture`, `tests/chat/support.rs` `inbox_items`, `src/model.rs` `sample_payloads_parse`, the fake CLI `inbox` |
| `run-show.json` | `bots runs show <run-id> --json`: a failed run with a delivery, a kept tree and an answer | crate job `cargo test` | the fake CLI `runs show`, under the run id it is asked for, and `tests/cli_client.rs` |
| `routines.json` | `bots routines --json` | crate job `cargo test`, copy diff | `tests/panes/support.rs` `routines_fixture`, `src/model.rs` `sample_payloads_parse`, the fake CLI `routines` |
| `show-hello-expired.json` | `bots show hello --json` with the hello timeline's runs, its open question and thirty expired questions | crate job `cargo test` | `tests/panes/timeline.rs`, the capture harness's `show=file:show-hello-expired.json` |
| `show-hello.json` | `bots show hello --json`: the timeline of the hello bot | crate job `cargo test` | `tests/panes/tabs.rs`, `tests/chat/timeline.rs`, `tests/golden.rs` |
| `status.json` | `bots status --json` | crate job `cargo test`, copy diff | `tests/panes/support.rs` `status_fixture`, `tests/chat/support.rs` `status_fixture`, `src/model.rs` `sample_payloads_parse`, the fake CLI `status` |
| `steps.jsonl` | `bots show --follow --jsonl`: the 41 records of one run, one JSON document per line | crate job `cargo test` | the fake CLI `show --follow`, the unit tests of `src/cli/follow.rs` and `src/state/live.rs` |
| `steps-held-back.jsonl` | `bots show --follow --jsonl`: the 6 records of one finished run whose thought, command line, command output and edit patch each held an invented value, one JSON document per line, each value replaced by its `[redacted: demo-token]` mark | crate job `cargo test`, runtime job `cli-follow.vitest.ts` | `tests/chat/held_back.rs`, `runtime/tests/cli-follow.vitest.ts` |

---

## 3. WHERE THE FOUR READ PAYLOADS COME FROM

The workflow step "Keep the shipped design copy equal to the packet copies" in `.github/workflows/bots-runtime.yml` runs one `diff` per name for `status.json`, `activity.json`, `inbox.json` and `routines.json`. The step names the source folder, and each `diff` compares that folder's file with the file here. CI fails when a copy drifts from its source.

A change to one of the four is made in its source first and here in the same change. Editing only the copy leaves the workflow red.

The `CI check` column names every check in `.github/workflows/bots-runtime.yml` that reads a sample. The crate job runs `cargo test`, which parses and draws every sample a test names. The copy diff is the step above. The runtime job runs `runtime/tests/payload-contract.vitest.ts`, which prints `bots chat --list --json`, `bots chat --transcript --json` and `bots inbox --json` from a real CLI and holds `chat-list.json`, `inbox.grant.json` and every other `chat-*.json` sample to the keys and types it prints. A sample that holds a key the runtime no longer prints fails there. A key the sample lacks fails too, unless the suite's own list names it. The suite does not read `inbox.json`, whose checks are the crate job and the copy diff.

The other payloads have no copy elsewhere that CI checks. They are owned here, and a change to one is made here alone.

---

## 4. WHO READS THEM

The crate's tests and the fake CLI open a payload by its file name. `payload-contract.vitest.ts` lists the folder and takes `inbox.grant.json` and each file whose name starts with `chat-`, so a new chat sample is checked there without a change. Any other new file stays invisible until a reader names it.

| Reader | How it opens a payload | Files it reads |
|---|---|---|
| `tests/panes/support.rs` | `include_str!`, so the bytes are compiled into the test target | `activity.json`, `inbox.json`, `routines.json`, `status.json`, `chat-transcript.json` |
| `tests/chat/support.rs` | `payload_path(name)` joins `CARGO_MANIFEST_DIR` with the folder, then `parse_fixture` reads and parses the file | `status.json`, `inbox.json` and the chat sample `frame_state` picks |
| `tests/chat/held_back.rs` and `runtime/tests/cli-follow.vitest.ts` | by file name: `payload_path` then a read and a parse of each line, and `readFileSync` of the whole text, held byte for byte | `steps-held-back.jsonl` |
| `src/model.rs` | `include_str!` in the `sample_payloads_parse` unit test | `status.json`, `activity.json`, `inbox.json`, `routines.json` |
| `src/cli/follow.rs` and `src/state/live.rs` | `include_str!` in their unit tests | `steps.jsonl` |
| `runtime/tests/payload-contract.vitest.ts` | Lists the folder and parses each sample it knows | `inbox.grant.json` and every `chat-*.json` |
| `../bots` | `cat` on the file the verb names, and the records after `--after` for `show --follow` | `status.json`, `activity.json`, `inbox.json`, `routines.json`, `chat-transcript.json`, `chat-empty.json`, `chat-list.json`, `board.json`, `run-show.json`, `inbox.questions.json`, `permissions.json`, `steps.jsonl` |

The pane helpers are `activity_fixture`, `inbox_fixture`, `routines_fixture`, `status_fixture` and `chat_fixture`. The chat helpers are `transcript(name)`, `status_fixture` and `inbox_items`, and `frame_state` picks one chat sample per frame heading.

No crate test opens `inbox.grant.json` and the fake CLI never prints it. `payload-contract.vitest.ts` is its one reader. The `grants` object it carries is the shape `bots inbox --json` prints when an item carries a grant.

---

## 5. VALIDATION

Run from the repository root.

```bash
cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml
```

Expected result: every target prints a `test result: ok` line and cargo exits 0, which shows every payload still parses and draws.

---

## 6. RELATED

- [`../README.md`](../README.md) the fake bots CLI that prints these payloads
- [`../../README.md`](../../README.md) the crate integration tests
- [`../../panes/README.md`](../../panes/README.md) the pane tests that draw them
- [`../../chat/README.md`](../../chat/README.md) the chat tests that draw them
- [`terminal-screen.md`](../../../../../skilled-bot-status/references/terminal-screen.md) the payload contracts the screen reads
