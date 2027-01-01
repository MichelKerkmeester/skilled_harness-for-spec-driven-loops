# About page design improvement — report

Scope: the About page in Settings, main file `repo/app/native/sources/native-app/about-view.swift`.
Mode: `sk-design-improver` run per `guidance/improve.md :auto`, with the dispatched go-ahead to edit
(gate pre-resolved). Only `about-view.swift` was edited; `guidance/` and `app/design-system/` were
not touched. The wiring record is at `wiring.json` beside this report (kept out of the repo on purpose).

## What I looked at

- The saved pictures `app/design-system/pages/about/screenshots/23-about.png`,
  `23-about-full.png` and `23f-settings-window-about-update.png` (idle and update-available states).
- The app's own rules: `app/AGENTS.md`, `app/DESIGN.md`, `app/design-system/DESIGN.md`,
  `sk-code--skilled-transcriber/references/swiftui/design-system.md`,
  `settings-and-finite.md`, `components.md`, and `scripts/checks/check_design_source.py`.
- The detector: `node scripts/scan.cjs about-view.swift --platform mobile`.
- Every Swift test that asserts on the source text of `about-view.swift` (branding, bot-safety,
  settings-review, settings-section-list, about-tagline, about-acknowledgements,
  app-release-version, update-failure-guidance suites), because those pins bound what may change.

Accepted exceptions relied on: no `.unslop-anything/config.json` exists in this project, so the
exceptions come from the app's own written rules, which I treated as accepted and did not re-flag:
the flat form column with capitals group headings (`settings-and-finite.md`), hairline rows, the
middle-dot metadata strings (pinned exactly by tests, e.g. `"Installed on this Mac · 0.2.0"`), and
the trailing arrow on external buttons (the shared `TranscriberButtonLabel` pattern used app-wide).

The one element that should lead the page is the app identity with its version. Before this pass
nothing led: the page had no app icon anywhere and the version block was typed at row-label size.

## Findings

Severity per `references/report-format.md`. All line numbers refer to the file after the edits.

1. **Friction — no app identity on the page; the version block was led by a status glyph.**
   The old `versionCard` opened with `TranscriberStoredIcon(symbol: block.systemImage, ...)` in a
   `glyphDisplay` frame; the app icon appeared nowhere on a page whose job is to say which app this
   is. Every other brand surface carries the icon (onboarding window, the permission guide's app row
   at `accessibility-permission-guide-controller.swift:708`). Fixed (change 1).
2. **Friction — the version title was typed at row-label size.** `versionTitle` used
   `TranscriberTheme.headline()` (13 semibold), the same role as every row label below it, so the
   page's leader read as a peer of "App data". Fixed (change 2).
3. **Friction — the installed version was drawn in the skippable ink.** `installedText` used
   `TranscriberTheme.textTertiary`, which the design system reserves for "what a person may skip"
   (`design-system.md` §4), though the version is read text people quote in bug reports. Fixed
   (change 3). Found by the fresh-eyes reviewer; the state-dependent title strings themselves
   ("Version 0.2.0" vs "Skilled Transcriber is up to date") are pinned exactly by
   `AboutVersionLogic` tests and were left alone.
4. **Friction — detector lead, verified: eager list.** The scan flagged `unvirtualized-list` on the
   main `ScrollView`. In context: the column is short until Acknowledgements is expanded, then about
   47 entries over four groups render up front, past a screen or two. Fixed (change 4); the scan is
   clean after.
5. **Polish — the App data row hid where the data lives.** The row offered only an "Open data
   folder" button; the path existed in code (`appDataPath`) but was never shown. On a local-first
   privacy app the page should say where the data is. Fixed (change 5). Judgment call, flagged for
   the owner: the row now prints the absolute path including the home folder, which will also appear
   in re-drawn pictures.
6. **Friction — zoom lost the scroll place.** The column had no `.keepsPlaceThroughZoom()`, though
   the design system applies it to the row stack inside a vertical scroll view
   (`design-system.md` §3; used by the Dictionary and Meetings lists). Fixed (change 6). Found by
   the fresh-eyes reviewer.
