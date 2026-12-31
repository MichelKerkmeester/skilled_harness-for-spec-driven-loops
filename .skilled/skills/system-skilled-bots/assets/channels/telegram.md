---
title: Telegram channel setup
description: The steps only the operator can do for a Telegram channel, what bots setup channel telegram does, its vault names and how remove undoes it.
trigger_phrases:
  - "telegram channel setup"
  - "bots channel setup telegram"
  - "botfather token"
importance_tier: normal
contextType: general
version: 1.0.2.0
---

# Telegram channel setup

Open this before you connect Telegram to your bots.

## 1. OVERVIEW

### Purpose

The sheet holds the steps only the operator can do. Setup does the rest after a typed yes.

### Usage

Run `bots setup channel telegram`. It prints the steps of section 2 before it starts its own work, so follow them in that order.

---

## 2. MANUAL STEPS

1. Open BotFather at `https://t.me/BotFather` and send /newbot.
2. Give the bot a name, then a username that ends in bot.
3. Keep the token BotFather replies with. Setup asks for it with echo off.
4. When setup prints a link code, open the bot's t.me link it prints and send the code to the bot.

---

## 3. WHAT SETUP DOES

- Prompts the bot token with echo off and stores it in the vault.
- Probes the bot and reads its username from the probe.
- Prints the link code and `https://t.me/<username>`, then waits for the chat to link.
- Installs the `listen:telegram` job, which keeps the listener alive.

---

## 4. VAULT NAMES

- `telegram` holds the bot token BotFather gave you.
- A different base name comes from `--secret <name>`.

---

## 5. REMOVE

- `bots setup channel telegram --remove` uninstalls the `listen:telegram` job, unlinks the chat and forgets only the secrets setup stored, after one typed yes.
- It cannot undo the bot itself. That line is printed as a manual step, because only BotFather can delete or rename a bot.
