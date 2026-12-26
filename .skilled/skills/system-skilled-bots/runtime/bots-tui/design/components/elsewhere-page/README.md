---
title: "Elsewhere page"
description: "The page that tells the reader where to answer a question that waits in another repository this copy of the app cannot answer."
trigger_phrases:
  - "bots tui elsewhere page"
  - "question in another repository"
  - "answer elsewhere"
version: 1.0.0.0
---

# Elsewhere page

---

## 1. OVERVIEW

The page tells the reader where to answer a question that waits in another repository.

**Anatomy.** The same lines draw as the full page. The same lines draw as the preview while the pick stands on the repository row in the bots list.

- **Title.** The first lines wrap in bold Text. They name the waiting count and the repository. They read `No question waits in <name> any more` where no question waits there any more. They read `1 question waits in <name>` for one wait. They read `<count> questions wait in <name>` for many waits.
- **Blank row.** A blank row follows the title where questions wait.
- **Direction.** A Secondary line tells the reader to answer it in that repository. It reads `Answer it in that repository:` where the folder is known and safe. It reads `Answer it in that repository, in its own folder:` where the folder is not known or is not safe.
- **Folder row.** Where the folder is known and safe Text rows give a cd command. Safe means an absolute path with no control characters. The home folder shows as `~` where home matches a whole folder prefix of the path. Where the folder is not known or is not safe no cd row shows.
- **Open command.** While questions wait Text rows always give the open command. It reads `node .skilled/bin/bots.cjs ui`. It follows the cd rows where cd rows show.
- **Long rows.** Title rows and direction rows wrap at the page width. Path rows and command rows wrap at the page width. Characters that would not show draw by name in code rows.

**States.**

| State | What the reader sees |
|---|---|
| `waiting` | The title names the waiting count and the repository in bold Text. The page gives the open command in Text. It gives a cd row only where the folder is known and safe. |

**Keys.** c copies the commands that open the other repository where copy text exists. The copy text holds a cd line with the real path in single quotes and the open command on the next line where the folder is known. It holds only the open command where the folder is unknown. No copy text exists where the folder is unsafe. No c key shows in the footer where the folder is unsafe. Esc Bots closes the page. A click on the words on the page does nothing.

**Looks by terminal.**

- **Truecolour and 256 colours:** The count lines draw in bold Text. The direction line draws in Secondary. The cd rows and the open command draw in Text. No fill draws.
- **16 colours:** The nearest palette colour carries each ink. The title stays bold. The direction line also takes dim weight.
- **Mono:** No colour draws. The title stays bold. The direction line stays dim. The words carry the meaning.
- **`--ascii`:** Colours stay as the tier gives them. The part draws no sign of its own. It picks no sign from the glyph table. It draws no fill.

**Usage.**

- Use it where a question waits in another repository. This copy of the app cannot answer it there.
- Use the question card instead where a question waits in this repository.
- Open that repository with the commands the page shows. Answer there with the question card.
- Draw the same lines as the preview while the pick stands on that row in the bots list. Do not write a shorter preview text.

Rust: `draw(frame, area, state, look)`, `draw_page(frame, area, state, page, look)`.

---

## 2. PICTURE

![Every state of the elsewhere page](elsewhere-page.png)

---

## 3. SOURCE

- [`elsewhere_page.rs`](elsewhere_page.rs)
