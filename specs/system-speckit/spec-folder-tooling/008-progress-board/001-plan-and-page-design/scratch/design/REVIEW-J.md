# Walk-through of version J

The seven tasks of the brief, first on version I as it was, then on J, at 1280 and at 390, with mouse, touch and keyboard. "Seen" is what version I did. "Now" is what J does. Most harmful first.

## Losing your place

1. **Back always went to the top.** Seen: Roadmap at 500 pixels, a group pressed, Back: 0 pixels and the focus on the tab. Now: the same scroll position returns (548 to 548 at 1280, 1313 to 1313 at 390).
2. **A press on a group name left the Roadmap.** Seen: only the small arrow unfolded the group, the name jumped to Kanban. Now: the whole row unfolds it. The way to Kanban is a line of its own under the items.
3. **No way from the overview to one item or group.** Now: every dot on the route opens its item, and closing returns to that dot. A group name opens that group on the Roadmap. "3 in trouble" and "2 decisions wait for you" go to their lists. The place you land on gets an outline.
4. **A group filter on Kanban was not in the address.** Now: it is, so Back, the tab and a copied link keep it.

## Questions without an answer

5. **Which group does a decision hold up?** Seen: a grey group name. Now: "Waits in 002 Import engine, 3 of 6 done", which leads there. The group shows "1 decision waits" on the route and on the Roadmap.
6. **Where do I answer?** Now: "Give your answer in the chat." stands once above the waiting decisions. No control suggests an answer can be given here.
7. **Running since when?** Partly solved. Seen: a bare date. Now: "Updated 19 Mar, 16:40". The data has one time per item and does not say that it is the start, so the page does not claim it.
8. **Counts that did not add up.** Seen: "2 in review" at the top while both stood under trouble, and "Other work 3" against 4 on the Roadmap. Now: done, running, open and in trouble add up to all items, and the overview says "3 of 4" with the reason.

## Searching

9. **Words in another order found nothing.** Seen: "search place" and "import engine skip" gave 0. Now: every word has to occur, in any order.
10. **No result gave four times "Nothing matches here."** Now: one message that repeats the search, with "Show all items".
11. **No clear way out of a filter.** Now: a cross of 44 pixels in the field, and "Show all" beside "5 of 30 items".
12. **On a phone results stayed hidden.** Seen: "album" gave 4 results behind another button while the open part said nothing matched. Now: the first part with results opens. Your own choice comes back when it has results again.
13. **A phone would zoom into the search field.** The text was 14 pixels. Now 16 on touch screens.

## Sketchy looks

14. **Unknown items pushed the Kanban columns down.** Seen: columns began at 322 pixels, with 301 items at 480. Now: they begin at about 170 in both cases. State unknown has its own place under the two short columns, which also fills that hole.
15. **"Waits for the item before it." stood 17 times.** Now: a note or proof that at least half of a column shares is said once above the board. The cards start on one line and the open column is shorter.
16. **Every tab began differently.** Now: Roadmap, Kanban and Decisions share one row with title, count and controls at the same height.
17. **The same thing looked different.** Now: trouble, running, review and a waiting decision have one mark and the same words on all tabs. Rows end on the same right edge.
18. **Hover touched the text on rows without a box, and stuck after a tap.** Now: the background reaches 12 pixels past the text and works only where a pointer can hover. Pressed and selected states are filled.
19. **Focused cards slid under the fixed heading.** Seen twice in a keyboard run. Now 0 times.
20. **Details said the state three times.** Now once, at the top.
21. **Dark mode was the light page turned over.** Now: a darker ground, cards that are lighter with a thin edge, softer green and red. The lowest text contrast measured on the four tabs with 30 items is 5.15 in light and 5.73 in dark.

## Large and empty

22. **301 items.** Dots do not fit, so each group gets a line with marks for trouble and running work. "19 of 19 done" stays on one line.
23. **A new board.** Seen: six sections that each said nothing. Now: "No items yet" and one sentence. Search, filters and fold buttons stay away until there is something to use them on.

## Left out of the top of the overview

The long summary sentence and the bar of version I. The count, the route and the two links say the same.

## Still weak

- "Since when" needs a start time in the data.
- On a phone the route is about 650 pixels high, so the decisions start below the first screen. The links at the top lead there.
- With 301 items the marks on a line cannot be pressed. The group name can.
- On a touch screen only the state mark tells that a row opens. There is no arrow.
- On Decisions the left side stays empty below two waiting decisions.
- The template has 327 lines, more than the 300 asked.
- Tested in one browser, headless Chromium. Not tested with a screen reader or on a real phone.
