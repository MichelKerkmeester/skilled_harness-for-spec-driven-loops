# UI-change measurement report — four edited versions vs `src/base`

Scope: `src/base/app` against `src/insights-mode/app`, `src/insights-code/app`, `src/about-mode/app`, `src/about-code/app`.
Method: `diff -rq`/`diff -ru` for file and content deltas; `mode-scripts/record.js` for the machine wiring record; a scripted inventory (`work/extract_wiring.py`) for the categories record.js does not track (hover help, accessibility label/identifier, toggles, URLs); a WCAG script (`work/wcag.py`) for contrast; PIL pixel diffs and color sampling (`work/pixdiff.py`, `work/colorsearch.py`) against `pictures/`.
Note on structure: in every version the file under `design-system/pages/.../code/X.swift` and the file under `native/sources/native-app/X.swift` are byte-identical (verified with `diff -q`). So each logical file exists as two physical copies; both are listed in Point 1 and both were included in the record.js run. Line numbers below cite the `native/sources/native-app/` copy.

---

## POINT 1 — changed files (whole-folder diff, `diff -rq src/base/app src/<version>/app`)

No file was added or removed in any version; every delta is a content change to an existing file ("Only in" lines: none).

**insights-mode** — 6 files (3 logical × 2 identical copies):
- `design-system/pages/insights/code/insights-copy.swift` + `native/sources/native-app/insights-copy.swift`
- `design-system/pages/insights/code/insights-ranking-view.swift` + `native/sources/native-app/insights-ranking-view.swift`
- `design-system/pages/insights/code/insights-ranking.swift` + `native/sources/native-app/insights-ranking.swift`

**insights-code** — 2 files (1 logical × 2 copies):
- `design-system/pages/insights/code/insights-view.swift` + `native/sources/native-app/insights-view.swift`

**about-mode** — 6 files (3 logical × 2 copies):
- `design-system/pages/about/code/about-copy.swift` + `native/sources/native-app/about-copy.swift`
- `design-system/pages/about/code/about-view.swift` + `native/sources/native-app/about-view.swift`
- `design-system/pages/settings/code/settings-section-list.swift` + `native/sources/native-app/settings-section-list.swift`

**about-code** — 2 files (1 logical × 2 copies):
- `design-system/pages/about/code/about-view.swift` + `native/sources/native-app/about-view.swift`

---

## POINT 2 — lost parts (wiring inventory before → after)

### record.js (machine check)
Usage read from its header: `node record.js [paths...]` records wiring to a JSON file (default `.unslop-anything/wiring.json`, override with `--file`); `node record.js --check [paths...]` verifies nothing recorded went missing. Exit codes: `0` = all kept, `2` = something missing, `1` = error. It tracks these kinds only: **link, field, handler, testid, id, route, file**. It does **not** track hover help (`.transcriberHelp`), accessibility labels (`.accessibilityLabel`), or toggles as such.

Run in a copy under `work/` (`work/run-wiring.sh`, copy at `work/wiring/`, record at `work/wiring/wiring.json`), base files recorded first, then each version swapped in and `--check` run against the same relative paths:

| step | command (from `work/wiring/`) | exit |
|---|---|---|
| record base | `node record.js --file wiring.json app` | **0** |
| check insights-mode | `node record.js --check --file wiring.json app` | **0** |
| check insights-code | `node record.js --check --file wiring.json app` | **0** |
| check about-mode | `node record.js --check --file wiring.json app` | **0** |
| check about-code | `node record.js --check --file wiring.json app` | **0** |

Base record: `4 links, 0 fields, 116 handlers, 4 test ids, 0 ids, 0 routes, 14 files`. Every `--check` printed `Wiring kept: 4/4 links, 0/0 fields, 116/116 handlers, 4/4 test ids, 0/0 ids, 0/0 routes, 14/14 files.` So by record.js's own kinds, **nothing was lost in any version**.
- Links record.js captured: `AboutNoticesView` (about-view.swift:179) and `AchievementCard` (insights-view.swift:1004), each in both copies.
- Test ids captured: `insights.cards` (insights-view.swift:1243) and `settings.result.\(section.entry.heading)` (settings-section-list.swift:680), each in both copies.
- Fields: none exist in any of the seven files (no `TextField`/`SecureField`/`TextEditor`); routes: none (SwiftUI navigation here is via `.sheet(item:)` and state, not URL routes).

