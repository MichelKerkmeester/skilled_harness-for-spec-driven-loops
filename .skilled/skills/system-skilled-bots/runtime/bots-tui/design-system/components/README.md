# Components

Every part and token file of the app stands in a folder by layer.

| Layer | What it holds |
|---|---|
| [Tokens](tokens/README.md) | Colours, weights, glyphs, spacing and sizes. Parts read these values. |
| [Atoms](atoms/README.md) | The smallest parts. Each draws one sign, one line or one patch, or fits cells for the part that draws them. |
| [Molecules](molecules/README.md) | A few atoms joined into one row or block inside a page. |
| [Organisms](organisms/README.md) | Whole areas that a screen places as one part of a page. |

## Add a part

- Add the entry in `components.json` and write the README from the [template](../../../../skilled-bot-status/references/design-system/readme-template.md).
- Run the scripts in [`../scripts/README.md`](../scripts/README.md) and read the generated lists.

## Rules

- Colours, weights and roles stand in [`DESIGN.md`](../DESIGN.md). A part page never copies a value by hand.
- The build rules for parts stand in [`src/components/README.md`](../../src/components/README.md).
- The folder rule stands in [`folder-rule.md`](../../../../skilled-bot-status/references/design-system/folder-rule.md).
