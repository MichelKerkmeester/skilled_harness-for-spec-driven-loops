---
title: "sk-code: Feature Catalog"
description: "Current-state inventory for the sk-code hub, covering its two-axis registry-driven routing, the compiled-routing fast path, the quality gate and its repository config, the rule overrides a repository can set, the sk-code and CI doctors, review reach calibration and the review floor, lens and agent verdict."
last_updated: "2026-12-16"
version: 1.0.22.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "sk-code feature catalog"
  - "sk-code hub capabilities"
  - "two-axis registry routing"
  - "sk-code compiled routing"
  - "sk-code quality gate"
  - "sk-code doctor commands"
  - "two-axis registry-driven routing"
  - "sk-code workflow and surface axis"
  - "mode-registry mode and packet list"
  - "sk-code smart routing"
  - "compiled routing and legacy fallback"
  - "SPECKIT_COMPILED_ROUTING"
  - "compiled route front door"
  - "sk-code compiled routing"
---

# sk-code: Feature Catalog

This catalog inventories the live `sk-code` hub surface. The skill advisor routes any code-related prompt to the single identity `sk-code`; the hub resolves a WORKFLOW mode (`sk-code-quality`, `sk-code-review`) and bundles zero-or-more read-only SURFACE evidence packets (`sk-code-ci`, `sk-code-frontend`, `sk-code-skilled`) declaratively from `mode-registry.json`. A default-on, flag-gated compiled-routing fast path can resolve the same decision ahead of this registry-driven routing without changing what it resolves to.

## OVERVIEW

Use this catalog as the current-state inventory for the `sk-code` hub. The hub does not implement or debug code itself. It is a declarative router that hands the resolved workflow mode (plus bundled surface evidence) to the correct nested packet. Sections 4 to 6 inventory the features the modes and their doctor commands ship: the quality gate and its repository config, the rule overrides a repository can set, the sk-code and CI doctors, the review reach rule and the review floor, lens and agent verdict.

## TWO-AXIS MODE ROUTING

### Two-Axis Registry-Driven Routing

`mode-registry.json` lists the modes and their packets, discriminated by `workflowMode`, `packetKind`, and `backendKind`. The routing authority is named once in the hub's `SKILL.md` section 2, where `hub-router.json` is the mode vocabulary and `ROUTER.md` is the leaf-set router. Within SKILLED the route slices by the languages the task names, Rust included.
`sk-code-quality` and `sk-code-review` are WORKFLOW modes that act. `sk-code-ci`, `sk-code-frontend` and `sk-code-skilled` are advisor-invisible SURFACE packets reached only through the hub, which bundles them alongside a workflow mode via `routerPolicy.outcomes.surfaceBundle`, workflow mode ordered first, when a workflow mode scores, and routes a surface alone as the `single` outcome when none does. The hub carries no root `references/<key>/` resource router. Resource slicing lives inside the nested packets. Stack detection reads its order from declared `surfaceDetection` blocks: every specific surface first, including skills outside the hub that declare `surface_detection`, then the single SKILLED fallback, then UNKNOWN. The registry compiler rejects a hub whose fallback is not ranked last. Within SKILLED the route keeps the reference folder of each language the task names, and Rust is named by `.rs`, the Cargo markers, its binding words or the clap, ratatui and crossterm app-crate words.

**Two-Axis Registry-Driven Routing (sk-code)**

`mode-registry.json` lists the modes and their packets, discriminated by `workflowMode`, `packetKind`, and `backendKind`. The routing authority is named once in the hub's `SKILL.md` section 2, where `hub-router.json` is the mode vocabulary and `ROUTER.md` is the leaf-set router. Within SKILLED the route slices by the languages the task names, Rust included.

The skill advisor routes every code-related prompt to the single identity `sk-code`; the hub itself then resolves which packet(s) actually run. Resolution reads `mode-registry.json` for the mode and packet list rather than re-deriving it in prose, and the routing authority is named once in the hub's `SKILL.md` section 2, where `hub-router.json` is the mode vocabulary and `ROUTER.md` is the leaf-set router.

Every registry entry carries a discriminator of `workflowMode` (the public mode key), `packetKind` (`workflow` or `surface`), and `backendKind` (which backend runs it). This keeps the hub a declarative router: adding or changing a packet is a registry edit, not a routing-logic rewrite.

#### How It Works

##### Workflow Vs Surface Axis

