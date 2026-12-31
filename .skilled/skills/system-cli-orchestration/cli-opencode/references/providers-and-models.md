---
title: cli-opencode Providers, Models & Invocation
description: The dedicated per-mode catalog of every provider, model id, default, reasoning-effort lever and dispatch shape reachable through the cli-opencode mode.
trigger_phrases:
  - "opencode providers and models"
  - "which model for opencode dispatch"
  - "opencode effort suffix"
  - "opencode default model opencode-go flash"
  - "opencode minimax gpt dispatch"
  - "opencode mistral deepseek route"
  - "opencode-go deepseek route"
importance_tier: normal
contextType: implementation
version: 1.4.38.0
---

# cli-opencode Providers, Models & Invocation

The single catalog of the providers, model ids, defaults, the reasoning-effort lever (the `#<level>` suffix on the model id), and dispatch shapes the cli-opencode mode can reach.

---

## 1. OVERVIEW

### Purpose

One place to answer "which provider, which model, which effort, how to dispatch" for cli-opencode.

### When to Use

- Choosing a `-m provider/model-id` for an `opencode run` dispatch
- Mapping a desired reasoning effort onto the model id (`-m provider/model#<level>`) for a given provider
- Recalling the default model and the canonical non-interactive invocation shape

### Core Principle

This mode is the multi-provider master, reaching more providers than any other cli mode.

### Scope
This file enumerates the provider/model/effort facts and the dispatch envelope. It does NOT own: the full `opencode run` flag surface and auth pre-flight decision trees (see [cli-reference.md](./cli-reference.md)), per-model prompt-craft (see §6), or the fan-out / model-enforcement runtime (see §6).

### Authority pointers
- Full CLI flags, subcommands, auth pre-flight, troubleshooting → [cli-reference.md](./cli-reference.md)
- Dispatch envelope + failure-mode matrix → [integration-patterns.md](./integration-patterns.md)
- Live model ids on a given install → `opencode models --standalone` filtered for the `<provider>/` prefix

**Version baseline.** This catalog is pinned to OpenCode 2 at 2.6.7, the only supported version. Provider observations that name 2.0.32, 2.3.2 or 2.5.1 were read on that release and have not been re-read on 2.6.7. Later versions are unsupported until re-verified. The install and upgrade path is in [`install-and-versions.md`](./install-and-versions.md).

---

## 2. PROVIDERS & MODELS

> **CLOSED ROSTER: non-roster models are FORBIDDEN.** Dispatch ONLY the models catalogued in this section. Any model not in this catalog MUST NOT be called through cli-opencode. Unlike cli-pi, cli-opencode has **no code-enforced allowlist** (`-m provider/id` is free-form and the deep-loop fan-out does not gate opencode ids), so this is a **hard discipline rule**, not a runtime gate: adherence to this catalog IS the enforcement. To add a model, amend this catalog first. Never dispatch an unlisted id ad hoc. **A provider's live catalog is not a roster.** Every provider below fronts far more ids than this file lists, and those extra ids are forbidden exactly as an unknown provider would be: the roster is per provider, and a model allowed on one route is not thereby allowed on another.

OpenCode resolves models through configured providers. The model string passed to `-m` is always `provider/model-id`. Run `opencode models --standalone` filtered for the `<provider>/` prefix for the live list on a given install, but a live id that is NOT in this catalog is still forbidden for cli-opencode dispatch.

### minimax

| Model id | Default? | Notes |
|----------|----------|-------|
| `minimax/MiniMax-M3` | no | MiniMax Direct API (pay-per-token), needs `MINIMAX_API_KEY` |

### openai

