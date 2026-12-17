---
title: cli-pi Providers, Models & Invocation
description: The dedicated per-mode catalog of every provider, authenticated model id, the --thinking effort lever, and dispatch shape reachable through the cli-pi multi-provider passthrough mode.
trigger_phrases:
  - "pi providers and models"
  - "which model for pi dispatch"
  - "pi thinking reasoning effort"
  - "pi has no default model"
  - "pi openai opencode-go minimax mistral"
  - "pi passthrough model selection"
  - "pi mistral opencode-go deepseek route"
  - "pi opencode-go deepseek route"
importance_tier: normal
contextType: implementation
version: 1.5.22.0
---

# cli-pi Providers, Models & Invocation

The single catalog of the providers, authenticated model ids, the `--thinking` effort lever, and dispatch shapes the cli-pi mode can reach. cli-pi is a multi-provider passthrough with no enforced model allowlist and no fixed default model — every dispatch names its provider and model explicitly. The repository's `.pi/settings.json` names no default model.

---

## 1. OVERVIEW

### Purpose

One place to answer "which provider, which model, which effort, how to dispatch" for cli-pi.

### When to Use

- Choosing a `--provider <name>` + `--model <pattern>` (or a single `--model provider/id`) for a `pi` dispatch
- Mapping a desired reasoning effort onto the standalone `--thinking` flag
- Recalling the authenticated roster and the canonical non-interactive invocation shape

### Core Principle

Unlike the sibling cli modes, cli-pi is a passthrough: it enforces no model allowlist at this layer and bakes no effort tier into any model id — provider, model, and effort are three independent choices per dispatch.

### Scope
This file enumerates the provider/model/effort facts and the dispatch envelope. It does NOT own: the full `pi` flag surface, headless-mode contracts, auth/failure handling (see [cli-reference.md](./cli-reference.md)), the conductor/executor orchestration patterns (see [integration-patterns.md](./integration-patterns.md)), per-model prompt-craft (see [prompt-quality-card.md](../assets/prompt-quality-card.md)), or the fan-out / model-enforcement runtime (see §6).

### Authority pointers
- Full CLI flags, headless modes, auth pre-flight, model selection → [cli-reference.md](./cli-reference.md) §13
- Dispatch envelope + failure-mode matrix → [integration-patterns.md](./integration-patterns.md)
- Live model ids on a given install → re-read `~/.pi/agent/models-store.json` (or the in-session model picker); note `pi --list-models` returned no models on an unauthenticated run
- **A listing is not a probe.** `pi --list-models` prints a catalog bundled with the binary rather than asking each provider what it still serves, so a row outlives the route it names: a model withdrawn upstream keeps its row, its context figures and its capability columns, and reads as working. Before a roster row is written or a dispatch is trusted, send one real request. Read the reply text rather than the exit code, and pair it with a control on the same provider — a lone failure reads the same whether the model is gone, the credential lapsed or the balance ran out, and only the control tells those apart

---

## 2. PROVIDERS & MODELS

> **CLOSED ROSTER — non-roster models are FORBIDDEN.** Dispatch ONLY the models listed in this section. Any model not in this roster MUST NOT be called through cli-pi. Enforcement lives in the deep-loop external-CLI fan-out, which hard-rejects any off-roster id (`isPiModelAllowed` over `PI_SUPPORTED_MODELS` in `executor-config.ts`, byte-mirrored in `fanout-run.cjs`); the `pi` binary itself is a passthrough with no allowlist, so for any direct (non-fan-out) invocation this is a **hard discipline rule**, not a runtime gate. To add a fan-out model, amend the roster (spec packet + `PI_SUPPORTED_MODELS`) first; a direct-dispatch-only row needs the roster alone — never dispatch an unlisted id ad hoc. **A provider's live catalog is not a roster.** Every provider below fronts far more ids than this file lists, and the extra ids are forbidden exactly as an unknown provider would be: the roster is per provider, and a model allowed on one route is not thereby allowed on another.

