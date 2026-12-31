---
title: ntfy channel setup
description: The steps only the operator can do for an ntfy channel, what bots setup channel ntfy does, its vault names and how remove undoes it.
trigger_phrases:
  - "ntfy channel setup"
  - "bots channel setup ntfy"
  - "ntfy deny-all server"
importance_tier: normal
contextType: general
version: 1.0.5.0
---

# ntfy channel setup

Open this before you connect ntfy to your bots.

## 1. OVERVIEW

### Purpose

The sheet holds the steps only the operator can do. Setup does the rest after a typed yes.

A notice carries a short title and your deep link, never the prompt. Prompts can be answered from the phone only after step 7 links a reply topic.

### Usage

Run `bots setup channel ntfy`. It prints the steps of section 2 before it starts its own work, so follow them in that order.

---

## 2. MANUAL STEPS

1. Pick the ntfy server. On your own server set `auth-default-access: deny-all` in its server.yml, see `https://docs.ntfy.sh/config/`. Setup refuses a server that lets anyone read or publish to a topic.
2. Create a user on the server with ntfy user add, give it read and write access to your notice topic with ntfy access, then create an access token with ntfy token add. Setup asks for the token with echo off.
3. Keep the server address ready, an https address, or http only to 127.0.0.1 or [::1] on this machine. Setup asks for it with echo off.
4. Pick the deep link a notice opens, an https address such as your bot's chat link. Setup asks for it with echo off.
5. Install the ntfy app on your phone, sign in to the server as that user and subscribe to the topic.
6. Name the topic in a bot's delivery targets, for example `ntfy:skilled-alerts`.
7. To answer prompts from the phone, run `bots channel link ntfy` on the host once setup has run. It changes nothing setup made. It makes a reply topic and prints it. On the server let everyone publish to that topic and nobody read it with `ntfy access everyone <reply topic> write-only`, and give the user from step 2 read access to it. A prompt notice then carries up to three buttons, each a single-use answer for one choice.

---

## 3. WHAT SETUP DOES

- Prompts the access token, the server address and the deep link, each with echo off, and stores each in the vault.
- Probes the server before it saves the channel: an anonymous read and an anonymous publish of an unused topic must both be refused, then the token must name a user.
- Installs the `listen:ntfy` job, which keeps the listener alive so queued notices go out on its tick.
- Takes no link code and adds no roster owner. `bots channel link ntfy` links the reply topic to a roster actor later, on the host, with no code.

---

## 4. VAULT NAMES

- `ntfy` holds the access token.
- `ntfy-server` holds the server address.
- `ntfy-link` holds the deep link every notice opens.
- `ntfy-reply` and `ntfy-answer-key` hold the reply topic and the key that signs answer tokens, made by `bots channel link ntfy`.
- A different base name comes from `--secret <name>`.

---

## 5. REMOVE

- `bots setup channel ntfy --remove` uninstalls the `listen:ntfy` job and forgets only the secrets setup stored, after one typed yes.
- `bots channel unlink ntfy` removes the reply-topic link and turns the channel off, as unlink does for any channel, and `bots secret forget ntfy-reply` and `bots secret forget ntfy-answer-key` drop the two values it made.
- It cannot undo the user, the token or the topic on the server. That line is printed as a manual step, because those live on the server.
