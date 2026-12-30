---
title: "Mistral Vibe - Providers and Models"
description: "The first-party mistral provider row, the closed two-alias model roster with its toml rows, the allowed_models close by model name, the catalog result and the two billing budgets."
trigger_phrases:
  - "vibe model roster"
  - "vibe provider row"
  - "vibe allowed_models"
  - "vibe mistral provider"
  - "vibe deepseek-flash alias"
  - "vibe mistral-5-flash alias"
importance_tier: important
contextType: implementation
version: 1.0.17.0
---

# Mistral Vibe - Providers and Models

Open this file to pick the alias for `--model` and to check that a config closes the set. Vibe resolves an alias against a model row, so the row is the model choice and a missing row is a refusal, not a fallback.

---

## 1. OVERVIEW

### Purpose

Records the one provider a Vibe dispatch uses, the two model rows that make up the closed roster, how `allowed_models` closes the selectable set, what the catalog offered without that row, and which budget each key bills.

### When to Use

- Choosing the `--model` alias for a dispatch.
- Checking a config's model rows against the roster.
- Deciding whether a config closes the selectable set.
- Answering where reasoning effort lives, since no flag carries it.

### Evidence Base

| Capture | What it pins | Path |
|---|---|---|
| Model rows | The row verbatim | `specs/system-cli-orchestration/runtime-lifecycle/004-cli-mistral-vibe-creation/004-vibe-contract-pin/scratch/vibe-model-rows.toml` |
| Catalog check | The unknown-model exit, the merged built-in rows, the selectable set | `specs/system-cli-orchestration/runtime-lifecycle/004-cli-mistral-vibe-creation/004-vibe-contract-pin/evidence/catalog.md` |
| Captured config | The provider row values and the empty `allowed_models` | `specs/system-cli-orchestration/runtime-lifecycle/004-cli-mistral-vibe-creation/004-vibe-contract-pin/evidence/export.json` |
| Provider and billing contract | The five provider fields, the no-flag reasoning ruling, the billing question | `specs/system-cli-orchestration/runtime-lifecycle/004-cli-mistral-vibe-creation/001-deep-research/research/research.md` section 4 |
| Config schema | The `allowed_models` semantics | `specs/system-cli-orchestration/runtime-lifecycle/004-cli-mistral-vibe-creation/001-deep-research/research/lineages/mistral-deepseek/evidence/vibe-config-schema.json` |

### Why a Closed Roster

Vibe resolves an alias only against a model row, and its built-in catalog adds rows of its own to every config. The hand-written rows therefore establish the two aliases but do not remove the catalog rows, and `allowed_models` is the key meant to remove them. On vibe 3.2.4 the catalog holds `mistral-large-4-0`, `mistral-5-0-flash`, `mistral-5-0-nano`, `zai-glm-5-3`, `zai-glm-5-3-flash` and `deepseek-v4-1-flash-1017`. The catalog `deepseek-v4-1-flash-1017` row shares the `deepseek-flash` roster row's `name` but runs at `thinking` `high`, and the catalog `mistral-5-0-flash` row runs at `high` too, so only the roster aliases reach `max`. The `vibe-closed-roster` rule in [../hard-rules.json](../hard-rules.json) is the gate a dispatch passes.

---

## 2. PROVIDER

One provider serves both roster rows: the first-party `mistral` provider. Its key comes from `MISTRAL_API_KEY`, or from the shared sign-in when no key is set. A Vibe dispatch runs on that sign-in, on macOS the keychain entry `ai.mistral.vibe.oidc`, and keeps `MISTRAL_API_KEY` out of the child env. The sign-in bills the Vibe budget and any other key the API budget, as section 7 records. Vibe already configures it: `export.json` records it under `config.providers` beside `llamacpp`, and the phase's only hand-written config artifact holds the model row (`vibe-model-rows.toml`).

| Field | Meaning | Value |
|---|---|---|
| `api_base` | The endpoint the provider calls | `https://api.mistral.ai/v1` |
| `api_key_env_var` | The environment variable that carries the key | `MISTRAL_API_KEY` |
| `api_style` | The request shape; the default is `openai` | `openai` |
| `backend` | Which client the provider uses, `mistral` or `generic` | `mistral` |
| `reasoning_field_name` | The response field that carries reasoning text | `reasoning_content` |