7. **Friction, VoiceOver — the issue-prompts switch read its row label twice.** The row label text
   and the `Toggle` both carried `accessibilityLabel(AboutCopy.Page.issuePromptsRow)`, so
   "Automatic issue reporting prompts" was read twice in a row. Fixed (change 7). Found by the
   fresh-eyes reviewer.
8. **Friction, VoiceOver — the Acknowledgements button hid its own count.** Its
   `.accessibilityLabel(AboutCopy.Page.acknowledgements)` overrode the row content, so the visible
   "49 libraries and models" was never voiced. Fixed (change 8). Found by the fresh-eyes reviewer.

Offers not applied (need the owner, listed under Ask first below): the "Coffee" button copy, the
trailing arrows, the "Spread the word" group, the `"0.2.0"` fallback version, and the reason-line
cut versus its comment.

## What changed

All edits in `repo/app/native/sources/native-app/about-view.swift`.

| # | Before | After | Why (what a person sees) | Lines |
|---|--------|-------|--------------------------|-------|
| 1 | Version block opened with a status glyph; no app icon on the page | The app icon (`NSApplication.shared.applicationIconImage`, system-owned art, the same drawing pattern as the permission guide) leads the block at a named 44 pt side, zoom-scaled once, hidden from VoiceOver because the page title already names the app; a host with no icon draws none | The page now says which app this is at a glance instead of reading as any product's settings pane | 24, 199-201, 242-252 |
| 2 | Status glyph led the whole block at `glyphLarge` in a `glyphDisplay` frame; title at `headline()` 13 semibold | Glyph moved inline beside the title at `glyphSmall` with its exact tone colors kept; title stepped up to `title3()` 16 (ratio 1.23 over the 13 pt row labels) | The update state reads with the words it belongs to, and the version stands one clear step above the rows below | 256-267 |
| 3 | Installed line in `textTertiary` | Installed line in `textRow` | The version number stays readable in every updater state instead of fading into skippable gray | 269-274 |
| 4 | Plain `VStack` inside the `ScrollView` | `LazyVStack` | Expanded acknowledgements no longer render ~47 entries up front | 50-53 |
| 5 | App data row: label and button only | Row description shows `appDataPath` | You can read where your data lives without opening Finder | 109 |
| 6 | No zoom-place keeper on the column | `.keepsPlaceThroughZoom()` on the column | A zoom mid-page leaves you at the same row instead of disoriented mid-list | 181 |
| 7 | Switch `accessibilityLabel` repeated the row label | Switch label is its own copy-table name, `AboutCopy.Page.autoReporting` | VoiceOver reads the row name once, then the switch as "Auto reporting", instead of the same sentence twice | 103 |
| 8 | Acknowledgements button label was just "Acknowledgements" | Label is "Acknowledgements, \(count) libraries and models" from one shared `acknowledgementsCountLine` also used by the visible text | VoiceOver hears the count the screen shows; the expanded/collapsed value is unchanged | 35-38, 142, 153 |

The `ViewThatFits` behavior of the version block (title and installed line side by side when room,
stacked when narrow, reason below, one-line jump between update states) is preserved exactly; only
the glyph moved inside the title line. Every link, field, handler, test id and help text is
unchanged; the wiring check confirms it.

## Verification run

- Detector `scan.cjs --platform mobile` on `about-view.swift`: 1 finding before (`unvirtualized-list`),
  0 findings after.
- Wiring `record.js` before the first edit (1 link, 4 handlers recorded) and `--check` after the last:
  "Wiring kept: 1/1 links, 4/4 handlers", exit 0.
- `python3 -I scripts/checks/check_design_source.py app`: `issues 0` before and after (no raw values,
  no double-scaled lengths introduced; `rem(Self.appIconSide)` scales the plain named constant once).
- `convention_check.py --verbose`: 0 violations in `about-view.swift`.
- Test-pin script: all 26 source strings the Swift suites require in `about-view.swift` are present
  and all 22 forbidden strings absent (branding, bot-safety, settings-review, settings-section-list,
  about-tagline, about-acknowledgements, app-release-version, update-failure-guidance). No test pins
  the strings I changed (grepped: no test references `issuePromptsRow`, `autoReporting`,
  `accessibilityLabel(AboutCopy…)` or the count line).
- `git status`: only `app/native/sources/native-app/about-view.swift` modified.

## Fresh eyes