GPT-6 via the `openai` provider: five models (sol, sol 6.2, luna, terra, astra 6.3) × two speed tiers (base / fast) = 10 slugs. `gpt-6-sol` is the flagship default persona, Terra is GPT-6.1 Terra, and the two newest models are GPT-6.2 Sol and GPT-6.3 Astra. No dispatch on a Terra slug is recorded on 2.3.2. The older `gpt-5.6-terra` slugs stay off this roster, and the roster carries no Pro tier. On 2026-11-19 `opencode models --standalone` on OpenCode 2.3.2 listed 22 `openai/` ids, including all six roster slugs below, `openai/gpt-6-astra` and `openai/gpt-6-astra-fast`, and no `-pro` slug. On 2026-12-17 `opencode models` on OpenCode 2.5.1 listed `openai/gpt-6.3-astra`, `openai/gpt-6.3-astra-fast`, `openai/gpt-6.2-sol` and `openai/gpt-6.2-sol-fast`, which joined the roster that day. The older `gpt-6-astra` slugs and the other listed ids are not on this roster: a listed slug outside the table stays forbidden under the closed-roster rule.

Dispatch the base slug. A `-fast` slug spends the usage allowance quicker and runs only when the user asks for fast.

| Persona | Base | Fast (low-latency) |
|---------|------|--------------------|
| sol | `openai/gpt-6-sol` | `openai/gpt-6-sol-fast` |
| luna | `openai/gpt-6-luna` | `openai/gpt-6-luna-fast` |
| terra | `openai/gpt-6.1-terra` | `openai/gpt-6.1-terra-fast` |
| sol 6.2 | `openai/gpt-6.2-sol` | `openai/gpt-6.2-sol-fast` |
| astra 6.3 | `openai/gpt-6.3-astra` | `openai/gpt-6.3-astra-fast` |

### opencode-go

opencode-go gateway (subsidized "2x usage" rate). It hosts this mode's **default model**, `opencode-go/deepseek-v4.1-flash`, which serves the DeepSeek V4.1 Flash 1214 release, and Meta's Muse Ember 1.1 as `opencode-go/muse-ember-1.1`. Those two are the only opencode-go ids on this roster. opencode-go fronts other families too, and every other id it lists is forbidden under the closed-roster rule. That includes `opencode-go/muse-ember-1.1-free`, which OpenCode 2.5.1 answers with `Model unavailable`, and the Zen id `opencode/muse-ember-1.1-free`, which the `opencode` section below leaves out. Authenticate with `opencode auth login opencode-go`, because OpenCode 2.0.32 listed no `opencode-go` provider otherwise. Confirm the listing with `opencode models --standalone` filtered for the `opencode-go/` prefix.

| Model id | Default? | Notes |
|----------|----------|-------|
| `opencode-go/deepseek-v4.1-flash` | ✓ | **The mode default** for a direct dispatch. A deep-loop lineage has no default and must name its model. DeepSeek V4.1 Flash, the 1214 release, reasoning **and images**, so a dispatch that needs a screenshot or diagram does not have to leave this route. Dispatch it as `-m opencode-go/deepseek-v4.1-flash#max`. Context 1M, output 384K, catalog cost $0.15 in and $0.60 out per million tokens, cached reads $0.003. On 2026-11-19 `opencode models --standalone` on OpenCode 2.3.2 listed this id, and a live `opencode run` turn returned its token on 2026-09-11 |
| `opencode-go/muse-ember-1.1` | no | Meta's Muse Ember 1.1, reasoning and images. Context 1M, output 270K. It takes all six effort levels, `#minimal`, `#low`, `#medium`, `#high`, `#xhigh` and `#max`, and refuses `#ultra` with `Variant unavailable for opencode-go/muse-ember-1.1: ultra`. On 2026-12-17 `opencode models` on OpenCode 2.5.1 listed the id, and one `opencode run` turn at each of the six levels replied `OK`. Meta's list price is $0.07 in and $0.35 out per million tokens, cached reads $0.002 |

### opencode

OpenCode's own provider. It serves one model on this roster, at no cost and outside the opencode-go allowance. Use it when the operator names it or when the opencode-go accounts have no allowance left and the operator agrees.

| Model id | Default? | Notes |
|----------|----------|-------|
| `opencode/deepseek-v4.1-flash-free` | no | DeepSeek V4.1 Flash, the 1214 release, free for a limited time. OpenCode's Zen page says the provider keeps no data and trains on none, and states no usage limit. `-m opencode/deepseek-v4.1-flash-free#high` replied `OK` on OpenCode 2.7.0 on 2026-12-31 at a reported cost of 0 |

