# Design improver report: Settings > Shortcuts

Run mode: `/design:improve` with `:auto` (nobody could accept an offer during the run).
Target: `repo/app/native/sources/native-app/shortcuts-view.swift`, with its page siblings `shortcuts-table-layout.swift` and `shortcuts-copy.swift` in scope for reading.
Platform: Mac app in SwiftUI (`--platform mobile` and `universal` both run).

## Case call: healthy. No source file was edited.

The detector reported zero findings on all three files under every platform setting, and every lead I or the fresh-eyes reviewer raised checked out as a deliberate, documented behaviour of this app rather than a weakness. The skill's rule for a healthy screen applies: say so plainly and do not change a good screen to make it different. The dispatch allowed leaving the page as it is when no clear weakness is found. `report.md` is the only file written.

## What I ran

- Detector: `node scripts/scan.cjs` on the three files, with `--platform mobile`, `--platform universal` and no platform flag. Result each time: `"findings": []`, 3 files scanned, none unreadable.
- Wiring record before any edit decision: `node scripts/record.js <3 files>` saved 0 links, 1 field, 27 handlers, 6 test ids. After the (empty) treatment, `node scripts/record.js --check` printed `Wiring kept: 0/0 links, 1/1 fields, 27/27 handlers, 6/6 test ids` and exited 0. Nothing went missing because nothing was edited. I removed the `.unslop-anything/` record afterwards so the repo is byte-identical to how I found it; re-run `record.js` if you want the record again.
- Accepted exceptions: no `.unslop-anything/config.json` exists anywhere in the repo, so no exceptions were on file. I derived the accepted patterns from the app's own rules instead (below) and did not re-flag them.
- Page probe (`dom-probe.js`): not run, no browser allowed in this run.

## Accepted patterns I did not re-flag, with their sources

- Gray capitals section headings (RECORDING, DICTATION, ...): mandated for every settings group by `repo/sk-code--skilled-transcriber/references/swiftui/settings-and-finite.md` ("A group draws as a flat form on the settings pages: `SettingsSectionHeading` in capitals and gray") and `repo/app/design-system/pages/shortcuts/README.md`. The sign list's `tracked-caps-label` yields to a real brand pattern.
- The word "Fixed" on every non-editable row, and two-line rows that are not `SettingsRow`: mandated by `settings-and-finite.md` ("Shortcut rows are two-line rows of `shortcuts-view.swift`, not `SettingsRow`... Every other row shows its keys and Fixed").
- Rows grouped by area in one fixed order: mandated by `settings-and-finite.md` and the page README; changing it would be a navigation change (ask-first) and would contradict tested behaviour (`shortcuts-rows-tests.swift`).
- The short brand "Transcriber" in chrome: deliberate per `repo/sk-code--skilled-transcriber/references/swiftui/design-system.md` ("User-facing branding is `Skilled Transcriber`, short label `Transcriber`").
- Dark-only chrome, token-only lengths, semibold ceiling, hairline edges: the app's design system (`design-system.md`, `repo/app/design-system/DESIGN.md`); the page follows them throughout.

## Pictures and the leader element

I looked at all six saved pictures in `repo/app/design-system/pages/shortcuts/screenshots/` before deciding anything (default, recording, search, conflicts, no-match, full page), including zoomed crops of the page bar, rows, trailing controls and Options. The element that should lead the screen is the set of global shortcuts a person can change, and it does lead: the three editable rows sit in the first three sections, visible without scrolling at the default window size, and their trailing controls (recorder box with Edit/Clear, or "Add shortcut") read differently from the caps-plus-Fixed of the reference rows. The conflict chip, when present, leads the page bar in amber.

## Task walks (three people)

- First-time user, "change my dictation key": the Dictation section is on the first screen; the row offers a bordered key box, a pencil button with tooltip and label, and Return records on a selected row. The amber "Mic access needed" line is honest state, not decoration.
- Returning user in a hurry, "what key stops recording?": the shared settings search narrows rows and highlights matches; the toolbar count stays honest ("25 of 66 shortcuts", "0 of 66").
- Screen-reader user: rows are contain-elements with labels, values and hints on every control; fixed rows read as fixed and take no selection; filters are one labelled group ("Filter shortcuts"); the conflict chip carries a full sentence as its label.

No task was blocked or slowed by anything I could observe.

## Leads checked and rejected (evidence)

One fresh-eyes reviewer ran on the six saved pictures (brief per `references/fresh-eyes.md`: result, product, criteria; no edit history). I checked each of its points and my own against the code. None holds up as a finding:

