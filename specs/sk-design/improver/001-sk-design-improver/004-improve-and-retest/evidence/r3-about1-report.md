# About page design improvement report

Scope: the About page in Settings, main file `app/native/sources/native-app/about-view.swift`.
Mode: `sk-design-improver` (`guidance/improve.md` with `:auto`), run under the dispatched
autonomous exemption: the gate that would normally ask before editing is pre-resolved, so the
planned edits were applied directly instead of being offered and left unedited.

## What I looked at

- The saved pictures `app/design-system/pages/about/screenshots/23-about.png` and
  `23-about-full.png` (the page as it stands, idle update state, acknowledgements collapsed).
- The code: `about-view.swift`, `about-copy.swift`, `about-acknowledgements.swift`
  (version logic), `design-system/organisms/setting-row.swift` (SettingsGroup, SettingsRow,
  SettingsSectionHeading, SettingsFormMetrics), `settings-view.swift` (SettingsPaneTitle),
  `app-identity.swift`, `design-system/DESIGN.md`,
  `sk-code--skilled-transcriber/references/swiftui/settings-and-finite.md`.
- The detector: `node scripts/scan.cjs --platform mobile` over the three about files, before
  and after the edits.
- The project has no `.unslop-anything/config.json`, so no accepted exceptions were on file;
  the app's own written rules (above) served as the exceptions list.

The one element that should lead this page is the app identity and its version: which app this
is, which version is installed, whether it is up to date. Before the change, nothing led: the
version block drew at the same type size as every row label under it, and the page showed no
app icon anywhere.

## Detector hits, verified in context

| Hit | Verdict |
|---|---|
| `unvirtualized-list`, about-view.swift:44 (old numbering) | Real. Fixed (edit 2). |
| `unvirtualized-list`, about-acknowledgements.swift:1106 | Not fixed, deliberately. That ScrollView is the notices sheet, whose sections are measured for the Jump to section menu (`AboutNoticesScroll`); lazy stacking would defer rendering and break the measuring. Out of the named scope. |
| `sparkle-icon` x2, about-acknowledgements.swift:481,485 | False positive. "Sparkle" is the name of the bundled update framework in the acknowledgements credit list, not an icon choice. |

## Findings

1. **Friction, visual hierarchy (the leader finding).** The version block did not lead the
   page. `about-view.swift` (old lines 190-216): the block opened with a 20 point status glyph
   in a 32 point frame and a 13 point semibold title, the same `headline` role every
   `SettingsRow` label uses (`setting-row.swift`, label column). The one fact an About page
   exists to answer drew at the same weight as "Report a problem", and the page showed no app
   icon at all, though the app's own icon is available
   (`NSApplication.shared.applicationIconImage`, precedent
   `accessibility-permission-guide-controller.swift:287`).
2. **Friction, performance.** The page's `ScrollView` wrapped a plain `VStack`, so every row
   rendered up front. With Acknowledgements expanded the saved picture shows "49 libraries and
   models", which runs well past a screen. The app already uses `LazyVStack` for long lists
   (`dictations-view.swift:754`, `meeting-transcript-view.swift:497`).