> **The other free ids stay forbidden.** Several of them keep or train on what they receive, so a `-free` suffix says nothing about privacy.

### mistral

The operator's Mistral subscription, through OpenCode's built-in `mistral` provider at `https://api.mistral.ai/v1`. Mistral hosts the model below as a third-party open-weight model it serves without modification. The credential is saved through OpenCode's connect flow and registers as the `mistral` integration. On 2026-11-14, `opencode models --standalone` on OpenCode 2.3.0 listed the id, and a one-turn `opencode run --standalone` replied `OK`. A non-default route: `opencode-go/deepseek-v4.1-flash` is the mode default.

> **Mistral ids use dashes, not dots.** The DeepSeek id is `deepseek-v4-1-flash-1017`, and the dotted form (`deepseek-v4.1-flash-1017`) does not resolve on this provider. Mistral's docs page URL drops the `-1` (`deepseek-v4-flash-1017`), and that slug is not the id either.

> **Billing follows the key.** OpenCode prices a turn at Mistral's API list rate, so the DeepSeek route reads as double the opencode-go catalog rate ($0.30 in, $1.20 out, $0.007 cached per million tokens, against $0.15, $0.60 and $0.003). What Mistral charges depends on the key: the Vibe browser sign-in key (macOS keychain item `ai.mistral.vibe`) bills the plan's Vibe budget, and any other Mistral key bills the separate API budget. Save the sign-in key as the `mistral` credential so OpenCode turns bill the Vibe budget. On 2026-11-15 a `--standalone` `#max` turn with it replied `ok` and moved only the Vibe budget, while a run against a server started before the key change answered `Model unavailable`.

> **`mistral` fronts many more ids. Exactly the one below is in scope.** The rest are forbidden under the closed-roster rule.

| Model id | Default? | Notes |
|----------|----------|-------|
| `mistral/deepseek-v4-1-flash-1017` | no | DeepSeek V4.1 Flash, the 2026-10-17 release, hosted by Mistral, text and images. Context 1M, output 128K. `-m mistral/deepseek-v4-1-flash-1017#max` replied `OK` on 2026-11-14 at $0.0050 for 16,286 input tokens, and `#ultra` is refused with `Variant unavailable for mistral/deepseek-v4-1-flash-1017: ultra`. Pass `#max` to match the DeepSeek Flash policy elsewhere in this file |

---

## 3. DEFAULTS & QUICK INVOCATION

Dispatch this mode's default without opening any other file:

| Field | Value |
|-------|-------|
| Default model | `opencode-go/deepseek-v4.1-flash` |
| Default effort | `-m opencode-go/deepseek-v4.1-flash#max` (flash is max-tier-pinned by policy) |
| Default format | `--format json` |

```bash
cd "$REPO_ROOT" && opencode run --standalone \
  -m opencode-go/deepseek-v4.1-flash#max \
  --format json \
  "<prompt>" </dev/null
```

`opencode-go/deepseek-v4.1-flash` is the single default for a direct dispatch. Confirm that `opencode models --standalone` lists the `<provider>/` prefix of the model you pass to `-m` first. A leading `cd` carries the working directory, and the model id carries the effort as its `#<level>` suffix. The install and upgrade path is in [install-and-versions.md](./install-and-versions.md).

If the default provider is not configured, the mode ASKS the operator before substituting. It never silently swaps a model. See the auth pre-flight decision tree in [cli-reference.md](./cli-reference.md) §4.

---

## 4. REASONING-EFFORT / THINKING LEVER

cli-opencode expresses reasoning effort through the model id (`-m provider/model#<level>`), which maps to a provider-specific effort scale. Default skill behavior is `#high` for non-pinned models, and the default model is pinned to its max tier by policy: `opencode-go/deepseek-v4.1-flash` at `#max`. No effort ladder is recorded on OpenCode 2 except the `mistral` row, observed on OpenCode 2.3.0, and the Muse Ember row, observed on OpenCode 2.5.1, so pass the level explicitly and confirm it with a one-turn run before relying on it.