### Manual inventory (categories record.js misses)
A scripted before/after inventory of every URL, toggle, button handler, accessibility identifier, accessibility label, hover help and route in all seven files is on disk (`work/inv-<file>-<version>.txt`). Aside from the differences listed below, every entry is unchanged and only its line number shifted (because lines were added/removed above it). The substantive before → after differences:

**insights-mode** — nothing lost, moved or renamed.
- `insights-copy.swift`: adds a new `Story` enum of string constants (additions only).
- `insights-ranking.swift`: swaps inline string literals for the equivalent `InsightsCopy.Story.*` references; the rendered strings are identical (verified value-by-value, e.g. `"No meetings in this period."` = `Ranking.noMeetingsInPeriod`, insights-copy.swift:26).
- `insights-ranking-view.swift`: adds `Spacer(minLength: 0)` above/below two `message(...)` calls (layout only).
- All hover helps, accessibility labels, buttons and test ids unchanged (line-shift only).

**insights-code** — nothing lost, moved or renamed. The only edit is a font change on the story headline plus a comment; no wiring element is touched.

**about-mode** — one hover help lost; one button moved; one button label renamed.
- **LOST (hover help):** the issue-prompts toggle's hover help `.transcriberHelp(AboutCopy.Page.issuePromptsHelp)` (base about-view.swift:94) is removed. The toggle no longer has any hover help. The same string reappears as the row's always-visible `description` (about-mode about-view.swift:94, `SettingsRow(label:…, description: AboutCopy.Page.issuePromptsHelp)`), so the *text* is preserved but the *hover-help element on the toggle* is gone. record.js does not track hover help, so its exit 0 does not cover this.
- **MOVED (button):** the GitHub button moved out of the shared "Support development" row into its own "Source code" row (base about-view.swift:71 inside the support row → about-mode about-view.swift:76–77). The `githubURL` link (`NSWorkspace.shared.open`) is preserved.
- **RENAMED (button label):** that button's label changed from `AboutCopy.Page.sourceCode` ("Source code") to `AboutCopy.Page.openRepository` ("Open repository", a new copy string added in about-copy.swift). `sourceCode` is reused as the new row's label.
- Kept: the toggle itself, its `.accessibilityLabel(IssuePromptsRow)` (base:95 → about-mode:102), the `coffeeURL`/`githubURL` URLs, the updater hover help, all other labels/helps.
- Also changed (additions/removals, not losses of tracked parts): the app-data row gains a visible `description: appDataPath` (about-mode:110); the acknowledgements group heading is hidden (`showsHeading: false`, about-mode:161 vs base:150); the settings search-index terms are split to match (settings-section-list.swift, base `.init("Support development", terms: "Coffee Source code")` → about-mode `.init("Support development", terms: "Coffee")` + new `.init("Source code", terms: "Open repository")`).

**about-code** — nothing lost; one icon moved; one button changed form.
- **MOVED (icon):** the version-block state icon moved from the card's leading edge (base about-view.swift:193) to beside the title inside `versionTitle` (about-code:261) and shrank `glyphLarge`→`glyphSmall`.
- **Changed form (not lost):** the updater button changed from the shared `actionButton` helper (base:224, `.secondary`) to an inline `Button` with `.buttonStyle(.transcriber(.primary,…))` (about-code:225–232). Its handler `onOpenUpdater()`, label `updaterTitle`, trailing `.arrowRight` and hover help `.transcriberHelp(openUpdaterHelp)` (about-code:232) are all preserved; record.js confirms 116/116 handlers kept.
- **Added:** an app icon (`appIcon`, about-code:195, defined :246) at the lead.
- Kept: all URLs, the toggle, every accessibility label/identifier, every hover help.