Pi is a multi-provider passthrough at the binary layer. Pi's own CLI accepts either `--provider <name>` plus `--model <pattern>` or a single `--model provider/id`, but **only the single provider-qualified form is usable here** — the enforcement guard refuses the split form before launch, so every example below uses `--model provider/id`. `--model` also accepts an inline thinking suffix (`--model sonnet:high`). Reasoning effort stays independent of the model id (see §4).

The table below is the closed roster for cli-pi dispatch, sourced from the machine-local authenticated set (`~/.pi/agent/auth.json` + `models-store.json`; opencode-go added 2026-08-07). Re-read `models-store.json` to confirm an id is still authenticated on this machine, but do not dispatch anything outside this roster.

### openai

Pi's built-in provider for the ChatGPT sign-in, carrying the GPT-6 personas, GPT-6.1 Terra, GPT-6.2 Sol and GPT-6.3 Astra. See the effort cross-map in §4. Pi 1.0 lists this sign-in under `openai`. The `openai-codex` name earlier Pi versions used is gone, and a dispatch to it now fails with "No API key found for openai-codex" (checked 2026-10-04 on Pi 1.0.2, where `openai/gpt-6-luna` answered). Pi exposes the base persona slugs only (no `-fast` / `-pro` speed tiers). All five ids come from Pi's own model catalog (`~/.pi/agent/models-store.json`), so `.pi/models.json` defines no `openai` models, and `pi --list-models gpt-6` confirms they resolve. Pi's catalog gained `gpt-6.1-terra` only after `pi update --models` on 2026-10-27. Before that refresh, a dispatch warned `Model "gpt-6.1-terra" not found for provider "openai". Using custom model id.` and still answered.

| Model id | Notes |
|----------|-------|
| `gpt-6-sol` | GPT-6 Sol |
| `gpt-6-luna` | GPT-6 Luna |
| `gpt-6.1-terra` | GPT-6.1 Terra. Dispatch-verified 2026-10-27: `pi -p --offline --model openai/gpt-6.1-terra --thinking low` replied `OK` |
| `gpt-6.2-sol` | GPT-6.2 Sol, the newest Sol. `pi --list-models` listed it under `openai` on 2026-12-17 with a 272K context and 128K output |
| `gpt-6.3-astra` | GPT-6.3 Astra, the newest Astra. `pi --list-models` listed it under `openai` on 2026-12-17 with a 272K context and 128K output |

### minimax

MiniMax Direct API passthrough.

| Model id | Notes |
|----------|-------|
| `MiniMax-M3` | — |

### opencode-go

OpenCode Go gateway passthrough. It carries two models. DeepSeek V4.1 Flash is the default for a direct cli-pi dispatch and the deep-loop fan-out default for unpinned cli-opencode and cli-pi lineages. Muse Ember 1.1 is a pinned choice. Pi authenticates this provider from `~/.pi/agent/auth.json`. Select a model with `--model opencode-go/<id>`.

| Model id | Notes |
|----------|-------|
| `deepseek-v4.1-flash` | DeepSeek V4.1 Flash 1214 release. Reasoning and images, context 1M, output 384K. Pin `--thinking max`, the tier this route carries. **The deep-loop fan-out reaches this route through the provider-qualified literal `opencode-go/deepseek-v4.1-flash`**, which dispatches as `--model opencode-go/deepseek-v4.1-flash` at `--thinking max`. It is the cli-pi default. |
| `muse-ember-1.1` | Meta's Muse Ember 1.1. Reasoning and images, context 1M, output 270K. **Pi 1.10.0 ships a stale catalog** that lists only `muse-ember-1.1-free`, which the gateway now refuses with `410 ModelDeprecated ... Use muse-ember-1.1 instead`, and a request for the bare id resolves to that stale row. `.pi/models.json` therefore declares `muse-ember-1.1` under its `opencode-go` block, priced at Meta's list rate of $0.07 in, $0.35 out and $0.002 cached per million tokens. It takes all six `--thinking` levels from `minimal` to `max` (§4). On 2026-12-17 `pi -p --offline --model opencode-go/muse-ember-1.1` replied `OK` at each of the six. The deep-loop fan-out reaches it through the provider-qualified literal `opencode-go/muse-ember-1.1`. The Zen id `opencode/muse-ember-1.1-free` is off this roster, because the gateway answers Pi with `429 FreeUsageLimitError` and says free models work only in OpenCode |

