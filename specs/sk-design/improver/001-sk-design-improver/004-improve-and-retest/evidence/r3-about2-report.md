# About page design improvement — report

Scope: the About pane in Settings, main file `app/native/sources/native-app/about-view.swift`.
Method: the sk-design-improver mode (`guidance/sk-design-improver/SKILL.md`, `references/improve-workflow.md`), run under the dispatched `:auto` exemption: the agreement gate was pre-resolved by the dispatch, so the planned edits were applied without a confirmation round. No question was asked.

## Case call: light

The page is mostly designed. It draws on the app's own tokens, type scale, spacing scale and shared components (`SettingsPaneTitle`, `SettingsGroup`, `SettingsRow`, `SettingsDivider`), and the saved pictures (`app/design-system/pages/about/screenshots/23-about.png`, `23-about-full.png`, `23f-settings-window-about-update.png`) show a screen consistent with the other Settings panes. The remaining weaknesses sit in one place: the version block, the page's identity block. Per the light-case rule the palette, type family and layout were kept; the edits are confined to the version block.

Accepted exceptions: no `.unslop-anything/config.json` exists in the repository (checked at the repo root and under `app/`), so no scan hit was suppressed by a project exception.

## What I found

1. **Friction — the installed version does not lead its own block.**
   `versionTitle` drew the version at `TranscriberTheme.headline()` (13 semibold), the same role every `SettingsRow` label uses (`setting-row.swift`, label column). On the About page the primary fact — which version is installed — read at row-label strength; nothing in the content led but the shared pane title. Evidence: `about-view.swift` (before edit) `versionTitle`; picture `23-about.png` shows "Version 0.2.0" at the same weight as "Support development".

2. **Friction — the page carries no brand mark.**
   Every other surface that names the app draws `TranscriberBrandMark` beside the name (`sidebar-view.swift:1202`, `onboarding-view.swift:642`, `setup-steps.swift:192`). The About page named the app in its title and version block with no mark; the version block led with a status glyph instead, so the block read as a status row rather than an identity block. This is the part that could pass as any app's About pane.

3. **Scan lead, checked and dismissed — `unvirtualized-list` (`about-view.swift:44`).**
   The detector flags the plain `ScrollView`. Read in context: the page maps a bounded, static set of lightweight text rows (about 15 collapsed, about 60 with Acknowledgements expanded). No list grows with use and no row is heavy, so there is no observed performance problem on a Mac. Converting to `LazyVStack` would add risk to the drawn-picture host for no visible gain, so it was not made a finding. The hit still appears in the re-scan; that is expected.

Walked as three people before scanning: a first-time user can find the version, the support links and the license rows without hindrance; a returning user in a hurry gets the update state from the title words and the updater button; the largest-text VoiceOver user gets every row as a labelled stop (labels, values and help texts unchanged). No task is blocked; the findings above are about hierarchy and identity, not access.

## What changed

All edits in `app/native/sources/native-app/about-view.swift`, version block only. No copy, link, field, handler, test id or accessibility label changed.

| Before | After | Why |
| --- | --- | --- |
| Version block led with the update-state glyph (20pt in a 32pt slot); no app mark anywhere on the page | The app's own `TranscriberBrandMark` (32pt, `glyphDisplay`) leads the block; the state glyph keeps its exact tone logic but moves inline beside the title it describes, at `glyphMedium` (16pt) — lines 197–203 | The page names the app it is about, as the sidebar and onboarding do; the update state keeps its icon, hue and words, now attached to the title that carries them |
| Version title at 13 semibold (`headline()`), same as row labels | Version title at 16 medium (`title3()`), the next type step — line 247 | The version is the page's primary fact and now leads its block; headings in this design system stay medium and let size do the work |
| Reason branch computed inline in two places | `let reason = Self.reasonLine(block)` hoisted once (line 193); the `ViewThatFits` side-by-side/stacked behavior, the reason line and the installed line are otherwise byte-identical in behavior | No visible change; keeps the one-line-jump engineering the comments describe |

