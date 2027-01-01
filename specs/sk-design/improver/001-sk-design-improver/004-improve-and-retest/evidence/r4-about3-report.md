# Design improve report: About page (Settings)

- Screen: About pane of Settings, `app/native/sources/native-app/about-view.swift`
- Mode: sk-design-improver, run as `/design:improve ... :auto`
- Case call: **light**. The screen is built on the app's token system; the detector signs that fire are app-wide accepted patterns, not local defects. Two local weaknesses were found and fixed.
- Gate note: the skill's `:auto` rule ends a light case with offers and no edits. The dispatch instruction for this run pre-resolved the confirmation gate and required changed files on disk, so the three minimal local edits below were applied without a confirmation stop. Each is small and reversible; the lead can revert any row.

## Context read

- `app/AGENTS.md`, `app/DESIGN.md` -> `app/design-system/DESIGN.md` (token tiers, type scale, colour ledger, page grid)
- `sk-code--skilled-transcriber/references/swiftui/settings-and-finite.md` (Settings form rules)
- `guidance/sk-design-improver/references/mobile-swift.md` (macOS section), `generic-design-signs.md`, `improve-workflow.md`, `report-format.md`
- Saved pictures: `app/design-system/pages/about/screenshots/23-about.png` and `23-about-full.png` (both show the collapsed state; they look identical)
- No `.unslop-anything/config.json` exists in this project, so no recorded accepted exceptions. The accepted patterns below come from the app's own rules instead.

## Leader named from the picture

The version and update status block should lead an About page: the first question a person brings is "am I up to date, and what version is installed". In the saved picture the pane title leads and the version block reads as just another settings row.

## Scan

`node scripts/scan.cjs app/native/sources/native-app/about-view.swift --platform mobile` returned one hit:

- `unvirtualized-list`, line 44 (`ScrollView`). Verified in context and **not a finding**: the page is a fixed settings form; the only growing part is the expanded acknowledgements list, bounded at the count of `AboutAcknowledgements` entries (49 in the saved picture). Scroll performance was not profiled (see Not checked).

Signs checked and accepted as app-wide patterns (not re-flagged as findings):

- Caps gray group headings: `SettingsSectionHeading` draws capitals by design, mandated for every settings page by `settings-and-finite.md` ("A group draws as a flat form on the settings pages").
- Trailing `arrowUpRight` on external-link buttons: 16 usages across the app, an app-wide convention.
- Middle-dot metadata ("Apache License 2.0 · Based on work by Pranav Hari, MIT"): used throughout app copy.

## Findings

1. **Friction (leader).** The version block drew at row size. `versionTitle` used `TranscriberTheme.headline()` (13 semibold), the same size and weight as every `SettingsRow` label, and the block kept 12 point vertical padding, the row rhythm. The page's first task read as one more row. (Before: `about-view.swift`, `versionTitle` and `versionCard` padding.)
2. **Polish.** The expanded acknowledgements repeated their own name. `SettingsGroup(title: AboutCopy.Page.acknowledgements)` drew a caps "ACKNOWLEDGEMENTS" heading directly under the "Acknowledgements" disclosure row, while the sections inside the group draw their own headings with header traits. (Before: `about-view.swift:150`.)

Observed but not changed, with reasons:

- The "Source code" button sits under the "Support development" row label, which names only the Coffee button's job. Not changed: splitting the row alters the pinned form structure and the button label already names its destination. Owner decision if wanted.
- The "Coffee" button label is terse. Not changed: copy changes are the owner's call and no copy was in scope here.

## Changes

All in `app/native/sources/native-app/about-view.swift`. Line numbers are the file after the edits.

| Before | After | Why | File and line |
| --- | --- | --- | --- |
| Version title at `headline()` (13 semibold), same as row labels | Version title at `title3()` (16 medium) | The version and update state becomes the largest text on the page after the pane title, so the first question leads. Step ratio 1.23, inside the dense-screen range. Headings stay medium weight per the type scale. | `about-view.swift:240` (`versionTitle`) |
| Version block padding 12 vertical | Version block padding 16 vertical (`spacing16`) | The block reads as a header block above the groups, not as a 46 point row. | `about-view.swift:235` (`versionCard`) |
| Expanded acknowledgements drew a caps group heading under the disclosure row | `SettingsGroup(..., showsHeading: false)` | Removes the heading that repeated the row's label; the sections inside keep their own headings and VoiceOver header traits. `showsHeading` exists for "content that names itself". | `about-view.swift:152` |

No copy changed, so there is no Rewritten list. No shared token or shared component was touched; the caps headings, form column, insets and row heights stay exactly as the app's rules pin them.

## Verification run

- Detector re-run on the changed file: same single `unvirtualized-list` lead, no new hits.
- Wiring recorded before the first edit (`record.js`, 6 items, saved outside the repo at `wiring-about.json`, not committed). `record.js --check` after the last edit: exit 0, "Wiring kept: 1/1 links, 0/0 fields, 4/4 handlers, 0/0 test ids, 1/1 files".
- Source strings pinned by the test suite confirmed present by grep after the edits: `SettingsGroup(title: AboutCopy.Page.supportTitle)`, `SettingsRow(label: AboutCopy.Page.appData,`, `SettingsPageMetrics.formWidth`, `.environment(\.settingsGroupStyle, .form)`, `AboutAcknowledgements.aboutPageSections()`, `AboutNoticesView(focus: focus)`, `noticesFocus = .top/.thirdParty/.modelTerms`, `AboutCopy.Page.appLicensesDetail`, `AboutCopy.Notices.thirdPartyNotices`, `onOpenUpdater`, `block.message`, `menuBarUpdateGuidance`, `block.showsUpdateFallback`. Forbidden strings confirmed absent: `transcriberPage()`, `Divider().background`, `controller.checkForUpdates()`.
- The settings search-walk regexes from `settings-section-list-tests.swift` were re-run with node against the edited file: captures unchanged (4 group titles, 6 row labels, 3 link rows, 5 action buttons, same words as before).
- Every handler, link, toggle binding, help text and accessibility label is untouched; only font, padding and one heading flag changed.

## Not checked

- No build and no tests run: `swift` and `xcodebuild` were forbidden in this run. The lead builds. The edits use only tokens and initializers seen in existing source (`TranscriberTheme.title3()`, `spacing16`, `SettingsGroup`'s `showsHeading` parameter as used in `settings-window-tests.swift`).
- No before/after pictures: drawing them was forbidden. The visible effect of the type and padding change is reasoned from the type scale, not seen.
- The expanded acknowledgements state has no saved picture, so finding 2 is verified from code, not from a picture.
- Scroll performance not profiled (the `unvirtualized-list` lead).
- The page probe (`dom-probe.js`) not run: no browser allowed.
- Dark mode, increased contrast, Reduce Motion and VoiceOver behaviour not re-verified on a running app.
- Fresh-eyes reviewer not started: the dispatch states the lead runs the verification.

## Owed by the lead (outside this run's write scope)

- `app/AGENTS.md` requires the design-system folder to be updated in the same commit as a page change. This run was forbidden to touch it. Owed: re-draw `design-system/pages/about/screenshots/23-about.png` and `23-about-full.png` (and ideally an expanded-acknowledgements picture), and re-check `pages/about/README.md`. The states table there is unchanged; the "Version card" layout row still describes the block.
- Run the app's checks and test suite, including `settings-section-list-tests.swift` and `about-acknowledgements-tests.swift`, which read this file's source.
