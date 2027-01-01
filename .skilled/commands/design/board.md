---
description: Put the progress board of a packet online as a private artifact, in three calls.
argument-hint: "[packet folder]"
allowed-tools: Read, Bash
---

# /design:board

## 1. PURPOSE

Put the progress board of a packet online. A typed command is the yes for this packet: ask nothing.

---

## 2. OWNED ASSETS

| Purpose | Asset |
|---|---|
| Generator | `board.cjs`, run by the steps below |

---

## 3. EXECUTION TARGETS

| Mode | Target |
|---|---|
| Every call | The steps below, without a question |

---

## 4. PRESENTATION BOUNDARY

Step 4 is the whole answer. There is no other screen text.

---

## 5. INSTRUCTIONS

1. Run `node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs show --packet <folder>`. It prints the lines page, title, live, state and next. A line that starts with `problem:` names its own repair: do that and run show again. When `next` says the board stays local, answer with the path and the state line and stop.
2. Create or update the artifact from the file in `page` with the artifact tool of the runtime: private, under the title in `title`, at the address in `live` when there is one. Never read or write the page and never write page code. Without an artifact tool, give the path of the page and stop.
3. Run `node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs published --url <address> --packet <folder>` with the address the artifact tool gave.
4. Answer with the address and the state line.

Without a folder, use the packet of the session; when the session has none, ask for it.
