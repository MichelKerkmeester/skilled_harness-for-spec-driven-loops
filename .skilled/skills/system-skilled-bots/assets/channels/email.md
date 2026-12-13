---
title: "Email channel setup"
description: "The steps only the operator can do for an email channel, what bots channel setup email does, its vault names, the trust rule and how remove undoes it."
trigger_phrases:
  - "email channel setup"
  - "bots channel setup email"
  - "email authserv-id"
importance_tier: "normal"
contextType: "reference"
version: 1.0.1.0
---

# Email channel setup

This is the sheet `bots channel setup email` prints, and it lists the steps only the operator can do. Setup does the rest after a typed yes. Email is answer-only: a reply can answer a prompt it was sent, and no mail ever starts a run or talks to a bot.

No mail library is approved for the runtime yet. Until one is, setup stores your values and then stops at the probe with `email-client-missing`, and the listener does not start.

## Manual steps

1. Create a mailbox for the bot, or pick one you already have, with IMAP and SMTP access. A mailbox of its own keeps the bot's mail apart from yours.
2. Create an app password for that mailbox at your mail provider. Setup asks for it with echo off.
3. Find your mail server's authserv-id: open a mail you received in that mailbox, show its original headers, and read the first word after `Authentication-Results:` in the topmost such header, for example `mx.google.com`. If that header starts with a result such as `spf=pass` instead, as Microsoft 365 writes it, your server names itself nowhere, so enter `none`.
4. Note the IMAP server and the SMTP submission server, each as `host` or `host:port`. Without a port, IMAP uses 993 and SMTP uses 465.
5. Make sure the address you will answer from signs its outgoing mail with DKIM for its own domain. Most hosted mail providers do this by default.
6. When setup prints a link code, email it alone on the first line from the address you will answer from to the bot's mailbox, within five minutes. Six digits sent while no code waits are ignored.

## What setup does

- Prompts the app password, the mailbox address, the authserv-id, the IMAP server and the SMTP server, each with echo off, and stores each in the vault.
- Installs the `listen:email` job, which reads the inbox over IMAP IDLE and issues the IDLE again every 29 minutes.
- Trusts a mail only when the topmost `Authentication-Results` header carries your authserv-id and holds a `dkim=pass` signed for the From address's own domain, or a `dmarc=pass` for it. Any other instance of that header is ignored. With `none` stored, only a topmost header that names no server is read, and one that names any server is refused.
- Answers a prompt only from a linked address, only with the prompt's reference in the reply, and only when the first line of the plain-text body is a bare number, YES or NO.
- Never writes to an address that failed the check or is not linked, and never answers an automatic reply.

## Vault names

- `email` holds the app password.
- `email-address` holds the bot's mailbox address, the From of every notice.
- `email-authserv-id` holds the authserv-id your mail server writes.
- `email-imap` and `email-smtp` hold the two servers.
- A different base name comes from `--secret <name>`.

## Remove

- `bots channel setup email --remove` uninstalls the `listen:email` job, unlinks the address and forgets only the secrets setup stored, after one typed yes.
- It cannot revoke the app password or delete the mailbox. That line is printed as a manual step, because both live at your mail provider.