The state glyph sits 6pt from its title and 12pt from the brand mark, so proximity groups it with the words, and the size step (32pt mark, 16pt glyph) keeps one leader. Both glyphs stay decorative to VoiceOver, exactly as before; the title words carry the state.

## Verification run

- Detector re-run on the changed file: only the pre-existing `unvirtualized-list` lead remains (disposition above).
- Wiring: `record.js` before the first edit saved 1 link, 4 handlers, 1 file; `record.js --check` after the last edit reports "Wiring kept: 1/1 links, 4/4 handlers", exit 0. Record kept outside the repo at the dispatch root (`wiring.json`), not committed.
- Repo checks run and passing: `python3 -I scripts/checks/check_design_source.py app` → "design-source files 754 issues 0"; `python3 -I scripts/checks/convention_check.py . --scope <about-view.swift>` → "violations=0".

## Fresh eyes

One read-only reviewer ran on the changed code (no screenshots were available to give it). It said: the block could still pass as another product's because the state glyph, trailing-arrow button and "Installed on this Mac" are default Mac idioms; the brand mark and state glyph compete at the left edge; the 16pt version reads as a headline; the installed line jumps position between states; the nesting is fussy. It recommended demoting the version to a tertiary line and dropping the state glyph.

What I changed because of it: nothing, after checking each point against the code. The pane title is `title2` (20pt), so the 16pt version does not pass it; the two-position installed line is pre-existing deliberate behavior (the code comment records the one-line-jump reason) and was preserved byte-for-byte in behavior; the trailing-arrow button is the app-wide `TranscriberButtonLabel` vocabulary, not this page's to change; the spacing values are all steps of the app's spacing scale. Its main recommendation would demote the page's top fact and remove the update state's icon and hue, which works against the page's main task. Its left-edge competition point is answered by the proximity grouping and size step described above, but it is flagged here because no rendered picture confirms it.

## Offers not taken (light case)

- "Support development" row holds two buttons whose labels do not match the row label ("Coffee" opens a donation page, "Source code" opens the repository). Splitting the row or rewording needs an owner decision on copy.
- "Coffee" as a button label is vague about what opens; renaming is a copy change for the owner.
- Three license rows open the notices sheet while Acknowledgements expands inline; making them consistent is a behavioral change, not a visual one.

## Rewritten copy

None. No string was changed or written.

## Not checked

- **Compile and build: not run.** No `swift` or `xcodebuild` was allowed in this run. The edits use only types, tokens and modifiers read in the source (`TranscriberBrandMark`, `TranscriberStoredIcon`, `TranscriberTheme.title3/glyphMedium/glyphDisplay`, `ViewThatFits`, `rem`), and the repo's design-source and convention checkers pass, but the lead must build.
- **Rendered result: not seen.** No after pictures exist; the lead draws them. Unevaluated visually: the brand mark's optical weight against the state glyph, the inline glyph's vertical centering against the 16pt title, and the `ViewThatFits` fallback branch (narrow window, reason present) where the glyph centers against a two-line stack.
- **Update states beyond idle and available: not drawn.** The busy, disabled, failed, installing, checking and up-to-date blocks were read in code only.
- **Page probe (`dom-probe.js`): not run.** No browser was allowed; every measure it would have taken is unchecked.
- **Zoom, Increase Contrast and Reduce Motion behavior: not checked** on the changed block.
- **Tests: not run.** Existing tests touch `AboutVersionLogic.block`, `AboutView.versionLine/reasonLine/tagline` (all untouched), but the suite was not executed here.
- **Design-system folder: deliberately not updated**, per the dispatch instruction. `app/AGENTS.md` normally requires the page README, pictures and `pages.json` to change in the same commit as a page change; the saved pictures now show the old version block. This is the lead's to redraw.
