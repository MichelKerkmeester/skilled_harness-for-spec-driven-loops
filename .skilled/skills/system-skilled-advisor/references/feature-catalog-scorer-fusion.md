---
title: "Skill Advisor: SCORER FUSION"
description: "Feature catalog for the SCORER FUSION category of the system-skilled-advisor skill."
version: 1.0.7.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "lane fusion"
  - "lane weights canonical"
  - "fusion scorer"
  - "advisor analytical fusion"
  - "scorer projection"
  - "skill_nodes skill_edges"
  - "graph causal projection"
  - "projection layer"
  - "workflowMode publication"
  - "routing registry drift guard"
  - "ambiguity window"
  - "top 2 ambiguity"
  - "ambiguous brief"
  - "0.05 ambiguity window"
  - "dual-margin ambiguity"
  - "lane attribution"
  - "includeAttribution"
  - "laneBreakdown"
  - "attribution metadata"
  - "why_recommended"
  - "lane weights config"
  - "weights-config.ts"
  - "canonical weights"
  - "lane weight source of truth"
  - "doctor command routing"
  - "doctor command bridges"
  - "runnable doctor command line"
  - "doctor setup hint"
  - "/doctor:setup"
  - "executor delegation and workflow-owner guard"
  - "executor delegation"
  - "workflow-owner guard"
  - "delegate this refactor to codex"
  - "split delegation phrasing"
  - "Pasted Reply Stripping"
  - "pasted reply strip"
  - "pasted assistant response"
  - "task marker stripping"
---

# Skill Advisor: SCORER FUSION

