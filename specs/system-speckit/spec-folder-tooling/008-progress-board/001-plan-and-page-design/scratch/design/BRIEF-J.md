# Brief: refine the chosen direction into a finished product page

The operator looked at three improved versions and said: "I has best styling so far, H has best overview hero, I best others. But ui/ux is still sketchy." So the direction is chosen. Your work is to make it feel finished.

`j/template.html` starts as a copy of version I. Version H is in `h/template.html`.

## Direction

- Styling, Roadmap, Kanban and Decisions come from I.
- The top of the Overview comes from H: the large count, the sentence for now, the route line with a dot per item and the groups named under it with their counts, trouble and waiting decisions. Draw it in the styling of I, so that it does not look pasted in. Decide what of I's own top is then said twice and remove the double.
- `BRIEF.md` holds what still counts: "Keep", "What makes it busy", "Facts to get right" and "Technical". Two earlier rounds were refused, one as "way too busy" and one as "way too barebones, keep amount of content". Stay between them: all content readable, one clear order.

## What "sketchy" means here

Judge this yourself with fresh eyes, as a senior product designer who sees it for the first time. Use the page, do not only look at it. Walk through these tasks at 1280 and at 390, by mouse, by touch size and by keyboard:

1. How far is the work and what is wrong? Then get from a red dot on the route to that item and back.
2. Which decision waits for me, what is advised and what does it hold up?
3. What runs now and since when?
4. Find one item by a word, by its number and by its group. Clear the search again.
5. Read all details of one card, close it and be where you were.
6. See what is in one group on the Roadmap, then its cards on Kanban, then all groups again.
7. The same with 301 items and with an empty board that has just started.

Write down every place where it hesitates, surprises, jumps, looks unaligned or leaves you without an answer. Then repair them, most harmful first. Look at least at: consistent rows and spacing between all four tabs, equal treatment of the same thing everywhere, hover, focus, pressed and selected states, what looks pressable and is not or the reverse, empty and no-result states with a way back, the unknown items that push the Kanban columns down, uneven column heights, wrapping of long names, the long repeated note "Waits for the item before it.", sticky parts that cover content, and dark mode as a design of its own.

The page only shows. It cannot answer a decision or change a state, so no control may suggest that it can. A waiting decision may say in one short line that the answer goes to the chat.

## Limits

- Write only in `j/`: `j/template.html`, `j/shots/` and `j/REVIEW.md` with the findings of your walk-through, each with what you did about it. Do not change the shared scripts, samples or briefs, and do not touch git. Start no other agent.
- About 300 lines at most, readable code, no library.
- `node shoot.cjs j/template.html j/shots` must end with exit 0. It checks 16 states. Use your own small Playwright script for the walk-through, in the way `shoot.cjs` loads the browser, and keep it out of the repository.

## Finish

Look at every main picture after the last change. Report in at most twelve lines: the five most important repairs, what you kept on purpose, what still is weak, and the last output of `shoot.cjs`. State only what you saw or ran.
