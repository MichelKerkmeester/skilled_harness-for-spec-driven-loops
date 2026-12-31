---
title: Microsoft Teams channel setup
description: The steps only the operator can do for a Microsoft Teams channel, what bots setup channel teams does, its vault names and how remove undoes it.
trigger_phrases:
  - "teams channel setup"
  - "bots channel setup teams"
  - "teams bot messaging endpoint"
importance_tier: normal
contextType: general
version: 1.0.2.0
---

# Microsoft Teams channel setup

Open this before you connect Microsoft Teams to your bots.

## 1. OVERVIEW

### Purpose

The sheet holds the steps only the operator can do. Setup does the rest after a typed yes.

Teams delivers a chat only to a public HTTPS endpoint, so this channel needs the host's own ingress, a named tunnel or a TLS proxy, and an Azure tenant. Registering the bot may cost money.

### Usage

Run `bots setup channel teams`. It prints the steps of section 2 before it starts its own work, so follow them in that order.

---

## 2. MANUAL STEPS

1. Create a single-tenant Azure Bot resource in your Azure tenant, see `https://learn.microsoft.com/en-us/azure/bot-service/bot-service-quickstart-registration`. New bots can no longer be multi-tenant.
2. Copy the app id, the tenant id and a client secret (the app password) of the bot's app registration. Setup asks for each with echo off.
3. Give the listener an HTTPS hostname through your named tunnel or TLS proxy: forward `https://<hostname>/api/messages` to `http://127.0.0.1:8790/api/messages`. Setup builds no tunnel for this channel.
4. In the Azure Bot's configuration set the messaging endpoint to `https://<hostname>/api/messages`, then turn on the Microsoft Teams channel.
5. Build a Teams app package for the bot id and upload it to Teams, or have your tenant admin allow it, then open a chat with the bot.
6. When setup prints a link code, send the code to the bot in a one-to-one Teams chat.

---

## 3. WHAT SETUP DOES

- Prompts the app password, the app id and the tenant id, each with echo off, and stores each in the vault.
- Installs the `listen:teams` job, which listens on `127.0.0.1:8790` only and prints the address your ingress must forward to.
- Checks every inbound call's Bot Framework token: the signature against Microsoft's published keys, the issuer, the audience (your app id) and the lifetime. A call that fails any check is refused with 401.
- Answers a prompt with an Adaptive Card whose buttons post the answer back, and replaces the card with the answer line once it is answered.

---

## 4. VAULT NAMES

- `teams` holds the app password, the client secret of the app registration.
- `teams-app-id` holds the app id, the audience every inbound token must name.
- `teams-tenant-id` holds the tenant id the bot is registered in.
- A different base name comes from `--secret <name>`.

---

## 5. REMOVE

- `bots setup channel teams --remove` uninstalls the `listen:teams` job, unlinks the chat and forgets only the secrets setup stored, after one typed yes.
- It cannot undo the Azure Bot resource, the app registration, the Teams app or your ingress rule. That line is printed as a manual step, because those live in your Azure tenant and on your host.
