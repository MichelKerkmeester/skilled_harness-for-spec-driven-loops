---
title: "Terminal screen captures"
description: "The one contact sheet of the bots-ui terminal screen, which pictures it shows and how to draw it again."
trigger_phrases:
  - "terminal screen captures"
  - "bots ui screenshots"
  - "bots ui terminal captures"
importance_tier: "normal"
contextType: "reference"
version: 1.9.3.0
---

# Terminal screen captures

One picture shows every main screen of the bots terminal app, eight in a wide window and four in a narrow one.

![Contact sheet of the bots terminal app with eight wide screens and four narrow screens](../contact-sheet.png)

## 1. OVERVIEW

### Purpose

This page says what each picture on the sheet shows and how to draw the sheet again after the screen changes. The single pictures stand with their page in the [design system](../../../app/design-system/README.md). Every other state has its own picture there.

### Usage

Read the sheet beside the table in section 2. Follow section 3 to replace it.

### Where the pictures come from

- The pictures are drawn from the frames that the crate tests record, so no browser and no window opens.
- The frames hold invented fixture data, never a real bot.
- The set is dark only, the one theme the screen draws.

---

## 2. THE PICTURES

| Picture | Shows |
|---|---|
| [`conversation-reply`](../../../app/design-system/pages/conversation/screenshots/conversation-reply.png) | A conversation with a reply and the input |
| [`question`](../../../app/design-system/pages/question/screenshots/question.png) | A question a bot waits on |
| [`bots-list`](../../../app/design-system/pages/bots-list/screenshots/bots-list.png) | The bots list in the place of the input |
| [`run-detail`](../../../app/design-system/pages/run-detail/screenshots/run-detail.png) | A run's page |
| [`command-menu`](../../../app/design-system/pages/command-menu/screenshots/command-menu.png) | The command menu |
| [`first-run`](../../../app/design-system/pages/first-run/screenshots/first-run.png) | The page of a repository with no bot |
| [`health`](../../../app/design-system/pages/health/screenshots/health.png) | The health list |
| [`settings`](../../../app/design-system/pages/settings/screenshots/settings.png) | The settings list |
| [`conversation-narrow`](../../../app/design-system/pages/conversation/screenshots/conversation-narrow.png) | A conversation in a narrow window |
| [`question-narrow`](../../../app/design-system/pages/question/screenshots/question-narrow.png) | A question in a narrow window |
| [`bots-list-narrow`](../../../app/design-system/pages/bots-list/screenshots/bots-list-narrow.png) | The bots list in a narrow window |
| [`run-detail-narrow`](../../../app/design-system/pages/run-detail/screenshots/run-detail-narrow.png) | A run's page in a narrow window |

---

## 3. DRAW THE SHEET AGAIN

Run this from the repository root after a change the screen draws differently. The tests write the frames, the first script draws the page pictures from them and the second one draws the sheet.

```bash
APP=.skilled/skills/system-skilled-bots/app
cargo test --locked --manifest-path "$APP/Cargo.toml" --test gallery --test golden --no-fail-fast
python3 "$APP/scripts/component_pictures.py" "$APP/target/tmp"
python3 "$APP/scripts/contact_sheet.py"
```

The first command fails while a page picture is older than its frame. It writes the frames all the same, so go on with the second one. Both scripts need Pillow. The last one writes `contact-sheet.png` over the old one and prints its size. It stops with exit 1 and names the page picture when one is missing.

Look at the new sheet, then commit it with the page pictures.
