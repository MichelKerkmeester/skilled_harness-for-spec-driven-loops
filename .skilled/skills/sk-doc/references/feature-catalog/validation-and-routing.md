---
title: "sk-doc: VALIDATION AND ROUTING"
description: "Feature catalog for DOCUMENT VALIDATION and PACKET ROUTING."
version: 2.9.5.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "changelog entry frontmatter check"
  - "changelog search metadata validation"
  - "validate_document.py changelog"
  - "changelog trigger phrases required"
  - "citation drift scan"
  - "skill doc citation drift check"
  - "cite-drift-scan.mjs"
  - "citation drift census across doc families"
  - "cite-drift-scan corpus specs"
  - "cite-drift-redirects.json"
  - "cite moved lines"
  - "moved citation redirect table"
  - "shared frontmatter value warning"
  - "frontmatter_value_outside_list"
  - "validate_document.py contextType check"
  - "importance_tier value warning"
  - "render checks"
  - "render_section_reference"
  - "doc reads wrong once rendered"
  - "package_skill strict render findings"
  - "render ledger"
  - "render-known-debt.json"
  - "doc rewrite guard"
  - "render_exempt.py check"
  - "leaf route replay"
  - "leaf-route-replay.cjs"
  - "stage-two keyword replay"
  - "router read recount"
  - "packet-authored registry-projected routing"
  - "sk-doc discriminator"
  - "sk-doc keyword triggers source of truth"
  - "sk-doc smart routing"
---

# sk-doc: VALIDATION AND ROUTING

## Changelog Entry Frontmatter Check

**Changelog Entry Frontmatter Check (validate_document.py)**

Blocks a changelog entry that lacks the search metadata a spec document carries, so every entry stays findable by component and version.

`validate_document.py` types every document under a `changelog/` folder as a changelog and holds each entry to the five-key block that the sk-create-changelog Frontmatter Contract defines. An entry is a `v{VERSION}.md` file or a `changelog-*.md` file. Any other document in a changelog folder, such as its README, keeps the structural rules alone.

### How It Works

The check reads the entry's leading frontmatter block where the trigger index reads it, past leading whitespace and HTML comments. It blocks an entry with no block or an unclosed one. It blocks a block that lacks `title`, `description`, `trigger_phrases`, `importance_tier` or `contextType`, and a `trigger_phrases` key with no phrase under it. A version file must also declare a phrase naming its own version, such as `sk-git v1.0.0.0` in `v1.0.0.0.md`.

The changelog folder decides the type before any word in the file name does, so a packet changelog about install guides is checked as a changelog rather than as an install guide. The fixture-tree skip passes over a folder whose name starts with a spec number, so a phase named for its fixtures is still checked.

