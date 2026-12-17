---
title: "Custom pi Providers"
description: "How a custom provider would be added to pi by config in .pi/models.json rather than shipped in pi's builtin catalog, with provider-neutral key handling, verification and removal guidance."
trigger_phrases:
  - "custom pi providers"
  - "opencode-go pi config"
  - "pi models.json custom provider"
  - "add provider to pi by config"
  - "opencode-go deepseek pi config"
  - "opencode-go auth.json pi"
---

# Custom pi Providers

> Where providers wired into pi by config in `.pi/models.json` would live. No custom provider is currently declared.

---

## 1. OVERVIEW

pi (`@earendil-works/pi-coding-agent`) builds its runtime provider set from its compiled-in catalog plus every `providers.*` block in `.pi/models.json`. It does not consult a models.dev-style registry, so a provider pi does not ship can still be added here with no code, extension or CLI change. Pi reads `models.json` and `settings.json` from its agent directory (`~/.pi/agent/` by default), not from the project. On a machine where those two files are symlinks to the main checkout's `.pi/` copies, an edit made in a worktree reaches pi only after it lands in the main checkout, or in a run whose `PI_CODING_AGENT_DIR` holds the worktree's copies.

No custom provider is currently declared. `.pi/models.json` carries `sendSessionAffinityHeaders` compat overrides for `opencode-go` and `openrouter`, plus one model added to the builtin `opencode-go` provider: `muse-ember-1.1`, which Pi's shipped catalog lists only under a deprecated `-free` id. A model block like that one sits under `providers["<provider>"].models` with the provider's own id, and Pi merges it into the builtin provider without a new provider or key. Pi authenticates `opencode-go` from `~/.pi/agent/auth.json`, and OpenCode signs in to it with `opencode auth login opencode-go`.

The rest of this file is provider-neutral guidance for what a custom provider would look like if one is declared again: where it would live, how to supply its key, how to verify it and how to remove it.

---

## 2. WHERE A CUSTOM PROVIDER WOULD LIVE

A custom provider would be a `providers["<provider>"]` block in `.pi/models.json`. Its models sit under that block with the provider's own model ids. Each model the picker should show also needs an entry in `.pi/settings.json` `enabledModels` in the `provider/model` form. Without the provider block pi's picker and `--list-models` never show it. The block sets the provider's `api`, `baseURL` or equivalent connection fields, its `apiKey`, and any per-model capability or thinking settings. A model id inside the block is the provider's own form, not necessarily the selector form a dispatch uses.

---

## 3. SUPPLYING THE API KEY

No secret is stored in this repo. A custom provider's `apiKey` is pi's `!command` form, `"!security find-generic-password -s <keychain-service> -w"`, so the key comes from the macOS Keychain. pi runs the command at request time and does not cache the result, so the key is read on each request and never sits in a process environment. Three ways to provide it, in the order to prefer:

1. **macOS Keychain (recommended)**: run this once and paste the key at the prompt.

   ```bash
   security add-generic-password -U -s <keychain-service> -w
   ```

   `-w` with no value makes `security` prompt for the key, so the key never appears in shell history or in a command's arguments. `-U` updates the item when it exists, so the same command rotates the key.
2. **Environment variable**: for a machine with no Keychain, set `apiKey` back to `"${PROVIDER_API_KEY}"` and export the key in `~/.zshenv`, so non-interactive and dispatched shells inherit it too.
3. **pi login**: run `pi /login <provider>` and paste the key into the api-key dialog. pi stores it in its own auth store (`~/.pi/agent/auth.json`), separate from opencode's. Note pi does **not** import opencode's key, even where both tools hold a credential for the same account.

