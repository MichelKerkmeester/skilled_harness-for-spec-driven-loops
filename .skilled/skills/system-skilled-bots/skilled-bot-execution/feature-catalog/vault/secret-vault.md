---
title: "Secret vault"
description: "Stores a named secret in the OS keychain or a 0600 file, hands it to one bot as an environment key and redacts it from everything a run prints."
trigger_phrases:
  - "secret vault"
  - "bots secret"
  - "store a bot secret"
  - "redact a secret from run output"
version: 1.0.8.0
---

# Secret vault (bots secret set, list, forget)

## 1. OVERVIEW

Stores a named secret in the OS keychain or a 0600 file, hands it to one bot as an environment key and redacts it from everything a run prints.

A bot body never holds a credential. The operator stores the value once and the bot names it in `secrets`, so the value reaches the child under one prefixed key. Every stored value also guards every run, because a child that prints its environment is the commonest way a value leaves a machine, and any bot child runs as the same OS user.

---

## 2. HOW IT WORKS

`bots secret set <name>` reads the value from a prompt with echo off or from one piped line and never from an argument, so the value enters no shell history and no process listing. `--store` picks the keychain or a 0600 file, and the keychain is the default when the host has one. `bots secret list` prints each name with its store and its two timestamps and never a value, and `bots secret forget <name>` drops the name from the index and then from both stores, so a second forget of the same name exits 0 and reads `was not held`. A name outside the grammar is refused `secret-name-invalid` with exit 2. An empty value is refused `secret-empty` and a closed stdin is refused `secret-no-input`. A store that cannot be read is refused `secret-store-unreadable` with exit 4 rather than read as empty.

The keychain holds one item per name under the service `skilled-bots`, filed under the account `<name>@<scope>` where the scope is a hash of the secrets folder's real path, so two identities never read each other's item. The value is stored as the lowercase hex of its UTF-8 bytes, because the macOS read prints a printable password as it is and any other as hex. The file store writes `<name>.value` at 0600 inside the identity's `secrets` folder, and the 0600 `index.json` beside it records the backend, both timestamps and who set the entry. A set writes the value, reads it back and only then records it, so a row never claims a value the backend did not keep. Both writers hold `index.lock`, and a lock whose owner is gone or older than a minute is reclaimed. Every keychain call is killed after ten seconds, and a macOS value whose keychain line would pass 4095 bytes is refused with a pointer to `--store file`.

`secrets` in a `BOT.md` names one entry. The runner resolves it after the precheck and passes the value to the child as `SKILLED_BOT_SECRET_<NAME>`, the name upper-cased with each hyphen turned into an underscore. It records the name on `posture.secretsUsed` and never the value. A name the store does not hold is refused `secret-unknown` before dispatch, and a name outside the grammar is refused `secret-name-invalid` when the definition is read. After the run, every stored value is searched for in the child's two streams, in every file of the run and receipt folders and in the decoded answer. The search covers the plain, hex, base64, URL-encoded and JSON-escaped forms, and each stretch becomes `[redacted: <name>]`. A value of several lines is also found line by line, for each line of 16 or more characters, and with either line end, as plain text and JSON-escaped. A run that matched records `secret-in-output` and its delivery is withheld. A body, a memory block or a resumed question that holds a stored value is refused `body-secret` before any child starts. A value shorter than eight characters is never searched for. `bots secret set` stores it and warns on stderr that it is not hidden, and a run that uses one opens its steps with a note that names the secret and never holds its value. A bot child may run `bots secret list` but not `set` or `forget`, which exit 2 with `child-write-refused`.

A bot that sets `secret_max_age` in its `BOT.md` also gets an old-secret note in `bots status --ready`. The key is off when it is absent, `null` or `false`. `true` means 365 days and a whole number from 1 to 3650 sets the limit. Any other value is refused `secret_max_age-invalid`. When the vault row of the bot's `secrets` name is older than the limit, the report adds a note that starts with `secret-old` and names the secret, its age in whole days and the limit. The note ends with `bots secret set <name>`. It is built from the index row alone, so no value is read for it, and like every note it never changes ready, the gaps or the exit code.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/bin/bots.cjs` | Handler | The `secret` verb group: set, list and forget, the stdin reader and the child-write refusal |
| `.skilled/skills/system-skilled-bots/backend/lib/secrets.ts` | Shared | The vault store: the name grammar, the keychain and file backends, the index and its lock |
| `.skilled/skills/system-skilled-bots/backend/lib/secret-matcher.ts` | Shared | The one-pass multi-value matcher the literal check and the post-run scan share |
| `.skilled/skills/system-skilled-bots/backend/lib/runner.ts` | Shared | The `secrets` resolution, the prefixed environment key and the post-run redaction |
| `.skilled/skills/system-skilled-bots/backend/lib/dispatch.ts` | Shared | The known-secret map and the secret-literal detector |
| `.skilled/skills/system-skilled-bots/backend/lib/definition.ts` | Shared | The `secrets` and `secret_max_age` fields and their refusals |
| `.skilled/skills/system-skilled-bots/backend/lib/readiness.ts` | Shared | The readiness report and its old-secret note |
| `.skilled/skills/system-skilled-bots/backend/lib/state-root.ts` | Shared | The identity's `secrets` folder |
| `.skilled/skills/system-skilled-bots/backend/lib/delivery.ts` | Shared | The withheld delivery a `secret-in-output` run records |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/tests/secrets.vitest.ts` | Vitest | The name grammar, both backends, the index, the lock, the injection, the refusals and the post-run scan |
| `.skilled/skills/system-skilled-bots/backend/tests/readiness.vitest.ts` | Vitest | The readiness report, its gaps, its notes and the old-secret note |
| `.skilled/skills/system-skilled-bots/backend/tests/secret-matcher.vitest.ts` | Vitest | The one-pass matcher against a per-value scan |
| `.skilled/skills/system-skilled-bots/backend/tests/runner.vitest.ts` | Vitest | The `secret-in-output` record and the `body-secret` refusal |
| `.skilled/skills/system-skilled-bots/backend/tests/dispatch.vitest.ts` | Vitest | The secret-literal detector over the environment and the dotenv files |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/vault/secret-set-and-list.md` | Manual playbook | BOT-053 Secret set reads stdin, list prints no value and forget is idempotent |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/vault/secret-reaches-child.md` | Manual playbook | BOT-054 A named secret reaches the child environment and the record names it |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/vault/secret-in-output-redacted.md` | Manual playbook | BOT-055 A secret printed by the child is redacted and the run is not delivered |

---

## 4. SOURCE METADATA

- Group: Vault
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `vault/secret-vault.md`

Related references:
- [../runs/executor-posture-and-secret-guard.md](../runs/executor-posture-and-secret-guard.md) - the guard that refuses a body holding a stored value
- [../operator-loop/messaging-channels.md](../operator-loop/messaging-channels.md) - the channel credentials the vault holds
