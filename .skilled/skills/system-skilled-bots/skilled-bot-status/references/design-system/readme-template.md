---
title: "Bots Design System README Template"
description: "The form of every README in the design system folder of the bots terminal app: parts, tokens, app pages, layers and guides, with the sections, the limits and the check."
trigger_phrases:
  - "bots design system readme template"
  - "bots tui component readme"
  - "bots tui page readme"
importance_tier: normal
contextType: reference
version: 1.0.0.0
---

# Bots Design System README Template

Five forms for the documents of `runtime/bots-tui/design-system/`.

Every rule below serves one goal. A designer finds one fact in a few seconds.

---

## 1. OVERVIEW

### Purpose

- Give every part, token file, app page, layer and guide the same shape.
- Put the picture and the use first, and the long generated lists last.
- Replace long paragraphs by headings, short lists and small tables.

### When to Use

- You write or change a README under `design-system/`.

### Usage

1. Pick the form in section 2.
2. Copy its block and fill each bracketed line from the code.
3. Delete an optional section that has nothing to say. Never leave a placeholder.
4. Run the commands in section 9.

### Model page

Read [`status-mark`](../../../runtime/bots-tui/design-system/components/atoms/status-mark/README.md) first.

It is a filled page in this form.

When it and this template disagree, this template wins.

---

## 2. PICK THE FORM

| You describe | Form | Where the file stands |
|---|---|---|
| An atom, molecule or organism | Part (section 3) | `design-system/components/<layer>/<part>/README.md` |
| A token file | Token (section 4) | `design-system/components/tokens/<file>/README.md` |
| A page of the app | App page (section 5) | `design-system/pages/<page>/README.md` |
| A layer, such as all atoms | Layer (section 6) | `design-system/components/<layer>/README.md` |
| A rule for the whole system | Guide (section 7) | `design-system/guides/<topic>.md` |

Every README and picture stands under `design-system/` as a real file.

The Rust file in the folder is a link, made by the script.

GitHub shows no picture through a link. Name the real file in every link and picture.

---

## 3. PART

Use the same headings in the same order.

Required sections are always there.

The others appear only when they say something.

```markdown
# [Name, as in components.json]

[One sentence: what it is for. At most 22 words.]

![[Name] gallery](./[gallery].png)

| Fact | Value |
|---|---|
| Layer | [Atom, Molecule or Organism] |
| Kind | [Single part, or a frame other parts fill] |
| Rust module | `[status_mark]` |
| Code | [`[status_mark.rs]`]([../../../../src/components/status_mark.rs]) |
| Follows | [The reference it takes its look from, or "Own design"] |

## When to use it

### Use it for

- [One situation per bullet.]

### Use something else

- [The need]: [the other part, linked when it has a page].

## Anatomy

| Slot | Holds | Optional |
|---|---|---|
| [Sign] | [One cell from the glyph table] | [No] |

- [One layout fact per bullet: columns, rows, what gives way first.]

## Variants

### [Axis, such as Tone]

| Value | Looks like | Use it for |
|---|---|---|
| `[done]` | [`✓` in Done Green] | [A finished run] |

## Sizes

- [From 100 columns: three columns. Below it: two.]

## States

| State | What changes |
|---|---|
| `[needs you]` | [`?` in Attention Yellow] |

- [Name every state of `components.json` in backticks, as the gallery draws it.]

## Behaviour

### [Topic, such as Long titles]

- [One rule per bullet: what happens, then why when it is not plain.]

### Looks by terminal

- [What changes at truecolour and 256 colours, at 16 colours, in mono and with `--ascii`.]

## Keyboard and mouse

### Keyboard

- [`Enter`: opens the row.]

### Mouse

- [What a click, a hover or the wheel does, or "None."]

## Properties

<!-- component-pages:properties:start -->
<!-- component-pages:properties:end -->

## Tokens

<!-- component-pages:tokens:start -->
<!-- component-pages:tokens:end -->

## Where it is used

<!-- component-pages:where-used:start -->
<!-- component-pages:where-used:end -->

## Notes for engineers

- [A function that wraps this part, a reason a look-alike stays apart, a call that is easy to get wrong.]
```

### Section guide

| Section | Required | Its job | Not its job |
|---|---|---|---|
| Fact table | Yes | Where the part stands | Rules of use |
| When to use it | Yes | The choice between parts | How it looks |
| Anatomy | Yes | Slots and layout | Colours per state |
| Variants | When it has an axis | One table per axis | Property types |
| Sizes | When it changes with the room | Columns and rows per size | Anatomy again |
| States | Yes | What each drawn state changes | Keys |
| Behaviour | Yes | Rules over time and room, and the looks by terminal | Slots |
| Keyboard and mouse | Yes | Keys, clicks and the wheel | Slots |
| Properties, Tokens, Where it is used | Yes | Generated facts | Anything written by hand |
| Notes for engineers | When needed | Rust facts a designer skips | Rules a designer needs |

A part without an axis has no Variants section. A part that draws nothing by itself has one States bullet that names the part that shows it.