The five field names are the provider row's shape in `research.md` section 4. The values are the captured `config.providers` block in `.../004-vibe-contract-pin/evidence/export.json`, whose `mistral` row also carries `browser_auth_base_url` `https://console.mistral.ai` for the sign-in path.

The same capture holds one more provider row, `llamacpp`, with `backend` `generic` and an empty `api_key_env_var`. No dispatch uses it, and it is the only row in the capture that shows the `generic` value.

---

## 3. ROSTER

Exactly two aliases. A dispatch names one of them, and anything else is refused before launch. Mistral serves only the 1017 DeepSeek build, so DeepSeek has one row. Mistral 5 Flash has the second row, and its alias equals its model name.

| Alias | Model id | Provider | Reasoning |
|---|---|---|---|
| `deepseek-flash` | `deepseek-v4-1-flash-1017` | `mistral` | Row `thinking` set to `max` |
| `mistral-5-flash` | `mistral-5-flash` | `mistral` | Row `thinking` set to `max`, or `high` with `--thinking high` |

The rows, from `.../004-vibe-contract-pin/scratch/vibe-model-rows.toml` and the repository `.vibe/config.toml`:

```toml
active_model = "mistral-5-flash"

[[models]]
name = "deepseek-v4-1-flash-1017"
provider = "mistral"
alias = "deepseek-flash"
thinking = "max"

[[models]]
name = "mistral-5-flash"
provider = "mistral"
alias = "mistral-5-flash"
thinking = "max"
```

The repository file pins `active_model = "mistral-5-flash"`, the model a session runs when it names none. Without the pin, vibe 3.2.8 runs the first allowed row, which is `deepseek-flash`. The pin was read through `VibeConfigSchema.get_active_model()` of vibe 3.2.8, not through a live turn. A dispatch still names its alias with `--model`. The `export.json` of the contract pin was captured with `deepseek-flash` as the active model. The Mistral API declares `low`, `high` and `max` as the `reasoning_efforts` of `mistral-5-flash`, and it refuses `none`, `minimal`, `medium` and `xhigh` with "not supported for this model". A smoke run on vibe 3.2.4 with `--model mistral-5-flash` finished with `exit_code` 0 and recorded the row at `thinking` `max` (`specs/system-cli-orchestration/model-rosters/014-mistral-5-flash-vibe-roster/scratch/evidence/export-mistral-5-flash-smoke.json`).

### Reasoning Effort Has No Flag

No CLI flag sets reasoning effort. It is absent from `vibe --help`, and the research records that absence as merge-verified (`research.md` section 4). The row's `thinking` field is the only place it lives, so the `max` pin is a property of the row and a dispatch cannot raise or lower it on the command line.

The captured `export.json` shows the mechanism: each hand-written row carries `thinking` `max` beside a `thinking_levels` ladder of `off`, `low`, `medium`, `high` and `max`. A row whose `thinking` value is not `max` is off-roster, and an executor that needs the `max` pin rejects an alias whose row does not carry it.

---

## 4. ALLOWED_MODELS

The repository config closes the selectable set to the roster rows. The list names each row's `name`, not its alias:

```toml
allowed_models = ["deepseek-v4-1-flash-1017", "mistral-5-flash"]
```

Probe runs on vibe 3.1.2 settled the semantics (`specs/system-cli-orchestration/runtime-lifecycle/004-cli-mistral-vibe-creation/006-vibe-runtime-folder-and-mirrors/scratch/allowed-models-probe.md`). With model names in that probe, the configured aliases finished and `--model mistral-medium-3.5` exited 1 with `usage_error`. With aliases in the list instead, Vibe only warned `Allowed model 'deepseek-flash' matches none of your configured models.` and closed nothing, so `mistral-medium-3.5` still ran. The config schema calls the list "model names/patterns", and an empty list allows every configured model (`.../001-deep-research/research/lineages/mistral-deepseek/evidence/vibe-config-schema.json`). The catalog capture ran with the key empty, and its `export.json` records `allowed_models` as `[]`, so `mistral-medium-3.5` stayed selectable in that run (`.../004-vibe-contract-pin/evidence/catalog.md`).

