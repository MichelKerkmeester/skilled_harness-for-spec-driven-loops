# About page design improve report

Scope: the About page in Settings, main file `repo/app/native/sources/native-app/about-view.swift`.
Mode: sk-design-improver, run per `guidance/improve.md`. Case called: **light**. The page already
follows the shared Settings form style that the app's tests pin ("About is built from the Settings
groups, rows and column"), so the work was a few fixes inside that style, not a redesign. No other
page of the app was touched.

Pictures: the saved pictures in `repo/app/design-system/pages/about/screenshots/` (23-about.png,
23f-settings-window-about-update.png) show the before state and were read before the first edit.
The one element that should lead the page is the version block; before this run it drew at the same
weight as the rows under it.

Accepted exceptions: the project has no `.unslop-anything/config.json`, so there was no exceptions
file to read. The app's own rules in `repo/app/design-system/DESIGN.md` and the source-pinning tests
served as the accepted patterns (see "Considered and not changed").

## Findings

### F1 (Friction) The version block, the page's main content, drew at row-label weight

`about-view.swift`, `versionTitle` drew the version title with `TranscriberTheme.headline()`
(13 pt semibold), the exact font `SettingsRow` uses for every row label below it
(`design-system/organisms/setting-row.swift`, `labelColumn`). On the saved picture the version row
reads as just another row; the 20 pt pane title did all the leading. An About page exists to answer
"what version do I have, is my app up to date", and that answer did not lead its own section.

Fixed: the title now takes `TranscriberTheme.title3()` (16 pt medium), one step above the row
labels and one below the pane title, at the medium weight the type scale keeps for headings
("Headings stay at medium weight and let size do the work", DESIGN.md). The 13 to 16 step is a
1.23 ratio, above the 1.125 to 1.2 the workflow calls enough in a dense app screen.

### F2 (Friction) Two running update states drew the success green

`about-view.swift`, `versionCard` mapped every block with `updateAvailable == false` and
`showsWarningTone == false` to `TranscriberTheme.successText`. That catch-all covered the
`.checking` state ("Checking for updates", rotating-arrows glyph) and the `.busy` state
("Updater is busy", clock glyph) in `AboutVersionLogic.block`
(`about-acknowledgements.swift`). Green is the hue the app's colour ledger reserves for done,
connected and installed; work still running takes amber `transcribing` (DESIGN.md colour ledger and
pick-a-token table). A check still running read as done.

