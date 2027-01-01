# About Page Design Improver Report

Run: sk-design-improver (`:auto` dispatch, gate pre-resolved) on the Settings > About pane of Skilled Transcriber, a private meeting transcription and dictation app for the Mac.
Main file: `repo/app/native/sources/native-app/about-view.swift`. Copy file read but not changed: `about-copy.swift`.

## 1. Scope and case call

- Screen: the About pane of the Settings window. Tasks people come to do: read the installed version and update state, open support links, find the data folder, read licenses, expand acknowledgements.
- Pictures looked at before any edit: `design-system/pages/about/screenshots/23-about.png`, `23-about-full.png`, `design-system/pages/settings/screenshots/23f-settings-window-about-update.png` (update-available state), and `26-settings-general.png` (sibling pane, for header comparison).
- The one element that should lead the page content is the version block. Today the pane title leads and the version read as one more settings row. That was the first finding.
- Case call: **light**. The pane already follows the shared Settings form system (`SettingsPaneTitle`, `SettingsGroup` in `.form`, `SettingsRow`, `SettingsDivider`, theme tokens, the 784 point column). The edits below keep that system; they fix the remaining signs inside it.

## 2. Detector

`node scripts/scan.cjs native/sources/native-app/about-view.swift --platform mobile` (run from `repo/app`):

- One hit, `unvirtualized-list` on the `ScrollView` (line 48 before edits, line 52 after). Checked in context and **dismissed as a lead, not a finding**: this is a fixed, bounded settings form that uses the same plain `ScrollView` as every sibling pane (`SettingsView`), and its largest content is the expanded acknowledgements list (about 49 static rows). It is not a list that grows past a screen or two. Scroll performance on a real device was not profiled (see Not checked).
- Re-run after the edits: same single hit, nothing new.

Accepted signs not re-flagged: the caps-gray group headings (`tracked-caps-label`) are the documented Settings form look. `SettingsSectionHeading` states in its own doc comment that it draws capitals gray on purpose, and `sk-code--skilled-transcriber/references/swiftui/settings-and-finite.md` records it as the form style. Changing it would alter every Settings pane, so it stays. No `.unslop-anything/config.json` exists in this project; exceptions were worked out from the code and docs instead.

## 3. Wiring

- Before the first edit: `node scripts/record.js native/sources/native-app/about-view.swift` saved 1 link, 0 fields, 4 handlers, 0 test ids to `repo/app/.unslop-anything/wiring.json`.
- After the last edit: `node scripts/record.js --check` printed `Wiring kept: 1/1 links, 0/0 fields, 4/4 handlers, 0/0 test ids, 0/0 ids, 0/0 routes, 1/1 files`, exit code 0. No control was dropped or renamed.

## 4. What changed

All edits are in `repo/app/native/sources/native-app/about-view.swift`. Planned-edit table (Before / After / Why, in what a person sees):

| # | Before | After | Why |
|---|--------|-------|-----|
| 1 | Bare pane title and tagline; no product mark anywhere on the pane | The running app's icon leads the title and tagline | The pane read as a generic settings list; an About page is where the product mark belongs |
| 2 | Version title at 13 semibold, the same size as every row label | Version title at 16 medium (`title3`) | The version and update state is the page's primary fact; it now reads one step under the 20 point pane title and above the row labels (ratio 1.23, visible) |
| 3 | Expanded Acknowledgements redrew a caps "ACKNOWLEDGEMENTS" heading under the disclosure row that already names it | The expanded group draws no heading of its own (`showsHeading: false`) | The heading repeated the row directly above it; the content's own group headings carry the structure |
| 4 | "App data" row offered only an "Open data folder" button | The row also shows the data path as its description | For a product whose pitch is that everything stays on the Mac, the About page now shows where the data lives instead of making you open Finder to infer it |
| 5 | VoiceOver heard only "Acknowledgements, collapsed"; the visible "49 libraries and models" was never spoken | The row's accessibility label includes the count line | The label overrode the row content and hid visible information from VoiceOver |
| 6 | The issue-prompts toggle's explanation existed only as a hover tip | The same words are also the toggle's accessibility hint | A VoiceOver user toggling the setting never heard what it does |
| 7 | Comment claimed the updater reason "is never cut" | Comment now says it wraps to two lines and tail-cuts past that, full text in the tooltip | The comment contradicted the code (`transcriberCut(reason, lines: 2)` does tail-cut, per `pointer-and-cut.swift:340`) |

