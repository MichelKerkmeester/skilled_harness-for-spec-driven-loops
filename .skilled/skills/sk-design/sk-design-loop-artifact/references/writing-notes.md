---
title: "Writing Board Notes"
description: "What a good progress board note says, which form fits which moment, and weak notes beside better ones."
trigger_phrases:
  - "write progress board notes"
  - "board note examples"
  - "board note wording"
  - "item needs a note"
importance_tier: normal
contextType: reference
version: 1.0.1.0
---

# Writing Board Notes

Open this before the first notes of a board, or when a note reads like a log entry.

---

## 1. OVERVIEW

### Purpose

The states come from the records, but the notes carry the meaning. A board with good notes answers the owner's questions without a chat. A plain board needs no notes: an item never owes one, and its note falls back to the first sentence of the description in its spec.

### When to Use

- `build` names other work without a note.
- A question for the owner has to stand on the board.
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

A done item also shows its proof. The board fills that in from the records, so the note does not repeat it.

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

A question on the board must be answerable from the board alone.

- **Title**: the question itself, such as "Keep blurred photos?".
- **Text**: the facts that matter, with sizes or counts.
- **Advice**: what you would do and why. Leave it out only when you have no preference.
- **Group**: the group the question belongs to, so the views can point to it.

When the answer comes, run `note --answered <title>` with the same title, and then `note --decision <title> --text <text>` with what was decided. The same title again replaces the earlier entry.

---

## 5. BOUNDARIES

- **No private data.** The scan refuses keys, credentials, home folders, mail addresses and private network addresses. It cannot recognise a person's name or a secret plan, so leave those out yourself.
- **No claims beyond the record.** An item that runs is not finished, whatever the note says.
- **No markup.** Text shows as text. A tag or a link in a note appears as typed.
- **No logs.** Command output and file lists belong in the packet.

---

## 6. RELATED RESOURCES

- [`command-reference.md`](./command-reference.md) - the options of `note`.
- [`states-and-records.md`](./states-and-records.md) - where a state comes from.
- [`../assets/notes.schema.json`](../assets/notes.schema.json) - the shape of the stored notes.
