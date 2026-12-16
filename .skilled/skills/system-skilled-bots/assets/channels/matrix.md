---
title: "Matrix channel setup"
description: "The steps only the operator can do for a Matrix channel, what bots channel setup matrix does, its vault names, the encryption limit and how remove undoes it."
trigger_phrases:
  - "matrix channel setup"
  - "bots channel setup matrix"
  - "matrix access token"
importance_tier: "normal"
contextType: "reference"
version: 1.0.3.0
---

# Matrix channel setup

This is the sheet `bots channel setup matrix` prints, and it lists the steps only the operator can do. Setup does the rest after a typed yes. The bot reads and writes rooms without end-to-end encryption only.

## Manual steps

1. Create a separate account for the bot on a Matrix homeserver you trust, your own or a public one.
2. Sign the bot account in once and copy its access token. Signing that session out revokes the token, so leave it signed in. Setup asks for the token with echo off.
3. Keep the homeserver address ready, an https address, or http only to 127.0.0.1 or [::1] on this machine. Setup asks for it with echo off.
4. From your own account, start a direct chat with the bot with encryption off. The bot joins it once setup prints a link code, if the chat was opened no more than 15 minutes before the code and no other direct chat waits for the bot. It never joins an invite from anyone else, or a room with a third person in it. If setup says several direct chats qualified, reject the others from the bot account and run it again. To keep anyone else's invite out, store your own Matrix user id first: run `bots secret set matrix-operator` and give your id, such as `@you:example.org`, when it prompts. Only a direct chat you open is then joined.
5. When setup prints a link code, send it to the bot in that room. Keep the room to the two of you: the bot neither reads nor sends in a room that holds anyone else. Five wrong codes spend the code, whichever room sends them, and nothing links for the five minutes after, so send the code in the chat you mean to link and nowhere else.

## What setup does

- Prompts the access token and the homeserver address, each with echo off, and stores each in the vault.
- Probes the homeserver and reads the bot's user id from the probe.
- Installs the `listen:matrix` job, which keeps the listener alive.
- Prints the link code and the bot's user id, then waits for the room to link. When several direct chats qualify it joins none and prints who opened them, with the two ways past it.

## Encryption

- The bot has no crypto store, so it cannot read or write an end-to-end encrypted room.
- An encrypted room gets one line saying so, and nothing it sends is taken. No prompt, notice or reply is ever sent into it.
- A room that turned encryption on stays refused, because Matrix never turns it off. Start a new direct chat with encryption off.

## Vault names

- `matrix` holds the bot account's access token.
- `matrix-homeserver` holds the homeserver address.
- `matrix-operator` optionally holds your own Matrix user id, such as `@you:example.org`. Set it with `bots secret set matrix-operator` before a link code is issued, and only a direct chat you open is joined.
- A different base name comes from `--secret <name>`, and the operator value then takes that name with `-operator`.

## Remove

- `bots channel setup matrix --remove` uninstalls the `listen:matrix` job, unlinks the room and forgets only the secrets setup stored, after one typed yes.
- It cannot undo the bot account. That line is printed as a manual step, because only the homeserver can sign the account out or deactivate it.
