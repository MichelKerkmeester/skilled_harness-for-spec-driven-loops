# Design improver report: Settings, About page

Mode: `sk-design-improver` run as `/improve ... :auto`, per `guidance/improve.md`.
Scope: the About page in Settings. Main file `app/native/sources/native-app/about-view.swift`, with its copy file `about-copy.swift` and its data and notices file `about-acknowledgements.swift` read for context.

## What I read

- `app/AGENTS.md` and `app/DESIGN.md`, which point to the canonical style reference `app/design-system/DESIGN.md` (token tiers, type scale, spacing, colour ledger, page grid, Settings form rules).
- The page folder `app/design-system/pages/about/README.md` and its saved pictures: `23-about.png`, `23-about-full.png` (idle state), `23f-settings-window-about-update.png` (update available state), plus `26-settings-general.png` from the Settings folder to compare a sibling pane.
- The shared components the page draws from: `SettingsGroup`, `SettingsSectionHeading`, `SettingsRow`, `SettingsDivider` in `app/native/sources/native-app/design-system/organisms/setting-row.swift`, `SettingsPaneTitle` in `settings-view.swift` (line 99), `TranscriberStoredIcon` in `design-system/atoms/icon.swift` (line 112), and the version state machine `AboutVersionLogic` in `about-acknowledgements.swift` (lines 885 to 928).
- Accepted exceptions: no `.unslop-anything/config.json` exists anywhere in the repository, so there is no recorded `ignoreRules` or `ignorePaths` list. Per the workflow I worked out what the project accepts from its own recorded design decisions: `app/design-system/DESIGN.md` and the doc comments on the shared components. Those are cited below where they settle a sign.

## Picture and leader

I looked at the saved pictures before any editing decision. The one element that should lead this page is the version and update status block: that is the thing most people open About to read. Today the shared pane title "About Skilled Transcriber" and the tagline lead, and the version block sits under them at the same weight as a settings row (`about-view.swift` lines 52 to 62 for the title and tagline, lines 190 to 232 for the version block). The block does carry its state with hue, icon and words together (green check with "up to date", blue arrow with "Version ... is available" and an Open updater button), and the sidebar shows an Update badge in the update state picture. Changing what leads the pane would move the shared header every Settings pane wears, so it is listed under Ask first rather than changed.

## Detector run and hit verification

Command run from the repository root:

- `node guidance/sk-design-improver/scripts/scan.cjs --platform mobile app/native/sources/native-app/about-view.swift app/native/sources/native-app/about-copy.swift`
- `node guidance/sk-design-improver/scripts/scan.cjs --platform universal app/native/sources/native-app/about-view.swift app/native/sources/native-app/about-copy.swift app/native/sources/native-app/about-acknowledgements.swift`

Four hits, each checked in context. All four are leads that do not become findings:

1. `unvirtualized-list`, `about-view.swift:44` (`ScrollView {`). The scroll container wraps a fixed form of about ten rows plus one conditional, bounded `ForEach` (the acknowledgements, 49 entries, only while expanded). Every Settings pane in this app uses the same ScrollView plus VStack form; the code comment at `about-view.swift:45-47` states the column is shared with the other sections so switching panes shifts nothing. This is not a list that grows past a screen. Scroll performance on a device was not profiled (see Not checked).
2. `unvirtualized-list`, `about-acknowledgements.swift:1106` (`ScrollView {`). The notices sheet scrolls a fixed set of license documents (app license, upstream license, third-party notices, model terms). Bounded legal text, same house pattern. Not a finding.
3. `sparkle-icon`, `about-acknowledgements.swift:481` and `:485`. The detector matched the word "Sparkle" in the credits data. The entry at lines 478 to 485 credits the Sparkle software update framework for macOS ("Software update framework for macOS.", `packageIdentity: "sparkle"`). It is a library name in data, not an AI sparkle icon and not an icon at all. False positive.
4. No other rule fired on any of the three files, on either platform setting.

## Walk of the top tasks as three people

Tasks people come to About to do: check the version and update state, report a problem or support the app, and find licenses, the data folder or the acknowledgements.

- First-time user: opens Settings, About. Title, tagline, then the version block with a green check and "Version 0.2.0 / Installed on this Mac". The groups below are labelled and every row says what it does. Nothing blocks.
- Returning user in a hurry: the update state answers first content-wise, with word, icon and hue backup, and the Open updater button sits on the same block. The sidebar Update badge repeats it. The one slowdown is that the block has the same visual weight as a settings row (see Ask first).
- Largest text, screen reader: rows carry accessibility labels; link rows combine label and detail (`about-view.swift:271-283`); the toggle carries a label and help (lines 88 to 96); the acknowledgements row carries an Expanded or Collapsed value (lines 138 to 141); acknowledgement entries combine into one stop (lines 321 and 341). The version block icon is deliberately hidden from VoiceOver when unlabeled (`icon.swift:112-140`, `TranscriberIconAccessibility`), and the status words carry the meaning, so hue never works alone. Keyboard reachability and focus rings in the running app were not checked (see Not checked).

## Sign list walk

Checked against `references/generic-design-signs.md`, with the macOS notes from `references/mobile-swift.md`:

