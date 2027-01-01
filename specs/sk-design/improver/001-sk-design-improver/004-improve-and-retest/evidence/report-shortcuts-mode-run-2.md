# Design improver report: Settings > Shortcuts, second run

Run mode: `/design:improve`, second run, steps 8 to 12. The first run called the page healthy and made four offers; the person answered "I accept all your offers, please apply them. Where an offer names two ways, pick the one you think helps most." This run applies those four offers and changes nothing else. The diagnosis was not run again.

Target: `repo/app/native/sources/native-app/shortcuts-view.swift`, with `shortcuts-table-layout.swift` and `shortcuts-copy.swift`, the tests that pin them, and the feature catalog entries that name them.

## What changed, with file and line

| # | Before | After | Why | Where |
|---|--------|-------|-----|-------|
| 1 | The filter chip read "Free"; nothing on the page said what it filters | The chip reads "Off", and the filter's empty state speaks the same word | A first-time user could not predict what "Free" filters; "Off" says what the rows are | `shortcuts-table-layout.swift:73` (chip title), `shortcuts-copy.swift:33-34` (empty state), `shortcuts-view.swift:12` (module comment), `shortcuts-table-layout.swift:229` (doc comment) |
| 2 | A filter that matched nothing drew the search magnifier | Filter-empty states draw the funnel glyph `line.3.horizontal.decrease`; the search-empty state keeps the magnifier | Nothing was searched when a filter matches nothing; the magnifier misstated the cause. The app already draws this exact pair on the Dictionary page (`dictionary-view.swift:811`) | `shortcuts-view.swift:323-324` (`emptyFilter`) |
| 3 | "Switch Live meeting or In person" stood twice with the same keys, in the Recording and Meetings groups | Two distinct titles that name the object each key acts on: "Switch this meeting's capture mode" and "Switch the next recording's capture mode" | A new user read the identical pair as a duplication bug (the first run's fresh-eyes reviewer did, independently). "Capture mode" is the app's own term (Settings > Meetings, the switch's accessibility label) | `shortcuts-table-layout.swift:516-517` and `:525` |
| 4 | "Mic access needed" with a Review access button showed on rows whose shortcut was off | The access word and its recovery button are drawn only on rows whose shortcut is on; an off row keeps "Add shortcut", which already asks for the grant before recording | Three amber warnings dominated the first screen, two of them on rows that listen to nothing. A shortcut that is off never conflicts for the same reason (`shortcuts-table-layout.swift`, `ShortcutConflictLogic.note`) | `shortcuts-table-layout.swift:653` (doc), `:692-697` (`ShortcutRowStateLogic.state` gates `recoveryTitle` and `missingWord` on `enabled`) |

Way choices where an offer named two:

- Offer 3: **distinct titles per context**, not one merged row. Merging would drop a row from a page whose purpose is to be a complete reference, change the pinned count of 36 screen entries (`shortcuts-rows-tests.swift:47`), and change row ids; distinct titles keep both contexts listed and searchable.
- Offer 4: **the word only on on-rows**, not one summary line. A summary line would hide which row is blocked and need a new shared component; gating keeps the per-row recovery exactly where the row actually runs. Implemented in the row-state logic, not the view, so the view source string the tests pin (`rowState.offersRecovery ? rowState.missingWord : nil`, `shortcuts-view.swift:471`) is unchanged and on-row behavior is byte-identical in every case.

Kept deliberately, with the reason on file: the enum case stays `.free` and the copy identifiers stay `noFreeTitle`/`noFreeDetail`, because the case's raw value feeds the accessibility identifier `shortcuts.filter.free`, a test id this run must not change (`shortcuts-table-layout.swift:72` carries the comment). The chip's identifier, every handler, field and link is untouched.

## Rewritten copy

Old then new, with file and line:

- `shortcuts-table-layout.swift:73`: "Free" → "Off" (filter chip title)
- `shortcuts-copy.swift:33`: "No free shortcuts" → "No shortcuts are off" (filter-empty title)
- `shortcuts-copy.swift:34`: "Every global shortcut holds a key." → "Every global shortcut is on." (filter-empty detail; the old line described keys, but the filter reads on-state, and an off shortcut keeps its stored key)
- `shortcuts-table-layout.swift:517`: "Switch Live meeting or In person" → "Switch this meeting's capture mode" (Meeting page row)
- `shortcuts-table-layout.swift:525`: "Switch Live meeting or In person" → "Switch the next recording's capture mode" (Meetings list row)
- `shortcuts-view.swift:12` and `shortcuts-table-layout.swift:229`: doc comments naming the filter updated to "Off"
- `feature-catalog/features--app-shell-settings.md:97` and `:128`: "All, Changed and Free" → "All, Changed and Off", same lines, no line added or removed
- `native/tests/transcriber-tests/settings-state-shots.swift:232`: shot description "under the Free filter" → "under the Off filter"; the shot name key `26-shortcuts-free-empty` is kept because it names the saved picture file, which this run may not touch

Search trade-off of offer 3, stated plainly: the row haystack is title, area, scope and key, so searching "live" no longer finds these two rows and searching "capture" now does. "Capture mode" is the term the app's own Settings page and switch use; the help lines are unchanged.

## Tests and docs updated to match

- `native/tests/transcriber-tests/shortcuts-rows-tests.swift:38-39` (help-line lookups by the new titles), `:71` (test display name), `:455` (geometry probe `topmost` string; with distinct titles it still finds the Recording-section row, the last row before the Dictation heading).
- `native/tests/transcriber-tests/settings-repair-tests.swift:113-145`: the suite "Shortcut rows name the missing grant" pinned the old offer-4 behavior word for word ("A switched off row with Review access still says which access", including a source-string assertion). Rewritten as "Shortcut rows name the missing grant only while on": an off row now asserts `kind == .off`, no recovery, `missingWord == nil`; the same row switched on asserts `kind == .blocked`, recovery offered, `missingWord == "Mic access needed"`. The owner accepted the behavior change, so the test that canonized the old behavior was updated, not deleted.
- `feature-catalog/features--app-shell-settings.md:117`: the line anchor for `ShortcutsTableWidthDecisions` moved 833 → 837 because four comment lines were added above it; the anchor text is unchanged otherwise. Anchor at `shortcuts-view.swift` line 16 still holds (verified: line 16 is `struct ShortcutsView: View {`).

## Verification run

- Detector: `node scripts/scan.cjs` on the three changed source files, `--platform mobile` and `--platform universal`: `"findings": []`, 3 files scanned, none unreadable, both runs.
- Wiring: `node scripts/record.js` before the first edit saved 0 links, 1 field, 27 handlers, 6 test ids; `node scripts/record.js --check` after the last edit printed `Wiring kept: 0/0 links, 1/1 fields, 27/27 handlers, 6/6 test ids` and exited 0. Nothing went missing. The record file was removed afterwards; re-run `record.js` if you want it again.
- Leftover sweeps: no occurrence of the old strings ("Free" chip, "No free shortcuts", "Every global shortcut holds a key", "Switch Live meeting or In person", "Free filter") remains anywhere under `repo/app/` outside `design-system/`; no test presses a chip labeled "Free" or asserts the old empty-state strings.

## Fresh eyes

One reviewer ran (read-only subagent, brief per `references/fresh-eyes.md`: result, product, criteria; no edit history). It read the three source files and the six saved pictures, and returned 25 points. **I changed nothing because of it.** Checked against the code:

- The points that touch this run's changes do not hold. Its "Off collides with the row badge Off" claim fails because the row availability word is never drawn on this page (`availability` appears nowhere in `shortcuts-view.swift` outside a comment; it surfaces only in settings search result details, a pane without chips, and in VoiceOver values). Its "duplicate titles" listing names the two new titles, which are distinct strings naming different objects; the accepted fix is in place. Its "wall of amber warnings" point reads the saved pictures, which predate this run; the current code draws the word only on rows that are on, and the all-rows-on residual is the alternative the owner did not pick. Its "generic empty state" point cites the search-empty state (`shortcuts-view.swift:307`), which correctly keeps the magnifier; the filter-empty state is the one that changed.
- Its empty-state scope remark (title says "No shortcuts are off", detail says "Every global shortcut is on.") is kept: the pre-existing, test-pinned Changed pair has the same title/detail scope structure ("No changed shortcuts" / "No global shortcut differs from its default."), and making only the new pair carry "global" would make the two empty states inconsistent with each other. Noted for the owner.
- The remaining points (stock macOS menu rows, "Fixed" on every fixed row, five wordings of Reset, conflict vocabulary, "Go to that page." repeated, two Cancels while recording, Clear's ✕ icon, grouping order, the page-number note, the bar's Record action with no match, and similar) are pre-existing decisions, most of them documented in `settings-and-finite.md`, the page README or pinned by tests word for word, and several are ask-first (navigation, structure, visual identity). They are outside the four accepted offers, so they are recorded here for the owner rather than acted on.

## Not checked

- Build and compile: not done. The dispatch forbade `swift` and `xcodebuild`; no compiler has seen these edits. The Swift is written only from functions, tokens and components read in the source, but it is unverified by a compiler. The lead builds.
- Tests: not run. The updated test expectations are reasoned from the code paths read, not executed.
- Fresh rendering and before/after pictures: not done. No picture was redrawn; the saved pictures in `design-system/pages/shortcuts/screenshots/` predate these edits and still show the "Free" chip, the old row titles and the off-row amber words. Visual before/after comparison is not possible this run; the lead redraws.
- Page probe (`dom-probe.js`): not run, no browser allowed.
- Compact rendering below the 560-point breakpoint and zoomed rendering: read in code only, not seen.
- The repo checkers (`convention_check.py`, `check_catalog_anchors.py`, `check_playbook_scenarios.py`, `check_readme_images.py`, `check_design_source.py`) and the design-system scripts: not run. `check_design_source.py` and the screenshot reference tests will flag the stale `design-system/` folder until the lead updates it.
- Keyboard, VoiceOver and Reduce Motion behavior in the live app: verified by code reading only.

## Summary for the lead

Files changed, all under `repo/app/`: `native/sources/native-app/shortcuts-table-layout.swift`, `native/sources/native-app/shortcuts-view.swift`, `native/sources/native-app/shortcuts-copy.swift`, `native/tests/transcriber-tests/shortcuts-rows-tests.swift`, `native/tests/transcriber-tests/settings-repair-tests.swift`, `native/tests/transcriber-tests/settings-state-shots.swift`, `feature-catalog/features--app-shell-settings.md`. `report.md` is rewritten for this run. No other file was touched; `guidance/` and `design-system/` were not written to.

Owed at landing, outside this run's write authority:

1. `design-system/pages/shortcuts/README.md:17` still reads "Filter rows by All, Changed or Free." and the six saved pictures predate the edits; per `AGENTS.md` a visible change updates that folder in the same commit (README, pictures, `pages.json`), including a redraw of the filter-empty, off-rows and blocked pictures and a decision on the `26-shortcuts-free-empty` shot name key.
2. `repo/sk-code--skilled-transcriber/references/swiftui/settings-and-finite.md` still says "`ShortcutsFilter` holds All, Changed and Free."
3. A changelog bullet under `app/changelog/` per `docs-alignment.md`, and the five land checkers plus the packet `done-check.sh` scripts.
4. The fresh-eyes reviewer's pre-existing-design observations listed above are owner decisions, several of them ask-first; none was acted on.