Fixed: `AboutVersionBlock` gained a `showsRunningTone` flag, set true in the `.checking` and
`.busy` cases, and the view maps the mark's tone through a new `versionTone(_:)` helper: blue
`info` for an available update, amber `warningText` for a warning, amber `transcribing` for work
still running, green `successText` only for the installed and up-to-date states. The `.installing`
state keeps blue (the ledger's "an available update"); noted below as considered.

### F3 (Polish) The expanded credits repeated their own name as a heading

`about-view.swift`, the expanded acknowledgements drew `SettingsGroup(title: AboutCopy.Page.acknowledgements)`
directly under the disclosure row also labeled "Acknowledgements", so a caps gray "ACKNOWLEDGEMENTS"
heading repeated the row label above content whose four sections name themselves. Found by the
fresh-eyes reviewer; confirmed in the code. `SettingsGroup` documents `showsHeading` as "False where
the content names itself".

Fixed: the group now passes `showsHeading: false`. The row above still names the group and keeps its
Expanded/Collapsed accessibility value; the section headings inside keep their header traits.

## Planned edits, as agreed direction

The dispatch pre-agreed the direction for this page; no other page changes.

| Before | After | Why |
| --- | --- | --- |
| Version title 13 pt semibold, same as every row label | Version title 16 pt medium, one step above the rows | The version answer leads its section instead of hiding among the rows |
| Checking and busy states drew a green mark | They draw an amber mark | Green means done or installed in this app; a running check must not read as done |
| Expanded credits showed a caps "ACKNOWLEDGEMENTS" heading under the row of the same name | No heading; the row and the section headings name the content | The duplicated word added noise |

## What changed, with file and line

1. `repo/app/native/sources/native-app/about-view.swift:241` — `versionTitle` font
   `TranscriberTheme.headline()` to `TranscriberTheme.title3()`.
2. `repo/app/native/sources/native-app/about-view.swift:196` — the state mark's `foregroundStyle`
   now calls `versionTone(block)` instead of the inline ternary.
3. `repo/app/native/sources/native-app/about-view.swift:255-260` — new `versionTone(_:)` helper
   (blue for an available update, amber for a warning, amber for work running, green only for
   installed and up to date).
4. `repo/app/native/sources/native-app/about-view.swift:152` — expanded acknowledgements group
   passes `showsHeading: false`.
5. `repo/app/native/sources/native-app/about-acknowledgements.swift:885` — `AboutVersionBlock`
   gained `var showsRunningTone = false` with its doc comment.
6. `repo/app/native/sources/native-app/about-acknowledgements.swift:914` and `:918` — the
   `.checking` and `.busy` cases of `AboutVersionLogic.block` set `showsRunningTone: true`.

No copy changed, so there is no Rewritten list. Every string, link, field, handler, test id and
accessibility label meaning is unchanged; the wiring record confirms it (below).

## Detector scan

Run through `guidance/sk-design-improver/scripts/scan.cjs --platform mobile`.

- `unvirtualized-list` on the page `ScrollView` (about-view.swift:44). Lead checked in context and
  dismissed: every Settings pane and most screens of this app build on `ScrollView` + `VStack`, and
  the page's content is bounded (the expanded credits list about 49 rows). Changing only this page
  would break the house pattern.
- `sparkle-icon` at about-acknowledgements.swift:481 and :485 (only present when that file is
  scanned). False positive: the detector matched the literal framework name "Sparkle" and the
  package identity "sparkle" in the acknowledgements catalog. These are data strings crediting the
  Sparkle update framework; no icon is drawn from them. Pre-existing, not from this run's edits.

## Wiring record

`record.js` ran before the first edit (1 link, 4 handlers saved to /tmp/wiring-about.json, outside
the repo and not committed). `record.js --check` after the last edit: exit 0, all kept
(1/1 links, 4/4 handlers, 2/2 files).

## Fresh eyes

One read-only reviewer ran after the fixes, briefed per `references/fresh-eyes.md` (result, product,
criteria; nothing about the edits; no screenshots possible, so it judged from source). Its points
and their dispositions:

1. "Passes as a generic settings page by construction." Not acted on. That is the house style the
   app's tests pin ("Fails when About draws a private card again and the page shifts beside
   General"); a real brand choice wins over the sign list.
2. "Two icon families on one screen (SF Symbols vs Phosphor)." Misreading; not acted on. All six
   version-block symbol strings translate to the app's Phosphor set through
   `TranscriberGlyphTranslation` (glyph-translation.swift:37-179); `TranscriberStoredIcon` only
   falls back to SF Symbols for names with no counterpart, and these six all have one.
3. "Three heading levels stack; the version title competes with the pane title." Considered and not
   acted on. The ladder is 20 pt pane title, 16 pt version title, 13 pt row labels and group
   headings, which is the type scale working as designed; the alternative was the F1 finding.
   Flagged here so the lead can judge it on the drawn picture.
4. "Installed line off the type ladder (callout vs caption)." Misreading; not acted on.
   `callout()` and `caption()` are both 13 pt regular (theme.swift:45,48); only the colour role
   differs, and `textTertiary` is the ledger's role for quiet metadata.
5. "Middle-dot copy reads template-filled." Not acted on. The strings are pinned by tests
   (`AboutView.versionLine` expectations) and are the app's established copy.
6. "Hardcoded fallback version 0.2.0." Pre-existing, out of scope; it mirrors the fallbacks
   `AppIdentity` uses outside a real app bundle. Noted for the owner.
7. "Green checkmark on the .idle state has verified nothing." Not acted on. Green on idle is the
   ledger's "installed" meaning ("Installed on this Mac"), and `AboutVersionLogic` documents that
   only the installed state keeps green.
8. "Running tone reuses the dictation amber, one hue two meanings." Not acted on. The ledger's
   amber row deliberately covers transcribing, processing and warnings, and its pick table maps
   "work still running" to `transcribing`.
9. "Updater button trails arrowRight while external links use arrowUpRight; duplicated
   Acknowledgements heading." First half not acted on: arrowUpRight marks a URL opened in the
   browser, arrowRight an in-app action (the updater), a deliberate internal/external distinction.
   Second half held up and became fix F3 above.
10. Device-only questions (ViewThatFits jumping, optical glyph match, contrast). Listed under Not
    checked.

## Considered and not changed

- App icon at the leading edge of the version block. The house style is word-first (no icon tiles,
  one shared text edge per the page grid), the status glyph carries state meaning the ledger wants
  kept, and whether the picture render host sets `NSApplication.shared.applicationIconImage` (set at
  launch in app-delegate.swift) could not be verified here. Left as is.
- Enlarging the state glyph from `glyphLarge` (20) to `glyphDisplay` (32). At 24 pt and up the house
  glyph rule switches to display weight, and the `.fill` symbol variants map to filled Phosphor
  weights; overriding the weight would change shape meaning, and the result could not be verified
  visually here. Left as is.
- `.installing` state from blue to amber. Left blue: the ledger gives blue "an available update"
  and installing is that update in flight. Noted for the owner.
- Moving the "Source code" button out of the "Support development" row. An information-architecture
  and copy change; the settings search index tests resolve the About copy strings, and tests could
  not be run here. Noted for the owner.
- The tracked-caps group headings (SUPPORT, LOCAL DATA AND LICENSES). They are the shared
  `SettingsSectionHeading` form style every Settings pane wears; changing them would change other
  pages, which is out of scope.

## Not checked

- Compilation. No swift or xcodebuild was allowed in this run. Compile correctness rests on code
  reading only: every function, token and component used was seen in the repo source, the
  `AboutVersionBlock` memberwise initializer argument order was respected (the new property is
  declared last and passed after `systemImage`, skipping defaulted parameters), and brace balance
  was checked by script. The lead's build is the real check.
- The test suite. Not run (the lead runs verification). Instead, every source string the tests pin
  in about-view.swift, about-acknowledgements.swift and about-copy.swift (from about-tagline-tests,
  settings-review-tests, settings-section-list-tests, about-acknowledgements-tests, branding-tests,
  app-release-version-tests, update-failure-guidance-tests and bot-safety-tests) was re-checked
  against the edited files by script: all present where required, none of the banned strings
  present, and no new sensitive API call was added to the bot-safety inventory.
- Before and after pictures. Not drawn (the lead draws them); the saved pictures show the before
  state only, so the visual result of the three fixes is unverified here. In particular the F1 type
  step and the reviewer's point 3 about the heading ladder need a drawn picture to settle.
- The page probe `dom-probe.js` (needs a browser): not run; contrast, clipped text and target sizes
  unmeasured.
- Device and runtime behaviour: keyboard focus rings, VoiceOver reading order, window zoom steps,
  Increase Contrast, Reduce Motion, hover states and the ViewThatFits line-jump between update
  states were not exercised.
