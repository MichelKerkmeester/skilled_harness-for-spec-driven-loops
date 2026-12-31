---
title: Channel setup assets
description: The step sheets and the Slack app manifest that bots setup channel prints and uses, with what each file holds.
trigger_phrases:
  - "channel setup assets"
  - "channel step sheets"
  - "slack app manifest file"
importance_tier: normal
contextType: general
version: 1.0.0.0
---

# Channel setup assets

Open this before you edit a step sheet or the Slack manifest.

## 1. OVERVIEW

### Purpose

These files are what `bots setup channel <channel>` prints and uses. The step sheets are the text it prints for the steps no program can do. The Slack manifest is what its create link carries.

### Usage

Find the file in section 2, then read section 3 before you change it.

---

## 2. FILES

| File | What it holds |
|---|---|
| `slack-app-manifest.yaml` | Socket Mode on, the Messages tab on, interactivity on, bot scopes `chat:write`, `files:write` and `im:history`, bot event `message.im` |
| `telegram.md` | The manual steps, what setup does, the vault names and how remove undoes it for Telegram |
| `slack.md` | The manual steps, what setup does, the vault names and how remove undoes it for Slack |
| `signal.md` | The manual steps, what setup does, the vault names and how remove undoes it for Signal |
| `whatsapp.md` | The manual steps, what setup does, the vault names and how remove undoes it for WhatsApp |
| `ntfy.md` | The manual steps, what setup does, the vault names and how remove undoes it for ntfy |
| `matrix.md` | The manual steps, what setup does, the vault names, the encryption limit and how remove undoes it for Matrix |
| `discord.md` | The manual steps, what setup does, the vault names and how remove undoes it for Discord |
| `sms.md` | The manual steps, what setup does, the vault names, the numbers-only answer rule and how remove undoes it for SMS through Twilio |
| `teams.md` | The manual steps, what setup does, the vault names and how remove undoes it for Microsoft Teams |
| `webpush.md` | The manual steps, what setup does, the vault names and how remove undoes it for web push |
| `email.md` | The manual steps, what setup does, the vault names, the trust rule and how remove undoes it for email |

---

## 3. KEEPING THEM TRUE

A sheet's "## 2. MANUAL STEPS" section is printed line by line as written, except that setup takes the backticks off each inline code span, so an address wrapped in backticks for the markdown checks reads bare in the terminal. Edit it as the operator should read it. Setup finds that section by its heading and stops at the divider under it, so the frontmatter block at the top of each sheet is never printed. A test pins the manifest scopes to the Slack methods the transport calls.