The five keys come from `template-rules.json`, which lists them as the changelog type's required frontmatter fields.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/sk-doc/shared/scripts/validate_document.py` | Script | Types the document and runs the entry check |
| `.skilled/skills/sk-doc/shared/assets/template-rules.json` | Shared | Lists the five required fields for the changelog type |
| `.skilled/skills/sk-doc/sk-create-changelog/SKILL.md` | Shared | Defines the Frontmatter Contract the check enforces |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-doc/scripts/tests/test_changelog_validator.py` | Unit | Entry detection, each blocked case, the README exemption and the install-guide and fixture-folder names |
| `.skilled/skills/sk-doc/sk-create-changelog/manual-testing-playbook/search-metadata/write-global-entry-metadata.md` | Manual playbook | Checks a written entry against the contract and the validator |

### Related

- [Packet-Authored, Registry-Projected Routing](#packet-authored-registry-projected-routing) - how the hub routes a request to the changelog mode

## Citation Drift Scan

**Citation Drift Scan (cite-drift-scan.mjs)**

Reports the dead file-and-line citations in the tracked skill docs, where the target is gone or the cited line sits past its end, so an author can repair the citation before a reader follows it.

`cite-drift-scan.mjs` counts every `<path>.<ext>:<line>` citation in the prose of the tracked skill docs and resolves each one against the tracked files. It prints one count line per skill, a totals line and one `cite dead:` line per dead citation. A run makes zero model calls, writes no file, and changes no citation, no validator and no cited file.

### How It Works

The scan reads each tracked skill doc at `HEAD` and takes citations from prose only, because a line inside a fenced code block is an example rather than a claim. It resolves each citation in order against the citing doc's own folder, the repository root, the citing doc's skill root, then the redirect table of renamed directories and last a unique basename among the tracked files. A citation found through the redirect table counts as `moved_in_range` or `moved_past_end`, and one found only by basename counts as `basename_only` rather than in range. A target that is missing on disk, or cited past its last line, is dead and prints as `cite dead: <doc>:<line> -> <target>:<line>`. A citation to a `.env` file, or to a file that exists on disk but is not tracked, is refused and never opened. A citation that matches no tracked path and no file on disk is unresolved. Every run prints one `skill <skill>: citations=<n> in_range=<n> past_end=<n> moved_in_range=<n> moved_past_end=<n> basename_only=<n> ambiguous=<n> unresolved=<n> dead=<n>` line per skill folder, then the totals line. A run makes no model call and writes no file.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/sk-doc/shared/scripts/cite-drift-scan.mjs` | Script | Counts and resolves the citations and keeps the CLI entry point the switches reach |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-doc/scripts/tests/test-cite-drift-scan.mjs` | Node test | The extraction and resolution cases on a fixture repository |
| `.skilled/skills/sk-doc/manual-testing-playbook/document-validation/citation-drift-scan.md` | Manual playbook | Runs the zero-call census against the real tree |

### Related

- [Changelog Entry Frontmatter Check](#changelog-entry-frontmatter-check) - blocks a changelog entry that lacks the search metadata a spec document carries

## Citation Drift Census Across Doc Families

**Citation Drift Census Across Doc Families (cite-drift-scan.mjs --corpus)**

Extends the citation drift scan to the spec docs as well as the skill docs, with per-family counts, moved citations resolved through a git-derived redirect table and file-name-only matches kept out of the in-range count.

The census is the same `cite-drift-scan.mjs` run described in [Citation Drift Scan](#citation-drift-scan), with a choice of corpus and two classes that separate a citation whose target moved from one that is truly gone. The default run makes zero model calls, reads no credential and writes no file.

### How It Works

#### Corpus And Families

`--corpus skills|specs|all` picks the tracked docs the census reads, and `skills` is the default. `skills` groups by skill root. `specs` reads the tracked spec docs, skips any path that runs through a `z_archive` folder and groups by track. `all` reads both. Every run prints one count line per group, one `family <family>:` line per family it read and a totals line that ends `corpus=<corpus> commit=<sha12>`.

#### Moved And Basename-Only Classes

A citation whose path no longer exists is tried again through the redirect table `cite-drift-redirects.json`. When a rule rewrites the path to a tracked file, the citation counts as `moved_in_range` if the cited line exists there and `moved_past_end` if the file is now shorter than the cited line. A citation that matches only a unique tracked file name, with no rule behind it, counts as `basename_only` and is never counted in range, because a shared file name is a guess rather than a proof.

#### The Redirect Table

`cite-drift-redirects.json` holds directory-prefix rules derived from the repository's git rename records by `deriveRedirects` in the same script. A rule is kept only when at least 50 rename records stand behind it and at least 95% of them agree on the destination. The table records the command, the commit and both thresholds it was derived with. The longest matching prefix wins.

#### The --moved Listing

`--moved` adds one `cite moved: <family> <doc>:<line> -> <target>:<line> now <new path> (<class>)` line per moved citation, so an author can repair the citation in place. Without `--moved` the output is unchanged.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/sk-doc/shared/scripts/cite-drift-scan.mjs` | Script | Picks the corpus, resolves each citation through the redirect table and prints the family counts and the `cite moved:` lines |
| `.skilled/skills/sk-doc/shared/scripts/cite-drift-redirects.json` | Shared | The directory-prefix redirect rules with the command, commit and thresholds they were derived with |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-doc/scripts/tests/test-cite-drift-scan.mjs` | Node test | Forty-five tests on a fixture repository, including the redirect-rule move and the corpus filter |
| `.skilled/skills/sk-doc/manual-testing-playbook/document-validation/citation-drift-census-across-doc-families.md` | Manual playbook | Runs the skills census with and without `--moved` and confirms the working tree is unchanged |

### Related

- [Citation Drift Scan](#citation-drift-scan) - the dead-citation scan, label sample and backend arm this census extends
- [Shared Frontmatter Value Warning](#shared-frontmatter-value-warning) - the next document-validation entry

## Shared Frontmatter Value Warning

**Shared Frontmatter Value Warning (validate_document.py)**

Warns, never blocks, when a document's contextType or importance_tier is outside the shared value list that system-spec-kit owns, so skill docs and spec docs are judged by the same list.

Warns, never blocks, when a document's contextType or importance_tier is outside the shared value list that system-spec-kit owns, so skill docs and spec docs are judged by the same list.

`validate_document.py` reads `frontmatter-values.json` from sk-create-frontmatter's `assets/` folder, the same file spec-kit's validator reads, so the value list keeps one owner. The check runs for every document type and adds a warning, never an error, so it cannot change whether a document passes.

### How It Works

The check reads the document's leading frontmatter block and looks at two keys. `contextType` is compared with the document `contextType` list and `importance_tier` with the `importance_tier` list, and in both an alias counts as legal. A present value outside the list adds one `frontmatter_value_outside_list` warning whose message names the field and the value, with a fix hint that names the canonical values. A missing or empty value is left to the presence checks, so this check reports only a value that is there and wrong.

A document with no frontmatter block gets no warning from this check. A checkout that does not carry system-spec-kit's list stays silent too, because the check reads the list rather than keeping a copy of it.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/sk-doc/shared/scripts/validate_document.py` | Script | Loads the shared list and adds the `frontmatter_value_outside_list` warning for every document type |
| `.skilled/skills/sk-doc/sk-create-frontmatter/assets/frontmatter-values.json` | Shared | The canonical values and aliases the check reads |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-doc/scripts/tests/test_frontmatter_values.py` | Unit | Seven cases: canonical values and aliases pass, a value outside the list warns and never blocks, and a missing block or a missing list stays silent |
| `.skilled/skills/sk-doc/manual-testing-playbook/document-validation/shared-frontmatter-value-warning.md` | Manual playbook | Validates a reference copy with a value outside the list against the unedited copy |

### Related

- [Citation Drift Census Across Doc Families](#citation-drift-census-across-doc-families) - the previous document-validation entry
- [Changelog Entry Frontmatter Check](#changelog-entry-frontmatter-check) - the other frontmatter check in the same validator

## Render Checks

**Render Checks (validate_document.py)**

Flags a document that validates but reads wrong once rendered, from a joined bold label to a citation of a section that no longer exists, and fails a skill's strict packaging on any finding.

`validate_document.py` reports each finding as a `render_*` warning, so the document stays valid on its own. `package_skill.py --strict` turns the same findings into a packaging failure for the docs it scans, which is what holds a skill to them.

### How It Works

Sixteen checks read the rendered shape of a doc: `render_bold_label_join`, `render_setext_underline`, `render_bare_url`, `render_overview_heading`, `render_overview_orientation`, `render_overview_subsections`, `render_repeated_sentence`, `render_repeated_label`, `render_h2_numbering`, `render_h2_sequence`, `render_section_order`, `render_section_reference`, `render_intro_restates_purpose`, `render_intro_missing`, `render_intro_pointer` and `render_intro_sentence_restates`. Fenced blocks and frontmatter are skipped.

The shape checks run for the document types whose rule in `template-rules.json` sets `renderChecks`: readme, skill, reference, asset and skill_router. `render_section_reference` runs for every type, because a cited section number that does not exist misleads the reader of a playbook or a catalog too. It resolves a citation whose file is written plainly, as a code span or as a link. A type that records past state sets `sectionReferenceChecks` to false, which changelog and spec do, so their citations stay as written.

The packager scans `references/`, `assets/`, `SKILL.md`, `ROUTER.md`, `README.md`, `shared/references` and `runtime/references`. A doc in the render ledger's `exempt` map is skipped there and reported by the validator as a warning labelled with its consumer.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/sk-doc/shared/scripts/validate_document.py` | Script | The sixteen checks and `validate_render_checks`, which gates them by type |
| `.skilled/skills/sk-doc/shared/assets/template-rules.json` | Shared | `renderChecks` and `sectionReferenceChecks` per document type |
| `.skilled/skills/sk-doc/sk-create-skill/scripts/package_skill.py` | Script | `RENDER_CHECK_TYPES` and `RENDER_SCAN_SCOPES`; `--strict` fails on a render finding |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-doc/scripts/tests/test_render_checks.py` | Unit | One positive and one negative fixture per check, plus the type gating of the citation check |
| `.skilled/skills/sk-doc/scripts/tests/test_readme_verdict_parity.py` | Automated test | Holds every README's verdict to the recorded baseline |

### Related

- [Shared Frontmatter Value Warning](#shared-frontmatter-value-warning) - the previous document-validation entry
- [Render Ledger And Rewrite Guard](#render-ledger-and-rewrite-guard) - what to do with a finding a doc cannot fix

## Render Ledger And Rewrite Guard

**Render Ledger And Rewrite Guard (render_exempt.py, doc-rewrite-guard.py)**

Records the render findings a doc may keep and the docs code depends on, and proves before commit that a form-only rewrite kept every claim.

The ledger is `sk-create-skill/scripts/render-known-debt.json`, and `render_exempt.py` is its only reader. The guard, `doc-rewrite-guard.py`, compares the changed docs with a base ref and refuses a rewrite that changed what a doc says.

### How It Works

The ledger holds three records. `debt` lists the render findings a skill may keep, as a count and the finding types; a ratchet test lets it shrink and never grow. `exempt` names docs whose exact text code reads or generates, each with that consumer file; an entry counts only while the consumer exists and names the doc. `pinned` names docs whose strings a code check pins; their render checks still run, and the guard refuses any edit to them. `render_exempt.py --check` prints each record's count and every entry that does not hold, and `--scan-pinned` lists literal reads that may need a pinned entry.

`doc-rewrite-guard.py --base <ref> [paths]` reports `HARD` findings, which set exit code 1: changed frontmatter beyond `version`, an edited or missing fenced block, a dropped citation, a cited anchor or section that was removed or retitled, and any change to an exempt or pinned doc. A cited path resolves from the citing doc's folder or the repository root, and a bare name only to a sibling or the one same-named doc in its skill. A citation renumbered together with its section is not reported. Lost lines and a changed intro are `ADVISORY` and never change the exit code.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/sk-doc/shared/scripts/render_exempt.py` | Script | Loads and checks the `exempt` and `pinned` records |
| `.skilled/skills/sk-doc/sk-create-skill/scripts/render-known-debt.json` | Data | The `debt`, `exempt` and `pinned` records |
| `.skilled/skills/sk-doc/shared/scripts/doc-rewrite-guard.py` | Script | The `HARD` and `ADVISORY` checks against `--base` |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-doc/scripts/tests/test_render_exempt.py` | Unit | Entry rules for `exempt` and `pinned` |
| `.skilled/skills/sk-doc/sk-create-skill/scripts/tests/render-known-debt-ratchet.test.cjs` | Node test | `debt` can only shrink |
| `.skilled/skills/sk-doc/scripts/tests/test_doc_rewrite_guard.py` | Unit | Each `HARD` class, citation resolution and the renumbered-section case |

### Related

- [Render Checks](#render-checks) - the checks whose findings the ledger records

## Leaf Route Replay

**Leaf Route Replay (leaf-route-replay.cjs)**

Replays each parent hub's stage-two keyword block against the committed gold with zero model calls and judges keep, drop or stop against the prose arm.

Every parent hub ships a `ROUTER.md` whose `INTENT_SIGNALS` and `RESOURCE_MAP` blocks map a request's intent to the leaf resources the hub loads. `leaf-route-replay.cjs` in `sk-create-skill` runs those blocks over the gold the hubs commit and reports what the keyword arm selects. It never changes a router, a map, a manifest or a playbook, and it makes zero model calls.

### How It Works

With no switch the run makes zero model calls. The script reads each parent hub's `ROUTER.md`, its `INTENT_SIGNALS` block, or `INTENT_MODEL` when no `INTENT_SIGNALS` is declared, with `RESOURCE_MAP`, and scores every prompt in the 66-row committed gold, one row per committed scenario that carries a prompt and leaf pairs, through the keyword arm. An intent scores its weight once per keyword that hits the lowercased prompt, where `review`, `lcp`, `inp` and `cls` match on word boundaries and every other keyword matches as a substring; a `(phrase, weight)` tuple keyword scores its own weight instead of the intent's weight, and keyword matching folds each run of hyphens to one space on both the prompt and the keyword. The kept intents are those within one point of the top score, and their `RESOURCE_MAP` paths convert to `(workflowMode, leafResourceId)` pairs that score against the gold pairs on precision, recall, F1 and exact match. A prompt no keyword hits counts `unknown` and scores zero, and a path no declared mode or alias resolves counts `unresolvable` and is never dropped. Each hub prints `hub=<id> gold=<g> unscored=<u> unknown=<n> unresolvable=<r> tied=<t> precision=<p> recall=<p> f1=<f> exact=<e>` and one `total gold=<n> scored=<n> tied=<n> mean_f1=<f> exact=<n>` line follows. One hub prints a marker instead of a score: `hub=sk-code gold=9 unscored=9 surface slice not replayed` reports sk-code's nine gold rows as unscored, because its stage-two slice is a surface and language overlay this replay does not port.

`--transcripts <dir>` recounts the reads behind the block. The script walks the directory and counts one read per transcript line naming a Read on a `ROUTER.md`, takes the bytes from the paired `tool_result`, and buckets each read by hub and ISO week. It prints `router reads: files=<F> reads=<R> bytes=<B>` then one `router read hub=<id> week=<YYYY-Www> reads=<r> bytes=<b>` line per bucket, and `week=unknown` for a line with no timestamp. Counts and bytes leave the recount and transcript text never does. Without the flag the run prints `router reads: not measured`. `--prose <file>` adds the comparison arm: one line per scenario holding the id and the `workflowMode:leafResourceId` pairs the main AI loaded after reading a `ROUTER.md`, a line that does not fit that grammar is skipped and never guessed. The replay rule fixes coverage first at `10*P >= 9*N`, where `N` counts the rows the keyword arm scored and `P` the rows the prose file covers, and prints `replay verdict: stop (prose arm covers <P> of <N> rows)` below it. Past coverage the keyword arm's mean F1 on the covered rows meets the prose arm's mean F1 on the same rows, `drop` below and `keep` otherwise, and every verdict line ends with `N=<N> P=<P> keyword_f1=<x|n/a> prose_f1=<y|n/a>`. With no `--prose` file the covered set is empty, so the verdict stops on coverage.

`--report <dir>` writes `report.json` holding the per-hub rows, the totals, the router-read count and the replay verdict. Nothing else is written and no router, map, manifest or playbook is touched.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/sk-doc/sk-create-skill/scripts/leaf-route-replay.cjs` | Script | Keyword replay, read recount and replay verdict |
| `.skilled/skills/sk-doc/sk-create-skill/scripts/validate-compiled-routing-scenarios.cjs` | Script | Playbook scenario parser the replay imports for its gold rows |
| `.skilled/skills/sk-doc/sk-create-skill/scripts/lib/root-router-contract.cjs` | Shared | The two-state `ROUTER.md` contract validator: target class, `active` and `stage1-only` states, and the RRC-001..RRC-009 findings; it also exports the `extractDictBody` dict-body extraction this replay reads |
| `.skilled/skills/sk-doc/sk-create-skill/scripts/lib/leaf-resource-contract.cjs` | Shared | `dualReadLegacyResource` and `compositeKey`, the leaf-pair conversion boundary |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-doc/sk-create-skill/scripts/tests/leaf-route-replay.test.cjs` | Unit | Router parsing, the keyword arm, row scoring, the recount, the replay verdict and the baseline and verdict math |
| `.skilled/skills/sk-doc/sk-create-skill/manual-testing-playbook/parent-hub/replay-stage-two-leaf-routes.md` | Manual playbook | Runs the zero-call replay and confirms the markers, the not-measured line and the replay stop line |

### Related

- [Packet-Authored, Registry-Projected Routing](#packet-authored-registry-projected-routing) - the registry-projected routing contract whose stage-two keyword block this replay scores

## Packet-Authored, Registry-Projected Routing

**Packet-Authored, Registry-Projected Routing (sk-doc)**

Each of the hub's twelve packets owns a single `Keyword triggers:` line as the source of truth for its routing vocabulary. Modes and packets are separately addressable: the `sk-create-skill` packet backs three modes (`sk-create-skill`, `sk-create-skill-parent` and `sk-create-skill-catalog`), so the fourteen workflow modes span twelve packets rather than mapping one-to-one. `mode-registry.json` and `hub-router.json` are synchronized runtime projections, not an independently-maintained second source.

`sk-doc` routing is registry-driven at runtime and packet-authored at source. Each of its twelve nested packets owns a single `Keyword triggers:` line that is the source of truth for that packet's routing vocabulary; `mode-registry.json` and `hub-router.json` are synchronized projections the hub reads without re-deriving the mapping during a request.

The skill advisor routes any documentation- or component-authoring query to the single identity `sk-doc`; the hub then picks the packet.

### How It Works

#### The Discriminator

`workflowMode` is the public packet key — `sk-create-skill`, `sk-create-skill-parent`, `sk-create-readme`, `sk-create-agent`, `sk-create-command`, `sk-create-skill-catalog`, `sk-create-manual-testing-playbook`, `sk-create-benchmark`, `sk-create-changelog`, `sk-create-frontmatter`, `sk-create-repo-rule`, `sk-create-with-human-voice`, `sk-create-goal`, and `sk-create-quality-control`. `sk-create-skill-parent` and `sk-create-skill-catalog` are modes layered over the same `sk-create-skill` packet rather than distinct ones. `packetKind` is `workflow` for every packet — there is no surface axis at this hub; the `sk-create-quality-control` validate/score/optimize pipeline is universal doctrine shared from `shared/`, not orthogonal stack-evidence. `backendKind` is `template-scaffold` for every `create-*` generator and `create-quality-control` for the quality-control mode itself.

#### Packet-Authored Vocabulary

Because each packet's `Keyword triggers:` line is authored at the packet, adding or changing routing vocabulary is a packet-local edit; `mode-registry.json` and `hub-router.json` are then kept synchronized as read-only runtime projections rather than a second, independently-maintained source of routing truth.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/sk-doc/SKILL.md` | Shared | States the packet-authored/registry-projected contract and the discriminator. |
| `.skilled/skills/sk-doc/mode-registry.json` | Shared | Synchronized runtime projection of all twelve packets. |
| `.skilled/skills/sk-doc/hub-router.json` | Shared | Router signal data consumed alongside the registry. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/commands/doctor/scripts/parent-skill-check.cjs` | Automated test | Structural hub conformance, including the tool-surface-union invariant and registry/packet-vocabulary synchronization checks. |

### Related

- [Compiled Routing And Legacy Fallback](feature-catalog.md#compiled-routing-and-legacy-fallback) — the opt-in compiled-routing layer that resolves ahead of this registry-driven routing when enabled.