**Why the Keychain beats an exported variable.** An exported key sits in the environment of every process the shell starts. On macOS `pgrep -fl`, `pkill -fl` and `ps eww` print that environment next to the command line, so a routine "is pi still running" check once put the key in a session transcript. A key that lives in the Keychain is in no process environment, so those listings have nothing to show. The repository also refuses those listings for an agent, as [the dispatch hooks README](../.skilled/hooks/cli-dispatch/README.md) says. That refusal is a second layer and not a reason to keep the key in the environment.

The stored credential wins over the config value, and it is the more fragile of the two: it lives under the resolved pi agent directory, so any session running with a different `PI_CODING_AGENT_DIR` or `HOME` cannot see it. The Keychain and environment routes are the portable ones. Treat `/login` as the interactive convenience.

Until a key is present the provider reports as unattached at stream time. It does not break pi startup, `/login` or the other models.

### On A Linux Host

A Linux host has no Keychain, so the `!security` command fails there and the provider reports no key. On such a host, such as the always-on VM a bots install runs on, use the `${VAR}` form on that host only:

- In the host's checkout, set the block's `apiKey` to `"${PROVIDER_API_KEY}"`. Keep that edit local to the host and never commit it, because the laptop keeps the Keychain form
- Set `PROVIDER_API_KEY` in the environment the bots jobs start with, such as a 0600 file under `~/.config/environment.d/`, which the systemd user manager hands to every user unit
- A bots `cli-pi` run strips variables outside its dispatch allowlist, so confirm the allowlist admits the variable before relying on it

`pi auth check` still proves nothing here (section 4), so prove the key with one real prompt instead.

### The Placeholder Syntax Is pi's, Not Opencode's

pi resolves config values with `$ENV_VAR`, `${ENV_VAR}`, `!command`, `$$` and `$!`, documented under "config value syntax" in pi's own `docs/custom-provider.md`. It has **no** `{env:VAR}` form. That is opencode's syntax, and opencode's provider blocks are where it is easy to copy from.

Writing `{env:PROVIDER_API_KEY}` does not fail loudly. pi accepts it as a **literal** API key and sends that exact string to the provider, which answers `401 Unauthorized` on the first real dispatch. A `/login`-stored credential masks the whole thing, so the provider looks healthy in an interactive session while every session with its own agent directory fails. An A/B test confirmed the behavior: with an identical isolated agent dir, an empty `auth.json` and the key exported, `{env:...}` returned the 401 and `${...}` returned a real model reply. The `!command` form was checked the same way with the Keychain command and no key variable in a clean environment, and pi answered normally.

pi keeps its own auth store. Opencode's existing credential (`~/.local/share/opencode/auth.json`) is not shared or auto-imported into pi. You give the key to pi once.

---

## 4. VERIFY

```bash
pi --list-models | grep <provider>
# real round-trip (needs a key) proves the configured model id is accepted:
pi -p "reply OK" --model <provider>/<model> --thinking max --mode text --offline </dev/null
```

Expected: the list shows the provider's rows, and the dispatch returns a model reply rather than a `400` model rejection or a `401 Unauthorized`.

`pi auth check` is **not** a credential test here. It never sends a completion, so it reports `{"status":"ready"}` whenever the provider block carries any non-empty `apiKey` value, including an unresolved placeholder that the provider will reject. Only the round-trip line proves the credential. Its one honest signal is the opposite direction: `{"status":"invalid","reason":"invalid_state"}` means the provider block itself did not load.

---

## 5. REMOVE

To drop a custom provider, delete its `providers["<provider>"]` block from `.pi/models.json` and its `"<provider>/…"` lines from `.pi/settings.json` `enabledModels`. Take any literal mapped to that provider out of the fan-out roster and provider map, or those lineages fail.

To drop a single model, remove its object from the provider block and its `enabledModels` line. No other cleanup is needed. There is no builtin and no stored state beyond an optional pi-login credential you can clear separately. If the provider's key lives in the macOS Keychain, delete the item with `security delete-generic-password -s <keychain-service>`. If OpenCode holds its own credential for the same account, clear it with `opencode auth logout`.