One read-only reviewer subagent ran after the first pass, with only the result, the product line and
the criteria (no edit history). It returned eight findings. I checked each against the code, the sign
list and the test pins:

- Fixed because they held up: the skippable ink on the installed version (finding 3 above), the
  missing zoom-place keeper (6), the duplicated switch label (7), the hidden count (8).
- Not acted on, with reasons: the `"0.2.0"` fallback version (the skill rule for numbers I cannot
  classify as real or sample data is to leave them and ask — see Ask first); the reason-line cut
  versus its comment (the cut carries a tooltip with the full text, so the escape hatch survives
  hover; the comment overpromises — owner should pick which wins); the "Coffee" copy and trailing
  arrows (copy and an app-wide shared pattern); the "Spread the word" group (a product decision); the
  middle-dot metadata (exact strings pinned by tests); and its overall verdict that the page still
  reads as a settings pane (the flat form is mandated by the app's own rules; the icon addition is
  the part within my mandate).

## Rewritten copy

No visible copy changed. Two VoiceOver strings changed:

- Switch label, `about-view.swift:103`: "Automatic issue reporting prompts" → "Auto reporting"
  (the row label above it still reads the full name).
- Acknowledgements button label, `about-view.swift:153`: "Acknowledgements" →
  "Acknowledgements, 49 libraries and models" (live count).

## Ask first (offers for the owner)

1. **"Coffee" button** (`about-copy.swift`, `AboutCopy.Page.coffee`): a first-time user clicks a
   word, not an action (vague-button sign). Offer: "Buy me a coffee". Copy is the owner's voice, so
   I left it.
2. **Trailing arrow on every external button** (Coffee, Source code, Open updater): the
   template-punctuation sign, but it is the shared `TranscriberButtonLabel` pattern app-wide;
   changing it alters the visual identity beyond this page.
3. **"Spread the word" group** (Post on X / LinkedIn after a word milestone): marketing inside
   Settings, off-brand for a private app, and the page silently gains a group mid-life. Also its row
   label `"Share \(appName)"` is an inline string bypassing the `AboutCopy` table. Product decision.
4. **Fallback version `"0.2.0"`** (`about-view.swift:27-29`): outside a real bundle the page prints a
   real-looking invented version on the one screen whose job is build truth; `AppIdentity` uses
   `"0.0.0"` for the same case. I could not tell whether 0.2.0 is deliberate fixture data for the
   drawn pictures, so per the skill rule I left it and ask here.
5. **Reason line cut at two lines** (`about-view.swift:212-216`) while its comment says "never
   cut": at narrow widths or large zoom the failed-check escape hatch can be visually truncated (a
   tooltip carries the full text). Owner should make comment and code agree.

## Not checked

- **Compilation.** No `swift` or `xcodebuild` was allowed in this run; the lead builds. My Swift
  uses only functions, tokens and components I read in the source (the app-icon drawing copies the
  pattern at `accessibility-permission-guide-controller.swift:708`; `NSApplication` resolves like the
  `NSWorkspace` already used in this file), but none of it has been compiled.
- **The Swift test suite was not run** (no swift command allowed). I verified by script the source
  strings the suites assert instead; behavior tests (version logic, layout edges, render tests) are
  unrun.
- **Pictures.** I did not redraw anything and did not touch `app/design-system/`. The saved pictures
  show the old version block, and `screenshot-reference-render-tests.swift` compares the
  `23-about*` references, so those pictures need re-drawing by the lead; no before/after visual
  comparison was possible here.
- **The page probe** (`dom-probe.js`) needs a browser; not run, so its measures are not checked.
- **How the page looks** at narrow widths, large zoom steps, increased contrast and Reduce Motion,
  and how VoiceOver actually reads it: reasoned from code only, not seen or heard.
- **Scroll performance** of the lazy column on a real device: not profiled.

## For the lead

- Build and run the test suite; the render tests for `23-about*` will fail until the pictures are
  re-drawn, which is expected.
- Re-draw `app/design-system/pages/about/screenshots/23-about*.png` and update that folder's README
  (the version block now leads with the app icon; the App data row shows its path) in the same
  commit as this change, per `app/AGENTS.md`.
- Decide the five Ask-first items above; none is applied.
