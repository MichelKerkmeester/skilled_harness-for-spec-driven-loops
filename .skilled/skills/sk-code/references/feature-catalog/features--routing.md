---
title: "sk-code: Routing"
description: "What each feature of sk-code does and which files hold it."
trigger_phrases:
  - "two-axis registry-driven routing"
  - "compiled routing and legacy fallback"
importance_tier: "normal"
contextType: "general"
version: 1.0.23.0
---

# sk-code: Routing

[All features](feature-catalog.md) · [Two-Axis Registry-Driven Routing](#two-axis-registry-driven-routing) · [Compiled Routing And Legacy Fallback](#compiled-routing-and-legacy-fallback)

---

## Two-Axis Registry-Driven Routing

Use this to see how a code prompt reaches the packet that runs it. The skill advisor sends every code-related prompt to the single identity `sk-code`, and the hub resolves the mode and its packets from the registry.

**Example:** a prompt such as "review my typescript module for jank" resolves to the ordered bundle `[sk-code-review, sk-code-skilled]`.

### How it works

#### The registry and the routing authority

- `mode-registry.json` lists the modes and their packets, discriminated by `workflowMode` (the public mode key), `packetKind` (`workflow` or `surface`) and `backendKind` (which backend runs it).
- Resolution reads `mode-registry.json` for the mode and packet list rather than re-deriving it in prose.
- The routing authority is named once in the hub's `SKILL.md` section 2, where `hub-router.json` is the mode vocabulary and `ROUTER.md` is the leaf-set router.
- Adding or changing a packet is a registry edit, not a routing-logic rewrite. This keeps the hub a declarative router.

#### Workflow and surface modes

- The WORKFLOW axis is process. `sk-code-quality` (`backendKind: surface-router`) and `sk-code-review` (`backendKind: review-cache`) are modes that act.
- The SURFACE axis is read-only domain evidence. `sk-code-ci`, `sk-code-frontend` and `sk-code-skilled` (each `backendKind: evidence-base`) never act on their own.
- Surface packets are advisor-invisible (`routingClass: metadata`) and reached only through the hub.
- The hub bundles them alongside a workflow mode via `routerPolicy.outcomes.surfaceBundle`, workflow mode ordered first, when a workflow mode scores.
- It routes a surface alone as the `single` outcome when no workflow mode scores.

#### Surface detection order

- Stack detection reads its order from data. A surface entry in `mode-registry.json` may carry a `surfaceDetection` block with a `label`, a `role` of `specific` or `fallback` and path, file and content markers.
- A skill outside the hub that names `"family": "sk-code"` in its `graph-metadata.json` declares the same block as `surface_detection`, and it is always specific.
- Detection tries every specific surface first, then the one fallback, `sk-code-skilled` (SKILLED), then UNKNOWN.
- When a specific surface and SKILLED both match, the specific surface leads and SKILLED comes along as second evidence.
- The compiled router carries the fallback in `routingModel.surfaceDetection`.
- `sk-code-frontend` declares a `FRONTEND` block with the `specific` role and file markers for stylesheet, markup and component files, and the hub also bundles it from request vocabulary.
- `sk-code-ci` declares no block, because the hub bundles it from request vocabulary alone.

#### Language slice inside SKILLED

- Once SKILLED is detected, the route slices once more by language. Within SKILLED the route slices by the languages the task names, Rust included.
- The detector reads the task text and keeps the reference folder of every language it names, so a parity task that names a Rust binding and its TypeScript client keeps both sets.
- Rust is named by `.rs`, the `Cargo.toml` or `Cargo.lock` markers, the binding words such as `napi-rs`, `#[napi]`, `wasm-bindgen` and `cdylib`, or the app-crate words `clap cli`, `clap crate`, `clap derive`, `clap::`, `ratatui` and `crossterm`.
- The language-agnostic `sk-code-skilled/references/shared/` docs are exempt from the slice and join only when a matched intent maps them, IMPLEMENTATION, VERIFICATION or HOOKS.
- The table and the never-overrides rule live in section 3 of `shared/references/stack-detection.md`.

#### No keyed resource router

- `sk-code` is a simple intent-to-packet router, not a root `references/<key>/` resource router.
- Root `references/` and `assets/` directories are intentionally absent at the hub level, and resource slicing lives inside the nested packets plus root `ROUTER.md`.
- Implement/debug/verify phase doctrine is consolidated in `shared/references/workflow-implement.md`, `workflow-debug.md` and `workflow-verify.md`, then symlinked into each surface packet rather than duplicated per packet.

### Limits

- The registry compiler rejects a hub that does not declare exactly one fallback or that does not rank it last in `routerPolicy.tieBreak`.
- A `SKILLED` session hint never moves SKILLED ahead of another surface.
- The bare word `clap` is not one of the Rust markers.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-code/SKILL.md` | Document | States the routing contract, the workflow/surface discriminator and the bundling rule. |
| `.skilled/skills/sk-code/ROUTER.md` | Document | Owns stage-two intent/resource maps and the explicit hub-shared control allowlist. |
| `.skilled/skills/sk-code/mode-registry.json` | Config | Declarative two-axis registry. Lists each mode and packet with its `workflowMode`/`packetKind`/`backendKind`/`advisorRoutingContract`. |
| `.skilled/skills/sk-code/hub-router.json` | Config | Router signal and tie-break data consumed alongside the registry. |
| `.skilled/skills/sk-code/shared/references/stack-detection.md` | Document | The surface detection order and the `surfaceDetection` contract. |
| `.skilled/bin/lib/compiled-routing/009-parent-hub-rollout/001-sk-code/lib/registry-compiler.cjs` | Code | Validates the declared surfaces and compiles the fallback into the routing model. |
| `.skilled/bin/lib/compiled-routing/009-parent-hub-rollout/001-sk-code/lib/canary-router.cjs` | Code | Applies a session surface hint, which never moves the fallback forward. |
| `.skilled/skills/sk-code/sk-code-skilled/assets/scripts/router-replay-lib.cjs` | Code | Detects surfaces from request text in the declared order, then the SKILLED languages the text names. |
| `.opencode/plugins/system-skilled-advisor.js` | Code | Detects the workspace surface in the declared order and sends it as the surface hint. |
| `.skilled/commands/doctor/scripts/parent-skill-check.cjs` | Test | Structural hub conformance, including the invariant that hub `allowed-tools` equals the union of every registered mode's `toolSurface.allowed`. |
| `.skilled/bin/tests/compiled-route-surface-hint.test.cjs` | Test | A declared surface outranks SKILLED, SKILLED alone still routes and the compiler rejects a misplaced or missing fallback. |
| `.skilled/skills/system-skilled-advisor/runtime/tests/system-skilled-advisor-plugin.vitest.ts` | Test | The plugin hints an outside declared surface ahead of SKILLED and refuses SKILLED for a symlinked local skill. |
| `.skilled/skills/sk-code/sk-code-skilled/scripts/tests/rust-language-vocabulary.test.cjs` | Test | The Rust keyword list parses past its bracketed attributes, each crate and binding word keeps the Rust set beside a TypeScript file, and the bare word `clap` does not pull it in. |
| `.skilled/skills/sk-code/sk-code-skilled/manual-testing-playbook/routing-tier/skilled-surface-detection.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/sk-code/sk-code-frontend/manual-testing-playbook/frontend-surface/web-performance.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/sk-code/sk-code-frontend/manual-testing-playbook/frontend-surface/web-layout.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/sk-code/sk-code-frontend/manual-testing-playbook/frontend-surface/web-internationalization.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/sk-code/sk-code-frontend/manual-testing-playbook/frontend-surface/web-elements.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/sk-code/sk-code-frontend/manual-testing-playbook/frontend-surface/web-cascade.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/sk-code/sk-code-frontend/manual-testing-playbook/frontend-surface/web-accessibility.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/sk-code/sk-code-frontend/manual-testing-playbook/frontend-surface/visual-values.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/sk-code/sk-code-frontend/manual-testing-playbook/frontend-surface/visual-hierarchy.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/sk-code/sk-code-frontend/manual-testing-playbook/frontend-surface/motion-interaction.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/sk-code/sk-code-frontend/manual-testing-playbook/frontend-surface/mobile-swift.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/sk-code/sk-code-frontend/manual-testing-playbook/frontend-surface/mobile-react-native.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/sk-code/sk-code-frontend/manual-testing-playbook/frontend-surface/mobile-android.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/sk-code/sk-code-frontend/manual-testing-playbook/frontend-surface/improve-screen.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/sk-code/sk-code-frontend/manual-testing-playbook/frontend-surface/frontend-web.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/sk-code/sk-code-frontend/manual-testing-playbook/frontend-surface/figma-check.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/sk-code/sk-code-ci/manual-testing-playbook/ci-surface/trigger-and-filter-checks.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/sk-code/sk-code-ci/manual-testing-playbook/ci-surface/rule-index-checks.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/sk-code/sk-code-ci/manual-testing-playbook/ci-surface/routing-floor.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/sk-code/sk-code-ci/manual-testing-playbook/ci-surface/job-shape-checks.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/sk-code/sk-code-ci/manual-testing-playbook/ci-surface/ci-surface.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/sk-code/manual-testing-playbook/surface-detection/unknown-fallback.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/sk-code/manual-testing-playbook/surface-detection/skilled-detection.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/sk-code/manual-testing-playbook/skill-advisor-integration/advisor-probe-battery.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/sk-code/manual-testing-playbook/routing-disambiguation/skcode-vs-skdoc.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/sk-code/manual-testing-playbook/routing-disambiguation/frontend-review-bundle.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/sk-code/manual-testing-playbook/routing-disambiguation/frontend-reach.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/sk-code/manual-testing-playbook/routing-disambiguation/frontend-negative-probes.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/sk-code/manual-testing-playbook/language-sub-detection/skilled-typescript.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/sk-code/manual-testing-playbook/language-sub-detection/skilled-shell.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/sk-code/manual-testing-playbook/language-sub-detection/skilled-rust.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/sk-code/manual-testing-playbook/language-sub-detection/skilled-rust-app.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/sk-code/manual-testing-playbook/language-sub-detection/skilled-python.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/sk-code/manual-testing-playbook/language-sub-detection/skilled-javascript.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/sk-code/manual-testing-playbook/language-sub-detection/skilled-config.md` | Playbook | Scenario that names this feature |

### Related

- [Compiled Routing And Legacy Fallback](#compiled-routing-and-legacy-fallback): the opt-in compiled routing layer that resolves ahead of this registry-driven routing when enabled.

---

## Compiled Routing And Legacy Fallback

Use this to see how the compiled router can resolve the mode before the registry-driven routing runs. A default-on, flag-gated, additive directive in `sk-code`'s `ROUTER.md` asks the compiled per-hub router contract to resolve the mode first, and `sk-code` follows the returned decision directly.

**Example:** `node .skilled/bin/compiled-route.cjs --hub sk-code --prompt-file <task-file>`

### How it works

#### Resolution order

- By default, and always when `SPECKIT_COMPILED_ROUTING=1`, the directive shells out to the example command before running the registry-driven routing above. Write the task to the prompt file with your file tool, never a heredoc.
- The front door is a thin, promoted delegate. It resolves `.skilled/bin/lib/compiled-routing/014-runtime-engine/lib/resolve.cjs` and calls `resolveRoute(hubId, taskText)`.
- `resolveRoute(hubId, taskText)` authorizes a compiled decision only when both the tri-state runtime flag permits it and `sk-code`'s promoted activation manifest (`.skilled/bin/lib/compiled-routing/013-live-activation/activation/sk-code/manifest.json`) reports `servingAuthority: "compiled"`.
- Any other combination, or any error while resolving, prints the legacy sentinel `{"servingAuthority":"legacy"}` and `sk-code` routes unchanged.
- As of this writing, the promoted manifest already reports `servingAuthority: "compiled"` and `shadowOnly: false`, and `sk-code` is a member of the per-hub default-on cohort. With the flag unset, compiled routing serves by default.
- Compiled routing is verified byte-identical to legacy on every recorded scenario (`compiledRouting.subVerdict: 'compiled-serving'`), so the swap is transparent, not a behavior change.

#### The tri-state flag

- `SPECKIT_COMPILED_ROUTING` is tri-state, parsed identically by the resolver and by the advisor-side consumption path.
- Both sides read one per-hub default-on cohort from the same hub registry, `.skilled/bin/lib/compiled-routing/hub-registry.json`. `sk-code` (like all seven eligible hubs) is a member of the resolver's cohort, so its hub-routing directive resolves to compiled serving when the flag is unset.
- The advisor-side `compiledRoute` enrichment cohort, read in `system-skilled-advisor/runtime/lib/compiled-routing-flag.ts`, comes from the same hub registry as the resolver's.
- `1` force-enables compiled resolution wherever the manifest also authorizes it.

#### Outcome handling

- A served compiled decision returns one of four actions: `route` (use the returned `targets`), `clarify` or `defer` (disambiguate before proceeding), or `reject` (refuse). The `sk-code` directive follows it directly.
- A `route` decision may also carry `resources`, the files the `ROUTER.md` map picks for the prompt. Read those and skip `ROUTER.md`. Without the key, read `ROUTER.md`.
- The same decision, when returned inside `advisor_recommend`, is additionally attached to that recommendation's `compiledRoute` field and threaded into brief rendering as `metadata.compiledRouteSummary`. See [advisor_recommend Command](../../../system-skilled-advisor/references/feature-catalog/features--advisor-recommend.md#advisor_recommend-command) for the shared advisor-side consumption path.

#### Serving status and drift

- `node .skilled/bin/compiled-route-status.cjs --hub sk-code` reports `sk-code`'s current serving posture as one stable JSON record with a `causeCode`.
- `compiled-serving` when the flag permits, the manifest authorizes and the engine actually routes.
- `flag-off` or `legacy-authority` when the manifest is ready but the flag or manifest authority withholds it. This is expected drift, not breakage.
- `missing-manifest` when no promoted manifest exists.
- `engine-throw` when the flag and manifest both authorize compiled serving but the engine itself fails. This is a genuine break, distinct from expected drift.
- See [Feature flag governance](../../../system-spec-kit/references/feature-catalog/features--doctor-flags-and-governance.md#feature-flag-governance) for the `SPECKIT_COMPILED_ROUTING` flag-governance entry.

### Limits

- `0`, `false`, or `off` is an explicit fleet-wide kill-switch that forces legacy regardless of manifest state. Setting `SPECKIT_COMPILED_ROUTING=0` forces `sk-code` (and every eligible hub) back to legacy `mode-registry.json` routing, and it is the only way to withhold compiled serving.
- Any other flag value fails closed to legacy.
- `SPECKIT_COMPILED_ROUTING_DEBUG` gates optional stderr-only breadcrumbs for a fallback decision and never changes the served outcome.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-code/ROUTER.md` | Document | Carries the default-on compiled-routing directive `sk-code` follows. `SKILL.md` points at it. |
| `.skilled/bin/compiled-route.cjs` | Code | Promoted CLI front door the directive shells out to. |
| `.skilled/bin/lib/compiled-routing/014-runtime-engine/lib/resolve.cjs` | Code | Tri-state flag parsing and the manifest serving-authority gate. |
| `.skilled/bin/lib/compiled-routing/013-live-activation/activation/sk-code/manifest.json` | Config | `sk-code`'s promoted activation manifest (serving authority, shadow status, selected policy). |
| `.skilled/bin/compiled-route-status.cjs` | Code | Per-hub serving-status probe with a drift-vs-break `causeCode`. |
| `.skilled/bin/compiled-routing-foundation.vitest.ts` | Test | Resolver, tri-state flag and promoted-closure parity coverage. |
| `.skilled/skills/system-skilled-advisor/runtime/tests/compiled-routing-consumption.vitest.ts` | Test | Advisor-side attach/consume/invalidate coverage shared by every eligible hub. |

### Related

- [Two-Axis Registry-Driven Routing](#two-axis-registry-driven-routing): the registry-driven routing this directive resolves ahead of.
- [Feature flag governance](../../../system-spec-kit/references/feature-catalog/features--doctor-flags-and-governance.md#feature-flag-governance): `SPECKIT_COMPILED_ROUTING` flag governance (phased defaults, eligibility, serving status, drift, kill-switch).
- [advisor_recommend Command](../../../system-skilled-advisor/references/feature-catalog/features--advisor-recommend.md#advisor_recommend-command): how `advisor_recommend` attaches or omits `compiledRoute`.