That proof named `--model mistral-medium-3.5`, which vibe 3.2.4 no longer ships. Whether `allowed_models` refuses `mistral-large-4-0` on 3.2.4 is UNKNOWN: the dispatch preflight refuses every alias outside the roster, so the probe was not run. The config key still loads on 3.2.4, and `export.json` records `allowed_models` as the two model names.

The `vibe-closed-roster` rule in [../hard-rules.json](../hard-rules.json) still gates every dispatch, because a dispatch with its own `VIBE_HOME` does not read the repository config unless it runs in a trusted folder.

---

## 5. CATALOG RESULT

A fresh empty `VIBE_HOME` with no `config.toml` offers the catalog rows and no roster alias. On vibe 3.2.4 the probe `vibe -p hi --model deepseek-flash --output-dir <dir> </dev/null` exited 1 with `Error: Unknown model: deepseek-flash. Available: deepseek-v4-1-flash-1017, mistral-large-4-0, zai-glm-5-3, zai-glm-5-3-flash`, and its `export.json` recorded `outcome` `usage_error`, so a missing row is a usage error and not an infrastructure failure (`025-vibe-3-2-1-repin/evidence/capture-notes.md`). The 3.2.4 catalog has since added `mistral-5-0-flash` and `mistral-5-0-nano`, so a run now records six catalog rows. On 3.1.2 the same probe listed only `mistral-medium-3.5` (`.../004-vibe-contract-pin/evidence/catalog.md`).

### Built-in Rows Merge In

A run whose `config.toml` carries the hand-written rows records the catalog rows beside them in its `export.json` config. On vibe 3.2.4 the catalog rows are:

| Row name | Alias | `thinking` | `thinking_levels` |
|---|---|---|---|
| `mistral-large-4-0` | `mistral-large-4-0` | `medium` | `low`, `medium`, `high` |
| `mistral-5-0-flash` | `mistral-5-0-flash` | `high` | `low`, `high`, `max` |
| `mistral-5-0-nano` | `mistral-5-0-nano` | `high` | `low`, `high`, `max` |
| `zai-glm-5-3` | `zai-glm-5-3` | `high` | `low`, `high`, `max` |
| `zai-glm-5-3-flash` | `zai-glm-5-3-flash` | `high` | `low`, `high`, `max` |
| `deepseek-v4-1-flash-1017` | `deepseek-v4-1-flash-1017` | `high` | `off`, `low`, `high`, `max` |

The roster rows are the repository's own rows (`deepseek-flash` and `mistral-5-flash`, both at `thinking` `max`). The `deepseek-flash` row is recorded beside the catalog row of the same `name`, and `mistral-5-0-flash` is the catalog row for the same Mistral model. A `--model` naming a catalog alias would therefore run at `high`, which is why the dispatch names the roster alias and the closed-roster rule refuses the rest. Vibe 3.1.2 listed `mistral-medium-3.5` and a free GLM row here, and 3.2.4 lists neither. Closing the catalog to the roster takes `allowed_models` (section 4).

---

## 6. DEFAULTS

Vibe is never a default route. The `opencode-go/deepseek-v4.1-flash` route is the direct-dispatch default on cli-opencode and cli-pi, and a Mistral route is named per dispatch. A deep-loop lineage of either kind that names no model is refused.

Nothing in this packet changes a default. The deep-loop executor kind is phase 009's, and this reference only fixes which aliases a named Vibe dispatch may carry.

---

## 7. BILLING

Mistral bills two separate budgets. On 2026-11-15, `GET /v1/billing/budget` returned a `vibe_budget` and an `api_budget` side by side. A Vibe dispatch with an API key in `MISTRAL_API_KEY` billed the API budget and, once that budget ran out, failed with `402 API budget exhausted` (`billing_api_budget_exhausted`, code 2303). The key the browser sign-in stores in the macOS keychain billed the Vibe budget and left the API budget unchanged, and the same key sent through Pi's and OpenCode's `mistral` provider billed the Vibe budget too.

