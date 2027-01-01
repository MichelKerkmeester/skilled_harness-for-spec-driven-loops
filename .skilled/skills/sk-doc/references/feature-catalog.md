---
title: "sk-doc: Feature Catalog"
description: "Current-state inventory for the sk-doc hub, covering its packet-authored, registry-projected routing across twelve documentation-authoring packets, the default-on compiled-routing fast path that resolves ahead of it, the stage-two leaf route replay with its keep rule, the shared validator's changelog entry check and render checks, the render ledger and rewrite guard, the advisory goal-criteria lint and the skill format check that converts a skill in place."
last_updated: "2026-11-05"
version: 2.3.14.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "sk-doc feature catalog"
  - "sk-doc hub capabilities"
  - "packet-authored registry routing"
  - "sk-doc compiled routing"
  - "changelog entry frontmatter check"
  - "goal criteria lint"
  - "citation drift census across doc families"
  - "shared frontmatter value warning"
  - "skill format check and convert"
  - "convert a skill in place"
  - "render checks"
  - "render ledger and rewrite guard"
  - "compiled routing and legacy fallback"
  - "SPECKIT_COMPILED_ROUTING"
  - "compiled route front door"
  - "sk-doc compiled routing"
  - "skill format check and convert"
  - "how far is a skill from the skilled format"
  - "convert a skill in place"
  - "/doctor:sk-skill"
---

# sk-doc: Feature Catalog

This catalog inventories the live `sk-doc` hub surface. The skill advisor routes any documentation- or component-authoring query to the single identity `sk-doc`; the hub resolves one of fourteen workflow modes — spread across twelve packets, since one packet backs three modes — whose routing vocabulary is authored at the packet and projected into `mode-registry.json`/`hub-router.json` at runtime. A default-on, flag-gated compiled-routing fast path can resolve the same decision ahead of this registry-driven routing without changing what it resolves to. The hub's shared validator also holds every changelog entry to its search metadata. Its render checks flag a doc that reads wrong once rendered, and a render ledger with a rewrite guard covers the docs code depends on and proves a form-only rewrite kept every claim. An advisory lint in `sk-create-goal` flags goal criteria a reader cannot check from the line alone. The skill format command reads one skill against that same surface, row by row, or reports its gaps against a parent hub, and converts one skill after a plan and a yes.

## OVERVIEW

Use this catalog as the current-state inventory for the `sk-doc` hub. The hub does not author documentation itself — it resolves which of its fourteen workflow modes (across twelve packets) a request belongs to and hands off.

## PACKET ROUTING

### Packet-Authored, Registry-Projected Routing

Each of the hub's twelve packets owns a single `Keyword triggers:` line as the source of truth for its routing vocabulary. Modes and packets are separately addressable: the `sk-create-skill` packet backs three modes (`sk-create-skill`, `sk-create-skill-parent` and `sk-create-skill-catalog`), so the fourteen workflow modes span twelve packets rather than mapping one-to-one. `mode-registry.json` and `hub-router.json` are synchronized runtime projections, not an independently-maintained second source.
`workflowMode` spans `sk-create-skill`, `sk-create-skill-parent`, `sk-create-readme`, `sk-create-agent`, `sk-create-command`, `sk-create-skill-catalog`, `sk-create-manual-testing-playbook`, `sk-create-benchmark`, `sk-create-changelog`, `sk-create-frontmatter`, `sk-create-repo-rule`, `sk-create-with-human-voice`, `sk-create-goal`, and `sk-create-quality-control`. Every packet is `packetKind: "workflow"` — there is no surface axis at this hub.