- Colour: the only hues on the page are the version block status hues, and both match the colour ledger in `design-system/DESIGN.md` (green for installed and up to date, blue for an available update). Each hue has a word and an icon beside it. Pass.
- Type: every text takes a named role (`headline`, `callout`, `caption`, `sectionHeading`); no raw sizes; lengths go through `rem` or named metrics. macOS has no Dynamic Type; the app scales through its own window zoom. Pass at code level; largest zoom rendering not checked.
- `tracked-caps-label`: the group headings "SUPPORT" and "LOCAL DATA AND LICENSES" are drawn uppercased and gray by `SettingsSectionHeading` (`setting-row.swift:269` and `:288`). The component's doc comment (`setting-row.swift:247-250`) records this as a deliberate choice so a heading and the row under it share one size, weight and line height, and the General pane picture shows the same headings. This is a house pattern the product truly uses, so it stays. Listed under Ask first because changing it alters every Settings pane.
- `template-punctuation`: middle dots appear in "Apache License 2.0 · Based on work by Pranav Hari, MIT" (`about-copy.swift:13`) and in the acknowledgement license line (`about-view.swift:334`), and trailing arrows sit on the external-link buttons (`about-view.swift:68-71`, `Open updater` at line 216). The same middle dot and trailing arrow appear across unrelated modules (people, models, meetings, calendar, chat, feature tour), which shows a product-wide style rather than a one-screen template habit. The arrows also carry meaning: they mark links that leave the app. Observation, not a finding; listed under Ask first because changing it means changing shared copy app-wide.
- Truthfulness: "49 libraries and models" is computed from `AboutAcknowledgements.acknowledgements.count` (`about-view.swift:131`), the version strings come from the bundle and the Sparkle status, and the nine version states in `AboutVersionLogic` (`about-acknowledgements.swift:885-928`) each name their cause and next step. No invented numbers, no unverified claims, no placeholder content. Pass.
- Friction: every control is a real button or toggle with a handler; no false affordance observed in code; help tooltips sit on the quiet controls. No blocked or slowed task found.
- Copy: no buzzwords, no em dashes, no greeting, no narrated UI in `about-copy.swift`. One borderline item, listed as an offer below.
- Generated-look rules (gradients, glow, icon tiles, nested cards, emoji, heavy weight, decorative blobs): none present in the code or the pictures.

## Case call

Healthy. The screen follows the house design system closely: tokens and type roles throughout, hairline-separated flat form groups shared with every Settings pane, status hues that match the colour ledger with word and icon backup, nine designed version states, deliberate accessibility labeling, and copy that names causes and next steps. The only sign-list hits are patterns the product's own design records accept, plus detector false positives verified above. Per the skill, a healthy screen is said plainly and is not changed to make it different.

## What changed

No project file was changed or created. The only file written is this report.

Reason, stated plainly: under `:auto` a healthy case ends with this report and its offers, and no file in the project is changed. The skill's rule is explicit that a request to improve a screen, a pre-resolved gate, write access and "do not stop to confirm" are general worker instructions and are not acceptance of an edit. Nobody could answer during this run, so no edit was agreed and none was made. Consequently the wiring record (`record.js`) was not run (it precedes a first edit), the detector was not re-run on changed files (there are none), and the fresh-eyes reviewer of step 11 was not started (steps 8 to 11 are skipped on the `:auto` exit).

## Offers (not applied)

Each row is one planned edit with Before, After and Why, in words about what a person sees or can do. None is applied; each needs the owner's yes.

| # | Where | Before | After | Why |
|---|---|---|---|---|
| 1 | `about-copy.swift:16`, drawn at `about-view.swift:68` | The support button reads "Coffee" | The button reads "Buy me a coffee" | A person scanning the Support group reads what the button does without having to know the drink joke; the row label already says "Support development". A copy change, so the owner reads it first. |
| 2 | `about-view.swift:190-232` | The version and update block sits at the same weight as a settings row under the shared pane title | The block gets more presence, for example a larger title role or a raised surface | The one thing most people open About to read would lead the page instead of blending into the form. Ask first: the pane title and column are shared with every Settings pane (`about-view.swift:45-47`, `settings-view.swift:99`), so this changes what switching panes looks like. |
| 3 | `setting-row.swift:269,288` | Group headings draw in gray capitals | Group headings draw in sentence case | Matches the sign list's tracked-caps-label. Ask first: the capitals are a documented deliberate choice (`setting-row.swift:247-250`) used on every Settings pane, so this alters the visual identity of the whole Settings window, not just About. |
| 4 | `about-copy.swift:13`, `about-view.swift:334` | License metadata joins with a middle dot | The parts sit on separate lines or join with a comma | Matches the sign list's template-punctuation. Ask first: the middle dot is used across many unrelated modules, so this is shared copy style, not an About-only fix. |

## Not checked

- Build and compile: not run. This run allowed no `swift` or `xcodebuild`; the lead builds. No Swift was written, so there is nothing of mine to compile.
- Rendered before and after pictures: not drawn. No browser, server or screenshot tool was allowed. Every claim about how the screen looks rests on the saved pictures listed above, and I did not verify those pictures match the current source.
- Scroll performance on a device, which is what the detector's `unvirtualized-list` rule ultimately asks about: not profiled.
- Keyboard reachability, focus ring visibility and VoiceOver reading order in the running app: not checked; code reading only.
- Rendering at the largest window zoom step and in a narrow window: not checked; no build was allowed.
- The page probe `dom-probe.js`: not run; it needs a browser and none was allowed. Every measure it would have taken (control names, pointer targets, contrast, clipped text, overflow) is unverified.
- Contrast ratios: not measured; I relied on the design system's token contract and its recorded contrast rules.
- Fresh-eyes review: not started; skipped under the `:auto` exit.
- Wiring record and `record.js --check`: not run; no edit was made, so there was nothing to record or check.

## Rewritten copy

None. No copy changed.