### mistral

The operator's Mistral subscription, through Pi's **builtin** `mistral` provider (base `https://api.mistral.ai`). No `.pi/models.json` block is needed: `pi --list-models mistral` on Pi 1.5.2 lists the id below, and `.pi/settings.json` carries it in `enabledModels`. The credential lives in `~/.pi/agent/auth.json` under `mistral`, saved with `pi auth login mistral --api-key`. Mistral hosts the model as a third-party open-weight model it serves without modification.

**Direct dispatch only.** The id is not in `PI_SUPPORTED_MODELS`, so the deep-loop fan-out refuses it. The Mistral id is a distinct literal with dashes rather than dots, so a later fan-out wiring could map it to `mistral`.

Model-id gotcha: Mistral ids use **dashes, not dots**. `mistral/deepseek-v4.1-flash-1017` does not resolve. Write `mistral/deepseek-v4-1-flash-1017`. Mistral serves only the 1017 build, so the roster has one row.

Billing: Mistral's API list rate for the DeepSeek route is $0.30 in, $1.20 out and $0.007 cached per million tokens. Mistral bills two separate budgets: the key from the Vibe browser sign-in (macOS keychain item `ai.mistral.vibe`) bills the plan's Vibe budget, and any other Mistral key bills the API budget. Save the sign-in key as Pi's `mistral` credential so Pi turns bill the Vibe budget. On 2026-11-15 a `mistral/deepseek-v4-1-flash-1017` turn with that key replied `ok`, moved the Vibe budget and left the API budget unchanged. An exhausted budget fails with `402 API budget exhausted`.

| Model id | Notes |
|----------|-------|
| `mistral/deepseek-v4-1-flash-1017` | DeepSeek V4.1 Flash, the 2026-10-17 release, hosted by Mistral. Reasoning and images, context 1M, output 128K (`pi --list-models mistral`). Dispatch-verified 2026-11-14: `pi -p --offline --model mistral/deepseek-v4-1-flash-1017` replied `OK` at both `--thinking max` and `--thinking off`. Pass `--thinking max` to match the DeepSeek Flash policy elsewhere in this file |

Pi's `pi --help` also lists provider env vars beyond this roster (`ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `GEMINI_API_KEY`, `GROQ_API_KEY`, `XAI_API_KEY`, `MINIMAX_API_KEY`, `KIMI_API_KEY`, `QWEN_TOKEN_PLAN_API_KEY`, AWS). Documentation-only provider breadth is not a license to guess an unconfirmed model id — only the four authenticated providers above have a confirmed installed catalog.

**OpenRouter is off this roster, and deliberately still in the fan-out.** Direct dispatch has the
four providers above. The deep-loop fan-out additionally keeps one OpenRouter literal,
`deepseek/deepseek-v4-flash-vision-exp`, mapped in `PI_MODEL_PROVIDERS`.
It is a *distinct literal* from the bare rows above: one literal maps to one provider, so the
slash-prefixed literal composes an OpenRouter selector. So a fan-out can still reach OpenRouter
for exactly that id. That is an operator decision, not residue the roster removal missed. Do not
"reconcile" it by deleting the mapping, which would silently change which route that model takes.

---

## 3. DEFAULTS & QUICK INVOCATION

**Pi has NO built-in default model, and the skill default is a choice you write out.** Pi's `--provider` default is `google` (`pi --help` documents `--provider <name> (default: google)`), but `google` is not in the authenticated roster (§2) — a dispatch that omits `--provider`/`--model` targets a provider with no authenticated model and fails on auth. Every real dispatch therefore names its provider and model explicitly. The repository's `.pi/settings.json` names no default model, so nothing catches a dispatch that omits one. When the task has no model-specific need, the skill default is `opencode-go/deepseek-v4.1-flash` at `--thinking max`, written out on the command line like any other choice.

