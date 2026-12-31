---
title: "system-deep-loop: Feature Catalog"
description: "Current-state inventory for the system-deep-loop hub, covering its three registry-driven workflow modes and the default-on compiled-routing fast path that resolves ahead of them."
last_updated: "2026-12-10"
version: 1.0.13.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "system-deep-loop feature catalog"
  - "system-deep-loop hub capabilities"
  - "deep-loop mode classification"
  - "bounded loop mode"
  - "/deep:loop"
  - "system-deep-loop compiled routing"
  - "fan-out write containment"
  - "preserve rather than revert out-of-scope writes"
  - "unattributed out-of-scope writes"
  - "shared checkout churn detection"
  - "compiled routing and legacy fallback"
  - "SPECKIT_COMPILED_ROUTING"
  - "compiled route front door"
  - "system-deep-loop compiled routing"
---

# system-deep-loop: Feature Catalog

This catalog inventories the live `system-deep-loop` hub surface. The hub classifies a request into one of three `workflowMode` packets (`research`, `review`, `loop`) through a three-tier discriminator, holding no per-mode logic itself. A default-on, flag-gated compiled-routing fast path can resolve the same decision ahead of this registry-driven classification without changing what it resolves to.

## OVERVIEW

Use this catalog as the current-state inventory for the `system-deep-loop` hub. The hub classifies intent and loads the resolved packet; the `/deep:*` commands and native agent types are complementary surfaces that reach the same packets through their own static routers.

## DEEP-LOOP MODE ROUTING

### Registry-Driven Deep-Loop Mode Classification

`mode-registry.json` is the single source of truth for the hub's three `workflowMode` packets, each carrying a `workflowMode`/`runtimeLoopType`/`backendKind` three-tier discriminator.
`runtimeLoopType` is the graph-backed convergence key consumed by `runtime/scripts/convergence.cjs`. Research and review use `backendKind: runtime-loop-type`, and the loop mode uses `backendKind: custom` with `runtimeLoopType: null`, because its packet-owned `loop.cjs` runner does the work instead of `runtime/`. A second-layer surface router at the root `ROUTER.md` supports router-replay benchmarking without re-deciding the mode.

