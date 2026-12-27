---
title: "Bots terminal app design reference"
description: "Visual reference for the dark look of the bots terminal app, with its tokens, parts and pages."
trigger_phrases:
  - "bots terminal app design reference"
  - "bots tui design system"
  - "design system tokens"
  - "visual language"
importance_tier: normal
contextType: general
version: 1.0.0.0
---

# Bots terminal app design reference

Each part and each page has its own folder. It holds the words, the picture and the code side by side.

## I want to see

| I want to see | Open |
|---|---|
| The components by layer | [Atoms](components/atoms/README.md), [Molecules](components/molecules/README.md), [Organisms](components/organisms/README.md) and [Tokens](components/tokens/README.md) |
| The app pages | [Pages](#pages) |
| The rules for the whole system | [Guides](#guides) |
| The styles and the mapping | [Styles](styles/README.md), [mapping.md](styles/mapping.md) and [provenance.md](styles/provenance.md) |
| The token export | [tokens.json](tokens/tokens.json) |
| The signs and the brand note | [Icons](assets/icons/README.md) and [Brand](assets/brand/README.md) |
| The canonical style rules | [DESIGN.md](DESIGN.md) and its token tables |
| The designer start page | [START.md](START.md) |
| The HTML catalogue | [design-system.html](design-system.html) |

## What a folder holds

- `components/<layer>/<part>/` holds the `README.md`, the picture and a link to the Rust file of a part.
- The README and the picture stand here as real files. GitHub shows them at once.
- A token file with no page beside its code has its own `README.md` in its folder under `components/tokens/`.
- `pages/<page>/` holds its `README.md`, its code files under `code/` and its pictures under `screenshots/`.
- Code files here are links. The code itself stands in `src/`.
- Pictures here are real PNG files. A script draws them from test frames.
- The picture library at `.skilled/skills/system-skilled-bots/assets/screenshots/components/` links to the pictures here.

## Keep it current

- A change to the app is done when this folder shows it too in the same commit.
- Every folder has a README. A page has at least one picture.
- [The folder rule](../../../skilled-bot-status/references/design-system/folder-rule.md) says what each kind of change owes.

## How to change a text

- Start at [START.md](START.md) and open the row for your change.
- The words recipe is [change-words.md](../../../skilled-bot-status/references/design-system/change-words.md).
- Edit the component page or the words file it names in the same commit as the code.
- Never edit text between `component-pages` markers. The script writes those blocks.

## The three commands

```bash
DS=.skilled/skills/system-skilled-bots/runtime/bots-tui/design-system
python3 $DS/scripts/component-pages.py --apply
python3 $DS/scripts/component-pages.py --check
python3 $DS/scripts/check-readme-shape.py
```

- The first command fills the generated blocks, files new pictures and repairs the links.
- The second prints `issues 0` twice, once for links and once for blocks.
- The third prints `issues 0` and names the file, the line and the shape rule of each fault.
- Give the third a path to check one file.

## Preview the HTML catalogue

Open [design-system.html](design-system.html) in a browser. It is a plain file. It needs no server and no network.

## Pages

| Page |
|---|
| [Conversation](pages/conversation/README.md) |
| [Question](pages/question/README.md) |
| [Bots list](pages/bots-list/README.md) |
| [Live view](pages/live-view/README.md) |
| [Run detail](pages/run-detail/README.md) |
| [Command menu](pages/command-menu/README.md) |
| [Help](pages/help/README.md) |
| [Health](pages/health/README.md) |
| [Settings](pages/settings/README.md) |
| [Permissions](pages/permissions/README.md) |
| [Elsewhere](pages/elsewhere/README.md) |
| [First run](pages/first-run/README.md) |
| [Too small](pages/too-small/README.md) |

## Guides

| Guide | It answers |
|---|---|
| [Brand](guides/brand.md) | What name does the app show and where does it show it |
| [Constraints](guides/constraints.md) | What a terminal allows and what breaks first |
| [Controls](guides/controls.md) | Which part fits a need and how keys and the pointer act |
| [Icons](guides/icons.md) | Which sign to pick for a state or a mark |
| [Sizes and widths](guides/sizes-and-widths.md) | Which widths and heights change the drawing |
| [Tokens](guides/tokens.md) | Which value to use for a colour or a size |
| [Visual language](guides/visual-language.md) | What gives a screen its order and its emphasis |

## All parts

<!-- component-pages:manifest-list:start -->
### atoms

- [Button look](components/atoms/button-look/README.md)
- [Highlight](components/atoms/highlight/README.md)
- [Key fit](components/atoms/key-fit/README.md)
- [Rule](components/atoms/rule/README.md)
- [Schedule line](components/atoms/schedule-line/README.md)
- [Scroll marker](components/atoms/scroll-marker/README.md)
- [Selection mark](components/atoms/selection-mark/README.md)
- [Status mark](components/atoms/status-mark/README.md)
- [Too small](components/atoms/too-small/README.md)

### molecules

- [Activity row](components/molecules/activity-row/README.md)
- [Detail block](components/molecules/detail-block/README.md)
- [Empty state](components/molecules/empty-state/README.md)
- [Group heading](components/molecules/group-heading/README.md)
- [Markdown](components/molecules/markdown/README.md)
- [Palette confirm](components/molecules/palette-confirm/README.md)
- [Pane frame](components/molecules/pane-frame/README.md)
- [Panel](components/molecules/panel/README.md)
- [Status line](components/molecules/status-line/README.md)
- [Step row](components/molecules/step-row/README.md)
- [Turn](components/molecules/turn/README.md)
- [Working line](components/molecules/working-line/README.md)

### organisms

- [Composer](components/organisms/composer/README.md)
- [Elsewhere page](components/organisms/elsewhere-page/README.md)
- [First run](components/organisms/first-run/README.md)
- [Footer keys](components/organisms/footer-keys/README.md)
- [Header](components/organisms/header/README.md)
- [Health page](components/organisms/health-page/README.md)
- [Help panel](components/organisms/help-panel/README.md)
- [Palette panel](components/organisms/palette-panel/README.md)
- [Permissions page](components/organisms/permissions-page/README.md)
- [Question card](components/organisms/question-card/README.md)
- [Sidebar](components/organisms/sidebar/README.md)
- [Slash list](components/organisms/slash-list/README.md)
- [Timeline event](components/organisms/timeline-event/README.md)
- [Welcome](components/organisms/welcome/README.md)

### tokens

- [Plain signs](components/tokens/ascii/README.md)
- [Colours, weights and glyph words](components/tokens/look/README.md)
- [Sizes and breakpoints](components/tokens/metrics/README.md)
- [Style sheet](components/tokens/sheet/README.md)
- [Theme](components/tokens/theme/README.md)
<!-- component-pages:manifest-list:end -->
