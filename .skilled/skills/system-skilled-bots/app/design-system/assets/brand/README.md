# Brand artwork

No brand picture for this app stands in this folder.

## In short

- The repo holds no icon or wordmark file for the app.
- The app draws its name as text where it shows a brand.
- The header line draws `BOTS` in bold text colour.
- The terminal title reads `bots` at rest.

## How the app draws its name

- [`header.rs`](../../../src/components/header.rs) holds the brand word.
- The app title role gives the word its weight and ink.
- No picture is drawn beside the word on any screen.
- A narrow header drops the word before the wait count.

## Related

- [Brand guide](../../guides/brand.md)
- [Header](../../components/organisms/header/README.md)
