---
title: Discord channel setup
description: The steps only the operator can do for a Discord channel, what bots setup channel discord does, its vault names and how remove undoes it.
trigger_phrases:
  - "discord channel setup"
  - "bots channel setup discord"
  - "discord bot token"
importance_tier: normal
contextType: general
version: 1.0.2.0
---

# Discord channel setup

Open this before you connect Discord to your bots.

## 1. OVERVIEW

### Purpose

The sheet holds the steps only the operator can do. Setup does the rest after a typed yes.

### Usage

Run `bots setup channel discord`. It prints the steps of section 2 before it starts its own work, so follow them in that order.

---

## 2. MANUAL STEPS

1. Open the Discord developer portal at `https://discord.com/developers/applications` and create an application.
2. Under Bot, reset the token and keep it. Setup asks for it with echo off. Leave the Message Content Intent off, because the bot reads only direct messages and messages that mention it.
3. Under OAuth2, build an install link with the bot scope and the View Channels, Send Messages and Read Message History permissions, and add the bot to a server you are in.
4. Open a direct message with the bot from that server's member list.
5. When setup prints a link code, send the code to the bot in that direct message.

---

## 3. WHAT SETUP DOES

- Prompts the bot token with echo off and stores it in the vault.
- Probes the bot over REST and reads its username from the probe. The probe opens no Gateway connection, so it spends none of Discord's 1,000 daily identifies.
- Installs the `listen:discord` job, which keeps the listener alive. A relaunched listener resumes its session instead of identifying again.
- Prints the link code, then waits for the direct message to link.

---

## 4. VAULT NAMES

- `discord` holds the bot token.
- A different base name comes from `--secret <name>`.

---

## 5. REMOVE

- `bots setup channel discord --remove` uninstalls the `listen:discord` job, unlinks the chat and forgets only the secrets setup stored, after one typed yes.
- It cannot undo the application itself. That line is printed as a manual step, because only the developer portal can delete it.
- The listener's session file and its identify count stay, so a channel set up again keeps counting toward the same daily limit.