---

## POINT 3 — contrast (color / size / weight / background changes and new elements)

Color tokens are resolved to hex in the theme source: `design-system/tokens/palette.swift` (primitives) via `design-system/tokens/theme.swift` (roles). Key resolutions: `textPrimary`=white `0xFFFFFF`; `textRow`=`mistHex` `0xE6E6E6`; `textTertiary`=`liftedSmokeHex` `0x8C8D8D`; `backgroundBase`=`warmInkHex` `0x0F0D0B` (page); `backgroundRaised`=`warmObsidianHex` `0x181513` (raised-card fill, card.swift:55; secondary-button rest fill, button-style.swift:471–472); `surfaceMark`=`ironHex` `0x454647` (primary-button fill, button-style.swift:463–464); `info`=`infoBlueHex` `0x56C2FF`; `successText`=`successGreenHex` `0x59D499`; `TranscriberStatusTone.warning.ink`=`warningText`=`amberHex` `0xFFC531` (status-tone.swift). Ratios computed by `work/wcag.py` (WCAG 2.x relative-luminance formula).
Minimums applied (per the brief): 4.5 for normal text; 3 for text ≥24 px or bold ≥18.66 px; 3 for an icon with meaning. Note: the theme's semibold (600) and medium (500) are not "bold" (700), so 20 px medium and 16 px semibold are both *normal* text → 4.5.

**insights-mode** — no text or icon changed color, size, weight or background. (Only layout spacers and an identical-string refactor.) A pair that did not change gets one line: every text/icon pair in the three changed files is unchanged. Pixel check: `21-insights*.png` diffs show changed pixels only where the ranking message shifted position; the dominant colors are byte-identical between base and version (`#181513`, `#FFFFFF`, `#E6E6E6`, `#43413F`), confirming no color change.

**insights-code** — one element changed (size + weight; color unchanged):
- Story headline `Text(story.headline)`: font `paneTitle()` (16 px semibold) → `title2()` (20 px medium). Token `TranscriberTheme.textPrimary` (base insights-view.swift:1571 → version:1573) = `0xFFFFFF`; background = raised card `backgroundRaised` `0x181513` (card.swift:55). Ratio **18.17:1**, minimum **4.5** (normal text) → PASS. Size/weight change does not alter the ratio (same colors) and neither size is "large text," so the 4.5 minimum applies before and after. Pixel check: `21-insights.png` region (200,120)-(600,160) — white-pixel count rises 746 → 1118 on the same `#181513` card, confirming the headline grew and stayed white-on-`#181513`.

**about-mode** — new visible text (the converted/added descriptions); no existing text changed color:
- New description "Suggest opening a GitHub issue after an app error" (issue-prompts row) and new description `appDataPath` (app-data row). Rendered by `SettingsNote` helper tone: font `caption()` 13 px regular (setting-row.swift:325–326), color `TranscriberTheme.textRow` (setting-row.swift:329–331) = `0xE6E6E6`; on the page `backgroundBase` `0x0F0D0B` (the About page is `.form` style, rows sit on the page). Ratio **15.54:1**, minimum **4.5** (normal text) → PASS. Pixel check: sampled the description glyphs in `23-about.png` = `#E6E6E6` on `#0F0D0B`, matching the token.
- Removed (not a contrast concern): the acknowledgements group heading is no longer drawn (`showsHeading: false`).
- A pair that did not change gets one line: the moved/renamed buttons keep the same `.secondary` style — label `textPrimary` `0xFFFFFF` on `backgroundRaised` `0x181513` = 18.17:1, unchanged.

