---
title: Email channel setup
description: The steps only the operator can do for an email channel, what bots setup channel email does, its vault names, the trust rule and how remove undoes it.
trigger_phrases:
  - "email channel setup"
  - "bots channel setup email"
  - "email authserv-id"
importance_tier: normal
contextType: general
version: 1.0.5.0
---

# Email channel setup

Open this before you connect email to your bots.

## 1. OVERVIEW

### Purpose

The sheet holds the steps only the operator can do. Setup does the rest after a typed yes.

Email is answer-only: a reply can answer a prompt it was sent, and no mail ever starts a run or talks to a bot.

No mail library is approved for the runtime yet. Until one is, setup stores your values and then stops at the probe with `email-client-missing`, and the listener does not start.

### Usage

Run `bots setup channel email`. It prints the steps of section 2 before it starts its own work, so follow them in that order.

---

## 2. MANUAL STEPS

1. Create a mailbox for the bot, or pick one you already have, with IMAP and SMTP access. A mailbox of its own keeps the bot's mail apart from yours.
2. Create an app password for that mailbox at your mail provider. Setup asks for it with echo off.
3. Find your mail server's authserv-id: open a mail you received in that mailbox, show its original headers, and read the first word after `Authentication-Results:` in the topmost such header, for example `mx.google.com`. If that header starts with a result such as `spf=pass` instead, as Microsoft 365 writes it, your server names itself nowhere, so enter `none`. Use `none` only for a cloud-only Exchange Online mailbox that receives mail straight from the internet, with no inbound connectors or hybrid routing: on any path that leaves a mail unstamped, only the prompt reference protects an answer. Setup and the listener print this warning whenever the stored authserv-id is `none`, whether setup stored it or `bots secret set` did.
4. Note the IMAP server and the SMTP submission server, each as `host` or `host:port`. Without a port, IMAP uses 993 and SMTP uses 465.
5. Make sure the address you will answer from signs its outgoing mail with DKIM for its own domain. Most hosted mail providers do this by default.
6. When setup prints a link code, email it alone on the first line from the address you will answer from to the bot's mailbox, within five minutes. Six digits sent while no code waits are ignored.

---

## 3. WHAT SETUP DOES

- Prompts the app password, the mailbox address, the authserv-id, the IMAP server and the SMTP server, each with echo off, and stores each in the vault.
- Makes a reference key, 256 random bits that nobody types or sees, and stores it in the vault. It keys the reference each prompt mail carries and nothing else.
- Installs the `listen:email` job, which reads the inbox over IMAP IDLE and issues the IDLE again every 29 minutes.
- Trusts a mail only when the topmost `Authentication-Results` header carries your authserv-id and holds a `dkim=pass` signed for the From address's own domain. A `dmarc=pass` alone is not enough, because DMARC can pass on SPF or on a sibling domain. Any other instance of that header is ignored. With `none` stored, only a topmost header that names no server is read, and one that names any server is refused.
- Answers a prompt only from a linked address, only with the prompt's reference in the reply, and only when the first line of the plain-text body is a bare number, YES or NO.
- Never writes to an address that failed the check or is not linked, and never answers an automatic reply.

---

## 4. VAULT NAMES

- `email` holds the app password.
- `email-address` holds the bot's mailbox address, the From of every notice.
- `email-authserv-id` holds the authserv-id your mail server writes.
- `email-imap` and `email-smtp` hold the two servers.
- `email-reference-key` holds the reference key setup made. Rotating it leaves every open prompt unanswerable by mail; answer those on the host.
- A different base name comes from `--secret <name>`.

---

## 5. REMOVE

- `bots setup channel email --remove` uninstalls the `listen:email` job, unlinks the address and forgets only the secrets setup stored, after one typed yes.
- It cannot revoke the app password or delete the mailbox. That line is printed as a manual step, because both live at your mail provider.
