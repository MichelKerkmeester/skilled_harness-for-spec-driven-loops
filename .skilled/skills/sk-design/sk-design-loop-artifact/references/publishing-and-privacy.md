---
title: "Publishing and Privacy"
description: "How the live page of a loop progress artifact gets and keeps its one address, what the scan refuses, and which files stay out of git."
trigger_phrases:
  - "publish progress board"
  - "publish loop progress artifact"
  - "live page address"
  - "board privacy scan"
  - "board page behind"
importance_tier: normal
contextType: reference
version: 1.0.6.0
---

# Publishing and Privacy

Open this before the first publish, or when a build refuses a text.

---

## 1. OVERVIEW

### Purpose

The owner keeps one address that always shows the newest artifact, and nothing private reaches it.

### When to Use

- The stored answer is `live` and no address is stored yet.
- `status` says the live page is behind.
- The scan names a fault.

### Prerequisites

- A stored answer `live`, set by the owner.
- An artifact tool in the runtime. Without one, keep the local pages and give the path of `board.html` in one sentence.

---

## 2. PUBLISH THE LIVE PAGE

1. Run `show --packet <dir>`. When it says the live page is current, stop.
2. Hand the file in `page` to the artifact tool by its path. Do not read it, because it only fills the context.
3. With an address in `live`, publish to that same address as a new version that replaces `version`.
4. Run the command in `next`. It stores the version, and the first time also the address.

To leave a packet untouched, give `--out <dir>` to every command. The page, `board.json` and `board-notes.json` then stand in that folder, so the next update finds its notes, its address and its version there.

`published` compares the page that was published with the page on disk, without its build time. A new design counts as a change too. When the notes or states change later, `show` asks for an update and `status` says `behind` until the next publish.

---

## 3. ONE ADDRESS

An artifact keeps one address, so a link that somebody saved keeps working. A different address is refused. Use `--replace` only when the owner agreed to it, for example because the old page is gone.

The address must be https, with a host and without credentials, a secret or a private host. A query is never shown in a message.

---

## 4. WHAT THE SCAN REFUSES

The build scans every text and every finished page before it writes anything. It refuses:

- private keys, tokens and passwords
- a mail address
- a path in somebody's home folder
- private and local network addresses, also inside an IPv6 address
- an address that carries credentials

A refusal names the place and the kind, and never repeats the text. Correct the note or the title it names and build again. While a fault stands, the old pages stay as they are.

The local page can also hold the texts of the documents in a spec folder. A document that holds a key, token or password is left out of it.

The scan knows patterns, not meaning. A name, a salary or an unreleased plan passes it, so keep those out of the notes.

---

## 5. LINKS TO FOLDERS

The local page links to the folders of this checkout. The live page links to the pushed branch on the remote, and only for folders that stand there. A folder that is not pushed shows as plain text. The generator reads the local git records for this and never the network.

---

## 6. FILES AND GIT

| File | Where | In git |
|---|---|---|
| `board.json`, the answer, address and theme | The owner folder | Yes, when you commit it |
| `board-notes.json`, the notes | The owner folder | Ignored |
| `board.html`, the local page, and `board-live.html`, the page to put online | The owner folder | Ignored |

`set` and every build write the ignore lines into the exclude file of the repository, which also works in a linked worktree. `set --track yes` turns off the check that the pages are ignored, for a project that wants to commit them.

Only the local `board.html` holds the texts of the documents of a spec folder. On it a press on a file opens the document in the panel, drawn from Markdown, with a Back button. The live page, a page made with `--out` and a page that git tracks hold the file tree with names only. No document text is ever in them. One document is at most 256 KB, all texts together at most 4 MB, one folder at most 300 files and one artifact at most 6000.

---

## 7. RELATED RESOURCES

- [`progress-board.md`](./progress-board.md) - the answers and the handover line.
- [`command-reference.md`](./command-reference.md) - the options of `published` and `set`.
- [`writing-notes.md`](./writing-notes.md) - what does not belong in a note.
