# Second reading of the design system folder

Read on 2026-12-27 by eight readers. Each one got documents that another worker wrote, and compared them with the code. The lead read their diffs and checked claims of each reader against the code. The readers checked 4245 claims in 85 documents. No wrong claim is known to be open.

About 333 claims were repaired. Two readers gave the number themselves. For the other six it is the number of code places they named beside their repairs, so it can be off by a few. `DESIGN.md` was read in part: its values are held by the `design_md` test.

## Atoms

| Document | Claims checked | Claims repaired | Open for the reader, and how it was settled |
|---|---|---|---|
| Button look | 43 | 9 | Nothing |
| Highlight | 46 | 11 | Nothing |
| Key fit | 53 | 6 | Nothing |
| Rule | 49 | 5 | Nothing |
| Schedule line | 55 | 8 | Nothing |
| Scroll marker | 68 | 5 | Nothing |
| Selection mark | 37 | 5 | Nothing |
| Status mark | 40 | 0 | Nothing |
| Too small | 34 | 2 | Nothing |

## Molecules

| Document | Claims checked | Claims repaired | Open for the reader, and how it was settled |
|---|---|---|---|
| activity-row | 53 | 7 | Nothing |
| detail-block | 56 | 3 | Nothing |
| empty-state | 33 | 1 | Nothing |
| group-heading | 57 | 5 | Nothing |
| markdown | 62 | 5 | Nothing |
| palette-confirm | 37 | 5 | Nothing |
| pane-frame | 57 | 6 | Nothing |
| panel | 47 | 0 | Nothing |
| status-line | 54 | 5 | Nothing |
| step-row | 136 | 12 | Nothing |
| turn | 69 | 7 | Nothing |
| working-line | 58 | 7 | Nothing |

## Organisms

| Document | Claims checked | Claims repaired | Open for the reader, and how it was settled |
|---|---|---|---|
| composer | 67 | 5 | Nothing |
| footer-keys | 94 | 6 | Nothing |
| header | 75 | 5 | Nothing |
| help-panel | 53 | 3 | Nothing |
| elsewhere-page | 44 | 3 | Nothing |
| first-run | 49 | 2 | Nothing |
| health-page | 63 | 3 | Nothing |
| permissions-page | 112 | 5 | Nothing |
| welcome | 95 | 3 | Nothing |
| Palette panel | 87 | 4 | Nothing |
| Question card | 115 | 8 | Nothing |
| Sidebar | 110 | 6 | Nothing |
| Slash list | 84 | 6 | Nothing |
| Timeline event | 129 | 5 | Nothing |

## Token files

| Document | Claims checked | Claims repaired | Open for the reader, and how it was settled |
|---|---|---|---|
| Plain signs | 32 | 6 | Nothing |
| Colours, weights and glyph words | 77 | 14 | The spinner has no caller. The page says so now. |
| Sizes and breakpoints | 36 | 3 | Nothing |
| Style sheet | 52 | 8 | The spinner has no caller. The page says so now. |
| Theme | 50 | 8 | Nothing |

## App pages

| Document | Claims checked | Claims repaired | Open for the reader, and how it was settled |
|---|---|---|---|
| Conversation | 58 | 8 | Nothing |
| Question | 50 | 10 | Nothing |
| Bots list | 39 | 5 | Nothing |
| Live view | 53 | 9 | Nothing |
| Run detail | 37 | 5 | Nothing |
| Command menu | 41 | 7 | Nothing |
| Help | 33 | 3 | Nothing |
| health | 70 | 5 | Nothing |
| settings | 47 | 4 | Nothing |
| permissions | 78 | 8 | Whether the whole picked block stays in view. Settled in the code: it shows from its top. |
| elsewhere | 47 | 6 | The preview path. Settled in the code. |
| first-run | 51 | 2 | The setup line at short heights. Settled in the code: the window height decides. |
| too-small | 30 | 2 | Nothing |

## Root pages, guides, styles, layers and recipes

| Document | Claims checked | Claims repaired | Open for the reader, and how it was settled |
|---|---|---|---|
| README.md | 55 | 0 | Nothing |
| START.md | 13 | 0 | Nothing |
| guides/README.md | 12 | 0 | Nothing |
| guides/brand.md | 22 | 0 | Nothing |
| guides/constraints.md | 53 | 2 | Nothing |
| guides/controls.md | 84 | 8 | Nothing |
| guides/icons.md | 40 | 0 | Nothing |
| guides/sizes-and-widths.md | 44 | 4 | Nothing |
| guides/tokens.md | 38 | 1 | Nothing |
| guides/visual-language.md | 47 | 1 | Nothing |
| styles/README.md | 4 | 0 | Nothing |
| styles/mapping.md | 48 | 3 | Nothing |
| styles/provenance.md | 34 | 3 | Nothing |
| tokens/README.md | 29 | 5 | Nothing |
| assets/README.md | 4 | 0 | Nothing |
| assets/brand/README.md | 11 | 0 | Nothing |
| assets/icons/README.md | 3 | 2 | Nothing |
| scripts/README.md | 9 | 2 | Nothing |
| components/README.md | 11 | 2 | Nothing |
| components/atoms/README.md | 5 | 0 | Nothing |
| components/molecules/README.md | 5 | 0 | Borrowed helpers of higher parts. The rule names them now. |
| components/organisms/README.md | 5 | 0 | Nothing |
| components/tokens/README.md | 6 | 1 | Nothing |
| pages/README.md | 1 | 0 | Nothing |
| references/design-system/add-a-part.md | 75 | 1 | Nothing |
| references/design-system/add-a-state.md | 62 | 0 | Nothing |
| references/design-system/change-a-picture.md | 61 | 0 | Nothing |
| references/design-system/change-a-token.md | 74 | 3 | Nothing |
| references/design-system/change-words.md | 67 | 2 | Nothing |
| references/design-system/folder-rule.md | 45 | 2 | Nothing |
| references/design-system/readme-template.md | 76 | 0 | Nothing |
| DESIGN.md | selected | 0 | The theme name and the word of `Esc`. The lead repaired both. |

## Pictures

All 78 pictures of the folder were looked at on 2026-12-27, 43 of the pages and 35 of the parts, side by side on seven sheets.

- Each picture shows what its file name says, such as an empty, a failed and a loading conversation.
- No text is cut by the edge of a picture and no picture is blank.
- Names, paths and run numbers are the invented ones of the tests, such as `hello`, `checkout-builder` and `/Users/ada`. No secret and no real person stands in a picture.
- `activity-row` shows the bots list and `key-fit` shows the footer, as `spec.md` says.
- The question card in the gallery cuts the word after `Expires`. The test builds the card for 80 columns and draws it on 72. The page picture shows the whole word.

## HTML catalogue

An earlier session of the same day looked at `design-system.html` in all its sections, without a visible browser, at 400 and at 1200 pixels wide. All 35 parts and their pictures were there. The first look found a column of sentences that became too narrow. It was repaired before the second look.

## Code that looks wrong

The readers found these in the app. Nothing was changed, because this phase only describes the app.

- `i` acts on the Settings page, while its footer does not name it.
- A tall picked permission can scroll its name away while its question stays.
- A ready welcome block stands in another place in the gallery than on the page.
- `activity_time`, `question`, `progress` and `quiet` in `activity_row.rs` and `Look::spinner` have no caller in the app.
