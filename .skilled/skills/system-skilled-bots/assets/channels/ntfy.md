---
title: "ntfy channel setup"
description: "The steps only the operator can do for an ntfy channel, what bots channel setup ntfy does, its vault names and how remove undoes it."
trigger_phrases:
  - "ntfy channel setup"
  - "bots channel setup ntfy"
  - "ntfy deny-all server"
importance_tier: "normal"
contextType: "reference"
version: 1.0.1.0
---

# ntfy channel setup

This is the sheet `bots channel setup ntfy` prints, and it lists the steps only the operator can do. Setup does the rest after a typed yes. ntfy is send-only: a notice carries a short title and your deep link, never the prompt, and nothing is answered from it.

## Manual steps

1. Pick the ntfy server. On your own server set `auth-default-access: deny-all` in its server.yml, see `https://docs.ntfy.sh/config/`. Setup refuses a server that lets anyone read or publish to a topic.
2. Create a user on the server with ntfy user add, give it read and write access to your notice topic with ntfy access, then create an access token with ntfy token add. Setup asks for the token with echo off.
3. Keep the server address ready, an https address, or http only to 127.0.0.1 or [::1] on this machine. Setup asks for it with echo off.
4. Pick the deep link a notice opens, an https address such as your bot's chat link. Setup asks for it with echo off.
5. Install the ntfy app on your phone, sign in to the server as that user and subscribe to the topic.
6. Name the topic in a bot's delivery targets, for example `ntfy:skilled-alerts`.

## What setup does

- Prompts the access token, the server address and the deep link, each with echo off, and stores each in the vault.
- Probes the server before it saves the channel: an anonymous read and an anonymous publish of an unused topic must both be refused, then the token must name a user.
- Installs the `listen:ntfy` job, which keeps the listener alive so queued notices go out on its tick.
- Takes no link code and adds no roster owner, because nothing comes back on this channel.

## Vault names

- `ntfy` holds the access token.
- `ntfy-server` holds the server address.
- `ntfy-link` holds the deep link every notice opens.
- A different base name comes from `--secret <name>`.

## Remove

- `bots channel setup ntfy --remove` uninstalls the `listen:ntfy` job and forgets only the secrets setup stored, after one typed yes.
- It cannot undo the user, the token or the topic on the server. That line is printed as a manual step, because those live on the server.