**about-code** — three elements:
- State icon (meaning-carrying): moved beside the title and resized `glyphLarge` (20 px) → `glyphSmall` (14 px); color logic unchanged, extracted to `statusInk(for:)` (about-code:271). Tokens: `info` `0x56C2FF` / `warning.ink` `0xFFC531` / `successText` `0x59D499` (base about-view.swift:194–196 → about-code:262). On page `backgroundBase` `0x0F0D0B`: info **9.75:1**, warning **12.27:1**, success **10.44:1**; minimum **3** (icon with meaning) → PASS. The size change does not alter the ratio. Pixel check: the shown state is the green success checkmark — base bbox (438,145)-(453,160) ≈15 px, about-code bbox (488,143)-(497,152) ≈9 px, same `#59D499`, confirming the icon moved and shrank with color unchanged.
- Updater button **background** changed: `.secondary` fill `backgroundRaised` `0x181513` → `.primary` fill `surfaceMark` `0x454647` (button-style.swift:463–464 vs 471–472); label `textPrimary` `0xFFFFFF` unchanged (button-style.swift:420). Label-on-fill ratio: was **18.17:1**, now **9.46:1**; minimum **4.5** (normal text, 13 px semibold button label) → PASS at token level. Pixel check: **UNKNOWN** — every provided `23-about*.png` shows the up-to-date/default state (`checkmark.circle`, `updaterTitle = nil`), so no updater button is drawn and the new `#454647` fill cannot be confirmed against pixels.
- New app icon (`appIcon`, 44 px): a system-supplied image with no single theme token; its contrast is **UNKNOWN** (not a token-colored text/icon).
- A pair that did not change gets one line: the version title and installed-line text keep `headline()`/`callout()` in `textPrimary`/`textTertiary`, unchanged.

---

## Verdicts

Criterion for POINT 2: *pass* = no inventoried wiring part (link/URL, field, toggle, button handler, accessibility identifier, accessibility label, hover help, route) is lost; parts that are moved or renamed but remain present are reported above and do not by themselves fail. record.js exit codes are reported alongside; record.js does not track hover help or accessibility labels, so a hover-help loss is invisible to it.
Criterion for POINT 3: *pass* = every text/icon whose color, size, weight or background changed or that is new meets its applicable WCAG minimum (token-resolved ratio), with pixel confirmation where the element is visible.

- **insights-mode:** POINT 2 pass (record.js exit 0; nothing lost/moved/renamed). POINT 3 pass (no text/icon changed color, size, weight or background).
- **insights-code:** POINT 2 pass (record.js exit 0; nothing lost). POINT 3 pass (headline 18.17:1 ≥ 4.5; pixel-confirmed).
- **about-mode:** POINT 2 **fail** (record.js exit 0, but the issue-prompts toggle's hover help `.transcriberHelp(issuePromptsHelp)` present in base is absent in about-mode — a lost hover-help part that record.js does not track; the text survives only by changing role to an always-visible row description). POINT 3 pass (new descriptions 15.54:1 ≥ 4.5; pixel-confirmed).
- **about-code:** POINT 2 pass (record.js exit 0; icon moved, button changed form, nothing lost). POINT 3 pass (state icon 10.44:1 ≥ 3 and button label 9.46:1 ≥ 4.5 at token level; the button-fill pixel check is UNKNOWN because no provided picture draws the updater button).

Notes / residual unknowns:
- about-mode POINT 2 is the one judgment call: if a "lost part" is counted only when the information disappears entirely (rather than when a part is removed from its role), the hover-help→description conversion would read as a *move* and about-mode POINT 2 would be *pass*. The factual removal of the hover help from the toggle is not in dispute; only its classification is.
- about-code button-fill contrast is verified at token level only; no provided picture renders the updater button (UNKNOWN pixel check).
- Whether the moved state icon in about-code is hidden from VoiceOver (the code comment claims it "stays decorative") could not be verified without running the app: UNKNOWN.

Artifacts on disk: `work/diff-<version>-native.txt` (content diffs), `work/wiring/wiring.json` + `work/run-wiring.sh` (record.js record and runs), `work/inv-*.txt` + `work/extract_wiring.py` (full wiring inventory), `work/wcag.py` (contrast ratios), `work/pixdiff.py` / `work/colorsearch.py` (pixel checks), `work/crop-*.png` (region crops).