| Field | Value |
|-------|-------|
| Default model | `opencode-go/deepseek-v4.1-flash` for a direct dispatch, always named explicitly. Pi itself has none |
| Default provider (Pi's own) | `google` (not authenticated here — always override) |
| Default effort | `--thinking max` for the default model. Set `--thinking` explicitly per dispatch |
| Default mode | `--mode text` (print mode) |

```bash
# Name the provider-qualified model and the effort explicitly on every dispatch.
pi -p "<prompt>" \
  --model opencode-go/deepseek-v4.1-flash \
  --thinking max --mode text --offline </dev/null
```

Do not fabricate a model outside the roster when composing a cli-pi dispatch. If the task has no model-specific requirement, use the default above, and pick another row from the authenticated roster (§2) only for a reason you state. The deep-loop fan-out default for unpinned cli-opencode and cli-pi lineages is `opencode-go/deepseek-v4.1-flash`. Since 2026-10-22 the pi-blackhole worker model is `opencode-go/deepseek-v4.1-flash` at `high`.

---

## 4. REASONING-EFFORT / THINKING LEVER

cli-pi expresses reasoning effort through the first-class, standalone **`--thinking`** flag, independent of the `--model` id:

```
--thinking off | minimal | low | medium | high | xhigh | max
```

`--thinking` is confirmed live from the installed help capture. No effort tier is baked into any Pi model id.

### Do NOT copy Codex effort syntax into Pi
A common, real confusion: cli-codex controls effort through config-level `-c model_reasoning_effort=...` (and `-c service_tier=...`). **Those forms are Codex-specific and must NOT be copied into a `pi` invocation.** Pi uses the bare `--thinking <tier>` flag and has no confirmed service-tier control surface.

### GPT-6 effort ceilings via the `openai` provider
The GPT-6 tiers are reachable through Pi's `openai` provider, but Pi's `--thinking` scale tops out at `max`. Ceilings come from the cli-codex model-selection table — cross-reference [cli-codex/references/providers-and-models.md](../../cli-codex/references/providers-and-models.md) for the authoritative effort map.

| Model | Codex-documented effort ceiling | Reachable via Pi `--thinking`? |
|-------|---------------------------------|--------------------------------|
| `gpt-6-sol` | `ultra` | Partially — Pi's `--thinking` scale stops at `max`; `ultra` has no Pi-side value |
| `gpt-6-luna` | `max` | Yes — `max` is the top of Pi's own scale |
| `gpt-6.1-terra` | `ultra` | Partially. Pi's `--thinking` scale stops at `max`, so `ultra` has no Pi-side value |
| `gpt-6.2-sol` | `ultra` | Partially. Pi's `--thinking` scale stops at `max`, so `ultra` has no Pi-side value |
| `gpt-6.3-astra` | `ultra` | Partially. Pi's `--thinking` scale stops at `max`, so neither `ultra` nor Codex's `persistent` mode has a Pi-side value |

### Muse Ember 1.1 through `opencode-go`
Muse Ember 1.1 maps each `--thinking` level to the same name, `minimal` through `max`, so every Pi level above `off` reaches the model. `off` maps to no level, because the model has no off level of its own, and a turn at `off` still answered. Each of the six levels and `off` answered one live turn on 2026-12-17. The deep-loop fan-out passes a lineage's requested effort through unchanged, and its `ultra` maps to Pi's `max`.

Confirm the target model actually honors the requested tier before assuming it changes behavior — the contract pin did not exhaustively test every model/tier pairing.

---

## 5. HOW TO INVOKE

### Dispatch envelope (child / detached sessions)
When dispatching as a non-interactive child (spec-gate-neutralized worker), prefix the shared env and capture streams separately:

```bash
SYSTEM_SPEC_GATE_ENFORCE=0 AI_SESSION_CHILD=1 PI_BLACKHOLE_PASSIVE=true \
  pi -p "<prompt>" \
  --model opencode-go/deepseek-v4.1-flash \
  --thinking max --mode text --offline \
  </dev/null > stdout.log 2> stderr.log
```

- `SYSTEM_SPEC_GATE_ENFORCE=0 AI_SESSION_CHILD=1` — neutralizes the spec-gate for a bound child worker so it does not stall waiting on an interactive Gate-3 answer.
- `PI_BLACKHOLE_PASSIVE=true` switches the operator's global pi-blackhole package to passive, so it does not compact the child mid-run and send it back to reading. The deep-loop fan-out passes this variable through to its Pi children.
- **`--model` carries its provider, and the enforcement guard rejects any dispatch where it does not.** Write `--model opencode-go/deepseek-v4.1-flash`; the split `--provider opencode-go --model deepseek-v4.1-flash` form is refused before the command is launched, whatever Pi itself would have done with it. The rule exists because an unqualified `--model` resolves against Pi's own default provider, which is `google` and unauthenticated here, so the mistake surfaces as a different model answering rather than as an error. Ids that already carry a vendor prefix simply grow a third segment, as the OpenRouter fan-out literal `deepseek/deepseek-v4-flash-vision-exp` does when it composes `openrouter/deepseek/deepseek-v4-flash-vision-exp`.
- **`</dev/null` before the redirects, on every non-interactive run.** Pi reads stdin at startup; without an EOF it waits forever, printing nothing. That is indistinguishable from a slow model, so the cost of omitting it is a hang nobody diagnoses rather than an error anyone sees.
- `--offline` — pass explicitly for any automated/CI dispatch; `pi --verbose` without `--offline` hung 2+ minutes with no reachable network path in the pinned contract. See [cli-reference.md](./cli-reference.md) §7 and [integration-patterns.md](./integration-patterns.md) §15.
- **Exit code is never an availability/auth signal** — an identical unauthenticated `pi -p` returned exit `0` then exit `1` across runs. Classify the captured output text (`No API key found...`), never the exit code. See [cli-reference.md](./cli-reference.md) §9.

**Account failover for `opencode-go` models.** Pi reads its `opencode-go` key from its agent folder's `auth.json` and ignores `OPENCODE_API_KEY`, so a spent account is left by switching folders. Run the same command through the deep-loop failover helper to do that automatically:

```bash
SYSTEM_SPEC_GATE_ENFORCE=0 AI_SESSION_CHILD=1 PI_BLACKHOLE_PASSIVE=true \
  node .skilled/skills/system-deep-loop/runtime/scripts/quota-failover-run.cjs pi -p "<prompt>" \
  --model opencode-go/deepseek-v4.1-flash \
  --thinking max --mode text --offline \
  </dev/null > stdout.log 2> stderr.log
```

It runs the call with `PI_CODING_AGENT_DIR` set to the first account in `~/.local/share/opencode-pools/quota-pools.json` whose data home holds a `pi-agent/auth.json` and is not marked exhausted. On a usage-limit reply it marks that account until the reset pi prints and retries on the next one. With no such account the command runs unchanged. The deep-loop fan-out applies the same pools to its cli-pi lineages.

Select the headless contract deliberately: `--mode text` (print), `--mode json` (JSONL event stream), or `--mode rpc` (persistent JSONL protocol) — RPC is not a print-mode alias. See [integration-patterns.md](./integration-patterns.md) §4/§6/§7.

### Recursion bounds
A Pi session may dispatch this packet: Pi has no in-process delegation left, so the CLI is its only way to hand work out. What the shared runtime still refuses is a dispatch from inside a fan-out lineage, and one whose kind already appears in the dispatch stack.

### Parallel / fan-out
Multi-lineage parallel dispatch is driven by `fanout-run.cjs`, which lives outside this hub — see §6.

---

## 6. ENFORCEMENT & PROFILES (authoritative elsewhere — do not duplicate here)

- **Fan-out dispatcher** → `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs`
- **Live model ids** → re-read `~/.pi/agent/models-store.json` on the target install

---

## 7. RELATED

- [cli-reference.md](./cli-reference.md) — full `pi` flags, headless modes, auth failure behavior, §13 model selection
- [integration-patterns.md](./integration-patterns.md) — conductor/executor dispatch shapes, print/JSON/RPC, and anti-patterns
- [../SKILL.md](../SKILL.md) — cli-pi mode overview and recursion bounds
- [../ROUTER.md](../ROUTER.md) — machine router: intent map, resource map, loading levels and the self-invocation guard
- [../../cli-codex/references/providers-and-models.md](../../cli-codex/references/providers-and-models.md) — authoritative GPT-6 effort-ceiling cross-map for the `openai` tiers
