# Shortcuts page design improvement — report

## What I found

The Shortcuts page (`app/native/sources/native-app/shortcuts-view.swift`) is well built: the
recording, conflict, filter, empty and reset flows all work, the key columns align, and the
fixed rows correctly take no click, no plate and no selection. I found one clear design
weakness, visible in the saved pictures `app/design-system/pages/shortcuts/screenshots/22-shortcuts.png`
and `22-shortcuts-full.png` and confirmed in the code:

**Every row carries the same ink weight, so the page reads as a generic reference list and its
actionable rows are buried.** All 66 rows draw their title in semibold `textPrimary` and their
help line in `textRow`. The three global shortcuts — the only rows a person can record, edit,
clear or add, and the reason the page exists — are visually indistinguishable in ink from the
roughly 63 fixed menu-bar and list keys. In `ShortcutsTableRow` (shortcuts-view.swift) the title
and help inks are unconditional; `isFixed` only stood down the plate, the hand cursor and the
clicks, never the text. Per the visual-hierarchy method
(`guidance/sk-code/sk-code-frontend/references/web-visual-hierarchy.md` H1/H4: "wall of content,
nothing draws the eye → de-emphasize the secondary content, do not amplify the primary"), the
fix is to quiet the competition, not to shout louder on the three rows.

Secondary observations I deliberately did not change:

- Row titles stay `textPrimary` on every row. The design system documents that ink for "names,
  tasks, values, rows and button words" (`app/design-system/DESIGN.md` lines 35-37 and 98-99,
  `app/design-system/styles/mapping.md` line 188), and white to `textRow` (#FFFFFF to #E6E6E6)
  is too small a step to carry a ranking anyway.
- The "Fixed" word, the key caps, the row heights, the heading rhythm, the trailing columns,
  the filters, the conflict chip and all copy stay as they are. Several of these are pinned by
  source tests (`app/native/tests/transcriber-tests/shortcuts-rows-tests.swift`,
  `shortcuts-table-tests.swift`, `settings-review-tests.swift`, `settings-section-list-tests.swift`,
  `untitled-ui-parts-tests.swift`) and by `sk-code--skilled-transcriber/references/swiftui/settings-and-finite.md`
  ("Every other row shows its keys and Fixed").
- An off global shortcut shows "Add shortcut" but never its stored key. Showing the stored key
  would need new copy and a new line under the row; I left it and name it here as an open idea
  for the lead, not a change.

## What I changed

One focused change in `app/native/sources/native-app/shortcuts-view.swift`, ranking the row inks
by whether the row can change, using only the theme's documented ink roles
(`textTertiary` = "what may be skipped: captions, facts, hints", 4.74:1 on the app surfaces per
`app/design-system/styles/mapping.md` lines 188-190 and 353-355):

1. **Line 1437** (`ShortcutsTableRow.helpText`): the help line now draws
   `.foregroundStyle(isFixed ? TranscriberTheme.textTertiary : TranscriberTheme.textRow)`.
   A fixed row is reference a person may skip, so its help steps down from the reading ink
   (#E6E6E6) to the gray skip ink (#8C8D8D). A row that can change keeps `textRow`. Fixed rows
   never sit on the selection or hover plate (pinned by `fixedRowAnswersNothing`), so the gray
   ink only ever draws on the page background, where it keeps 4.5:1.
2. **Lines 1282-1286** (doc comment above `struct ShortcutsTableRow`): states the new ranking
   rule — every title keeps the white name ink, the help of a row that can change keeps the
   reading ink, the help of a fixed row takes the gray skip ink.

The result: after the change the only full-strength reading text and the only bordered controls
on the page belong to the rows a person can change, and the ~63 fixed rows quiet down to white
titles with gray help, gray caps and the gray "Fixed" word. No other page of the app is touched;
`ShortcutsTableRow` is drawn only by this page and by the recorder-gallery fixtures in
`models-state-shots.swift`, which pass no `isFixed` and therefore render unchanged.

## What I checked

- Read back both edited regions on disk (lines 1282-1287 and 1432-1440).
- Re-grepped the file for every string the source tests pin: all present, including
  `TranscriberPageBarTitle(title: ShortcutsCopy.title, facts: nil)`,
  `Text(ShortcutsCopy.Row.fixed)`, `TranscriberSearchHighlight(title, terms: searchTerms)`,
  the `isFixed` row strings (`isSelected && !isFixed`, `(isHovering || forceHover) && !isFixed`,
  `if !isFixed { onActivate() }`, `if !isFixed { onSelect() }`,
  `.transcriberPointer(isFixed ? .arrow : .hand)`), the reset-dialog strings, the optionRow
  calls, all accessibility identifiers and labels, and the compact-stack
  `textBlock\n                    trailing()`.
- Re-counted the pinned occurrences: `.easeInOut` 1, `reduceMotion: reduceMotion` 3 separators
  (4 components), `TranscriberLineElseLayout(` 1, `TranscriberChoiceChip(` 1,
  `.transcriberChoiceRow(` 1 — all unchanged.
- Confirmed no forbidden pattern was introduced: no `Toggle(`, `FixedWidthPopUp(`,
  `settingsSwitch(`, `settingsMenu(`, `settingsModelMenu(`, `.contextMenu`, `NSMenu(`,
  `formCard`, `prominentTopInset`, `fixedToast`, `perform: resetAll`,
  `controller.showMeetingChatIndex()`.
- Confirmed the change adds no number, length, font, radius or colour value, so
  `scripts/checks/check_design_source.py` has nothing new to flag (not run).

## What I did not check

- **Not compiled.** No swift build, no xcodebuild, no tests were run (forbidden in this run).
  The change is one ternary between two existing `TranscriberTheme` roles on an existing
  `Text`, but it is unverified by a compiler.
- **Not rendered.** No picture was redrawn and the design-system folder was not updated, as
  instructed. The saved pictures under `app/design-system/pages/shortcuts/screenshots/` still
  show the old inks.
- **Render-reference tests will disagree until pictures are regenerated.**
  `screenshot-reference-render-tests.swift` renders the Shortcuts page (22-shortcuts,
  22b/22d/22e/22i/22j variants) and compares against stored references; the fixed rows' help
  ink changed, so those comparisons need regenerated references from the lead.
- Contrast of `textTertiary` on the page background is taken from `mapping.md` (4.74:1), not
  measured by me.
- The design-system folder checks (`component-pages.py --check`, `check-readme-shape.py`) were
  not run; the folder was not touched, but the page README's picture now lags the code until
  the lead redraws it.

## What is the lead's to do

1. Build and run the test suite; the source tests should pass unchanged (I re-grepped their
   pinned strings but did not execute them).
2. Redraw the Shortcuts pictures (`22-shortcuts*`) and update
   `app/design-system/pages/shortcuts/` in the same commit, per `app/AGENTS.md`; my change
   intentionally did not touch that folder.
3. Decide whether the one-step ink ranking is enough, or whether to also fund the bolder
   options I considered and rejected as too risky without a build: grouping the three global
   shortcuts into their own section (touches `shortcuts-table-layout.swift` and many pinned
   tests), or showing an off shortcut's stored key in its row (needs new copy and a new detail
   line).