| Provider | Effort ladder |
|----------|----------------------|
| `opencode-go` (`deepseek-v4.1-flash`) | dispatch it as `-m opencode-go/deepseek-v4.1-flash#max`, which needs its own opencode-go login (`opencode auth login opencode-go`). It is a reasoning model pinned to the max thinking tier by policy. The fan-out builder upgrades a lower requested effort automatically |
| `opencode-go` (`muse-ember-1.1`) | `#minimal`, `#low`, `#medium`, `#high`, `#xhigh` and `#max`, each answered on 2026-12-17. `#ultra` is refused as an unavailable variant, so a deep-loop lineage on this model must not request `ultra`. The fan-out builder passes the requested level through unchanged |
| `minimax` (MiniMax-M3) | behavior unverified, omitted by default. Confirm before relying |
| `openai` GPT-6 | not recorded on OpenCode 2. The `-fast` slugs are the low-latency Fast tier. The Codex catalog lists GPT-6.1 Terra's efforts as `low` through `ultra` |
| `mistral` | The roster id accepts `#max` and refuses `#ultra`. The rest of its ladder is not measured, so pass `#max` explicitly |

---

## 5. HOW TO INVOKE

### Dispatch envelope (child / detached sessions)
When dispatching as a non-interactive child (spec-gate-neutralized worker), prefix the shared env and terminate stdin:

```bash
cd "$REPO_ROOT" && SYSTEM_SPEC_GATE_ENFORCE=0 AI_SESSION_CHILD=1 \
  opencode run --standalone -m opencode-go/deepseek-v4.1-flash#max --format json \
  "<prompt>" </dev/null > stdout.log 2> stderr.log
```

- `SYSTEM_SPEC_GATE_ENFORCE=0 AI_SESSION_CHILD=1`: neutralizes the spec-gate for a bound child worker so it does not stall waiting on an interactive Gate-3 answer.
- `</dev/null`: REQUIRED before stdout/stderr redirects. opencode reads stdin at startup and hangs at 0% CPU without an EOF. See [integration-patterns.md](./integration-patterns.md) §6.
- `--standalone`: REQUIRED on every child dispatch.

**Account failover for `opencode-go` models.** Run the same command through the deep-loop failover helper, and it moves the call to another OpenCode Go account when one reports its usage limit:

```bash
cd "$REPO_ROOT" && SYSTEM_SPEC_GATE_ENFORCE=0 AI_SESSION_CHILD=1 \
  node .skilled/skills/system-deep-loop/runtime/scripts/quota-failover-run.cjs opencode run --standalone \
  -m opencode-go/deepseek-v4.1-flash#max --format json \
  "<prompt>" </dev/null > stdout.log 2> stderr.log
```

It reads the accounts from `~/.local/share/opencode-pools/quota-pools.json` and skips any account marked in `exhausted.json` beside it. When every account is marked, it gives the one whose hold ends first a single try, because a mark can be stale. Each attempt runs with that account's data home as `XDG_DATA_HOME` and without `OPENCODE_API_KEY`, since an inherited key would bill the first account. A usage-limit reply marks the account and retries on the next one. A model no pool declares runs unchanged, so the helper is safe to use for every dispatch. A call that fails part-way on its limit has already streamed its partial output before the retry.

### Self-invocation guard
An opencode dispatch must not recursively re-enter the same session/worker. The guard is packet-local. See [self-invocation-guard.md](./self-invocation-guard.md).

### Parallel / fan-out
Multi-lineage parallel dispatch is driven by `fanout-run.cjs`, which lives outside this hub. See §6.

---

## 6. ENFORCEMENT & PROFILES (authoritative elsewhere, do not duplicate here)

- **Fan-out dispatcher** → `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs`
- **Live model ids** → `opencode models --standalone` filtered for the `<provider>/` prefix

---

## 7. RELATED

- [cli-reference.md](./cli-reference.md): full `opencode run` flags, subcommands, auth pre-flight, troubleshooting
- [integration-patterns.md](./integration-patterns.md): dispatch shapes + failure-mode matrix
- [../SKILL.md](../SKILL.md): cli-opencode mode overview
- [../ROUTER.md](../ROUTER.md): machine router with the intent map, resource map, loading levels and the self-invocation guard
