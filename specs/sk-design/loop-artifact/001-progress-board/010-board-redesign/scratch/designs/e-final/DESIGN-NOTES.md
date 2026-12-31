# The chosen design (31 December)

- Look: repolens. Its exact dark and light values stand at the top of `style.css`. Only small text has other shades, to pass 4.5 to 1.
- Header: the floating bar of plandeck with the five views and Auto / Light / Dark. There is no sidebar. The page starts dark.
- Overview and Board: repolens, with the figures strip, critical path and trouble line above them.
- Running cards have a plain border. The operator found the gradient border too flashy.
- Graph after roadmap-skill, replay after visual-explainer, List after Backlog.md.
- Names are the folder names on disk. The path stands on every card and row, the panel can copy it.
- More than 60 items: the graph opens on open work, finished groups start folded, the replay takes about 45 seconds.
- The page uses the full width of the screen.
- Colour means state and nothing else. A column is grey with a coloured label and a thin coloured border (the operator found a tinted column too much), a card and a figure have one bar at the left (Notion Calendar). Groups have no colour and there are no bullets.
- A card lists its agents: model, effort and command line, and "running now" when the record says so. The panel adds what each one does. A field the records do not hold stays out, it is never guessed.
- The order is told in words ("Waits for ...", "2 items wait for this", "On the critical path"), never by a symbol alone.
- A card has a state label only in Trouble and on the item to do next. The column says the rest.

Build: `bash build.sh`, with `DATA=<file>` for other data and `OUT=<file>` for another place. Check: `node shot.cjs <folder>` and `node over.cjs`.
