---
description: Put the loop progress artifact of a packet online as a private page, in three calls.
argument-hint: "[packet folder]"
allowed-tools: Read, Bash
---

# /design:board

## 1. PURPOSE

Put the loop progress artifact of a packet online. Only the typed command is the yes for this packet.

---

## 2. OWNED ASSETS

| Purpose | Asset |
|---|---|
| Generator | `board.cjs`, run by the steps below |

---

## 3. EXECUTION TARGETS

| Mode | Target |
|---|---|
| Typed | Steps 2 to 5, without a question |
| Asked in plain words | Steps 1 to 5 |

---

## 4. PRESENTATION BOUNDARY

Step 5 is the whole answer. There is no other screen text.

---

## 5. INSTRUCTIONS

The script reads the packet, so never list or open its folder. These steps are all you need.

1. Asked in plain words: run `board.cjs ask --packet <folder> --starting request` first. On `ask: true` ask what it prints, then run `board.cjs set --answer live|local|none --packet <folder>`. After `none`, stop.
2. Run `node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs show --packet <folder>`. A line that starts with `problem:` names its own repair: do that and run show again.
3. Do what the line `next` says. When it says to publish, hand the file in `page` to the artifact tool of the runtime as `index.html`: private, under `title`, and for an update at the address in `live` with `version` as the version it replaces. Never read the page and never write page code. Without an artifact tool, give the path in `local`, else in `page`, and stop.
4. After a publish, run the command in `next`, which is `published --url <address> --version <version>` the first time.
5. Answer with the address and the state line.

Asked what changed for the user, run `board.cjs story --packet <folder>` first and do what its `next` says.

Without a folder, use the packet of the session; when the session has none, ask for it.
