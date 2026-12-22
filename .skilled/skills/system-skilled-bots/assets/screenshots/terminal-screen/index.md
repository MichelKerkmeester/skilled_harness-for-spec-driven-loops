---
title: "Terminal screen captures"
description: "The one contact sheet of the bots-ui terminal screen, which captures it shows and how to take it again."
trigger_phrases:
  - "terminal screen captures"
  - "bots ui screenshots"
  - "bots ui terminal captures"
importance_tier: "normal"
contextType: "reference"
version: 1.9.0.0
---

# Terminal screen captures

One picture shows every main screen of the bots-ui terminal, on a desktop grid and on a phone grid.

![Contact sheet of the bots-ui terminal screen with eight desktop screens and four phone screens](../contact-sheet.png)

## 1. OVERVIEW

### Purpose

This page says what each picture on the sheet shows and how to replace the sheet after the screen changes. The sheet is the only picture of the screen this repository keeps. Every other state is described in words in the [terminal screen reference](../../../skilled-bot-status/references/terminal-screen.md) and held row for row by the golden frames the crate tests read.

### Usage

Read the sheet beside the table in section 2. Follow section 3 to replace it.

### Run record

- The captures were taken on 2026-12-20 with `bots-ui 0.1.0 contract 2`.
- They were drawn headless from invented fixture data, never from real bots or a real window.
- The font is JetBrains Mono with the JetBrainsMono Nerd Font icons. The set is dark only, the one theme the screen draws.

---

## 2. THE PICTURES

| Capture | Shows | Grid |
|---|---|---|
| `134-readme-bot-page` | A bot page with its schedule, timeline and composer | 100x24 |
| `135-readme-pinned-question` | A pinned question with its review line | 100x24 |
| `132-mockup-3-bots-panel` | The bots panel with a preview of the failed bot | 100x26 |
| `133-mockup-4-run-detail` | The run detail sheet | 100x27 |
| `52-palette` | The command palette | 140x40 |
| `114-health-page` | The health page | 140x40 |
| `123-settings-sheet` | The settings sheet | 140x40 |
| `16-first-run` | The first-run page of a repository with no bot | 140x40 |
| `01-phone-activity` | The bots panel over a bot page | 46x36 |
| `04-phone-chat` | A chat | 46x36 |
| `05-phone-approval` | A pinned question | 46x36 |
| `07-phone-empty` | The first-run page | 46x36 |

---

## 3. TAKE THE SHEET AGAIN

The capture harness lives in `specs/system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/008-docs-and-pictures/scratch/capture/`. Its shot lists hold the keys each capture presses. Run this from the repository root after a change the screen draws differently. Commit the crate change first, because the harness stops on uncommitted crate files. It never builds, so the first command does. Without that build it captures whatever older binary is there.

```bash
cargo build --release --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml
export BC_TRUECOLOR=1
HARNESS=specs/system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/008-docs-and-pictures/scratch/capture
OUT="$(mktemp -d)"
BC_OUT="$OUT/desktop" bash "$HARNESS/capture.sh" --set desktop --no-window
BC_OUT="$OUT/readme" BC_SHOTS="$PWD/$HARNESS/shots-readme.tsv" bash "$HARNESS/capture.sh" --set desktop --no-window
BC_OUT="$OUT/phone" bash "$HARNESS/capture.sh" --set phone --no-window
python3 .skilled/skills/system-skilled-bots/scripts/contact_sheet.py "$OUT"
```

The last command needs Pillow. It finds the twelve captures by name, writes `contact-sheet.png` over the old one and prints its size. It stops with exit 1 and names the capture when one is missing.

Look at the new sheet and update the run record above. Commit the sheet alone. `.gitignore` leaves out every other picture under `assets/screenshots/`.