See [feature-catalog-packet-authored-registry-routing-packet-authored-registry-routing.md](feature-catalog-packet-authored-registry-routing-packet-authored-registry-routing.md#packet-authored-registry-projected-routing)

### Leaf Route Replay

Replays each parent hub's stage-two keyword block against the committed gold with zero model calls and judges keep, drop or stop against the prose arm.
`leaf-route-replay.cjs` in `sk-create-skill` runs each parent hub's `INTENT_SIGNALS` block, or its `INTENT_MODEL` when no `INTENT_SIGNALS` is declared, with `RESOURCE_MAP` over the 66-row committed gold, one row per committed scenario that carries a prompt and leaf pairs, and prints per-hub precision, recall, F1 and exact match with zero model calls. sk-code's nine gold rows print `surface slice not replayed` and stay unscored. `--transcripts <dir>` recounts each hub's router-file reads behind the block as counts and bytes per hub and week, and `--prose <file>` compares the keyword arm with the pairs a prose transcript records under the coverage rule `10*P >= 9*N` and prints `replay verdict: keep`, `drop` or `stop (prose arm covers <P> of <N> rows)`.

See [feature-catalog-packet-authored-registry-routing.md](feature-catalog-packet-authored-registry-routing.md#leaf-route-replay)

## COMPILED ROUTING

### Compiled Routing And Legacy Fallback

A default-on, flag-gated, additive directive in `sk-doc`'s `ROUTER.md` asks the compiled per-hub router contract to resolve the mode before falling through to the packet routing above.
The directive is on by default for `sk-doc`, one of the seven activated hubs: with `SPECKIT_COMPILED_ROUTING` unset, `node .skilled/bin/compiled-route.cjs --hub sk-doc --prompt-file <task-file>` (write the task there with your file tool, never a heredoc) returns the authoritative decision and the hub follows it directly. Setting `SPECKIT_COMPILED_ROUTING=0` is the explicit kill-switch that forces legacy packet-authored, registry-projected routing; any error or a `{"servingAuthority":"legacy"}` sentinel also leaves routing unchanged.

**Compiled Routing And Legacy Fallback (compiled-route.cjs)**

A default-on, flag-gated, additive directive in `sk-doc`'s `ROUTER.md` asks the compiled per-hub router contract to resolve the mode before falling through to the packet routing above.

`sk-doc`'s `ROUTER.md` carries a default-on, flag-gated, additive directive that asks the compiled per-hub router contract to resolve the mode before falling through to the mode-registry-driven routing described in [Packet-Authored, Registry-Projected Routing](feature-catalog-packet-authored-registry-routing-packet-authored-registry-routing.md#packet-authored-registry-projected-routing).

The directive is on by default for `sk-doc` (a member of the per-hub default-on cohort): the compiled front door resolves and `sk-doc` follows the returned decision directly. Because compiled routing was verified byte-identical to legacy on every scenario (Lane C parity, `compiledRouting.subVerdict: 'compiled-serving'`, measured before that harness was retired), this is a transparent implementation swap, not a behavior change. Setting `SPECKIT_COMPILED_ROUTING=0` is the explicit kill-switch: it forces `sk-doc` (and every eligible hub) back to legacy registry-driven routing.

#### How It Works

##### Resolution Order

By default (and always when `SPECKIT_COMPILED_ROUTING=1`), the directive shells out to `node .skilled/bin/compiled-route.cjs --hub sk-doc --prompt-file <task-file>` (write the task there with your file tool, never a heredoc) before running the registry-driven routing above. The front door is a thin, promoted delegate: it resolves `.skilled/bin/lib/compiled-routing/014-runtime-engine/lib/resolve.cjs` and calls `resolveRoute(hubId, taskText)`, which authorizes a compiled decision only when BOTH the tri-state runtime flag permits it AND `sk-doc`'s promoted activation manifest (`.skilled/bin/lib/compiled-routing/013-live-activation/activation/sk-doc/manifest.json`) reports `servingAuthority: "compiled"`. Any other combination, or any error while resolving, prints the legacy sentinel and `sk-doc` routes unchanged. As of this writing, `sk-doc`'s promoted manifest already reports `servingAuthority: "compiled"` and `shadowOnly: false`, and `sk-doc` is a member of the per-hub default-on cohort — so with the flag unset, compiled routing serves by default; `SPECKIT_COMPILED_ROUTING=0` is the only way to withhold it.

##### Tri-State Flag

`SPECKIT_COMPILED_ROUTING` is tri-state, parsed identically by the resolver and by the advisor-side consumption path. Both sides read one per-hub default-on cohort: `sk-doc` (like all seven eligible hubs) is now a member of the resolver's cohort, so `sk-doc`'s hub-routing directive resolves to compiled serving when the flag is unset — the advisor-side `compiledRoute` enrichment cohort, read in `system-skilled-advisor/runtime/lib/compiled-routing-flag.ts`, comes from the same hub registry as the resolver's, `.skilled/bin/lib/compiled-routing/hub-registry.json`; `1` force-enables compiled resolution wherever the manifest also authorizes it; `0`, `false`, or `off` is an explicit fleet-wide kill-switch that forces legacy regardless of manifest state; any other value fails closed to legacy. `SPECKIT_COMPILED_ROUTING_DEBUG` gates optional stderr-only breadcrumbs for a fallback decision and never changes the served outcome.

##### Outcome Handling

A served compiled decision returns one of four actions — `route` (use the returned `targets`), `clarify` or `defer` (disambiguate before proceeding), or `reject` (refuse) — which the `sk-doc` directive follows directly. A `route` decision may also carry `resources`, the files the `ROUTER.md` map picks for the prompt. Read those and skip `ROUTER.md`. Without the key, read `ROUTER.md`. The same decision, when returned inside `advisor_recommend`, is additionally attached to that recommendation's `compiledRoute` field and threaded into brief rendering as `metadata.compiledRouteSummary`; see [advisor_recommend Command](../../system-skilled-advisor/references/feature-catalog-cli-surface-advisor-recommend.md#advisor_recommend-command) for the shared advisor-side consumption path.

##### Serving Status And Drift

`node .skilled/bin/compiled-route-status.cjs --hub sk-doc` reports `sk-doc`'s current serving posture as one stable JSON record with a `causeCode`: `compiled-serving` when the flag permits, the manifest authorizes, and the engine actually routes; `flag-off` or `legacy-authority` when the manifest is ready but the flag or manifest authority withholds it (expected drift, not breakage); `missing-manifest` when no promoted manifest exists; `engine-throw` when the flag and manifest both authorize compiled serving but the engine itself fails (a genuine break, distinct from expected drift). See [Feature flag governance](../../system-spec-kit/references/feature-catalog-governance.md#feature-flag-governance) for the `SPECKIT_COMPILED_ROUTING` flag-governance entry.

#### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/sk-doc/ROUTER.md` | Shared | Carries the default-on compiled-routing directive `sk-doc` follows; `SKILL.md` points at it. |
| `.skilled/bin/compiled-route.cjs` | Script | Promoted CLI front door the directive shells out to. |
| `.skilled/bin/lib/compiled-routing/014-runtime-engine/lib/resolve.cjs` | Shared | Tri-state flag parsing and the manifest serving-authority gate. |
| `.skilled/bin/lib/compiled-routing/013-live-activation/activation/sk-doc/manifest.json` | Shared | `sk-doc`'s promoted activation manifest (serving authority, shadow status, selected policy). |
| `.skilled/bin/compiled-route-status.cjs` | Script | Per-hub serving-status probe with a drift-vs-break `causeCode`. |

#### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/bin/compiled-routing-foundation.vitest.ts` | Automated test | Resolver, tri-state flag, and promoted-closure parity coverage. |
| `.skilled/skills/system-skilled-advisor/runtime/tests/compiled-routing-consumption.vitest.ts` | Automated test | Advisor-side attach/consume/invalidate coverage shared by every eligible hub. |

#### Related

- [Packet-Authored, Registry-Projected Routing](feature-catalog-packet-authored-registry-routing-packet-authored-registry-routing.md#packet-authored-registry-projected-routing) — the registry-driven routing this directive resolves ahead of.
- [Feature flag governance](../../system-spec-kit/references/feature-catalog-governance.md#feature-flag-governance) — `SPECKIT_COMPILED_ROUTING` flag governance (phased defaults, eligibility, serving status, drift, kill-switch).
- [advisor_recommend Command](../../system-skilled-advisor/references/feature-catalog-cli-surface-advisor-recommend.md#advisor_recommend-command) — how `advisor_recommend` attaches or omits `compiledRoute`.

## DOCUMENT VALIDATION

### Changelog Entry Frontmatter Check

Blocks a changelog entry that lacks the search metadata a spec document carries, so every entry stays findable by component and version.
`validate_document.py` types every document under a `changelog/` folder as a changelog and holds each `v{VERSION}.md` entry and each `changelog-` prefixed entry to the five-key block that the sk-create-changelog Frontmatter Contract defines.

See [feature-catalog-document-validation.md](feature-catalog-document-validation.md#changelog-entry-frontmatter-check)

### Citation Drift Scan

Reports the dead file-and-line citations in the tracked skill docs, where the target is gone or the cited line sits past its end, so an author can repair the citation before a reader follows it.
`cite-drift-scan.mjs` in `sk-doc`'s shared scripts counts the file-and-line citations in the prose of every tracked skill doc at `HEAD`, resolves each against the tracked files and prints one `cite dead: <doc>:<line> -> <target>:<line>` line per dead citation, where the target is missing on disk or the cited line sits past its end. A run makes zero model calls and writes no file.

See [feature-catalog-document-validation.md](feature-catalog-document-validation.md#citation-drift-scan)

### Citation Drift Census Across Doc Families

Extends the citation drift scan to the spec docs as well as the skill docs, with per-family counts, moved citations resolved through a git-derived redirect table and file-name-only matches kept out of the in-range count.
`cite-drift-scan.mjs --corpus skills|specs|all` defaults to `skills`, skips any `z_archive` path and groups the spec docs by track, prints one `family` line per family and a totals line ending `corpus=<corpus> commit=<sha12>`, and adds the `moved_in_range`, `moved_past_end` and `basename_only` classes. The redirect table `cite-drift-redirects.json` keeps a directory-prefix rule only when at least 50 git rename records stand behind it with 95% agreement. `--moved` adds one `cite moved:` line per moved citation with its new path; without it the output is unchanged. The default run makes zero model calls, reads no credential and writes no file.

See [feature-catalog-document-validation.md](feature-catalog-document-validation.md#citation-drift-census-across-doc-families)

### Shared Frontmatter Value Warning

Warns, never blocks, when a document's contextType or importance_tier is outside the shared value list that system-spec-kit owns, so skill docs and spec docs are judged by the same list.
`validate_document.py` reads sk-create-frontmatter's `sk-create-frontmatter/assets/frontmatter-values.json` and adds a `frontmatter_value_outside_list` warning, never an error, for a `contextType` or `importance_tier` outside the list, for every document type. Aliases are legal, and a checkout without the list stays silent.

See [feature-catalog-document-validation.md](feature-catalog-document-validation.md#shared-frontmatter-value-warning)

### Render Checks

Flags a document that validates but reads wrong once rendered, from a joined bold label to a citation of a section that no longer exists, and fails a skill's strict packaging on any finding.
`validate_document.py` runs sixteen `render_*` checks and reports each finding as a warning. The shape checks run for the types whose rule sets `renderChecks`. `render_section_reference` runs for every type except changelog and spec, which set `sectionReferenceChecks` to false. `package_skill.py --strict` fails a skill on any render finding in the docs it scans.

See [feature-catalog-document-validation.md](feature-catalog-document-validation.md#render-checks)

### Render Ledger And Rewrite Guard

Records the render findings a doc may keep and the docs code depends on, and proves before commit that a form-only rewrite kept every claim.
`render-known-debt.json` holds the `debt`, `exempt` and `pinned` records, and `render_exempt.py --check` reports every entry that does not hold. `doc-rewrite-guard.py --base <ref>` exits 1 on a `HARD` finding, such as an edited code block, a dropped citation, a removed or retitled cited section, or an edit to an exempt or pinned doc.

See [feature-catalog-document-validation.md](feature-catalog-document-validation.md#render-ledger-and-rewrite-guard)

## SKILL FORMAT CONVERSION

### Skill Format Check And Convert

Reports how far one skill, or the whole fleet, sits from the Skilled format row by row, then converts one skill after a plan and a yes.
`/doctor:sk-skill check` binds by default and writes nothing. For one skill it prints rows `C1` to `C13`, from the location and the input kind through the format gate, the root metadata contract, the intent signals, the derived blocks, the router equivalence, the advisor home, the runtime mirrors, the changelog, the description budget, the collisions and the regression coverage. For the fleet it prints one row per direct child of `.skilled/skills`. A row reports `PASS`, `FINDING`, `UNKNOWN`, `INFO` or `N/A`, only a `FINDING` fails the run, `--json` prints the same report alone, and `--into-hub <hub>` reports the eleven surfaces a skill or mode must land on under that hub instead of the rows. A skill inside another repository's `.skilled/skills` is judged against that repository, and each of its rows names the repository it read.
`/doctor:sk-skill convert` plans first and names every write, the gitignored backup directory at the skills root that receives the bytes it replaces, and each integration row. `--dry-run` ends after the plan, and `--apply` writes. An older Skilled skill has its machine router moved verbatim into a sibling `ROUTER.md`, and the parsed router is compared before and after so a changed intent, map or default restores the backup. A plain skill is staged under its frontmatter name, gets a rendered `ROUTER.md`, a reshaped `SKILL.md` bounded by a preservation check, resource frontmatter, scaffolder metadata with the approved intent phrases, regenerated root metadata and derived blocks, then the strict format gate and the completion gate. Integration follows a clean gate: the advisor scan, the compiled graph, a warm reach probe with the budget row, proposed regression rows and the changelog file and link. Three follow-ups are questions instead, each with its own yes: a plain skill's intent phrases, at least eight of them before any plan prints, a description past 130 characters, and a skill with no `allowed-tools` field, whose plan proposes `[Read, Grep, Glob]` plus `Bash` when the skill folder holds a `scripts/` folder. Each approved value returns to the plan as `--approved-phrase`, `--description-trim` or `--allowed-tools`, an `allowed-tools` field declared twice is refused with `ALLOWED_TOOLS_DUPLICATE`, and the plain path's agent output, preservation snapshot and staging copy share one scratch root under `.skilled/skills/.state/`, in `doctor-sk-skill/<name>/scratch/`, that the run deletes. A hub declaration, a nested packet tree, a reserved or persona name prefix and a name collision each refuse with a named reason and no write.
Note: this catalog documents `sk-doc`'s own hub-level routing and shared validation, plus the leaf route replay and the skill format command of `sk-create-skill`, which ships no catalog of its own.

**Skill Format Check And Convert (/doctor:sk-skill)**

Reports how far one skill, or the whole fleet, sits from the Skilled format row by row, then converts one skill after a plan and a yes.

The `/doctor:sk-skill` command answers two questions about one skill: how far it sits from the current Skilled format, and what it takes to close that gap. The `check` target reads and writes nothing. The `convert` target prints a plan, writes only after an explicit yes, and refuses an input it should not convert.

`check` reads one skill or the whole fleet, and `convert` takes exactly one. The command is a doctor route rather than a create route because it reports before it writes, and because a conversion touches surfaces no create command owns: the advisor graph, the runtime mirrors, the changelog index and the regression corpus.

#### How It Works

`check` binds by default, so a bare `/doctor:sk-skill` and `/doctor:sk-skill check` run the same read-only report. With no skill name or path it prints one row per direct child of `.skilled/skills`, each carrying the format verdict, the root metadata verdict, the codes behind them and one overall status. With a skill name or a path it prints rows `C1` to `C13`: location, input kind, format, root metadata, intent signals, derived freshness, router equivalence, advisor home, runtime mirrors, changelog, description budget, collisions and regression coverage. A row reports `PASS`, `FINDING`, `UNKNOWN`, `INFO` or `N/A`, and only a `FINDING` fails the run. A skill inside another repository's `.skilled/skills` is judged against that repository rather than the checkout that ran the command, so a skill freshly converted in a second Skilled repository is read against its own changelog index and mirrors, and each of its rows names the repository it read. `--json` prints the same report as one document and nothing else. `--into-hub <hub>` replaces the format rows with the eleven surfaces a skill or mode must land on under that hub, each row carrying the command it ran or the file it read, and it registers nothing and edits no hub surface. An `UNKNOWN` row means the question could not be answered, never that it passed, and a run that cannot start exits 2 with the provision command on its own line.

`convert` reduces the distance the check reported. It takes an older Skilled skill, whose machine router still sits in `SKILL.md`, or a plain agent skill, which the check recognises by having no four-part version, no root metadata and no `allowed-tools` field. Either input becomes a class S standalone root.

The plan comes first and names every write. It lists each file the run would create, each file it would overwrite, the gitignored backup directory at the skills root that receives the bytes it replaces, and the integration rows it would run. `--apply` prints the same plan and then writes, and `--dry-run` at the route ends after the plan instead.

Three follow-ups are questions rather than refusals, and each is asked with its own yes. A plain skill needs at least eight approved intent phrases before any plan prints, a description over 130 characters needs a trim, and a skill with no `allowed-tools` field needs a list. The approved value goes back to the plan as `--approved-phrase`, `--description-trim` or `--allowed-tools`, so the field appears as its own plan line before anything is written. The plan proposes `[Read, Grep, Glob]`, plus `Bash` when the skill folder holds a `scripts/` folder, and the question offers that list and no other. A field declared twice is a refusal instead, with `ALLOWED_TOOLS_DUPLICATE` naming the count.

For an older Skilled skill the write moves the trailing `MACHINE ROUTER` section, and any machine block left inside Smart Routing, verbatim into a sibling `ROUTER.md` under `## 3. MACHINE ROUTER`, and adds one link line to Smart Routing. Before editing it copies the pre-edit bytes to the backup, creates `ROUTER.md` with an exclusive create so an existing file is never replaced, and compares the parsed router before and after. A different intent set, resource map or default rolls the step back and restores the backup.

For a plain skill the run stages the source under its own frontmatter name, renders `ROUTER.md` from the router template with one intent and a resource map built from the `references/` links the body already carries, and lets the workflow reshape `SKILL.md` into WHEN TO USE, SMART ROUTING, HOW IT WORKS, RULES and REFERENCES. A preservation check then proves that every original non-blank, non-heading body line appears in the new `SKILL.md`, in `ROUTER.md` or in a reference file, and a lost line stops the run. The agent output, the preservation snapshot and the staging copy share one scratch root under `.skilled/skills/.state/`, in `doctor-sk-skill/<name>/scratch/`, which the run deletes when a question is declined and again once it has reported. The reference and asset markdown gain the five-field frontmatter plus a version, and a non-kebab path is renamed with its links rewritten. The root metadata comes from the scaffolder and is copied only where it is absent, so an authored file is never overwritten, and the intent signals are the phrases the operator approved rather than the slug defaults. Fewer than eight approved phrases stops the plan.

The last steps run the root metadata generator, regenerate the derived blocks, then run the strict format gate and the completion gate. Integration runs only after both gates pass: the advisor scan, the compiled skill graph, a warm routing probe on three approved phrases plus the description budget row, proposed regression rows and the changelog file and link. The runtime mirror row reports `n/a`, because every runtime skills mirror is a whole-directory link to the canonical root.

A conversion refuses a hub candidate rather than guessing. A `mode-registry.json` or `hub-router.json` declaration, a nested packet `SKILL.md`, a `local-` prefixed name, an `agent-` prefixed name, a name that collides with another root and a description past 130 characters each stop the run with its own reason and no write, and the hub refusal prints the `/create:skill-parent` line because hub structure belongs to that command. A skill whose `ROUTER.md` already declares the router skips the move entirely and receives the frontmatter normalization alone, and a run on an already converted skill reports that no conversion is needed.

#### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/commands/doctor/sk-skill.md` | Command | Router, target table and argument handling for `check` and `convert` |
| `.skilled/commands/doctor/_routes.yaml` | Manifest | The `check` route as read-only and the `convert` route as mutating |
| `.skilled/commands/doctor/assets/doctor-sk-skill-check.yaml` | Workflow | Runs the check engine and renders the fleet table or the deep report |
| `.skilled/commands/doctor/assets/doctor-sk-skill-presentation.txt` | Contract | Result tables, the JSON passthrough note, failures and next-step text |
| `.skilled/commands/doctor/scripts/sk-skill-check.cjs` | Script | Rows `C1` to `C13`, the fleet form, the JSON report and the exit status |
| `.skilled/commands/doctor/scripts/sk-skill-convert.cjs` | Script | Plan, preserve, apply gate, backups, exclusive create, the router proof and the integration rows |
| `.skilled/commands/doctor/scripts/lib/sk-skill-surface.cjs` | Shared | Locate, classify, frontmatter read, collisions, the hub gap probes and spawn wrappers |
| `.skilled/commands/doctor/scripts/lib/sk-skill-convert-transforms.cjs` | Shared | Frontmatter normalization, the router move and the link line |

#### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/commands/doctor/scripts/tests/sk-skill-check.test.cjs` | Unit | Row coverage, the fleet form, the hub gap table, the JSON shape and the exit statuses |
| `.skilled/commands/doctor/scripts/tests/sk-skill-convert.test.cjs` | Unit | Golden move, idempotence, refusals, no-replace, rollback and the plain-skill cases |
| `.skilled/commands/doctor/scripts/tests/doctor-sk-skill-contract.test.cjs` | Unit | The route, the workflow statuses and the refusal strings |
| `.skilled/skills/sk-doc/sk-create-skill/manual-testing-playbook/standalone-skill/check-a-skill-against-the-skilled-format.md` | Manual playbook | Reads one skill and the fleet, and proves the report wrote nothing |
| `.skilled/skills/sk-doc/sk-create-skill/manual-testing-playbook/standalone-skill/convert-an-older-skilled-skill.md` | Manual playbook | Runs the plan, the apply gate, the backup, the router proof and the no-op rerun |
| `.skilled/skills/sk-doc/sk-create-skill/manual-testing-playbook/standalone-skill/convert-a-plain-skill.md` | Manual playbook | Runs the plain path through the preservation check and both gates |
| `.skilled/skills/sk-doc/sk-create-skill/manual-testing-playbook/standalone-skill/refuse-a-hub-candidate.md` | Manual playbook | Runs the refusals for a declared hub, a nested packet tree, a reserved prefix, a persona prefix and a name collision |

#### Related

- [Packet-Authored, Registry-Projected Routing](feature-catalog-packet-authored-registry-routing-packet-authored-registry-routing.md#packet-authored-registry-projected-routing) - how the hub routes an authoring request to the packet that owns the format these rows read
- [upgrading-a-skill-to-v4.md](../sk-create-skill/references/skill/upgrading-a-skill-to-v4.md) - the count-distinct-jobs rule, and the parent-hub path a refused hub candidate follows
