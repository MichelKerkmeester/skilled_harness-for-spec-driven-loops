---
title: Slack channel setup
description: The steps only the operator can do for a Slack channel, what bots setup channel slack does, its vault names and how remove undoes it.
trigger_phrases:
  - "slack channel setup"
  - "bots channel setup slack"
  - "slack app tokens"
importance_tier: normal
contextType: general
version: 1.0.2.0
---

# Slack channel setup

Open this before you connect Slack to your bots.

## 1. OVERVIEW

### Purpose

The sheet holds the steps only the operator can do. Setup does the rest after a typed yes.

### Usage

Run `bots setup channel slack`. It prints the steps of section 2 before it starts its own work, so follow them in that order.

---

## 2. MANUAL STEPS

1. Open the create link setup prints, which carries the shipped manifest, and create the app.
2. Install the app to your workspace and copy its bot token, which starts with xoxb-.
3. Under Basic Information, generate an app-level token with the connections:write scope. It starts with xapp-.
4. Setup asks for both tokens with echo off. When it prints a link code, send the code to the app in a direct message.

---

## 3. WHAT SETUP DOES

- Prints the prefilled create link `https://api.slack.com/apps?new_app=1&manifest_yaml=<encoded>`, which carries the shipped manifest.
- Prompts the app-level token and the bot token with echo off and stores each in the vault.
- Prints the link code, installs the `listen:slack` job and waits for the app to link.

---

## 4. VAULT NAMES

- `slack` holds the app-level token that starts with xapp- and carries the connections:write scope.
- `slack-bot` holds the bot token that starts with xoxb-.
- A different base name comes from `--secret <name>`.

---

## 5. REMOVE

- `bots setup channel slack --remove` uninstalls the `listen:slack` job, unlinks the chat and forgets only the secrets setup stored, after one typed yes.
- It cannot undo the app you created in Slack. That line is printed as a manual step, because the app and its install belong to your workspace.