The operator signs in once with `vibe --setup`, which stores the OIDC grant and bills the Vibe budget. A `MISTRAL_API_KEY` in the environment would bill the API budget, so a Vibe dispatch never carries one. The evidence is run finding V1 in `specs/agents/007-agent-alignment-follow-ups/020-agent-docs-alignment-research/research/research.md`.

---

## 8. SHARED SIGN-IN

Vibe runs on the operator's one sign-in. On macOS its default store keeps it in the Keychain under service `ai.mistral.vibe.oidc`. On Linux it lies in a file, see the part On Linux below. A person signs in once on the machine with the browser step below. An AI checks only that the sign-in is present and never prints a token value.

### Signing In

Run `vibe --setup` once in a normal terminal and complete the browser sign-in. On macOS Vibe stores the OIDC grant, including the refresh token, in the Keychain entry `ai.mistral.vibe.oidc`. Never print the token contents. The presence probe there is `security find-generic-password -s ai.mistral.vibe.oidc`, with its output discarded, so the secret never reaches a log or a terminal capture.

### How a Dispatch Uses It

On macOS every Vibe dispatch runs in its own fresh disposable `VIBE_HOME` with the repository `config.toml` and rendered `hooks.toml`. It copies no token file into that home or back out, sets no token-store switches and keeps `MISTRAL_API_KEY` out of the child env. Vibe uses its default keychain store:

- `VIBE_TOKEN_STORE` stays unset, so Vibe selects its keychain store.
- `VIBE_TEST_DISABLE_KEYRING` stays unset, so the keychain read is not disabled.
- `VIBE_CLI_OIDC_ENABLED` stays unset, because CLI OIDC is on by default outside Windows.

In Vibe 3.2.4 a refresh takes a cross-process lock keyed to the OS user and keychain slot, not to `VIBE_HOME`, and re-reads the stored token after taking the lock. Runs in different temp homes therefore share one sign-in safely, so 20 or more concurrent runs from 10 or more parent sessions need no machine-wide lock. The dispatch hard rule `shared-keychain-sign-in` refuses a command that sets `VIBE_TOKEN_STORE=file` or `VIBE_TEST_DISABLE_KEYRING=1`, because a private token copy forks the shared sign-in and revokes it for every other run.

The fan-out runner, `dispatch-iteration.cjs` and `quota-failover-run.cjs vibe` all read this shared sign-in. A missing sign-in stops the run with an error that ends with `sign in with vibe --setup`. A usage limit ends the run with a clear message.

### On Linux

Without an OS keyring Vibe 3.2.9 keeps the grant in `~/.vibe/oidc_tokens.json`. It refuses a linked file, replaces the file on each renewal and takes its renewal lock in the same folder. So runs share the sign-in only when they share the folder.

- **Sign in:** run `vibe --setup` as the account that runs the bots.
- **Home:** the runner sets `VIBE_HOME` to that folder when the token file exists and `auth_mechanism.json` names `oidc`. It never opens the token file.
- **Settings:** the repository `config.toml` and the rendered `hooks.toml` go to `.vibe/` in the run folder. Vibe loads them over the home because the command carries `--trust`.
- **Billing:** the runner clears `VIBE_AUTH_MECHANISM`, so an inherited value cannot move the run to an API key.
- **Refusal:** without a usable sign-in the run stops before it starts, with the same `sign in with vibe --setup`.

The fan-out runner, `dispatch-iteration.cjs` and bots that run on the host use this path. `quota-failover-run.cjs vibe` reads the keychain only.

### Known Limits

- A usage limit ends the run. Vibe works again once the plan resets.
- A manual dispatch outside the deep-loop runners must also leave the token-store switches unset and copy no token file. The dispatch hard rule refuses a command that sets `VIBE_TOKEN_STORE=file` or `VIBE_TEST_DISABLE_KEYRING=1`.

---

## 9. RELATED

- [cli-reference.md](./cli-reference.md) - the flag set, `--model` resolution, the four budgets and the exit taxonomy.
- [runtime-folder-and-sync.md](./runtime-folder-and-sync.md) - the `.vibe/` config that carries this row and the close.
- [../hard-rules.json](../hard-rules.json) - the `vibe-closed-roster` rule a dispatch must pass.
