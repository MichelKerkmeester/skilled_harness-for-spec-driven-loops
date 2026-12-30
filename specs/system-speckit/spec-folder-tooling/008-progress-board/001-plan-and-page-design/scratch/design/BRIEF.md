# Brief: optimise a first-round version of the progress board

You get a working template in your folder. The operator said of it "way too busy". A second round that hid most of the text was refused as "way too barebones, keep amount of content you had in prev version", and then: "previous was better", "maybe optimize that with sk code front end". So you improve the version you have. You do not replace its idea, and you do not remove its content.

## Keep

- Its idea, its sections and all its text: every title, note, detail and advice that is readable without a press today stays readable without a press.
- Everything that works: four tabs with link hash and `aria-current`, search, filters, folding of long columns, keyboard, phone layout, 301 items, empty lists.
- The two marks `/*VIEW*/` and `/*DATA*/`, each exactly once.

## What makes it busy, and what to do

1. **Everything shouts at the same level.** Give each section one of three tiers. First: decisions that wait. Second: trouble and running work. Third: results, other work, things found. The third tier is quieter in colour and size of heading, not hidden.
2. **One signal per meaning.** Trouble gets one mark in one colour, not a badge and an icon and a border and a tint. State gets one small mark. The word for it stands in plain text once.
3. **Fewer boxes.** Never a box in a box. Use space and thin lines first. At most one kind of filled or bordered surface per view, and use it for what matters most there.
4. **The line of small facts under each item.** Number, group, date and proof are the main source of noise. Put them in one quiet line, always in the same order, the same place and the lightest readable grey. Say each fact once: no group name on a card when the whole list is that group, no "verified by the loop" on every row when one line above the list can say it. Dates short, year only when it is not the current one.
5. **No legends and no explaining text.** If a mark needs a legend, use the word.
6. **Few values.** At most five text sizes in one view from 12 14 16 18 20 24 30, two weights (400 and 600), spacing from 4 8 12 16 24 32 48 64 only. More space around a group than inside it. One accent colour plus red for a failed item. Greys for the rest.
7. **Alignment.** Few left edges. Columns that start together. No holes: when one column is much shorter, move a section.
8. **The heading area.** Title, one sentence of purpose, one sentence for now, progress. Small and calm, and not repeated in full on all four tabs when it pushes the content down.

Go on until the page reads in this order without effort: how far, what waits for me, what is wrong, what runs, then the rest.

## Facts to get right

- 8 of 30 is 27 percent: round to the nearest whole.
- `failed` means its check failed. `stale` means the files changed after its check passed: say "changed since its check". Never "no recent update".
- An item counts once and is listed once per view. Trouble is failed plus stale plus unknown.
- Plain English in sentence case, no raw keys.

## Technical

Vanilla HTML, CSS and JavaScript in one file, nothing from another host. Data only through `textContent` or escaped. Light and dark through `light-dark()` plus `:root[data-theme=light]` and `[data-theme=dark]`. Text contrast at least 4.5 to 1. No sideways scroll at 1280, 720 and 390. Targets at least 44 pixels high, visible focus, no motion under `prefers-reduced-motion`. No monospace labels, tracked capitals, coloured side bars, gradients, emoji or theme switch. No comment that names a task or packet. Under about 260 lines.

## Tools and finish

- `node shoot.cjs <template> <outDir>` fills the template, takes screenshots and checks them, including that the text is visible without a press and that sizes and weights stay few. It must end with exit 0.
- Write only in your own folder: `<letter>/template.html` and `<letter>/shots/`. Start no other agent, touch nothing in git, change no shared file.
- Look at your screenshots with the Read tool: overview (full page), roadmap, kanban and decisions in light, kanban in dark, overview and kanban at 390, kanban with 301 items. Run the review pass of `web-visual-hierarchy.md` section 6 on your own page and fix what it finds. Up to three rounds of correction.
- Report in at most eight lines: what you changed, what still looks weak, and the last output of `shoot.cjs`. State only what you saw.