File and line of each edit (final file, 398 lines):

1. App icon header: metric `appIconSide` at line 33; header `HStack` with `NSApplication.shared.applicationIconImage` at lines 57-73. The icon is decorative (`accessibilityHidden`), 44 points through `rem`, and a host without an icon keeps the title alone (`if let`). APIs used were verified in source first: `Image(nsImage:)` with `resizable`/`scaledToFit` in `design-system/organisms/setting-row.swift`, `NSApplication.shared.applicationIconImage` in `app-delegate.swift:50` (the app installs its icon there at launch), the named-local-metric convention in `design-system/DESIGN.md`.
2. Version title: `versionTitle` at lines 267-271, `TranscriberTheme.headline()` to `TranscriberTheme.title3()` (confirmed at `design-system/tokens/theme.swift:726`). The `ViewThatFits` in `versionCard` absorbs the wider title.
3. Acknowledgements group: line 178, `SettingsGroup(title: AboutCopy.Page.acknowledgements, showsHeading: false)`. `showsHeading` is documented in `setting-row.swift` as "False where the content names itself". VoiceOver still hears the name from the disclosure button; one redundant header stop fewer.
4. App data path: line 127, `description: appDataPath` on the existing `SettingsRow` (the `description` parameter and its wrapping `SettingsNote` rendering are the shared row's own API).
5. Acknowledgements count: `acknowledgementsCountLine` at lines 26-29, used by the row text (line 160) and the accessibility label (line 171).
6. Toggle hint: line 119, `.accessibilityHint(AboutCopy.Page.issuePromptsHelp)`, following the existing pairing of `.transcriberHelp` with `.accessibilityHint` in `stats-header-view.swift:99-101`.
7. Comment fix: lines 226-229.

## 5. Fresh eyes

One fresh-eyes reviewer (read-only sub-agent) judged the after-state code against the brief in `references/fresh-eyes.md`; no screenshots were available to it. It returned 12 points. Each was checked against the code and the sign list before acting:

Acted on (edits 4, 5, 6, 7 above): the hidden data path, the unspoken acknowledgements count, the mouse-only help text, and the comment that contradicted `transcriberCut`.

Checked and not acted on, with reasons:

- **Idle green check reads as "up to date" (its points 1 and 2).** The strongest open finding. In `.idle` the block draws `checkmark.circle` in the success ink next to "Version 0.2.0 / Installed on this Mac", the same mark as `.upToDate`. The app's own colour ledger defines green as "done, connected, installed", and the idle words say "Installed on this Mac", so mark and word agree by the project's rules; the status glyph is deliberately decorative because the words carry the state. Changing what a status mark means is visual-identity territory and touches `AboutVersionLogic` in `about-acknowledgements.swift`, whose output is `Equatable` and unit-tested (`about-acknowledgements-tests.swift:525-539`), and no tests could be run here. Recommended direction for the owner: a neutral mark or an explicit word for the not-yet-checked state. Not changed.
- **Version block sits off the page's left line (point 3).** The text stands right of the status icon while titles, headings and row labels share the 20 point line. The block is an icon-led status strip like the app's notice rows, and the pane title plus the new app icon directly above carry the product name. Aligning the text would mean outdenting the icon past the form edge. Judgment call, left as is.
- **App icon absent in hosts without one (point 4).** True and inherent to reading the runtime icon; the alternative is bundling artwork, which is an asset decision for the owner. The saved pictures were drawn in a host where no icon is set, so the lead's redrawn pictures may or may not show it.
- **Four chevron rows, two behaviors (point 6).** Three rows open the notices sheet; Acknowledgements expands inline. Inline expansion is the documented behavior (`design-system/pages/about/README.md`: "Expand Acknowledgements to see credited libraries and models"). Changing the container is an owner decision. Not changed.
- **Issue-prompts placement (point 8, second half).** The page README rules state "Automatic issue reporting prompts stay in the Support group." Documented; not changed.
- **"Coffee" button label (point 9).** Still offered, not applied, for a concrete new reason found while auditing tests: "Coffee" is a `SettingsSearchIndex` term (`settings-section-list.swift:365`, terms "Coffee Source code"), and `settings-section-list-tests.swift` asserts both directions (every page word resolves in the index; every index keyword appears as a literal on a page). The copy change must land together with an index update. Offer stands: "Buy Me a Coffee".
- **Code-level smells (point 11).** Hardcoded "0.2.0" fallback beside `AppIdentity.marketingVersion`'s "0.0.0", duplicated repository and coffee URLs beside `AppIdentity.repositoryURLString`, inline strings outside `AboutCopy`, and the milestone-gated share group. None of these change what a person sees on the page; listed for the owner, not edited (the workflow leaves out edits that change nothing visible).
- **Two product names in one window (point 12).** Sidebar wordmark "Transcriber" versus pane title "About Skilled Transcriber" is app-wide branding, outside this pane's scope.

## 6. Test-compatibility audit (read, not run)

Several test suites read `about-view.swift` as source text and assert substrings. Every asserted substring was grepped against the final file and is present: `SettingsPaneTitle(title: "About \(appName)")`, `Text(Self.tagline)` (about-tagline-tests.swift), `CFBundleShortVersionString` (app-release-version-tests.swift), `AppIdentity.displayName` and both URLs plus the banned-string list (branding-tests.swift; no "Donate", "Disable anonymous analytics", "TelemetryDeck" or the former name introduced), `AboutCopy.Page.menuBarUpdateGuidance` and the forbidden updater calls absent (update-failure-guidance-tests.swift), `.environment(\.settingsGroupStyle, .form)` and the copy-walk patterns (settings-section-list-tests.swift), `SettingsGroup(title: AboutCopy.Page.supportTitle)`, `SettingsRow(label: AboutCopy.Page.appData,` (kept as a prefix of the new line), `SettingsPageMetrics.formWidth`, `AboutAcknowledgements.aboutPageSections()`, `AboutNoticesView(focus: focus)`, `noticesFocus = .thirdParty`, `noticesFocus = .modelTerms` (about-acknowledgements-tests.swift). The search-index walk patterns (`SettingsGroup(title:`, `SettingsRow(label:`, `aboutLinkRow(`, `actionButton(`, `Text(AboutCopy...`) capture the same words as before the edits; no string literal was removed from the file. This is a reading-level audit only; the suites were not executed.

## 7. Not checked

- **Compile.** No `swift` or `xcodebuild` was allowed in this run. Compile safety was reviewed by reading only; every function, token and component used was verified to exist in the source first (listed per edit above). The lead's build is the real check.
- **Tests.** Not run. The source-text assertions were audited by grep (section 6), but no suite executed.
- **Before/after pictures.** Not drawn; drawing pictures is the lead's job. Note that `repo/app/AGENTS.md` requires a page change to update `design-system/` (README, picture, `pages.json`) in the same commit; the task rules forbade touching that folder, so it now lags and the lead owns updating it.
- **Page probe** (`scripts/dom-probe.js`): needs a browser; not run. All of its measures (contrast, zoom behavior, keyboard reach) are unchecked.
- **On-device behavior**: scroll performance, dark mode and Increase Contrast rendering of the new header, Reduce Motion, and a full VoiceOver pass over the changed header, the App data row and the acknowledgements group. The app icon is a bitmap and takes no theme role, but its contrast against the page was not measured.
- **Layout at extremes**: smallest window width and very wide window with the new header and the longer App data row were not drawn. The App data path can wrap to several lines at narrow widths; `SettingsNote` wraps by design, but the result was not seen.
- **The fresh-eyes reviewer saw code, not a rendered screen**; its visual points are inferences from code and the older saved pictures.

## 8. Rewritten copy

None. No string a person reads was changed; edit 7 changed a code comment only.