See [feature-catalog-deep-loop-mode-classification.md](feature-catalog-deep-loop-mode-classification.md#registry-driven-deep-loop-mode-classification)

### Loop Mode (/deep:loop)

The /deep:loop command routes bounded, verified workflow loops to a packet-owned contract and runner.
The `deep-loop/` packet keeps the Loop decision in `goal.md`, the item table in `loop.md` and the append-only `loop-state.jsonl` log together. Its contract supports list, rotation and graph shapes. The `loop.cjs` runner validates the contract, returns ready work, records results and reports stop status. The assistant dispatches work and runs the declared verification commands.

See [feature-catalog-deep-loop-mode-classification.md](feature-catalog-deep-loop-mode-classification.md#loop-mode-deeploop)

### Depth mode flag (--depth-mode)

The --depth-mode flag on /deep:research and /deep:review selects default or expansive depth, and leaves the registry-driven workflowMode, runtimeLoopType and backendKind classification unchanged.
`mode-registry.json` has no depth field, and the runtime acts only on the expansive value. The behavior is documented in the research and review catalogs.

See [feature-catalog-deep-loop-mode-classification.md](feature-catalog-deep-loop-mode-classification.md#depth-mode-flag---depth-mode)

### Completed-run extension flags (--extend, --extend-minutes)

The --extend=N flag on /deep:research and /deep:review reopens a completed single-executor run in place, and --extend-minutes=M, valid only with --extend, adds minutes to the later of that run's duration budget and the time already elapsed since createdAt. Neither flag changes the registry-driven workflowMode, runtimeLoopType and backendKind classification.
`mode-registry.json` has no extension field. The extension sets `maxIterations` to the iterations run so far plus N, keeps the session and generation, and is refused with fan-out. The behavior is documented in the research and review catalogs.

See [feature-catalog-deep-loop-mode-classification.md](feature-catalog-deep-loop-mode-classification.md#completed-run-extension-flags---extend---extend-minutes)

## FAN-OUT WRITE CONTAINMENT

### Fan-Out Write Containment

How a fan-out keeps a dispatched lane's writes inside its own directory, and why the remedy is preservation rather than reversion.
Preservation is the default remedy and restore is opt-in per run. Every lane runs in the shared checkout, so the containment guard watches the checkout itself: an out-of-scope write stays on disk and is reported as an advisory or a violation. A burst of newly dirty paths between heartbeats proves a second writer and latches preservation even when restore was requested.

**Fan-Out Write Containment (system-deep-loop)**

How a fan-out keeps a dispatched lane's writes inside its own directory, and why the remedy is preservation rather than reversion.

A dispatched leaf is told to write only inside its lineage directory, but that boundary is carried
in its prompt, not enforced by its sandbox. Containment makes the boundary structural: after a
dispatch it diffs the working tree and reports what landed outside.

#### How It Works

The guard compares the tree before and after a dispatch, subtracting paths that were already dirty
so unrelated in-flight work is never counted against the lane.

The guard needs the lineage directory to sit inside the git worktree it diffs. When the repository
is a worktree but the lineage directory lies outside it, the before-dispatch snapshot refuses with
`artifact scope <dir> is outside the git worktree — containment cannot be enforced`, so no lane is
spawned whose writes could never be checked. When there is no worktree at all, because git is
unavailable or the repository root is not inside one, both checks are a no-op.

What it does with a finding is the part worth understanding. The tree records that a file changed,
never who changed it, and on a shared checkout the honest answer is frequently a second session.
Undoing an unattributable change therefore destroys a neighbour's work while the run reports
success, which is why preservation is the default: the bytes stay, a copy is quarantined under the
lineage directory, and the lane settles as completed with an advisory rather than failed. Restoring
is opt-in per run and safe only where one operator owns the checkout; it returns a path to its
pre-dispatch bytes rather than to HEAD, so work already in flight survives either way.

One class of path is not filed under the lane at all. A path that was already dirty before the
dispatch and changed again during it has a second writer on record, because someone was editing it
before the lane started, so its new bytes cannot be told from that editor's next save. Under the
default remedy the guard reports it as contested: a `containment_contested` ledger event and a
`containmentContested` field on the lineage output carry the paths and a note saying that the tree
shows the bytes changed, not who wrote them. No quarantine copy, patch or revert is made, the file
stays where it is and its pre-dispatch bytes remain in the baseline capture. The trade-off is
stated, not hidden: a lane write to a file an operator already had open is reported only as
contested. A path the lane itself quarantined on an earlier pass stays the lane's, and restore keeps
the single-owner reading. A brand-new file a second session creates mid-run cannot be told apart
this way and is still reported as a preserved advisory.

A copy is never replaced. A retried lane takes its snapshot over the copies its earlier attempt left,
and by then the file may hold what that attempt wrote. When the bytes at a path differ from the copy,
the new ones go to `.later/<n>/` in the same folder, so each attempt restores from what it saw and
the operator's first text stays. A lane with such a folder always keeps its copies.

The baseline copies live only as long as someone may need them. When a lane passes and no attempt of
it was reported as a finding, an advisory or a contested path, the runner compares its
`containment/baseline` folder with the tree at close, and removes it when every copy has the same
bytes and the same kind at the same path. A failed, stopped or reported lane keeps the folder, and
so does a lane whose check lost to a held git lock, because that check read nothing.

The comparison is needed because the guard reads git status before and after. A lane that restores
the committed text of a file the operator had changed, or commits over it, leaves a clean status and
no report, and the copy is then the only one left. The comparison may take two seconds per lane, and
past that the copies stay. Whenever they stay for a reason found here, or because the removal
failed, the ledger gets one `containment_baseline_kept` warning with the reason and the lane still
passes.

A churn detector watches for a burst of newly dirty paths between heartbeats. One writer's ordinary
edits come and go; a burst is a second writer, and once that is proven the run latches preservation
even if restore was requested.

#### Implementation

| File | Role |
|------|------|
| `runtime/lib/deep-loop/write-containment.ts` | Detection, the preserve and restore remedies, and the quarantine writer |
| `runtime/scripts/fanout-run.cjs` | Wiring, the churn detector and the per-run flags |

#### Related

Automated coverage lives in `runtime/tests/unit/write-containment.vitest.ts` and
`runtime/tests/unit/fanout-run.vitest.ts`. The behaviour that only appears outside a fixture, a
genuinely concurrent second writer, is covered by the `WC-001` playbook scenario.

## COMPILED ROUTING

### Compiled Routing And Legacy Fallback

A default-on, flag-gated, additive directive in `system-deep-loop`'s `ROUTER.md` asks the compiled per-hub router contract to resolve the mode before falling through to the deep-loop mode classification above.
The directive is on by default for `system-deep-loop`, one of the seven activated hubs: with `SPECKIT_COMPILED_ROUTING` unset, `node .skilled/bin/compiled-route.cjs --hub system-deep-loop --prompt-file <task-file>` (write the task there with your file tool, never a heredoc) returns the authoritative decision and the hub follows it directly. Setting `SPECKIT_COMPILED_ROUTING=0` is the explicit kill-switch that forces legacy `mode-registry.json` classification; any error or a `{"servingAuthority":"legacy"}` sentinel also leaves routing unchanged.

**Compiled Routing And Legacy Fallback (compiled-route.cjs)**

A default-on, flag-gated, additive directive in `system-deep-loop`'s `ROUTER.md` asks the compiled per-hub router contract to resolve the mode before falling through to the deep-loop mode classification above.

`system-deep-loop`'s `ROUTER.md` carries a default-on, flag-gated, additive directive that asks the compiled per-hub router contract to resolve the mode before falling through to the mode-registry-driven routing described in [Registry-Driven Deep-Loop Mode Classification](feature-catalog-deep-loop-mode-classification.md#registry-driven-deep-loop-mode-classification).

The directive is on by default for `system-deep-loop` (a member of the per-hub default-on cohort): the compiled front door resolves and `system-deep-loop` follows the returned decision directly. Because compiled routing is verified byte-identical to legacy on every scenario (`compiledRouting.subVerdict: 'compiled-serving'`), this is a transparent implementation swap, not a behavior change. Setting `SPECKIT_COMPILED_ROUTING=0` is the explicit kill-switch: it forces `system-deep-loop` (and every eligible hub) back to legacy registry-driven routing.

#### How It Works

##### Resolution Order

By default (and always when `SPECKIT_COMPILED_ROUTING=1`), the directive shells out to `node .skilled/bin/compiled-route.cjs --hub system-deep-loop --prompt-file <task-file>` (write the task there with your file tool, never a heredoc) before running the registry-driven routing above. The front door is a thin, promoted delegate: it resolves `.skilled/bin/lib/compiled-routing/014-runtime-engine/lib/resolve.cjs` and calls `resolveRoute(hubId, taskText)`, which authorizes a compiled decision only when BOTH the tri-state runtime flag permits it AND `system-deep-loop`'s promoted activation manifest (`.skilled/bin/lib/compiled-routing/013-live-activation/activation/system-deep-loop/manifest.json`) reports `servingAuthority: "compiled"`. Any other combination, or any error while resolving, prints the legacy sentinel and `system-deep-loop` routes unchanged. As of this writing, `system-deep-loop`'s promoted manifest already reports `servingAuthority: "compiled"` and `shadowOnly: false`, and `system-deep-loop` is a member of the per-hub default-on cohort — so with the flag unset, compiled routing serves by default; `SPECKIT_COMPILED_ROUTING=0` is the only way to withhold it.

##### Tri-State Flag

`SPECKIT_COMPILED_ROUTING` is tri-state, parsed identically by the resolver and by the advisor-side consumption path. Both sides read one per-hub default-on cohort: `system-deep-loop` (like all seven eligible hubs) is now a member of the resolver's cohort, so `system-deep-loop`'s hub-routing directive resolves to compiled serving when the flag is unset — the advisor-side `compiledRoute` enrichment cohort, read in `system-skilled-advisor/runtime/lib/compiled-routing-flag.ts`, comes from the same hub registry as the resolver's, `.skilled/bin/lib/compiled-routing/hub-registry.json`; `1` force-enables compiled resolution wherever the manifest also authorizes it; `0`, `false`, or `off` is an explicit fleet-wide kill-switch that forces legacy regardless of manifest state; any other value fails closed to legacy. `SPECKIT_COMPILED_ROUTING_DEBUG` gates optional stderr-only breadcrumbs for a fallback decision and never changes the served outcome.

##### Outcome Handling

A served compiled decision returns one of four actions — `route` (use the returned `targets`), `clarify` or `defer` (disambiguate before proceeding), or `reject` (refuse) — which the `system-deep-loop` directive follows directly. A `route` decision may also carry `resources`, the files the `ROUTER.md` map picks for the prompt. Read those and skip `ROUTER.md`. Without the key, read `ROUTER.md`. The same decision, when returned inside `advisor_recommend`, is additionally attached to that recommendation's `compiledRoute` field and threaded into brief rendering as `metadata.compiledRouteSummary`; see [advisor_recommend Command](../../system-skilled-advisor/references/feature-catalog-cli-surface-advisor-recommend.md#advisor_recommend-command) for the shared advisor-side consumption path.

##### Serving Status And Drift

`node .skilled/bin/compiled-route-status.cjs --hub system-deep-loop` reports `system-deep-loop`'s current serving posture as one stable JSON record with a `causeCode`: `compiled-serving` when the flag permits, the manifest authorizes, and the engine actually routes; `flag-off` or `legacy-authority` when the manifest is ready but the flag or manifest authority withholds it (expected drift, not breakage); `missing-manifest` when no promoted manifest exists; `engine-throw` when the flag and manifest both authorize compiled serving but the engine itself fails (a genuine break, distinct from expected drift). See [Feature flag governance](../../system-spec-kit/references/feature-catalog-governance.md#feature-flag-governance) for the `SPECKIT_COMPILED_ROUTING` flag-governance entry.

#### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/ROUTER.md` | Shared | Carries the default-on compiled-routing directive `system-deep-loop` follows; `SKILL.md` points at it. |
| `.skilled/bin/compiled-route.cjs` | Script | Promoted CLI front door the directive shells out to. |
| `.skilled/bin/lib/compiled-routing/014-runtime-engine/lib/resolve.cjs` | Shared | Tri-state flag parsing and the manifest serving-authority gate. |
| `.skilled/bin/lib/compiled-routing/013-live-activation/activation/system-deep-loop/manifest.json` | Shared | `system-deep-loop`'s promoted activation manifest (serving authority, shadow status, selected policy). |
| `.skilled/bin/compiled-route-status.cjs` | Script | Per-hub serving-status probe with a drift-vs-break `causeCode`. |

#### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/bin/compiled-routing-foundation.vitest.ts` | Automated test | Resolver, tri-state flag, and promoted-closure parity coverage. |
| `.skilled/skills/system-skilled-advisor/runtime/tests/compiled-routing-consumption.vitest.ts` | Automated test | Advisor-side attach/consume/invalidate coverage shared by every eligible hub. |

#### Related

- [Registry-Driven Deep-Loop Mode Classification](feature-catalog-deep-loop-mode-classification.md#registry-driven-deep-loop-mode-classification) — the registry-driven routing this directive resolves ahead of.
- [Feature flag governance](../../system-spec-kit/references/feature-catalog-governance.md#feature-flag-governance) — `SPECKIT_COMPILED_ROUTING` flag governance (phased defaults, eligibility, serving status, drift, kill-switch).
- [advisor_recommend Command](../../system-skilled-advisor/references/feature-catalog-cli-surface-advisor-recommend.md#advisor_recommend-command) — how `advisor_recommend` attaches or omits `compiledRoute`.
