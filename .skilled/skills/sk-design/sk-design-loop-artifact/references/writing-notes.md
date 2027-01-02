---
title: "Writing Loop Progress Artifact Notes"
description: "What a good loop progress artifact note says, which form fits which moment, and weak notes beside better ones."
trigger_phrases:
  - "write progress board notes"
  - "write loop progress artifact notes"
  - "board note examples"
  - "board note wording"
  - "item needs a note"
  - "write before and after"
importance_tier: normal
contextType: reference
version: 1.0.4.0
---

# Writing Loop Progress Artifact Notes

Open this before the first notes of an artifact, or when a note reads like a log entry.

---

## 1. OVERVIEW

### Purpose

The states come from the records, but the notes carry the meaning. An artifact with good notes answers the owner's questions without a chat. A plain artifact needs no notes: an item never owes one, and its note falls back to the first sentence of the description in its spec.

### When to Use

- `build` names other work without a note.
- A question for the owner has to stand on the artifact.
- Somebody asks how a thing worked before, what changed or how it works now.
- An existing note no longer says what is true.

### Core Principle

Write for somebody who was not there and has one minute.

---

## 2. WHAT A NOTE SAYS

Use one or two sentences. Which fact comes first depends on the state:

| State | The note answers |
|---|---|
| Open | What will this do, or what does it wait for |
| Running | What works already and what comes next |
| In review | What is being checked, or what failed and what happens now |
| Done | What came out, with a number when there is one |

A done item also shows its proof. The artifact fills that in from the records, so the note does not repeat it.

---

## 3. WEAK AND BETTER

| Weak | Better | Why |
|---|---|---|
| "Implemented item 4 per spec" | "Copies every photo and compares a checksum. All 12 test sources passed." | Says what it does and what came out |
| "WIP" | "Old photos read well. Video files come next." | Says how far it is |
| "Tests red, see log" | "One of nine cases fails: photos without a place. The repair is under way." | Names the problem without a second file |
| "Refactored parser, bumped retries to 5" | "A broken connection no longer stops the import." | Gives the effect, not the code change |
| "Blocked" | Use `--ask` with a question and your advice | A block is a question that waits for somebody |

---

## 4. QUESTIONS AND DECISIONS

A question on the artifact must be answerable from the artifact alone.

- **Title**: the question itself, such as "Keep blurred photos?".
- **Text**: the facts that matter, with sizes or counts.
- **Advice**: what you would do and why. Leave it out only when you have no preference.
- **Group**: the group the question belongs to, so the views can point to it.

When the answer comes, run `note --answered <title>` with the same title, and then `note --decision <title> --text <text>` with what was decided. The same title again replaces the earlier entry.

---

## 5. BEFORE AND AFTER

The part Before and after of the view Overview tells the story of the work to somebody who uses the result and never saw it being made. Write one topic per thing that reader would notice, three to seven in all, with the most important one first.

1. Run `story`. It prints the topics that stand and the done items no topic names, each with one sentence, so you need not open their specs.
2. Send the whole story in one call to `note --file -`:

```json
{"changes": [{"title": "Adding photos", "before": "", "change": "", "after": "", "specs": ["011"]}]}
```

The list replaces the stored topics, so leave one out to drop it. To rewrite a single topic, use `note --change <title> --before <text> --text <what changed> --after <text> --spec <id>`.

| Text | Answers | Example |
|---|---|---|
| Title | What is this about | "Adding photos" |
| `before` | How did it work, and what was annoying about it | "You copied photos from each phone by hand. Some were forgotten." |
| `change` | What is different | "The archive now looks at every phone itself." |
| `after` | What do I do, and what happens then | "Put your phone on the home network. New photos appear the same evening." |
| `specs` | Which specs did this, as their ids on the artifact | `011` |

- **Plain words.** One to three short sentences per text. No file names, function names or phase numbers. Explain a term or leave it out.
- **Talk to the reader.** Write "you" and name what they see or do.
- **Human voice.** Follow the [Human Voice Rules](../../../sk-doc/sk-create-with-human-voice/references/hvr-rules.md): no em dashes, no semicolons, no sales words.
- **Only what is true.** Open a spec when its one sentence is not enough. Work that is not finished does not belong under `after`.

With `--change`, the same title again replaces a topic in its place. Its specs stay unless you name new ones.

---

## 6. BOUNDARIES

- **No private data.** The scan refuses keys, credentials, home folders, mail addresses and private network addresses. It cannot recognise a person's name or a secret plan, so leave those out yourself.
- **No claims beyond the record.** An item that runs is not finished, whatever the note says.
- **No markup.** Text shows as text. A tag or a link in a note appears as typed.
- **No logs.** Command output and file lists belong in the packet.

---

## 7. RELATED RESOURCES

- [`command-reference.md`](./command-reference.md) - the options of `note`.
- [`states-and-records.md`](./states-and-records.md) - where a state comes from.
- [`../assets/notes.schema.json`](../assets/notes.schema.json) - the shape of the stored notes.