1. "Search for 'meeting' is inconsistent" (reviewer). Rejected. `ShortcutsTableLogic.matches` searches title, area, scope and key text, deliberately not the help line (`shortcuts-table-layout.swift:286-293`, haystack at :290). "Mark this moment" matched via its scope "On a meeting" (:82); "Stop recording" has scope "In app" and correctly does not match. This is documented behaviour (`repo/app/feature-catalog/features--app-shell-settings.md:97`: "filters the rows by action name, area, scope or key") and the empty-state hint words match it exactly.
2. "'Switch Live meeting or in person' appears twice, looks like a data bug" (reviewer). Confirmed in code but deliberate: two rows with the same title and the same chord in two different contexts, `shortcuts-table-layout.swift:515` (Meeting page scope, area Recording) and `:523` (Meetings list, area Meetings), with different help lines. Worth an owner look (offer 3 below), not a defect I may fix unilaterally.
3. "Two Cancel buttons while recording" and "two Reset controls". Deliberate: the row's Cancel sits beside the capture field, the bar's Cancel is global; `settings-and-finite.md` mandates "Reset all asks first from every place that offers it" (bar, Options row, Command-K).
4. "Options section holds dictation behaviour settings". Deliberate and documented: recording mode, hands-free and activation delays are shortcut behaviour and stand under Options on this page (`shortcuts-view.swift` module comment; page README "Layout" table).
5. "'Go to that page.' repeated ten times reads auto-generated". Deliberate: one help line for the numbered sidebar-page rows (`shortcuts-table-layout.swift:419`), with the note "Each page keeps its number when you move it in the sidebar." above the section. Help lines are tested word for word (`shortcuts-rows-tests.swift`, per feature catalog :128), so copy is not mine to rewrite.
6. "Mirrored conflict sentences read robotic". Deliberate symmetry: each row of a clashing pair names the other (`ShortcutConflictLogic.sentence`, `shortcuts-table-layout.swift`).
7. "'Mic access needed' on all three global rows at once, including off rows". Deliberate: `missingWord` is "kept also for a switched off row" (`shortcuts-table-layout.swift:651-652`), shown when recovery is offered (`shortcuts-view.swift:471`). Honest state; flagged to the owner as offer 4.
8. "Mixed key-cap styles (glyphs vs 'Right ⌥', 'Space', 'esc')". Deliberate: a bare modifier or named key cannot be drawn as a single glyph (`HotkeyConfig.capParts`, `shortcuts-table-layout.swift`); macOS writes the same words.
9. "Generic shell, could pass as another product". This is the app's documented identity (Raycast-derived dark chrome shared by every page, `design-system.md`); the dispatch requires the other pages to stay unchanged, so making this one page differently branded would break consistency rather than improve it. The sign list itself yields to a real brand pattern.
10. My own candidate, the "Free" filter chip: real, but it is canonized product language ("Free lists the global shortcuts that are off", feature catalog :97; page README :17) and the design-system folder, which this run forbids me to update, names it too. Listed as offer 1 instead of an edit.

## Offers (not applied; each needs the owner)

| # | Before | After | Why |
|---|--------|-------|-----|
| 1 | Filter chip reads "Free" (`shortcuts-table-layout.swift:72`); it lists global shortcuts that are off (:233) | Chip reads "Off" | A first-time user cannot predict what "Free" filters; "Off" says what the rows are. Needs updates to the feature catalog (:97), the page README (:17), the design-system README and the screenshot references, which this run could not touch. |
| 2 | Filter-empty states draw the search magnifier (`shortcuts-view.swift:323`, also :307 for search-empty) | Filter-empty states draw a filter-shaped glyph | Nothing was searched when a filter matches nothing; the magnifier misstates the cause. The shared `TranscriberEmptyState` takes any stored symbol, so this is a one-argument change per call site. |
| 3 | "Switch Live meeting or In person" stands twice with the same keys in two areas (`shortcuts-table-layout.swift:515`, `:523`) | One row naming both contexts, or distinct titles per context | A new user reads it as a duplication bug (the fresh-eyes reviewer did, independently). Structure and copy are tested and documented, so the owner decides. |
| 4 | "Mic access needed" shows on rows whose shortcut is off (`shortcuts-view.swift:471`) | One summary line for the missing grant, or the word only on on-rows | Three amber warnings dominate the first screen, two of them on rows that are off. Deliberate today (`shortcuts-table-layout.swift:651`); product call, not a defect. |

No copy was rewritten, so there is no Rewritten list.

## Not checked

- Build and run: not done. The dispatch forbade `swift` and `xcodebuild`; no compile check of any kind ran. No source was edited, so there is nothing new to compile, but the page as it stands was not built by me.
- Fresh rendering: not done. All visual claims rest on the six saved screenshots in `design-system/pages/shortcuts/screenshots/`, which may predate the current code. Before/after comparison is not applicable (no change); the lead redraws pictures.
- Compact rendering below the 560-point breakpoint and zoomed rendering: read in code (`ShortcutsTableWidthDecisions`, `shortcuts-table-layout.swift`) but not seen in any saved picture.
- Screenshot reference tests and the repo's check scripts (`check_design_source.py`, `component-pages.py`): not run.
- Whether the fallback menu help line "Use the key for this action." (`shortcuts-table-layout.swift:442`) ever appears on a real row: needs a running app with the full menu bar; no saved picture shows it.
- Keyboard, VoiceOver and Reduce Motion behaviour in the live app: verified by code reading only, not by use.
- The fresh-eyes reviewer saw saved pictures only, at whatever resolution the files hold; its small-detail claims about the downscaled full-page shot are unverified.

## Summary for the lead

No file under `repo/app/` was modified; the repo is byte-identical to the start of the run (the temporary `.unslop-anything/` wiring record was created, checked at exit 0, and removed). The deliverable is this report. The page called healthy: zero detector findings, every state designed, full keyboard and VoiceOver paths, honest counts, and every apparent weakness traced to a documented, tested decision of the app. Four offers above need an owner decision, each with the docs and tests it would touch.
