---
title: "Turn"
description: "One conversation message with its mark and words, for your turn or a bot reply."
trigger_phrases:
  - "bots tui turn"
  - "chat message turn"
  - "operator and bot messages"
version: 1.0.0.0
---

# Turn

---

## 1. OVERVIEW

One conversation message with the mark and words for you or for a bot.

**Anatomy.**

- **Head row.** It is empty when the conversation has only you and the shown bot. It has the speaker name in Faint when another bot talks in the conversation or an unknown speaker talks there. The name reads `You` for you. It reads the bot name for a bot. It reads the carried word for an unknown speaker.
- **Your band.** At truecolour and 256 colours your whole row has the Message Band fill across the full width. The prompt mark is in Secondary on that fill.
- **Your first line.** It has a blank cell and the prompt mark `❯` and a blank cell before your words. Your words are in Text.
- **Wrapped rows.** Your wrapped rows hang three cells in under your words. Bot wrapped rows hang three cells in under the reply words.
- **Bot reply opening.** A plain reply has a blank cell and the round mark `●` and a blank cell. A reply that begins `needs you: ` has the `?` mark. A reply that begins `failed: ` has the `×` mark. A reply from an unknown speaker has the `◇` mark in Text.
- **Reply words.** They start three cells in after the mark. They take the markdown looks inside the turn.
- **Empty reply.** A reply with no words has `(empty reply)` in Faint after its mark.
- **Stopped reply.** A reply for a run you stopped has the `⊘` mark in Stopped Faint. It has the words `stopped by you` in Faint in place of the reason words.
- **Send still out.** Your words draw as your turn while a send is still out. The last line has `sending…` in Faint at its right end when the line has room for it. The sending mark has its own row at the right edge when the last line has no room for it.
- **Refused send words.** They draw as your turn. The failed note is under them.
- **Failed note.** The line under refused words has two blank cells and the failed mark `×` and the first line of the reason in Error Red. It has the full hint `back in the input · Enter sends it again` at the right when the full hint fits. It has the shorter hint `Enter sends it again` at the right when only that hint fits. It has the reason alone when neither hint fits. The reason cuts with `…` at the end in that case.

**States.**

| State | Sign | What you see |
|---|---|---|
| `human` | `❯` | Your words in Text on the Message Band fill at truecolour and 256 colours |
| `human wrapped` | `❯` | Your first line has the prompt mark. The next row hangs three cells in under your words |
| `human unanswered` | `❯` | Your words alone in this frame. No reply follows them in this frame |
| `bot done` | `●` | Plain reply words in Text after the round mark |
| `bot list` | `●` | Reply words with list rows hanging under the first line. The list marks have the markdown bullet look in Secondary |
| `bot needs you` | `?` | The mark is in Attention Yellow. The words begin `needs you: ` and name the ask |
| `bot failed` | `×` | The mark is in Failed Dot. The words begin `failed: ` and name the reason |
| `unknown role` | `◇` | The mark and the words are in Text |

**Keys.** No key or click acts on a landed turn by itself. A modified click on a web link inside reply words still opens that link. The words of a refused send are back in the input. `Enter` at rest starts typing. `Enter` while typing sends the draft again.

**Looks by terminal.**

- **Truecolour and 256 colours:** Your row has the Message Band fill. The needs-you mark is in Attention Yellow. The failed mark is in Failed Dot. The stopped mark is in Stopped Faint. The plain reply mark and the unknown mark are in Text. The prompt mark is in Secondary.
- **16 colours:** No band draws. The prompt mark has the dim weight. The needs-you mark is bold. Each state has a distinct sign.
- **Mono:** No colour draws and no band draws. The prompt mark has the dim weight. The needs-you mark is bold. The signs keep each state apart.
- **`--ascii`:** The prompt mark is `>`. The reply mark is `=`. The needs-you mark is `!`. The failed mark is `x`. The stopped mark is `-`. The unknown mark is `?`. The cut mark is `...`. The sending word ends with `...`. The separator in the failed hint is `-`. No band draws.

**Usage.**

- Use it for one message in a conversation. Your words take the prompt mark. Bot words take the round mark or a state mark.
- Use markdown for bold and code and lists inside reply words.
- Use step row for a step of a run. Use it for thought lines and tool rows on the page.
- Use welcome while the conversation holds no turn yet.

Rust: `head_line(state, look, index, width)`, `text_line(state, look, text, width)`, `failed_text_line(text, first, look, width)`, `sent_text_line(text, first, carries_mark, look, width)`, `sending_mark_line(look, width)` and `failed_note_line(reason, look, width)`.

---

## 2. PICTURE

![Every state of the turn](turn.png)

---

## 3. SOURCE

- [`turn.rs`](turn.rs)