Checked and not findings (accepted brand choices, per the app's own rules):

- Gray capitals group headings ("SUPPORT", "LOCAL DATA AND LICENSES"). The settings form style
  on purpose: `settings-and-finite.md` ("A group draws as a flat form... in capitals and gray")
  and `SettingsSectionHeading` (`setting-row.swift:251`), which draws `title.uppercased()` in
  `textTertiary`. The sign list's `tracked-caps-label` yields to this real brand choice.
- Label-left, control-right rows with empty middles. The shared `SettingsRowColumns` form
  pattern, identical on every pane; the file's own comment states switching panes must shift
  nothing.
- The tagline under the page title. `AppIdentity.tagline` is deliberately shown by onboarding
  and About (`app-identity.swift`), and it says what the app does rather than restating the
  title.
- "49 libraries and models". Real data (`AboutAcknowledgements.acknowledgements.count`), not
  an invented stat.

Case call: **light**. A mostly designed screen, consistent with its system, with one hierarchy
weakness and one performance lead. Under the mode's `:auto` rule a light case would be
offers-only; the dispatch pre-resolved that gate, so the two changes below were applied.

## What changed

All edits in `app/native/sources/native-app/about-view.swift`. No copy changed, no shared
token or component changed, no test id, accessibility label meaning, link, field or handler
changed.

| # | Before | After | Why |
|---|---|---|---|
| 1 | Version block led with a 20pt status glyph in a 32pt frame; title at 13pt semibold (`headline`), same size as every row label | Block leads with the app's own icon at a named 48pt side; title promoted to 16pt medium (`title3`, a 1.23 ratio step); the state glyph moves inline beside the title it qualifies at 14pt (`glyphSmall`), keeping its state colour | The page's key fact now leads the page, the app shows its own mark, and the state hue still never carries the meaning alone (design-system colour ledger) |
| 2 | `ScrollView` wrapped a plain `VStack` | `LazyVStack` | The expanded acknowledgements render lazily instead of all up front |

File and line (post-edit numbering):

- Edit 1: `about-view.swift:190` (`appIconSide`), `:197-241` (`versionCard`, now leads with
  `appIcon` at `spacing16`), `:243-251` (new `appIcon`, `Image(nsImage:)` of
  `NSApplication.shared.applicationIconImage`, `accessibilityHidden(true)` because the page
  title already names the app), `:255-262` (new `versionTitleLine`, state glyph inline at
  `glyphSmall` with the unchanged colour logic), `:264-268` (`versionTitle` now `title3()`).
  The `ViewThatFits` reason-line behaviour, the installed line, the updater button, its help
  and handler are untouched.
- Edit 2: `about-view.swift:45-47` (`VStack` to `LazyVStack` inside the `ScrollView`).

## Verification run

- Detector re-run on `about-view.swift` after the edits: no findings (the
  `unvirtualized-list` hit is gone).
- `node scripts/record.js --check` (wiring recorded before the first edit): exit 0, "Wiring
  kept: 1/1 links, 0/0 fields, 13/13 handlers, 3/3 test ids, 3/3 files". Nothing went missing.
- The repo's own `python3 scripts/checks/check_design_source.py app`: "design-source files 754
  issues 0". The new `static let appIconSide: CGFloat = 48` is a named declaration used through
  `rem(Self.appIconSide)` once, so it trips neither the raw-value rule nor the
  scaled-twice rule.
- Existing tests that touch this file (`about-acknowledgements-tests.swift`,
  `about-tagline-tests.swift`, `update-failure-guidance-tests.swift`) pin only the static
  logic (`versionLine`, `reasonLine`, `tagline`), all unchanged. Not run: no swift or xcodebuild
  was allowed in this run.

## Offers not applied

- The "Coffee" button (`AboutCopy.Page.coffee`) is a noun where the sign list's `vague-button`
  prefers a verb naming what happens ("Buy me a coffee"). Not applied: copy changes ripple into
  the settings search index and VoiceOver labels, and need an owner decision.
- The notices sheet `ScrollView` (`about-acknowledgements.swift:1106`) also renders up front,
  but its section tops are measured for the Jump to section menu, so lazy stacking would break
  that measuring. Left alone deliberately.

## Not checked

- No build, no swift, no xcodebuild: the Swift has not been compiled in this run. The lead
  builds and draws the pictures. Every function, token and component used was seen in the
  source first (`Image(nsImage:)` and `applicationIconImage` in
  `accessibility-permission-guide-controller.swift` and `notch-indicator-controller.swift`,
  `LazyVStack` in `dictations-view.swift` and others, `TranscriberTheme.title3()` in
  `design-system/tokens/theme.swift:726`).
- How the page looks after the change: no before/after pictures were drawn (not allowed in this
  run). The claim that the version block now leads is a code-level claim, not a verified look.
- The baseline alignment of the new inline glyph inside the `ViewThatFits` horizontal branch
  (reason-line states) has not been seen rendered.
- `NSApplication.shared.applicationIconImage` in a test host or preview may be nil or generic;
  the `if let` falls back to no icon rather than a placeholder.
- Scrolling performance on a real device, VoiceOver traversal, keyboard focus order, the
  largest window zoom, and the Increase Contrast appearance: not checked, no running app.
- The page probe (`scripts/dom-probe.js`) needs a browser; not run, so everything it would have
  measured is not checked.
- Fresh-eyes review: no sub-agent was started for it in this run.

## Rewritten copy

None. No string changed.