| Feature | File |
| --- | --- |
| Analytical lane fusion | [Analytical Lane Fusion](#analytical-lane-fusion) |
| Registry projection drift guard and workflowMode publication | [Registry Projection Drift Guard and workflowMode Publication](#registry-projection-drift-guard-and-workflowmode-publication) |
| Top-2 ambiguity window | [Top-2 Ambiguity Window](#top-2-ambiguity-window) |
| Lane contribution attribution | [Lane Contribution Attribution](#lane-contribution-attribution) |
| Lane weights configuration | [Lane Weights Configuration](#lane-weights-configuration) |
| Doctor command routing | [Doctor Command Routing](#doctor-command-routing) |
| Executor delegation and workflow-owner guard | [Executor Delegation and Workflow-Owner Guard](#executor-delegation-and-workflow-owner-guard) |
| Pasted reply stripping | [Pasted Reply Stripping](#pasted-reply-stripping) |

## Analytical Lane Fusion

Analytical fusion of the scorer's lanes (explicit_author 0.42, lexical 0.28, graph_causal 0.13, derived_generated 0.12) that produces the live routing score.

Combine evidence from four registered lanes into a single routing score with documented weights.

### How It Works

`lib/scorer/fusion.ts` fuses four lanes using the canonical weights below. Each lane runs independently and writes `{ lane, rawScore, weight, weightedScore, shadowOnly }` metadata that the attribution path consumes. A `deprecated` skill is also held out of default routing unless the prompt names it (`isDefaultRoutable` in `lib/scorer/fusion.ts`).

| Lane | Weight | Source |
| --- | --- | --- |
| `explicit_author` | 0.42 | Author-declared signals via `intent_signals`, trigger_phrases and explicit mentions. |
| `lexical` | 0.28 | Token overlap with the skill's name, description, domains, intent signals and keywords, plus fixed phrase hints. |
| `graph_causal` | 0.13 | Graph-edge evidence projected through skill_nodes and skill_edges. |
| `derived_generated` | 0.12 | Trigger phrases, topics and file paths from each skill's `derived` block, lowered by age. |

Weight configuration is exposed via `advisor_status.laneWeights`.

#### Refused skills

A short, plain refusal of a skill is no evidence for it. `maskRefusedMentions()` in `lib/scorer/refused-mentions.ts` blanks the refused words before the lanes, the boosts and the doctor hand-off read the prompt, so "skip the deep review, just fix the typo" no longer returns the deep loop.

The reading is narrow. A refusal counts only when all of these hold:

- It uses one of the listed wordings: "skip", "avoid", "hold off on", "do not run", "never use", "I don't want", "no need for", "not asking for" and close variants.
- It opens its sentence or follows short plain orders in it, such as "fix the parser bug", of at most four words each. An earlier negation, condition or verb of speech is no such order, so "don't rush and skip the deep review" asks for the review. A line break does not end a sentence, so "please do not" on one line and "skip the deep review" on the next ask for the review.
- It names a skill by its id or by one of the few names in `SPOKEN_SKILL_NAMES`, such as "deep review". A trailing "command", "skill", "workflow" or "run" still names the skill.
- Its clause ends at that name, or after a short tail such as "here", "for now" or "on this branch", which is blanked with it.
- Every clause after it, to the end of the prompt, is a plain order or one of a few remarks such as "I only need the summary". "Scratch that", "sorry" and "later today we do it" are neither.
- No order beside it, before or after, holds a word that may still want the skill, such as "it", "that", "run", "first", "review", "how" or "if", and no question mark follows.

A prompt that misses one of these scores as before, so a prompt with more text after the refusal often passes unchanged. "Skip the deep review, I am out of time", "skip the deep review and run the tests" and "fix the null check in the parser file, skip the deep review" still lead with the deep loop. "Stop the deep review", "no deep review" and "without a deep review" are not read, because "no deep review has run yet" and "never merge without a deep review" ask for the skill. A refused code review is not read either, because it says nothing about the other work of `sk-code`. A missed refusal returns the answer the scorer gave before, while a wrong one would lose a skill the reader asked for.

One loss remains. An order or remark that concerns the refused skill without naming it reads as other work, so "do not run the deep review, update the config to five iterations" no longer returns the deep loop.

A second skill named in an order after the refusal still counts. A typed slash command stays in place. Refusing `/deep:review` withholds that command and does not refuse the skill behind it.

#### Reciprocal Rank Fusion

The opt-in `SPECKIT_ADVISOR_RRF_FUSION` flag (default off) routes the same four lanes through Reciprocal Rank Fusion instead of the weighted blend, fusing each lane's ranked list with `ADVISOR_RRF_K = 8`. The conflict-rerank seam ships with the RRF core as its regression net: it repairs the one regression plain RRF introduces and corrects conflicting-recommendation cases. Phase 007 benchmarked the RRF spine and the seam on a 42-prompt set and verdicted GRADUATE the core paired with the seam, but the committed flag default stays off, so the weighted blend remains the live path until the flag is enabled. The launcher's `CHILD_ENV_ALLOWLIST` does not forward the flag to the daemon, so setting it in a shell or dotenv file does not reach a daemon-run scorer.

#### Self-recommendation penalty

On read-only audit and explainer prompts the scorer applies `auditRecsAdvisorPenalty` (-0.25) to any recommendation whose skill is in the canonical self-recommendation id set. That set covers both `system-skilled-advisor` and the `skill-advisor` alias, so neither the canonical id nor the alias self-recommends to the top. The penalty is the SOLE defense: the separate opt-in self-recommendation guard that once sat behind it was removed as behaviorally redundant (a benchmark built to trigger it moved zero top-1 results, and the advisor never reaches the guard's confidence branch since it is never `readOnlyRouteAllowed`). The penalty therefore carries a durable rationale and a regression contract test.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/lib/scorer/fusion.ts` | Library | Weighted blend and the flag-gated RRF fusion path with its conflict-rerank seam, plus the self-recommendation penalty predicate over the canonical id set |
| `.skilled/skills/system-skilled-advisor/runtime/lib/scorer/refused-mentions.ts` | Library | Blanks a plain refusal of a skill before any lane reads the prompt |
| `.skilled/skills/system-skilled-advisor/runtime/lib/scorer/scoring-constants.ts` | Library | Holds `auditRecsAdvisorPenalty` (-0.25) and the read-only explainer floor |
| `.skilled/skills/system-skilled-advisor/runtime/lib/scorer/weights-config.ts` | Library | Source reference |
| `.skilled/skills/system-skilled-advisor/runtime/lib/scorer/lanes/explicit.ts` | Library | Source reference |
| `.skilled/skills/system-skilled-advisor/runtime/lib/scorer/lanes/lexical.ts` | Library | Source reference |
| `.skilled/skills/system-skilled-advisor/runtime/lib/scorer/lanes/graph-causal.ts` | Library | Source reference |
| `.skilled/skills/system-skilled-advisor/runtime/lib/scorer/lanes/derived.ts` | Library | Source reference |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/tests/scorer/native-scorer.vitest.ts` | Automated test | fusion arithmetic and lane weights |
| `.skilled/skills/system-skilled-advisor/runtime/tests/scorer/refused-skill-mentions.vitest.ts` | Automated test | plain refusals, prompts that ask for the skill, refusals it does not read and long prompts |
| `.skilled/skills/system-skilled-advisor/runtime/tests/handlers/advisor-status.vitest.ts` | Automated test | `laneWeights` exposure |
| `Playbook scenario [SC-001](../manual-testing-playbook/scorer-fusion/lane-fusion.md).` | Manual playbook | Source reference |

### Related

- [Registry Projection Drift Guard and workflowMode Publication](#registry-projection-drift-guard-and-workflowmode-publication).
- [Lane Contribution Attribution](#lane-contribution-attribution).

## Registry Projection Drift Guard and workflowMode Publication

Generated deep-loop routing projection, freshness hash guard and advisor_recommend workflowMode publication.

Expose the scorer projection data the advisor needs, including the generated deep-loop routing aliases and the resolved `workflowMode` field callers need for downstream routing.

### How It Works

`lib/scorer/projection.ts` projects the compiled skill graph into `skill_nodes` and `skill_edges` collections shaped for the graph-causal lane. The projection is side-effect-free and does not carry prompt text or raw graph prose. Bounded node counts keep memory usage stable as the corpus grows.

`scripts/skill_advisor.py --emit-routing-projection` reads the deep-loop `mode-registry.json` at generation time and emits matching TypeScript and Python projection constants. The generated section in `lib/scorer/aliases.ts` includes `DEEP_ROUTING_PROJECTION_HASH`, alias groups and `DEEP_MODE_BY_CANONICAL`; the Python surface carries the matching hash and mode table. The advisor does not read another skill's mode registry at runtime.

`routing-registry-drift-guard.vitest.ts` recomputes the registry hash and compares it with the embedded TypeScript and Python projection hashes. This makes newly added lexical or alias-fold modes fail fast when the projection has not been regenerated.

`advisor_recommend` folds the projection hash into its cache source signature and publishes `workflowMode` on recommendations when a generated deep-loop alias or merged deep-loop prompt resolves to a known mode. The response schema treats the field as optional for compatibility with non-deep skills and strict consumers.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/lib/scorer/projection.ts` | Library | Source reference |
| `.skilled/skills/system-skilled-advisor/runtime/lib/scorer/aliases.ts` | Library | Generated deep routing projection and workflowMode mapping |
| `.skilled/skills/system-skilled-advisor/runtime/lib/scorer/lanes/graph-causal.ts` | Library | Source reference |
| `.skilled/skills/system-skilled-advisor/runtime/handlers/advisor-recommend.ts` | Handler | Publishes workflowMode and includes projection hash in cache signature |
| `.skilled/skills/system-skilled-advisor/runtime/schemas/advisor-tool-schemas.ts` | Schema | Optional workflowMode response field |
| `.skilled/skills/system-skilled-advisor/runtime/scripts/skill_advisor.py` | Compatibility script | Emits the routing projection and Python parity constants |
| `.skilled/commands/create/assets/create-skill-parent.yaml` | Command asset | Requires projection emission for lexical/alias-fold parent-skill modes |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/tests/scorer/native-scorer.vitest.ts` | Automated test | graph-causal lane behavior |
| `.skilled/skills/system-skilled-advisor/runtime/tests/routing-registry-drift-guard.vitest.ts` | Automated test | Registry hash freshness and projection drift guard |
| `.skilled/skills/system-skilled-advisor/runtime/tests/handlers/advisor-recommend.vitest.ts` | Automated test | workflowMode publication on generated deep-loop aliases |
| `Playbook scenario [SC-002](../manual-testing-playbook/scorer-fusion/projection.md).` | Manual playbook | Source reference |

### Related

- [Analytical Lane Fusion](#analytical-lane-fusion).
- [Lane Contribution Attribution](#lane-contribution-attribution).
- [advisor_validate Command](feature-catalog-cli-surface-advisor-validate.md#advisor_validate-command).

## Top-2 Ambiguity Window

Ambiguity detection that returns an ambiguous brief when the top two candidates are within 0.05 on EITHER score or confidence.

Avoid silently picking a single winner when two candidates are tied or near-tied. Expose the ambiguity to callers so routing decisions stay honest under lane fusion.

### How It Works

`lib/scorer/ambiguity.ts` evaluates a **dual-margin OR** predicate against the top-1 candidate. A candidate joins the ambiguity cluster when the gap on EITHER axis is within 0.05:

- `AMBIGUITY_MARGIN = 0.05` on aggregate `score` (keeps cluster aligned with the score-based fusion ranking, F-012-C2-04 invariant).
- `AMBIGUITY_CONFIDENCE_MARGIN = 0.05` on `confidence` (catches user-visible near-ties when score gap just exceeds margin, Packet 084, SAD-002 fix).

A command bridge row and the skill that owns that command count as one answer, so neither joins the other's cluster. The owner comes from the `ownerSkill` field on the generated `COMMAND_BRIDGES` rows, never from the shape of an id. Two different skills, or a command row next to a skill that does not own it, still form a real tie.

If either gap is within margin, the response carries an ambiguity signal that the render path surfaces as an ambiguous brief. A candidate is unambiguously ranked only when **both** gaps exceed margin.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/lib/scorer/ambiguity.ts` | Library | Source reference |
| `.skilled/skills/system-skilled-advisor/runtime/lib/render.ts` | Library | Source reference |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/tests/scorer/native-scorer.vitest.ts` | Automated test | ambiguity window behavior |
| `Playbook scenarios [SC-003](../manual-testing-playbook/scorer-fusion/ambiguity.md) and [NC-004](../manual-testing-playbook/native-cli-tools/ambiguous-brief-rendering.md).` | Manual playbook | Source reference |

### Related

- [Analytical Lane Fusion](#analytical-lane-fusion).
- [Lane Contribution Attribution](#lane-contribution-attribution).
- [advisor_recommend Command](feature-catalog-cli-surface-advisor-recommend.md#advisor_recommend-command).

## Lane Contribution Attribution

Attribution metadata that returns per-lane contribution fields plus a prompt-safe why_recommended summary without leaking prompt text.

Make the fusion score auditable by exposing each lane's contribution per recommendation, without leaking prompt text or evidence snippets.

### How It Works

`lib/scorer/attribution.ts` builds the `laneBreakdown` array when `includeAttribution: true` is passed to `advisor_recommend`. Each entry carries exactly `lane`, `rawScore`, `weight`, `weightedScore` and `shadowOnly`. The handler returns the same entries a second time as `laneContributions`, the name the scorer's own result uses, so a caller can read either field. Fusion derives `shadowOnly` from lane liveness. Prompt substrings are never copied into attribution.

The same opt-in response also includes `why_recommended`, a prompt-safe explanation string that summarizes the dominant lane, top contributing lanes and matched feature categories such as `phrase_match` and `token_match`. It must not include raw prompt phrases, prompt tokens, scorer evidence strings or the original prompt.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/lib/scorer/attribution.ts` | Library | Source reference |
| `.skilled/skills/system-skilled-advisor/runtime/handlers/advisor-recommend.ts` | Handler | Source reference |
| `.skilled/skills/system-skilled-advisor/runtime/schemas/advisor-tool-schemas.ts` | Schema | Source reference |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/tests/handlers/advisor-recommend.vitest.ts` | Automated test | attribution shape and prompt-safe `why_recommended` gating |
| `.skilled/skills/system-skilled-advisor/runtime/tests/legacy/advisor-privacy.vitest.ts` | Automated test | no prompt leakage |
| `Playbook scenario [SC-004](../manual-testing-playbook/scorer-fusion/lane-attribution.md).` | Manual playbook | Source reference |

### Related

- [Analytical Lane Fusion](#analytical-lane-fusion).
- [advisor_recommend Command](feature-catalog-cli-surface-advisor-recommend.md#advisor_recommend-command).

## Lane Weights Configuration

Centralized weight configuration that exposes canonical lane weights as a single source of truth for fusion.

Keep the canonical lane weights in exactly one place and expose them to callers so routing behavior remains auditable.

### How It Works

`lib/scorer/weights-config.ts` defines the canonical weights from `lib/scorer/lane-registry.ts`: `explicit_author: 0.42`, `lexical: 0.28`, `graph_causal: 0.13`, `derived_generated: 0.12`. These values are surfaced through `advisor_status.laneWeights` and consumed by `lib/scorer/fusion.ts`.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/lib/scorer/weights-config.ts` | Library | Source reference |
| `.skilled/skills/system-skilled-advisor/runtime/lib/scorer/lane-registry.ts` | Library | Source reference |
| `.skilled/skills/system-skilled-advisor/runtime/lib/scorer/fusion.ts` | Library | Source reference |
| `.skilled/skills/system-skilled-advisor/runtime/handlers/advisor-status.ts` | Handler | Source reference |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/tests/scorer/native-scorer.vitest.ts` | Automated test | weight consumption |
| `.skilled/skills/system-skilled-advisor/runtime/tests/handlers/advisor-status.vitest.ts` | Automated test | weight exposure |
| `Playbook scenario [SC-001](../manual-testing-playbook/scorer-fusion/lane-fusion.md).` | Manual playbook | Source reference |

### Related

- [Analytical Lane Fusion](#analytical-lane-fusion).

## Doctor Command Routing

Doctor routes from the doctor route manifest become advisor command bridges, so setup and health prompts surface a runnable /doctor:x line.

A passing skill keeps first place on a contested prompt and the doctor command shows as a second line. A doctor phrase listed in its route's `lead_phrases` is the exception: it ranks the doctor command first unless the command's own owner skill also passes, in which case the owner skill stays first and the bridge follows through the normal placement. That is how `check my environment variables` keeps `/doctor:env` ahead of system-spec-kit, while plain setting changes such as `Change the session handover threshold to 0.70` lead with `system-skilled-doctor` and surface `/doctor:env` behind it. Setting-change phrasing accepts articles (`a`, `the`, `my`) and the common verbs change, update, set and modify around the setting name, covering only settings Skilled owns: the session handover threshold, skill settings and environment switches. A generic setting, config value or environment variable usually names the user's own code, so it stays off the doctor skill. The Python fallback matches a doctor bridge only on a typed slash command.

### How It Works

#### Bridge Generation

`derive-command-bridges.cjs` reads `.skilled/commands/doctor/_routes.yaml` as a third inventory source. Each route becomes one bridge `command-doctor-<command>-<target>`, or `command-doctor-<command>` when the command owns one route. Each standalone command becomes one bridge. Each `mcp_subroutes` entry becomes one bridge `command-doctor-mcp-<sub_action>`. The owning skill comes from the router's `skill_agent` tag. Each route needs a hand-written entry in both the `typescript` and `python` lists in `scoring-compatibility.json`. The deriver fills the TypeScript keywords from the manifest's trigger phrases and the Python slash markers from the runnable string, plus the bare command for a route that declares `default_target`. Every derived doctor bridge is active, `command-doctor-helper`, the three `command-doctor-agents-md-*` bridges, the three `command-doctor-symlink-*` bridges and `command-doctor-install` included, so the activation list names a bridge once and the reach probe proves every phrase it carries; a route added without its entry stays derived and unrouted until that entry lands. A route whose manifest class is `read-only` also gets `readOnly: true` in its generated bridge.

#### Ranking

A doctor bridge passes on its own wording, an explicit-author match on one of its manifest phrases or its runnable string. When none passes and none was typed, the scorer asks `/doctor:helper`'s ranker whether the prompt describes a doctor problem, and if it does the command the ranker puts first passes by name when its policy is `run`, and `/doctor:helper` passes instead when that command asks first or has no bridge. A prompt that asks for a `repair path` or says `I have a problem`, with no ranked command and no passing skill, gets `/doctor:helper`. `stopped converging` counts as a wrong state beside a passing skill. Beside a passing skill this needs a wrong state or health check in the prompt, so ordinary requests that share doctor words get no doctor line. A `/doctor:` command counts as typed when the prompt starts with `/doctor:` or when it directly follows `run`, `execute`, `start`, `launch`, `use` or `kick off` outside quotes and backticks. A quoted command or a bare mid-sentence mention does not count. A typed command puts its own passing bridge first. For other prompts, a passing skill stays first and passing doctor bridges sit right after the second passing skill or the only passing skill. This keeps a doctor line within the CLI's three shown results. Doctor bridges never change skill scores. The scorer computes skill ambiguity and abstention as if no doctor bridge existed. The Python native wrapper keeps the same order. A read-only question, such as a list or show prompt, holds every candidate under the read-only confidence floor, unless the prompt names the skill, a command bridge marked `readOnly` matches one of its own phrases, a skill's own intent signal of three or more words matches at phrase boundaries, a two-word signal also names the skill id noun, or a skill-specific rule lifts it. A prompt asking about a doctor command lifts the doctor skill and keeps the spec gate's read-only lift and phrase boost off, so `Show me which doctor command checks the spec gate hook` stays with system-skilled-doctor while read-only questions about the spec gate itself stay with system-spec-kit. A CI workflow or GitHub Actions phrase does not lift through the signal rule. A prompt with a no-write phrase, such as `no edits` or `just list`, gets none of these lifts. Mutating bridges stay gated.

#### Brief Text

The renderer reads a generated lookup of runnable strings, so a doctor bridge shows as `/doctor:git setup` and never as its raw id. An unmapped doctor id renders nothing. When a doctor bridge is the top pick it is the top line. When a skill is first and a doctor bridge also passes, the brief adds `Also: /doctor:<command> <target> (<policy>)` inside the same token cap. The policy is run, start or ask, or `parent-named only` in a child session for a command the child must not start on its own, and the line is left out when the head already names that command. For no-match and outage prompts, the fallback adds one sentence naming `/doctor:setup` when the setup check matches. The check matches set up, set-up or setup wording, install or reinstall wording including installation and installer, configure or configuration wording or `check` followed within three words by environment, env, config, hooks, tools, tooling, toolchain or skilled. The command also checks the advisor. The Claude hook sets the flag, Pi passes it on the deadline fallback and the OpenCode plugin uses its copy of the setup check. The renderer never reads prompt text.

#### Reach Probe

`doctor-phrase-reach.cjs` keeps the three results shown by the CLI in the reach check. Its rank-first check requires the runnable doctor command, and it rejects any activated phrase with fewer than three words. `/doctor:skill-advisor router-reach` runs it.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/commands/doctor/_routes.yaml` | Script | Doctor route manifest and trigger phrases |
| `.skilled/skills/system-skilled-advisor/runtime/scripts/command-bridges/derive-command-bridges.cjs` | Script | Third inventory source, runtime fields and the renderer lookup block |
| `.skilled/skills/system-skilled-advisor/runtime/scripts/command-bridges/scoring-compatibility.json` | Script | Activation of each admitted doctor bridge |
| `.skilled/skills/system-skilled-advisor/runtime/lib/scorer/fusion.ts` | Shared | Phrase-anchor rule and skill-first ordering |
| `.skilled/skills/system-skilled-advisor/runtime/lib/render.ts` | Shared | Runnable doctor line, second line and setup hint |
| `.skilled/skills/system-skilled-advisor/hooks/claude/user-prompt-submit.ts` | Handler | Setup-wording flag for the no-match hint |
| `.skilled/skills/system-skilled-advisor/hooks/pi/prompt-advisor.ts` | Handler | Passes the setup flag on Pi's deadline path |
| `.opencode/plugins/lib/skill-advisor-render.js` | Shared | OpenCode copy of the setup check |
| `.skilled/skills/system-skilled-advisor/runtime/scripts/skill_advisor.py` | Script | Python slash markers and the native wrapper order |
| `.skilled/commands/doctor/scripts/doctor-phrase-reach.cjs` | Script | Doctor reach probe |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/tests/doctor-routing-slice.vitest.ts` | Vitest | Doctor routing slice gate |
| `.skilled/skills/system-skilled-advisor/runtime/tests/doctor-command-bridges.vitest.ts` | Vitest | Manifest-to-bridge parity |
| `.skilled/skills/system-skilled-advisor/runtime/tests/scorer/doctor-ordering.vitest.ts` | Vitest | Phrase anchor and skill-first ordering |
| `.skilled/skills/system-skilled-advisor/runtime/tests/doctor-brief-render.vitest.ts` | Vitest | Runnable line, second line and sanitizer |
| `.skilled/skills/system-skilled-advisor/runtime/tests/hooks/doctor-setup-hint.vitest.ts` | Vitest | Setup hint on and off |
| `Playbook scenarios [DOC-385](../../system-skilled-doctor/manual-testing-playbook/doctor-commands/doctor-routing-setup-onboarding.md) to [DOC-391](../../system-skilled-doctor/manual-testing-playbook/doctor-commands/doctor-setup-run.md), [DOC-411](../../system-skilled-doctor/manual-testing-playbook/doctor-commands/doctor-routing-change-setting-prompt.md) and [DOC-412](../../system-skilled-doctor/manual-testing-playbook/doctor-commands/doctor-env-change-setting-conversation.md).` | Manual playbook | Agent-runnable end-to-end checks |

### Related

- [Registry Projection Drift Guard and workflowMode Publication](#registry-projection-drift-guard-and-workflowmode-publication) - Generated deep-loop routing projection, freshness hash guard and workflowMode publication.
- [Top-2 Ambiguity Window](#top-2-ambiguity-window) - Top-2 ambiguity window that returns an ambiguous brief when the top two candidates are within 0.05.

## Executor Delegation and Workflow-Owner Guard

A prompt that hands work to a CLI executor lifts the CLI hub to the route, unless it also names a deep-loop or spec-kit workflow, which then stays first with the hub directly beneath it; a request that opens by asking to improve a prompt routes to sk-prompt even when it targets an executor.

A prompt that hands work to a CLI executor lifts the CLI hub to the route, unless it also names a deep-loop or spec-kit workflow, which then stays first with the hub directly beneath it. A request that opens by asking to improve a prompt is prompt-engineering work and routes to `sk-prompt` even when the prompt targets a CLI executor.

The executor is the HOW of a workflow. "Run a deep review with cli-codex as the executor" asks for the deep-review loop and names the CLI that runs inside it, so the caller must start the loop and not a bare CLI dispatch. A prompt that names only the executor, such as "delegate this refactor to codex", routes to the `system-cli-orchestration` hub, whose compiled route names the executor mode as its target. A request that opens by naming the executor and then asks for prompt work, such as "Ask codex to improve the prompt in the eval harness", stays a handoff and routes to that hub.

### How It Works

#### Prompt-Improvement Requests

A prompt that opens with an improvement verb (`improve`, `enhance`, `rewrite`, `refine`, `optimize` or `structure`) within three words before `prompt` is prompt-engineering work. The opener may carry a leading `please` or a question phrase such as `Can you`, `Could you`, `Would you` or `Will you`, and the target may be possessive, as in "Improve Codex's prompt for the CLI executor". The resolver returns no handoff, and a CLI hub that led the normal lanes drops below the next passing candidate so `sk-prompt` takes the route. The request that opens by naming the executor before the prompt-improvement verb, such as "Ask codex to improve the prompt in the eval harness", "Use codex to rewrite the prompt template in src/prompts.ts" or "Delegate to vibe: refine the system prompt in agent.md", stays a handoff to `system-cli-orchestration`.

#### Resolving The Executor

The resolver runs after fusion, once confidence and uncertainty are settled. It reads an alias table built from metadata: each live executor's intent signals, trigger phrases and name variants, the model-profile registry, and the archived metadata of retired executors. A named retired executor makes the advisor abstain, so the request never falls back to the code hub or another live executor. A direct alias such as `cli-codex` routes on its own. An executor noun such as `codex` routes when a delegation cue sits in the prompt (`use`, `ask`, `run`, `dispatch`, `delegate to`, `hand off to`) or when it is the target of a split handoff. A negative guard keeps the code hub's own opencode surface, such as "opencode standards" or a `.skilled/` path, from reading as a handoff. A prompt-improvement opener returns no handoff before surface masking, and the Python fallback mirrors both that guard and the CLI-hub demotion.

#### Split Delegation Phrasing

"Delegate this refactor to codex" and "hand the sweep off to opencode" never contain the contiguous cue. The split form accepts them when the executor noun is the target of the `to`, optionally after "the", "a" or "an", with at most six object words between the verb and the `to`. Sentence punctuation or another `to` ends the object. That bound keeps ordinary prose out: "delegate the decision to the team" and "hand off to QA" lift nothing, and neither does an executor named only inside the object, as in "delegate the codex migration decision to the team".

#### The Lift

On a route the hub owning the executor rises to confidence 0.95 and uncertainty 0.2. When no candidate carried it, the advisor adds it. The lift removes a `confidenceFloored` mark, because the row then rests on the named executor. Below a workflow owner, a hub that came from the floor is held as the runner and does not count as a tie with that owner. The code hub is capped at 0.88 so it cannot tie or outrank the executor.

#### Workflow-Owner Guard

Before the hub takes first place, the advisor looks for a workflow owner: a passing `system-deep-loop` or `system-spec-kit` recommendation whose explicit lane scores at least 0.55 with phrase, author, explicit, loop or write evidence. That is the floor fusion's slash-command anchor uses, so a side mention of "research" or "plan" does not demote an executor request that never asked for the workflow. When an owner passes, it stays first and the lifted hub sits directly below it at the owner's confidence minus 0.001, so the hub still passes and stays reachable as the runner of that workflow. A prompt with no owner takes the plain lift. The Python fallback carries the same guard. With no explicit lane to read, it takes a declared signal, phrase, keyword or name match on a passing owner as the evidence, and it lifts `system-deep-loop` to 0.82 when a loop word sits beside "research" or "review", the confidence the native scorer gives that evidence, so a degraded answer keeps the same order.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/lib/scorer/executor-delegation.ts` | Shared | Alias table, resolver, split handoff, prompt-improvement guard and hub demotion, lift and workflow-owner guard |
| `.skilled/skills/system-skilled-advisor/runtime/lib/scorer/fusion.ts` | Shared | Calls the override once per ranking run, after every abstention gate |
| `.skilled/skills/system-skilled-advisor/runtime/lib/scorer/lanes/explicit.ts` | Shared | Research-loop and review-loop evidence the guard reads |
| `.skilled/skills/system-skilled-advisor/runtime/scripts/skill_advisor.py` | Script | Python mirror of the resolver, the split handoff, the prompt-improvement guard and hub demotion, and the workflow-owner guard |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/tests/scorer/executor-delegation.vitest.ts` | Vitest | Resolver, split handoff, prose rejection, prompt-improvement routing and workflow-owner ordering |
| `.skilled/skills/system-skilled-advisor/runtime/tests/scorer/executor-delegation-cache.vitest.ts` | Vitest | Alias table cache |
| `.skilled/skills/system-skilled-advisor/runtime/tests/parity/fixtures/executor-delegation-cases.json` | Fixture | Shared TypeScript and Python delegation cases |
| `.skilled/skills/system-skilled-advisor/runtime/tests/scorer/route-gates.vitest.ts` | Vitest | Loop vocabulary the guard depends on |

### Related

- [Analytical Lane Fusion](#analytical-lane-fusion) - The fusion run whose ranking the override reorders.
- [Top-2 Ambiguity Window](#top-2-ambiguity-window) - Top-2 ambiguity window that reads the reordered ranking.
- [Doctor Command Routing](#doctor-command-routing) - The other post-fusion ordering rule, for doctor command bridges.

## Pasted Reply Stripping

Removes a recognized pasted reply before lane scoring so the earlier text cannot steer the task's route.

The advisor strips a recognized pasted reply before it scores, routes or caches the task text that follows the reply. Every entry point runs the same strip, and the Python fallback keeps a copy of the rule that reads the same shared cases.

### How It Works

When a prompt starts with a recognized attribution header and includes a `Task:` or `Now:` marker, `stripLeadingPastedReply` keeps the text after its last marker. It repeats the pass until the prompt stops changing. `scoreAdvisorPrompt` calls it before the lane scorer runs. The recommend handler strips once so the cache key and the scorer see the same text. The brief producer strips before it decides whether to fire and which prompt to route. The Claude hook, which Vibe and Pi run through, strips before it cuts a long prompt and before the route-receipt guard reads it. The crash fallback strips the prompt it hands to the Python advisor. The CLI's typed-command reader strips first, so a command named only in a pasted reply is not offered. The Python advisor's `strip_leading_pasted_reply` applies the same rule before its native bridge call and before its local scorer.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/lib/prompt-policy.ts` | Shared | Recognizes and removes a pasted earlier reply before scoring. |
| `.skilled/skills/system-skilled-advisor/runtime/lib/scorer/fusion.ts` | Shared | Cleans the prompt before building lane scores. |
| `.skilled/skills/system-skilled-advisor/runtime/handlers/advisor-recommend.ts` | Handler | Strips once so the cache key and the scorer read the same text. |
| `.skilled/skills/system-skilled-advisor/runtime/lib/skill-advisor-brief.ts` | Shared | Strips before the fire decision and the routed prompt. |
| `.skilled/skills/system-skilled-advisor/hooks/claude/user-prompt-submit.ts` | Handler | Strips before the prompt cut and before the route-receipt guard. |
| `.skilled/skills/system-skilled-advisor/hooks/lib/skill-advisor-cli-fallback.ts` | Shared | Strips the prompt handed to the Python advisor on the crash path. |
| `.skilled/skills/system-skilled-advisor/runtime/skill-advisor-cli.ts` | CLI | Strips before reading typed commands, so a pasted command is not offered. |
| `.skilled/skills/system-skilled-advisor/runtime/scripts/skill_advisor.py` | Python fallback | `strip_leading_pasted_reply`, the Python copy of the rule, run before the native bridge call and the local scorer. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/tests/legacy/advisor-prompt-policy.vitest.ts` | Automated test | Attributed-reply and marker fixtures, plus repeat-pass behavior. |
| `.skilled/skills/system-skilled-advisor/runtime/tests/fixtures/pasted-reply-strip-cases.json` | Fixture | Strip cases both runtimes read, so the TypeScript rule and the Python copy cannot drift apart. |
| `.skilled/skills/system-skilled-advisor/runtime/tests/python/test_skill_advisor.py` | Automated test | Runs the Python copy over the shared strip cases. |
| `.skilled/skills/system-skilled-advisor/runtime/tests/hooks/route-receipt.vitest.ts` | Automated test | Confirms a pasted follow-up is classified after stripping. |

### Related

- [Analytical Lane Fusion](#analytical-lane-fusion).
