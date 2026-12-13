---
title: "Web push channel setup"
description: "The steps only the operator can do for a web push channel, what bots channel setup webpush does, its vault names and how remove undoes it."
trigger_phrases:
  - "web push channel setup"
  - "bots channel setup webpush"
  - "web push home screen page"
importance_tier: "normal"
contextType: "reference"
version: 1.0.1.0
---

# Web push channel setup

This is the sheet `bots channel setup webpush` prints, and it lists the steps only the operator can do. Setup does the rest after a typed yes. A web push notice carries a title and a link to a small page this host serves, never the prompt. You answer on that page, and each answer button works once.

## Manual steps

1. Give the page an https hostname through the VM's named tunnel or TLS proxy, forwarding to `127.0.0.1:8789` on this host. The page server binds loopback only and never serves plain http to the network.
2. Keep that origin ready, for example `https://push.example.com`, with no path. Setup asks for it with echo off.
3. Open the origin on the phone. On an iPhone, add the page to the home screen first, because iOS only lets a home screen web app take push notices.
4. When setup prints a link code, enter it on the page with a group name such as `phone` and turn on notices.
5. Name the group in a bot's delivery targets, for example `webpush:phone`.

## What setup does

- Makes the token key and the VAPID key on this host and stores both in the vault without ever printing them.
- Prompts the page origin with echo off and stores it in the vault, then checks all three values.
- Adds you as the roster owner when the roster is empty, because an answer from the page is checked against the roster.
- Installs the `listen:webpush` job, which serves the page on loopback and sends queued notices on its tick.
- Prints a link code that the page takes when the phone subscribes, so only a device you linked gets notices and its answers are made as you.

## Vault names

- `webpush` holds the token key that signs each single-use answer token.
- `webpush-vapid` holds the VAPID private key push services know this host by.
- `webpush-origin` holds the page's https origin every notice links to.
- A different base name comes from `--secret <name>`.

## Remove

- `bots channel setup webpush --remove` unlinks the device, uninstalls the `listen:webpush` job and forgets only the secrets setup stored, after one typed yes.
- It cannot remove the page from the phone or the hostname from the ingress. That line is printed as a manual step.