---

## 4. TOKEN

```markdown
# [Name in plain words, such as Colours of the theme]

[One sentence: what these values decide in the app.]

![[Name]](./[picture].png)

| Fact | Value |
|---|---|
| Layer | Tokens |
| Rust module | `[style::sheet]` |
| Code | [`[sheet.rs]`]([../../../../src/style/sheet.rs]) |

## When to use it

- [One situation per bullet.]

## What it holds

### [Group, such as Text colours]

| Name | Use it for |
|---|---|
| `[text]` | [The main text on every page] |

## Rules

- [One rule per bullet.]

## Change it safely

1. [The step, with its file or command.]
```

- Name each token and its use. Never copy its value: the value table stands in `DESIGN.md` and is generated.
- A token file has a picture only when its values can be seen and the script draws one.

---

## 5. APP PAGE

```markdown
# [Page name, as in pages.json]

[One sentence: what a person does here.]

![[Page name]](./screenshots/[main picture].png)

| Fact | Value |
|---|---|
| Opens from | [`Option+S` or `/bots`] |
| Main code | [`[bot_panel.rs]`]([../../../src/screens/bot_panel.rs]) |
| Keys | [`[shell.rs]`]([../../../src/keys/shell.rs]) |

## What you can do

- [One action per bullet, in the words of the page.]

## Layout

| Area | Holds | Built from |
|---|---|---|
| [Foot] | [The keys of the page] | [[Footer keys](../../components/organisms/footer-keys/README.md)] |

## Terminal width

| Width | What changes |
|---|---|
| [Under 60 columns] | [The question takes the whole page] |

## States

| State | What shows | Picture |
|---|---|---|
| [Empty] | [One line and one button] | [[View](./screenshots/[name].png)] |

## Rules

### [Topic]

- [One rule per bullet.]

## Keyboard and mouse

- [`Enter`: opens the chosen row.]

## Change this page

- Words: [`change-words.md`](../../../../../skilled-bot-status/references/design-system/change-words.md)
- Picture: [`change-a-picture.md`](../../../../../skilled-bot-status/references/design-system/change-a-picture.md)
```

A page with much detail gets more documents beside its README, one topic each, such as `composer.md`. The README links them under a last heading, `## More about this page`.

---

## 6. LAYER

```markdown
# [Atoms]

[One sentence: what belongs in this layer.]

## What belongs here

- [One rule per bullet.]

## Parts

<!-- component-pages:folder-list:start -->
<!-- component-pages:folder-list:end -->
```

---

## 7. GUIDE

```markdown
# [Topic, such as Sizes and widths]

[One sentence: the question this guide answers.]

## In short

- [The three to five rules most readers need.]

## [Topic heading]

### [Subtopic]

- [One fact per bullet.]

## Related

- [One link per bullet.]
```

---

## 8. WRITING RULES

### Structure

- Open with one sentence, then the picture, then the facts.
- Start every section with its list or table. Add one short paragraph before it only when the list needs it.
- Split a list of more than 8 bullets by `###` headings.
- Use a table when every row answers the same questions. Use bullets for rules.
- Never start a paragraph with a bold label. Write a heading.
- Leave out headings below `###`.

### Sentences

- Write short sentences with one idea each.
- Use the everyday word. Keep a Rust name only where the reader needs it, in code.
- Name a size in columns or rows, and a colour by its name in `DESIGN.md`.
- Use no em dash, no semicolon and no comma before the last "and" of a list.

### Limits

| Element | Usually | Ceiling |
|---|---|---|
| Opening sentence | 12 words | 22 words |
| Paragraph | 1 sentence | 2 sentences and 40 words |
| Sentence | 10 words | 22 words |
| Bullet | 1 sentence | 2 sentences and 35 words |
| Table cell | A phrase | 25 words |
| Bullets under one heading | 3 to 6 | 8 |

### Keep

- Every rule that changes what a designer or an engineer does.
- Every size, role, key and drawn state that the code still has.
- The reason behind a rule that looks odd.

### Leave out

- History, packets, dates and names of people.
- A fact that a generated table on the same page already shows.
- The same fact twice. Give it to the section whose job it is.
- Colours or sizes of another part. Link that part.

---

## 9. CHECK

Run these from the repository root.

```bash
DS=.skilled/skills/system-skilled-bots/runtime/bots-tui/design-system
python3 $DS/scripts/component-pages.py --apply
python3 $DS/scripts/component-pages.py --check
python3 $DS/scripts/check-readme-shape.py
```

- The first command fills the generated blocks and makes the links.
- The second prints `issues 0` twice, once for links and once for blocks.
- The third names each file, line and rule. Give it a path to check one file.

Then read the page once as a designer. The check cannot judge if a fact is true or clear.

---

## 10. RELATED RESOURCES

- [`folder-rule.md`](./folder-rule.md): what a change of the app owes the folder.
- [`terminal-screen.md`](../terminal-screen.md): how the screen binds keys and draws.