The WORKFLOW axis is process: `sk-code-quality` (`backendKind: surface-router`) and `sk-code-review` (`backendKind: review-cache`) are modes that act. The SURFACE axis is read-only domain evidence: `sk-code-ci`, `sk-code-frontend` and `sk-code-skilled` (each `backendKind: evidence-base`) never act on their own — they are advisor-invisible (`routingClass: metadata`) and reached only through the hub, which bundles them alongside a workflow mode via `routerPolicy.outcomes.surfaceBundle`, workflow mode ordered first, when a workflow mode scores, and routes a surface alone as the `single` outcome when none does. A prompt such as "review my typescript module for jank" resolves to the ordered bundle `[sk-code-review, sk-code-skilled]`.

##### Declared Surface Detection Order

Stack detection reads its order from data. A surface entry in `mode-registry.json` may carry a `surfaceDetection` block with a `label`, a `role` of `specific` or `fallback`, and path, file and content markers. A skill outside the hub that names `"family": "sk-code"` in its `graph-metadata.json` declares the same block as `surface_detection`, and it is always specific. Detection tries every specific surface first, then the one fallback, `sk-code-skilled` (SKILLED), then UNKNOWN. When a specific surface and SKILLED both match, the specific surface leads and SKILLED comes along as second evidence.

The registry compiler rejects a hub that does not declare exactly one fallback or that does not rank it last in `routerPolicy.tieBreak`. The compiled router carries the fallback in `routingModel.surfaceDetection`, so a `SKILLED` session hint never moves SKILLED ahead of another surface. `sk-code-frontend` declares a `FRONTEND` block with the `specific` role and file markers for stylesheet, markup and component files, and the hub also bundles it from request vocabulary. `sk-code-ci` declares no block, because the hub bundles it from request vocabulary alone.

##### SKILLED Language Sub-Detection

Once SKILLED is detected, the route slices once more by language. The detector reads the task text and keeps the reference folder of every language it names, so a parity task that names a Rust binding and its TypeScript client keeps both sets. Rust is named by `.rs`, the `Cargo.toml` or `Cargo.lock` markers, the binding words such as `napi-rs`, `#[napi]`, `wasm-bindgen` and `cdylib`, or the app-crate words `clap cli`, `clap crate`, `clap derive`, `clap::`, `ratatui` and `crossterm`. The bare word `clap` is not one of them. The language-agnostic `sk-code-skilled/references/shared/` docs are exempt from the slice and join only when a matched intent maps them, IMPLEMENTATION, VERIFICATION or HOOKS. The table and the never-overrides rule live in section 3 of `shared/references/stack-detection.md`.

##### Registry-Driven, Not Keyed-Resource

`sk-code` is a simple intent-to-packet router, not a root `references/<key>/` resource router: root `references/` and `assets/` directories are intentionally absent at the hub level, and resource slicing lives inside the nested packets plus root `ROUTER.md`. Implement/debug/verify phase doctrine is consolidated in `shared/references/workflow-implement.md`, `workflow-debug.md`, and `workflow-verify.md`, then symlinked into each surface packet rather than duplicated per packet.

#### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/sk-code/SKILL.md` | Shared | States the routing contract, the workflow/surface discriminator, and the bundling rule. |
| `.skilled/skills/sk-code/ROUTER.md` | Shared | Owns stage-two intent/resource maps and the explicit hub-shared control allowlist. |
| `.skilled/skills/sk-code/mode-registry.json` | Shared | Declarative two-axis registry; lists each mode and packet with its `workflowMode`/`packetKind`/`backendKind`/`advisorRoutingContract`. |
| `.skilled/skills/sk-code/hub-router.json` | Shared | Router signal and tie-break data consumed alongside the registry. |
| `.skilled/skills/sk-code/shared/references/stack-detection.md` | Shared | The surface detection order and the `surfaceDetection` contract. |
| `.skilled/bin/lib/compiled-routing/009-parent-hub-rollout/001-sk-code/lib/registry-compiler.cjs` | Compiler | Validates the declared surfaces and compiles the fallback into the routing model. |
| `.skilled/bin/lib/compiled-routing/009-parent-hub-rollout/001-sk-code/lib/canary-router.cjs` | Compiled router | Applies a session surface hint, which never moves the fallback forward. |
| `.skilled/skills/sk-code/sk-code-skilled/assets/scripts/router-replay-lib.cjs` | Replay | Detects surfaces from request text in the declared order, then the SKILLED languages the text names. |
| `.opencode/plugins/system-skilled-advisor.js` | Plugin | Detects the workspace surface in the declared order and sends it as the surface hint. |

#### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/commands/doctor/scripts/parent-skill-check.cjs` | Automated test | Structural hub conformance, including the invariant that hub `allowed-tools` equals the union of every registered mode's `toolSurface.allowed`. |
| `.skilled/bin/tests/compiled-route-surface-hint.test.cjs` | Automated test | A declared surface outranks SKILLED, SKILLED alone still routes, and the compiler rejects a misplaced or missing fallback. |
| `.skilled/skills/system-skilled-advisor/runtime/tests/system-skilled-advisor-plugin.vitest.ts` | Automated test | The plugin hints an outside declared surface ahead of SKILLED and refuses SKILLED for a symlinked local skill. |
| `.skilled/skills/sk-code/sk-code-skilled/scripts/tests/rust-language-vocabulary.test.cjs` | Automated test | The Rust keyword list parses past its bracketed attributes, each crate and binding word keeps the Rust set beside a TypeScript file, and the bare word `clap` does not pull it in. |

#### Related

- [Compiled Routing And Legacy Fallback](#compiled-routing-and-legacy-fallback) — the opt-in compiled-routing layer that resolves ahead of this registry-driven routing when enabled.

## COMPILED ROUTING

### Compiled Routing And Legacy Fallback

A default-on, flag-gated, additive directive in `sk-code`'s `ROUTER.md` asks the compiled per-hub router contract to resolve the mode before falling through to the two-axis registry-driven routing above.
The directive is on by default for `sk-code`, one of the seven activated hubs: with `SPECKIT_COMPILED_ROUTING` unset, `node .skilled/bin/compiled-route.cjs --hub sk-code --prompt-file <task-file>` (write the task there with your file tool, never a heredoc) returns the authoritative decision and the hub follows it directly. Setting `SPECKIT_COMPILED_ROUTING=0` is the explicit kill-switch that forces legacy `mode-registry.json` routing; any error or a `{"servingAuthority":"legacy"}` sentinel also leaves routing unchanged.

**Compiled Routing And Legacy Fallback (compiled-route.cjs)**

A default-on, flag-gated, additive directive in `sk-code`'s `ROUTER.md` asks the compiled per-hub router contract to resolve the mode before falling through to the two-axis registry-driven routing above.

`sk-code`'s `ROUTER.md` carries a default-on, flag-gated, additive directive that asks the compiled per-hub router contract to resolve the mode before falling through to the two-axis registry-driven routing described in [Two-Axis Registry-Driven Routing](#two-axis-registry-driven-routing).

The directive is on by default for `sk-code` (a member of the per-hub default-on cohort): the compiled front door resolves and `sk-code` follows the returned decision directly. Because compiled routing is verified byte-identical to legacy on every recorded scenario (`compiledRouting.subVerdict: 'compiled-serving'`), this is a transparent implementation swap, not a behavior change. Setting `SPECKIT_COMPILED_ROUTING=0` is the explicit kill-switch: it forces `sk-code` (and every eligible hub) back to legacy registry-driven routing.

#### How It Works

##### Resolution Order

By default (and always when `SPECKIT_COMPILED_ROUTING=1`), the directive shells out to `node .skilled/bin/compiled-route.cjs --hub sk-code --prompt-file <task-file>` (write the task there with your file tool, never a heredoc) before running the registry-driven routing above. The front door is a thin, promoted delegate: it resolves `.skilled/bin/lib/compiled-routing/014-runtime-engine/lib/resolve.cjs` and calls `resolveRoute(hubId, taskText)`, which authorizes a compiled decision only when BOTH the tri-state runtime flag permits it AND `sk-code`'s promoted activation manifest (`.skilled/bin/lib/compiled-routing/013-live-activation/activation/sk-code/manifest.json`) reports `servingAuthority: "compiled"`. Any other combination, or any error while resolving, prints the legacy sentinel and `sk-code` routes unchanged. As of this writing, `sk-code`'s promoted manifest already reports `servingAuthority: "compiled"` and `shadowOnly: false`, and `sk-code` is a member of the per-hub default-on cohort — so with the flag unset, compiled routing serves by default; `SPECKIT_COMPILED_ROUTING=0` is the only way to withhold it.

##### Tri-State Flag

`SPECKIT_COMPILED_ROUTING` is tri-state, parsed identically by the resolver and by the advisor-side consumption path. Both sides read one per-hub default-on cohort: `sk-code` (like all seven eligible hubs) is now a member of the resolver's cohort, so `sk-code`'s hub-routing directive resolves to compiled serving when the flag is unset — the advisor-side `compiledRoute` enrichment cohort, read in `system-skilled-advisor/runtime/lib/compiled-routing-flag.ts`, comes from the same hub registry as the resolver's, `.skilled/bin/lib/compiled-routing/hub-registry.json`; `1` force-enables compiled resolution wherever the manifest also authorizes it; `0`, `false`, or `off` is an explicit fleet-wide kill-switch that forces legacy regardless of manifest state; any other value fails closed to legacy. `SPECKIT_COMPILED_ROUTING_DEBUG` gates optional stderr-only breadcrumbs for a fallback decision and never changes the served outcome.

##### Outcome Handling

A served compiled decision returns one of four actions — `route` (use the returned `targets`), `clarify` or `defer` (disambiguate before proceeding), or `reject` (refuse) — which the `sk-code` directive follows directly. A `route` decision may also carry `resources`, the files the `ROUTER.md` map picks for the prompt. Read those and skip `ROUTER.md`. Without the key, read `ROUTER.md`. The same decision, when returned inside `advisor_recommend`, is additionally attached to that recommendation's `compiledRoute` field and threaded into brief rendering as `metadata.compiledRouteSummary`; see [advisor_recommend Command](../../../system-skilled-advisor/references/feature-catalog/features--advisor-recommend.md#advisor_recommend-command) for the shared advisor-side consumption path.

##### Serving Status And Drift

`node .skilled/bin/compiled-route-status.cjs --hub sk-code` reports `sk-code`'s current serving posture as one stable JSON record with a `causeCode`: `compiled-serving` when the flag permits, the manifest authorizes, and the engine actually routes; `flag-off` or `legacy-authority` when the manifest is ready but the flag or manifest authority withholds it (expected drift, not breakage); `missing-manifest` when no promoted manifest exists; `engine-throw` when the flag and manifest both authorize compiled serving but the engine itself fails (a genuine break, distinct from expected drift). See [Feature flag governance](../../../system-spec-kit/references/feature-catalog/features--doctor-flags-and-governance.md#feature-flag-governance) for the `SPECKIT_COMPILED_ROUTING` flag-governance entry.

#### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/sk-code/ROUTER.md` | Shared | Carries the default-on compiled-routing directive `sk-code` follows; `SKILL.md` points at it. |
| `.skilled/bin/compiled-route.cjs` | Script | Promoted CLI front door the directive shells out to. |
| `.skilled/bin/lib/compiled-routing/014-runtime-engine/lib/resolve.cjs` | Shared | Tri-state flag parsing and the manifest serving-authority gate. |
| `.skilled/bin/lib/compiled-routing/013-live-activation/activation/sk-code/manifest.json` | Shared | `sk-code`'s promoted activation manifest (serving authority, shadow status, selected policy). |
| `.skilled/bin/compiled-route-status.cjs` | Script | Per-hub serving-status probe with a drift-vs-break `causeCode`. |

#### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/bin/compiled-routing-foundation.vitest.ts` | Automated test | Resolver, tri-state flag, and promoted-closure parity coverage. |
| `.skilled/skills/system-skilled-advisor/runtime/tests/compiled-routing-consumption.vitest.ts` | Automated test | Advisor-side attach/consume/invalidate coverage shared by every eligible hub. |

#### Related

- [Two-Axis Registry-Driven Routing](#two-axis-registry-driven-routing) — the registry-driven routing this directive resolves ahead of.
- [Feature flag governance](../../../system-spec-kit/references/feature-catalog/features--doctor-flags-and-governance.md#feature-flag-governance) — `SPECKIT_COMPILED_ROUTING` flag governance (phased defaults, eligibility, serving status, drift, kill-switch).
- [advisor_recommend Command](../../../system-skilled-advisor/references/feature-catalog/features--advisor-recommend.md#advisor_recommend-command) — how `advisor_recommend` attaches or omits `compiledRoute`.

## QUALITY GATE

### Codebase-Agnostic Quality Gate

One runner prints one machine verdict for a change in any repository, from built-in sensors, a comment-hygiene call, a parse floor and the checks the repository names.
`quality-gate.cjs` checks the worktree change, a base range or named files, writes no file and never reports a pass. Its exit code is the verdict: `NO_BLOCKER_FOUND`, `BLOCKED`, `NOTHING_CHECKED`, `ERROR` or `UNVERIFIED`. The comment-hygiene call reads `sk-code-quality/assets/comment-syntax.json`, whose families include Swift with nested block comments, raw strings, multi-line strings and interpolation.

See [features--quality-gate-and-doctor.md](features--quality-gate-and-doctor.md#codebase-agnostic-quality-gate)

### Repository Quality Config

A committed `repository/quality.json` in the `sk-code-quality` packet names the commands a repository runs as quality checks, and a configured check starts only from a config the repository or an operator vouched for.
Discovery takes the first of `--config`, a stored `skcode.qualityConfig`, `repository/quality.json` in the `sk-code-quality` packet and none. A `repository` field limits a copy to the repository it names, and a file at the former root-level `.sk-code/` path is refused rather than read. A configured command runs as an argv array with no shell inside the workspace guard, and an untrusted config reads `SKIPPED_UNTRUSTED` with a repair line. The same file can switch named comment-hygiene rules off through `commentHygiene.disableRules`.

See [features--quality-gate-and-doctor.md](features--quality-gate-and-doctor.md#repository-quality-config)

### Rule Overrides And Hygiene Policy

A repository drops or replaces any quality or review rule outside a fixed hard floor, in a `## Rule overrides` section of a checklist it already declares and in `commentHygiene.disableRules`.
The shared linter refuses a row that names a hard-floor id, and the quality runner reads the section of every checklist it loads: a refused section or an unknown rule id ends the run `CONFIG_INVALID` with exit 3, each accepted row lands in `rule_overrides` and the envelope's `p0_p1_p2_decisions`, and two checklists that disagree at one level keep the default and make the rule unverified. The explain entry shows the same rows and conflicts for several files at once. The runner, the pre-commit hook and the CI job honor the hygiene key together, and the verdict lists the disabled rules in `config.hygiene.disabled`.

See [features--quality-gate-and-doctor.md](features--quality-gate-and-doctor.md#rule-overrides-and-hygiene-policy)

## DOCTOR COMMANDS

### sk-code Setup And Quality Doctor

/doctor:sk-code runs the read-only nine-leg setup battery by default, and its quality target shows, checks and once creates the repository quality config.
`setup` names a repair command for each failing leg, and its last leg checks the quality gate itself. `quality` names the hygiene rules the config switches off and shows what the gate would apply: each checklist with its seat, its override rows or why they were refused, same-level conflicts and the hygiene rules in force, resolved through the runner's explain entry over a sample of the tree. A refused section, an unknown rule id or a missing checklist fails the status. It suggests the spec-kit rules for a repository with no `specs/` folder without writing them, and writes `repository/quality.json` in the `sk-code-quality` packet only after approval and never over an existing file.

See [features--quality-gate-and-doctor.md](features--quality-gate-and-doctor.md#sk-code-setup-and-quality-doctor)

### CI Workflow Doctor And Switches

/doctor:ci reports every GitHub Actions workflow with its switch state, scaffolds a new workflow from the standards templates and toggles one CI switch after approval, all read against the repository's own CI profile.
`report` is read-only and prints switch states, never variable values, and a repository with no CI profile reads clean under a default that forces no convention. `toggle` accepts any variable a workflow compares against `off`, refuses the variable behind a status check the live branch ruleset requires and any variable the profile or its README keeps unset, and asks for the variable name a second time before it stops a protected workflow. Here the profile is `.skilled/skills/sk-code/sk-code-ci/repository/ci.json` and the switches are the six `SKILLED_CI*` variables.

See [features--quality-gate-and-doctor.md](features--quality-gate-and-doctor.md#ci-workflow-doctor-and-switches)

## REVIEW CALIBRATION

### Review Reach Calibration

A P0 or P1 review finding must name its reach, an input or caller the code's stated contract allows, and a finding that cannot name one is P2.
Out-of-contract input is P2 hardening unless the code claims to validate it, and data that crosses a trust boundary is always in reach. The escalation rule never lifts a finding with no reach.

See [features--review-calibration.md](features--review-calibration.md#review-reach-calibration)

### Review Floor, Default Lens And Rule Overrides

The review mode keeps a fixed floor of security and correctness rules, applies a default lens a repository can change and records every rule source on one `Rule sources:` line.
Each checklist rule carries an id. The review reads a file's checklists and parsed override rows from the quality runner's explain entry, applies them by the shared precedence and lists applied, refused, ignored and conflicting rows. A hygiene rule the repository switched off raises no review finding.

See [features--review-calibration.md](features--review-calibration.md#review-floor-default-lens-and-rule-overrides)

### Review Agent Severity Verdict

The `@review` agent applies the review mode's rules and decides pass or fail from severity alone, with its 100-point score kept as advisory information.
Any P0 finding, or an open P1, means `REQUESTED_CHANGES` and a failed gate. Every report format uses the mode's three status values, `@orchestrate` adds the `CODE-REVIEW` marker to a review dispatch, and the report checkers fail a verdict that contradicts its findings.

See [features--review-calibration.md](features--review-calibration.md#review-agent-severity-verdict)
