---
title: "SMS channel setup"
description: "The steps only the operator can do for an SMS channel through Twilio, what bots setup channel sms does, its vault names, the keyword rule and how remove undoes it."
trigger_phrases:
  - "sms channel setup"
  - "bots channel setup sms"
  - "twilio sms webhook"
importance_tier: "normal"
contextType: "reference"
version: 1.0.2.0
---

# SMS channel setup

This is the sheet `bots setup channel sms` prints, and it lists the steps only the operator can do. Setup does the rest after a typed yes. SMS is answer-only: a linked phone answers a prompt by its number, and a text never starts a run or talks to a bot.

## Manual steps

1. Create a Twilio account and buy a number that can send and receive SMS. Every text costs a fee, and a US number needs A2P 10DLC registration before carriers deliver its texts. Read Twilio's current pricing page first, because the fees change.
2. Copy the account SID and the auth token from the Twilio console. Setup asks for each with echo off.
3. Route a public https hostname on the VM's ingress, a named tunnel or a TLS proxy, to `http://127.0.0.1:8788`, the loopback port the SMS listener binds.
4. In the Twilio console, set the number's incoming message webhook to that public address, method POST. Setup asks for the same address with echo off, because Twilio signs every request over the exact address it calls.
5. Keep your phone ready: setup prints a link code, and you text it to the Twilio number within five minutes.

## What setup does

- Prompts the auth token, the account SID, the Twilio number and the webhook address, each with echo off, and stores each in the vault.
- Probes the stored values without a network call: the webhook address must be https.
- Adds you as the roster owner when the roster is empty, installs the `listen:sms` job and prints the link code.

## Answers by number only

- A prompt sent by SMS lists numbered choices, and a yes or no prompt asks for 1 or 2.
- Only a text that is one bare number answers. STOP, START, HELP, every other word and a number with anything beside it, such as `1st` or `1.5`, answer nothing.
- To decline a prompt whose options have no decline, answer it on the host with `bots answer`.
- A number with no link, a wrong code or a stray word gets no reply, and a linked phone gets at most 3 refusal replies an hour.
- A bot's `sms:` target must be a linked phone. Setup texts nothing else, and delivery to any other number is refused.

## Vault names

- `sms` holds the auth token.
- `sms-account-sid` holds the account SID.
- `sms-from` holds the Twilio number every text is sent from.
- `sms-webhook-url` holds the public address Twilio calls.
- A different base name comes from `--secret <name>`.

## Remove

- `bots setup channel sms --remove` unlinks the phone, uninstalls the `listen:sms` job and forgets only the secrets setup stored, after one typed yes.
- It cannot release the Twilio number, clear its webhook or remove the ingress route. Those lines are printed as manual steps.
