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
version: 1.0.10.0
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

One provider serves both roster rows: the first-party `mistral` provider. Its key comes from `MISTRAL_API_KEY`, or from a browser sign-in when no key is set. The sign-in key bills the Vibe budget and any other key the API budget, as section 7 records. Vibe already configures it: `export.json` records it under `config.providers` beside `llamacpp`, and the phase's only hand-written config artifact holds the model row (`vibe-model-rows.toml`).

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
| `mistral-5-flash` | `mistral-5-flash` | `mistral` | Row `thinking` set to `max` |

The rows, from `.../004-vibe-contract-pin/scratch/vibe-model-rows.toml` and the repository `.vibe/config.toml`:

```toml
active_model = "deepseek-flash"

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

The file opens with `active_model = "deepseek-flash"`, and the captured `export.json` records the same value under `config.active_model`. The Mistral API declares `low`, `high` and `max` as the `reasoning_efforts` of `mistral-5-flash`, and it refuses `none`, `minimal`, `medium` and `xhigh` with "not supported for this model". A smoke run on vibe 3.2.4 with `--model mistral-5-flash` finished with `exit_code` 0 and recorded the row at `thinking` `max` (`specs/system-cli-orchestration/model-rosters/014-mistral-5-flash-vibe-roster/scratch/evidence/export-mistral-5-flash-smoke.json`).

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

Vibe is never a default route. The `opencode-go/deepseek-v4.1-flash` route is the direct-dispatch default on cli-opencode and cli-pi and the deep-loop fan-out default for unpinned cli-opencode and cli-pi lineages, and a Mistral route is named per dispatch.

Nothing in this packet changes a default. The deep-loop executor kind is phase 009's, and this reference only fixes which aliases a named Vibe dispatch may carry.

---

## 7. BILLING

Mistral bills two separate budgets. On 2026-11-15, `GET /v1/billing/budget` returned a `vibe_budget` and an `api_budget` side by side. A Vibe dispatch with an API key in `MISTRAL_API_KEY` billed the API budget and, once that budget ran out, failed with `402 API budget exhausted` (`billing_api_budget_exhausted`, code 2303). The key the browser sign-in stores in the macOS keychain billed the Vibe budget and left the API budget unchanged, and the same key sent through Pi's and OpenCode's `mistral` provider billed the Vibe budget too.

A `MISTRAL_API_KEY` in the environment overrides the keychain, so the dispatch shape exports the sign-in key, and the deep-loop runner swaps it in for a `cli-mistral-vibe` lineage. The evidence is run finding V1 in `specs/agents/007-agent-alignment-follow-ups/020-agent-docs-alignment-research/research/research.md`.

---

## 8. ACCOUNT POOLS

Two signed-in Vibe accounts can back one dispatch, so a run moves to the second account when the first reports its usage limit. This is an option only on a machine where the pools are set up. Check before naming it: the option exists when `~/.local/share/opencode-pools/quota-pools.json` holds an entry with a `vibeHome` and that home holds `oidc_tokens.json`. Otherwise dispatch as section 7 describes.

### How an Account Is Kept

On macOS Vibe keeps its sign-in in one keychain slot for the whole user, so a second `VIBE_HOME` alone cannot hold a second account. In file mode the sign-in lives in the home's own `oidc_tokens.json` instead. A pool home is one account's file-mode home, signed in once by the operator. The runner copies that token file into the run's own home before each attempt, and copies it back after the attempt when the run refreshed it, because every refresh hands out a new refresh token.

A pooled run always carries these switches and never an exported `MISTRAL_API_KEY`:

| Switch | Why |
|---|---|
| `VIBE_TOKEN_STORE=file` | Reads the sign-in from the home's token file |
| `VIBE_TEST_DISABLE_KEYRING=1` | Stops a home with no token file from falling back to the keychain account |
| `VIBE_CLI_OIDC_ENABLED=1` | Uses the sign-in in place of every API-key source |

### Setting Up the Pools

A person runs step 3 in their own terminal, since it opens a browser. An AI can run every other step, and should check each result before going on.

1. Create one home per account: `mkdir -p "$HOME/.local/share/vibe-pools/vibe-a" "$HOME/.local/share/vibe-pools/vibe-b"`, then `chmod 700` each.
2. Write `auth_mechanism.json` into each home with this content: `{"version": 1, "mechanism": "oidc", "source": "explicit", "ignore_shell_api_key": true}`.
3. Sign in once per home, each with its own account:

   ```bash
   env -u MISTRAL_API_KEY VIBE_TOKEN_STORE=file VIBE_TEST_DISABLE_KEYRING=1      VIBE_CLI_OIDC_ENABLED=1 VIBE_HOME="$HOME/.local/share/vibe-pools/vibe-a" vibe
   ```

   Spell the home with `$HOME`, never `~`. Inside a quoted value `~` stays a literal folder name, so the sign-in lands in a folder named `~` below the current directory. Remove such a folder only by its quoted relative path, `rm -r "./~"`.
4. Confirm each home holds `oidc_tokens.json`, and confirm the two accounts differ by comparing a hash of each token file's `subject` field. Never print a token value.
5. Declare the pools, one pair per model alias, in `~/.local/share/opencode-pools/quota-pools.json`. Back the file up first. The first account names the second as its fallback:

   ```json
   { "id": "vibe-a-flash", "model": "deepseek-flash", "vibeHome": "~/.local/share/vibe-pools/vibe-a", "fallback": "vibe-b-flash" },
   { "id": "vibe-b-flash", "model": "deepseek-flash", "vibeHome": "~/.local/share/vibe-pools/vibe-b" }
   ```

   The `model` is the roster alias the dispatch passes to `--model`. An entry names exactly one of `credentialEnv`, `dataHome` or `vibeHome`. A runner from before `vibeHome` existed refuses the whole file, OpenCode pools included, so add Vibe entries only once every checkout that reads the file carries it.
6. Check the file: the fan-out refuses to start, and prints the step-3 sign-in command, when a declared home holds no token file.

### Running Through the Pools

A single dispatch goes through the deep-loop failover helper. The caller's own `VIBE_HOME` holds the run's config and trust, and the helper refuses a pool home in that place:

```bash
VIBE_HOME="$RUN_DIR/vibe-home"   node .skilled/skills/system-deep-loop/runtime/scripts/quota-failover-run.cjs vibe   -p "<prompt>" --model deepseek-flash --output-dir "$RUN_DIR/vibe-output" --trust </dev/null
```

The helper seeds the first account that is not marked exhausted, runs Vibe without `MISTRAL_API_KEY` and reads the attempt's `export.json`. A refusal whose code is `usage_limit` or `billing_denied`, or whose message carries a 402 status or a `billing_*_exhausted` type, marks that account and retries on the next one. Any other failure stays final. A model no pool declares runs unchanged. The deep-loop fan-out applies the same pools to its `cli-mistral-vibe` lineages and records a `quota_reroute` row with the grant id `vibe-home:<pool id>`.

### Known Limits

- The single-executor path of `/deep:review` and `/deep:research` (`dispatch-iteration.cjs`) does not read the pools for any executor kind, so a Vibe run there uses whatever sign-in its own home holds.
- The wording Vibe uses when a plan, rather than the API budget, runs out was not seen live. The codes and patterns above cover the shapes the source and the recorded 402 export show.
- `VIBE_TEST_DISABLE_KEYRING` carries a test name in Vibe's source. It was checked on `vibe 3.2.4`, the version the runner pins.

---

## 9. RELATED

- [cli-reference.md](./cli-reference.md) - the flag set, `--model` resolution, the four budgets and the exit taxonomy.
- [runtime-folder-and-sync.md](./runtime-folder-and-sync.md) - the `.vibe/` config that carries this row and the close.
- [../hard-rules.json](../hard-rules.json) - the `vibe-closed-roster` rule a dispatch must pass.
