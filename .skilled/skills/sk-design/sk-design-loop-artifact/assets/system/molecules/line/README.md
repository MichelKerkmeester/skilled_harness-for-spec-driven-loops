# Line

Rows that stand in a box: a line for one item, a question for the reader, and the box itself.

Functions: `line(item, sub, side)` returns a clickable row, `ask(q)` returns a question, `nothing(text)` returns an empty note, `panel(title, sub, cls, ...kids)` returns a box with a header.

Classes: `.line`, `.ask`, `.adv`, `.page`, `.box`.
