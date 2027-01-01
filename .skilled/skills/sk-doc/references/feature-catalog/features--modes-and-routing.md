---
title: "sk-doc: Validation and routing"
description: "Feature catalog for document validation and packet routing."
version: 2.9.7.0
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

# sk-doc: Validation and routing

[All features](feature-catalog.md) · [Changelog Entry Frontmatter Check](#changelog-entry-frontmatter-check) · [Citation Drift Scan](#citation-drift-scan) · [Citation Drift Census Across Doc Families](#citation-drift-census-across-doc-families) · [Shared Frontmatter Value Warning](#shared-frontmatter-value-warning) · [Render Checks](#render-checks) · [Render Ledger And Rewrite Guard](#render-ledger-and-rewrite-guard) · [Catalog tool entry point](#catalog-tool-entry-point) · [Playbook tool entry point](#playbook-tool-entry-point) · [Leaf Route Replay](#leaf-route-replay) · [Packet-Authored, Registry-Projected Routing](#packet-authored-registry-projected-routing) · [Compiled Routing And Legacy Fallback](#compiled-routing-and-legacy-fallback)

---

## Changelog Entry Frontmatter Check

Use this when you write a changelog entry. It holds each entry to the search metadata a spec document carries, so readers can find it by component and version.

### How it works

#### The entry check

- `validate_document.py` types every document under a `changelog/` folder as a changelog.
- It holds each entry to the five-key block that the sk-create-changelog Frontmatter Contract defines.
- An entry is a `v{VERSION}.md` file or a `changelog-*.md` file.
- The check reads the entry's leading frontmatter block where the trigger index reads it, past leading whitespace and HTML comments.
- It blocks an entry with no block or an unclosed one.
- It blocks a block that lacks `title`, `description`, `trigger_phrases`, `importance_tier` or `contextType`.
- It also blocks a `trigger_phrases` key with no phrase under it.
- A version file must also declare a phrase naming its own version, such as `sk-git v1.0.0.0` in `v1.0.0.0.md`.

#### Type and keys

- The changelog folder decides the type before any word in the file name does, so a packet changelog about install guides is checked as a changelog rather than as an install guide.
- The fixture-tree skip passes over a folder whose name starts with a spec number, so a phase named for its fixtures is still checked.
- The five keys come from `template-rules.json`, which lists them as the changelog type's required frontmatter fields.

### Limits

- Any other document in a changelog folder, such as its README, keeps the structural rules alone.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-doc/shared/scripts/validate_document.py` | Code | Types the document and runs the entry check |
| `.skilled/skills/sk-doc/shared/assets/template-rules.json` | Config | Lists the five required fields for the changelog type |
| `.skilled/skills/sk-doc/sk-create-changelog/SKILL.md` | Document | Defines the Frontmatter Contract the check enforces |
| `.skilled/skills/sk-doc/scripts/tests/test_changelog_validator.py` | Test | Entry detection, each blocked case, the README exemption and the install-guide and fixture-folder names |
| `.skilled/skills/sk-doc/sk-create-changelog/manual-testing-playbook/search-metadata/write-global-entry-metadata.md` | Playbook | Checks a written entry against the contract and the validator |

### Related

- [Packet-Authored, Registry-Projected Routing](#packet-authored-registry-projected-routing) - how the hub routes a request to the changelog mode

---

## Citation Drift Scan

Use this to repair dead citations before a reader follows them. It reports the file-and-line citations in the tracked skill docs whose target is gone or whose cited line sits past the end of the file.

### How it works

- `cite-drift-scan.mjs` counts every `<path>.<ext>:<line>` citation in the prose of the tracked skill docs at `HEAD`.
- It takes citations from prose only, because a line inside a fenced code block is an example rather than a claim.

It resolves each citation in order against these bases:

1. The citing doc's own folder.
2. The repository root.
3. The citing doc's skill root.
4. The redirect table of renamed directories.
5. A unique basename among the tracked files.

- A citation found through the redirect table counts as `moved_in_range` or `moved_past_end`. One found only by basename counts as `basename_only` rather than in range.
- A target that is missing on disk, or cited past its last line, is dead and prints as `cite dead: <doc>:<line> -> <target>:<line>`.
- Every run prints one `skill <skill>: citations=<n> in_range=<n> past_end=<n> moved_in_range=<n> moved_past_end=<n> basename_only=<n> ambiguous=<n> unresolved=<n> dead=<n>` line per skill folder, then the totals line.
- A run makes zero model calls, writes no file and changes no citation, no validator and no cited file.

### Limits

- A citation to a `.env` file, or to a file that exists on disk but is not tracked, is refused and never opened.
- A citation that matches no tracked path and no file on disk is unresolved.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-doc/shared/scripts/cite-drift-scan.mjs` | Code | Counts and resolves the citations and keeps the CLI entry point the switches reach |
| `.skilled/skills/sk-doc/scripts/tests/test-cite-drift-scan.mjs` | Test | The extraction and resolution cases on a fixture repository |
| `.skilled/skills/sk-doc/manual-testing-playbook/document-validation/citation-drift-scan.md` | Playbook | Runs the zero-call census against the real tree |

### Related

- [Changelog Entry Frontmatter Check](#changelog-entry-frontmatter-check) - blocks a changelog entry that lacks the search metadata a spec document carries

---

## Citation Drift Census Across Doc Families

Use this to census citation drift across doc families, the spec docs as well as the skill docs.

### How it works

- The census is the same `cite-drift-scan.mjs` run as [Citation Drift Scan](#citation-drift-scan), with a choice of corpus and two classes that separate a citation whose target moved from one that is truly gone.

#### Corpus and families

- `cite-drift-scan.mjs --corpus skills|specs|all` picks the tracked docs the census reads. `skills` is the default.
- `skills` groups by skill root.
- `specs` reads the tracked spec docs, skips any path that runs through a `z_archive` folder and groups by track.
- `all` reads both.
- Every run prints one count line per group, one `family <family>:` line per family it read and a totals line that ends `corpus=<corpus> commit=<sha12>`.
- The default run makes zero model calls, reads no credential and writes no file.

#### Moved and basename-only classes

- A citation whose path no longer exists is tried again through the redirect table `cite-drift-redirects.json`.
- When a rule rewrites the path to a tracked file, the citation counts as `moved_in_range` if the cited line exists there and `moved_past_end` if the file is now shorter than the cited line.
- A citation that matches only a unique tracked file name, with no rule behind it, counts as `basename_only` and is never counted in range, because a shared file name is a guess rather than a proof.

#### The redirect table

- `cite-drift-redirects.json` holds directory-prefix rules derived from the repository's git rename records by `deriveRedirects` in the same script.
- A rule is kept only when at least 50 rename records stand behind it and at least 95% of them agree on the destination.
- The table records the command, the commit and both thresholds it was derived with.
- The longest matching prefix wins.

#### The moved listing

- `--moved` adds one `cite moved: <family> <doc>:<line> -> <target>:<line> now <new path> (<class>)` line per moved citation, so an author can repair the citation in place.
- Without `--moved` the output is unchanged.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-doc/shared/scripts/cite-drift-scan.mjs` | Code | Picks the corpus, resolves each citation through the redirect table and prints the family counts and the `cite moved:` lines |
| `.skilled/skills/sk-doc/shared/scripts/cite-drift-redirects.json` | Config | The directory-prefix redirect rules with the command, commit and thresholds they were derived with |
| `.skilled/skills/sk-doc/scripts/tests/test-cite-drift-scan.mjs` | Test | Forty-five tests on a fixture repository, including the redirect-rule move and the corpus filter |
| `.skilled/skills/sk-doc/manual-testing-playbook/document-validation/citation-drift-census-across-doc-families.md` | Playbook | Runs the skills census with and without `--moved` and confirms the working tree is unchanged |

### Related

- [Citation Drift Scan](#citation-drift-scan) - the dead-citation scan, label sample and backend arm this census extends
- [Shared Frontmatter Value Warning](#shared-frontmatter-value-warning) - the next document-validation entry

---

## Shared Frontmatter Value Warning

Use this to check a document's frontmatter values against the one shared list. Skill docs and spec docs are judged by the same list, because system-spec-kit owns it.

### How it works

- `validate_document.py` reads `frontmatter-values.json` from sk-create-frontmatter's `assets/` folder, the same file spec-kit's validator reads, so the value list keeps one owner.
- The check runs for every document type and adds a warning, never an error, so it cannot change whether a document passes.
- The check reads the document's leading frontmatter block and looks at two keys.
- `contextType` is compared with the document `contextType` list and `importance_tier` with the `importance_tier` list. In both, an alias counts as legal.
- A present value outside the list adds one `frontmatter_value_outside_list` warning whose message names the field and the value, with a fix hint that names the canonical values.
- A missing or empty value is left to the presence checks, so this check reports only a value that is there and wrong.

### Limits

- A document with no frontmatter block gets no warning from this check.
- A checkout that does not carry system-spec-kit's list stays silent too, because the check reads the list rather than keeping a copy of it.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-doc/shared/scripts/validate_document.py` | Code | Loads the shared list and adds the `frontmatter_value_outside_list` warning for every document type |
| `.skilled/skills/sk-doc/sk-create-frontmatter/assets/frontmatter-values.json` | Config | The canonical values and aliases the check reads |
| `.skilled/skills/sk-doc/scripts/tests/test_frontmatter_values.py` | Test | Seven cases. Canonical values and aliases pass. A value outside the list warns and never blocks. A missing block or a missing list stays silent |
| `.skilled/skills/sk-doc/manual-testing-playbook/document-validation/shared-frontmatter-value-warning.md` | Playbook | Validates a reference copy with a value outside the list against the unedited copy |

### Related

- [Citation Drift Census Across Doc Families](#citation-drift-census-across-doc-families) - the previous document-validation entry
- [Changelog Entry Frontmatter Check](#changelog-entry-frontmatter-check) - the other frontmatter check in the same validator

---

## Render Checks

Use this to catch a document that validates but reads wrong once rendered. It flags anything from a joined bold label to a citation of a section that no longer exists.

### How it works

#### The checks

- `validate_document.py` reports each finding as a `render_*` warning, so the document stays valid on its own.
- `package_skill.py --strict` turns the same findings into a packaging failure for the docs it scans, which is what holds a skill to them.
- Sixteen checks read the rendered shape of a doc: `render_bold_label_join`, `render_setext_underline`, `render_bare_url`, `render_overview_heading`, `render_overview_orientation`, `render_overview_subsections`, `render_repeated_sentence`, `render_repeated_label`, `render_h2_numbering`, `render_h2_sequence`, `render_section_order`, `render_section_reference`, `render_intro_restates_purpose`, `render_intro_missing`, `render_intro_pointer` and `render_intro_sentence_restates`.
- Fenced blocks and frontmatter are skipped.

#### Type gating and scan scope

- The shape checks run for the document types whose rule in `template-rules.json` sets `renderChecks`: readme, skill, reference, asset and skill_router.
- `render_section_reference` runs for every type, because a cited section number that does not exist misleads the reader of a playbook or a catalog too.
- It resolves a citation whose file is written plainly, as a code span or as a link.
- The packager scans `references/`, `assets/`, `SKILL.md`, `ROUTER.md`, `README.md`, `shared/references` and `runtime/references`.
- A doc in the render ledger's `exempt` map is skipped there and reported by the validator as a warning labelled with its consumer.

### Limits

- A type that records past state sets `sectionReferenceChecks` to false, which changelog and spec do, so their citations stay as written.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-doc/shared/scripts/validate_document.py` | Code | The sixteen checks and `validate_render_checks`, which gates them by type |
| `.skilled/skills/sk-doc/shared/assets/template-rules.json` | Config | `renderChecks` and `sectionReferenceChecks` per document type |
| `.skilled/skills/sk-doc/sk-create-skill/scripts/package_skill.py` | Code | `RENDER_CHECK_TYPES` and `RENDER_SCAN_SCOPES`. `--strict` fails on a render finding |
| `.skilled/skills/sk-doc/scripts/tests/test_render_checks.py` | Test | One positive and one negative fixture per check, plus the type gating of the citation check |
| `.skilled/skills/sk-doc/scripts/tests/test_readme_verdict_parity.py` | Test | Holds every README's verdict to the recorded baseline |

### Related

- [Shared Frontmatter Value Warning](#shared-frontmatter-value-warning) - the previous document-validation entry
- [Render Ledger And Rewrite Guard](#render-ledger-and-rewrite-guard) - what to do with a finding a doc cannot fix

---

## Render Ledger And Rewrite Guard

Use this to record the render findings a doc may keep and the docs that code depends on. It also proves before commit that a form-only rewrite kept every claim.

**Example:** `render_exempt.py --check`

### How it works

#### The ledger

- The ledger is `sk-create-skill/scripts/render-known-debt.json`. `render_exempt.py` is its only reader.
- The ledger holds three records.
- `debt` lists the render findings a skill may keep, as a count and the finding types. A ratchet test lets it shrink and never grow.
- `exempt` names docs whose exact text code reads or generates, each with that consumer file. An entry counts only while the consumer exists and names the doc.
- `pinned` names docs whose strings a code check pins. Their render checks still run. The guard refuses any edit to them.
- `render_exempt.py --check` prints each record's count and every entry that does not hold. `--scan-pinned` lists literal reads that may need a pinned entry.

#### The rewrite guard

- The guard, `doc-rewrite-guard.py`, compares the changed docs with a base ref and refuses a rewrite that changed what a doc says.
- `doc-rewrite-guard.py --base <ref> [paths]` reports `HARD` findings, which set exit code 1.
- A `HARD` finding is changed frontmatter beyond `version`, an edited or missing fenced block, a dropped citation, a cited anchor or section that was removed or retitled, or any change to an exempt or pinned doc.
- A cited path resolves from the citing doc's folder or the repository root. A bare name resolves only to a sibling or the one same-named doc in its skill.
- A citation renumbered together with its section is not reported.

### Limits

- Lost lines and a changed intro are `ADVISORY` and never change the exit code.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-doc/shared/scripts/render_exempt.py` | Code | Loads and checks the `exempt` and `pinned` records |
| `.skilled/skills/sk-doc/sk-create-skill/scripts/render-known-debt.json` | Config | The `debt`, `exempt` and `pinned` records |
| `.skilled/skills/sk-doc/shared/scripts/doc-rewrite-guard.py` | Code | The `HARD` and `ADVISORY` checks against `--base` |
| `.skilled/skills/sk-doc/scripts/tests/test_render_exempt.py` | Test | Entry rules for `exempt` and `pinned` |
| `.skilled/skills/sk-doc/sk-create-skill/scripts/tests/render-known-debt-ratchet.test.cjs` | Test | `debt` can only shrink |
| `.skilled/skills/sk-doc/scripts/tests/test_doc_rewrite_guard.py` | Test | Each `HARD` class, citation resolution and the renumbered-section case |

### Related

- [Render Checks](#render-checks) - the checks whose findings the ledger records

---


---

## Catalog tool entry point

One entry point `catalog.py` in `sk-create-skill/scripts/` owns every computed part of a feature catalog. A writer writes only what a feature does. The tool writes and checks the rest.

### How it works

#### The commands

- `check [<skill>...|--staged|--all] [--json]` validates packages and the computed parts. It exits 1 with one line per fault that names file, line and the repair command. It prints at most one line when all is well.
- `sync <skill> [--write]` writes every part that can be computed: the category table and counts, the feature rows from the H2 headings, the feature list on top of a detail file, and links after a renamed heading or file. Without `--write` it only reports and exits 1 when a part is not current. Running it twice changes nothing.
- `add <skill> --category <name> --feature <name> [--file <subject>] [--source <path>...]` writes a skeleton in the right place, types Source rows from the paths, then runs sync.
- `drift <skill>|--all [--strict]` reports features whose Source files changed after their section, and commands, scripts and modes that no feature names.
- `facts <skill> --against <rev> [--accepted <file>]` lists the commands, paths, options, numbers and rule sentences that stood in the old text and stand nowhere now. Exit 1 until each loss is listed with a reason in the file given by `--accepted`.
- `convert <skill>` runs the existing converters.

#### The commit gate

- The pre-commit gate `catalog` runs `check --staged` for packages with a staged file. It stays under 5 seconds and carries a repair line.
- The bypass variable is `SPECKIT_SKIP_CATALOG_CHECK`.
- The CI job runs `check --all` and a check that the gate and the CI call the same command.

#### Older names

- `validate_catalog_package.py`, `consolidate_catalog.py` and `catalog_layout.py` stay and work as older names of the same work. Sibling repositories that call them keep working.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-doc/sk-create-skill/scripts/catalog.py` | Code | One entry point: check, sync, add, drift, facts, convert |
| `.skilled/skills/sk-doc/sk-create-skill/scripts/validate_catalog_package.py` | Code | Older name: the package validator |
| `.skilled/skills/sk-doc/sk-create-skill/scripts/consolidate_catalog.py` | Code | Older name: first converter |
| `.skilled/skills/sk-doc/sk-create-skill/scripts/catalog_layout.py` | Code | Older name: second converter |
| `.skilled/scripts/git-hooks/pre-commit` | Code | The commit gate that runs `check --staged` |
| `.skilled/skills/sk-doc/sk-create-skill/scripts/tests/test_catalog_tool.py` | Test | Each command on a planted fault |

---

## Playbook tool entry point

One entry point `playbook.cjs` in `sk-create-manual-testing-playbook/scripts/` owns every computed part of a manual testing playbook. A writer writes only how a scenario is run. The tool makes the file, keeps the links, counts and table, and judges the result.

### How it works

#### The commands

- `check [<skill>...|--all|--staged] [--new] [--json]` reports every fault, one line each.
- `sync <skill> [--write] [--index]` repairs the computed parts. With `--index` it writes the generated index block in the root playbook between the markers `<!-- playbook-index:start, written by playbook.cjs sync -->` and `<!-- playbook-index:end -->`. The block holds the table with category, ID, name as link, what it checks and style, all counts and the next free ID. Without `--write` it only reports.
- `add <skill> --category <name> --name <name> [--style single|conversation] [--feature <catalog link>]` writes a scenario skeleton with the next free ID.
- `drift <skill>|--all [--strict]` reports features without a scenario, scenarios whose feature is gone, and scenarios whose sources changed after their last recorded run.
- `facts <skill> --against <rev> [--accepted <file>]` proves no fact left the package in a rewrite.
- `run`, `record` and `benchmark` pass options to the scenario runner, the run recorder and the benchmark skeleton writer.

#### The generated table

- The root playbook carries one generated index table between the two markers. No per-scenario block stands on the root page any more.
- The `description` of a scenario is one plain sentence below 150 characters, because it becomes the table cell.
- `sync --index --write` keeps the table, the counts and the links in step with the scenario files.

#### The commit gate

- The pre-commit gate `playbook` runs `check --staged` for packages with a staged file. It stays under 5 seconds.
- The bypass variable is `SPECKIT_SKIP_PLAYBOOK_CHECK`.
- The CI job runs `check --all` and a check that the gate and the CI call the same command.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/playbook.cjs` | Code | One entry point: check, sync, add, drift, facts, run, record, benchmark |
| `.skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/validate-playbook-package.cjs` | Code | Older name: the package validator |
| `.skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/run-conversation-scenario.cjs` | Code | The scenario runner that `run` calls |
| `.skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/record-playbook-run.cjs` | Code | The run recorder that `record` calls |
| `.skilled/scripts/git-hooks/pre-commit` | Code | The commit gate that runs `check --staged` |
| `.skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/tests/playbook.test.cjs` | Test | Each command on a planted fault |

## Leaf Route Replay

Use this to verify a parent hub's stage-two keyword routing before you change it. It replays the keyword blocks against the committed gold and compares them with what a prose reader loaded.

### How it works

#### The keyword arm

- Every parent hub ships a `ROUTER.md` whose `INTENT_SIGNALS` and `RESOURCE_MAP` blocks map a request's intent to the leaf resources the hub loads.
- `leaf-route-replay.cjs` in `sk-create-skill` runs those blocks over the gold the hubs commit and reports what the keyword arm selects.
- The script reads each parent hub's `ROUTER.md`, its `INTENT_SIGNALS` block, or `INTENT_MODEL` when no `INTENT_SIGNALS` is declared, with `RESOURCE_MAP`.
- It scores every prompt in the 66-row committed gold, one row per committed scenario that carries a prompt and leaf pairs, through the keyword arm.
- An intent scores its weight once per keyword that hits the lowercased prompt, where `review`, `lcp`, `inp` and `cls` match on word boundaries and every other keyword matches as a substring.
- A `(phrase, weight)` tuple keyword scores its own weight instead of the intent's weight.
- Keyword matching folds each run of hyphens to one space on both the prompt and the keyword.
- The kept intents are those within one point of the top score.
- Their `RESOURCE_MAP` paths convert to `(workflowMode, leafResourceId)` pairs that score against the gold pairs on precision, recall, F1 and exact match.
- A prompt no keyword hits counts `unknown` and scores zero.
- A path no declared mode or alias resolves counts `unresolvable` and is never dropped.
- Each hub prints `hub=<id> gold=<g> unscored=<u> unknown=<n> unresolvable=<r> tied=<t> precision=<p> recall=<p> f1=<f> exact=<e>` and one `total gold=<n> scored=<n> tied=<n> mean_f1=<f> exact=<n>` line follows.
- One hub prints a marker instead of a score: `hub=sk-code gold=9 unscored=9 surface slice not replayed` reports sk-code's nine gold rows as unscored, because its stage-two slice is a surface and language overlay this replay does not port.

#### The read recount

- `--transcripts <dir>` recounts the reads behind the block.
- The script walks the directory and counts one read per transcript line naming a Read on a `ROUTER.md`, takes the bytes from the paired `tool_result` and buckets each read by hub and ISO week.
- It prints `router reads: files=<F> reads=<R> bytes=<B>`, then one `router read hub=<id> week=<YYYY-Www> reads=<r> bytes=<b>` line per bucket and `week=unknown` for a line with no timestamp.
- Without the flag the run prints `router reads: not measured`.

#### The prose arm and the verdict

- `--prose <file>` adds the comparison arm: one line per scenario holding the id and the `workflowMode:leafResourceId` pairs the main AI loaded after reading a `ROUTER.md`.
- A line that does not fit that grammar is skipped and never guessed.
- The replay rule fixes coverage first at `10*P >= 9*N`, where `N` counts the rows the keyword arm scored and `P` the rows the prose file covers.
- Below coverage it prints `replay verdict: stop (prose arm covers <P> of <N> rows)`.
- The run prints `replay verdict: keep`, `drop` or `stop (prose arm covers <P> of <N> rows)`. Every verdict line ends with `N=<N> P=<P> keyword_f1=<x|n/a> prose_f1=<y|n/a>`.
- Past coverage the verdict is `drop` when the keyword arm's mean F1 on the covered rows falls below the prose arm's mean F1 on the same rows. It is `keep` otherwise.
- With no `--prose` file the covered set is empty, so the verdict stops on coverage.

#### The report

- `--report <dir>` writes `report.json` holding the per-hub rows, the totals, the router-read count and the replay verdict. Nothing else is written and no router, map, manifest or playbook is touched.

### Limits

- The replay never changes a router, a map, a manifest or a playbook. It makes zero model calls.
- Counts and bytes leave the recount and transcript text never does.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-doc/sk-create-skill/scripts/leaf-route-replay.cjs` | Code | Keyword replay, read recount and replay verdict |
| `.skilled/skills/sk-doc/sk-create-skill/scripts/validate-compiled-routing-scenarios.cjs` | Code | Playbook scenario parser the replay imports for its gold rows |
| `.skilled/skills/sk-doc/sk-create-skill/scripts/lib/root-router-contract.cjs` | Code | The two-state `ROUTER.md` contract validator. It checks the target class, the `active` and `stage1-only` states and the RRC-001..RRC-009 findings. It also exports the `extractDictBody` dict-body extraction this replay reads |
| `.skilled/skills/sk-doc/sk-create-skill/scripts/lib/leaf-resource-contract.cjs` | Code | `dualReadLegacyResource` and `compositeKey`, the leaf-pair conversion boundary |
| `.skilled/skills/sk-doc/sk-create-skill/scripts/tests/leaf-route-replay.test.cjs` | Test | Router parsing, the keyword arm, row scoring, the recount, the replay verdict and the baseline and verdict math |
| `.skilled/skills/sk-doc/sk-create-skill/manual-testing-playbook/parent-hub/replay-stage-two-leaf-routes.md` | Playbook | Runs the zero-call replay and confirms the markers, the not-measured line and the replay stop line |

### Related

- [Packet-Authored, Registry-Projected Routing](#packet-authored-registry-projected-routing) - the registry-projected routing contract whose stage-two keyword block this replay scores

---

## Packet-Authored, Registry-Projected Routing

Use this to understand how `sk-doc` picks a packet for a request. Routing is registry-driven at runtime and packet-authored at source.

### How it works

#### The discriminator

- `workflowMode` is the public packet key: `sk-create-skill`, `sk-create-skill-parent`, `sk-create-readme`, `sk-create-agent`, `sk-create-command`, `sk-create-skill-catalog`, `sk-create-manual-testing-playbook`, `sk-create-manual-testing-playbook-benchmark`, `sk-create-changelog`, `sk-create-frontmatter`, `sk-create-repo-rule`, `sk-create-with-human-voice`, `sk-create-goal` and `sk-create-quality-control`.
- `sk-create-skill-parent` and `sk-create-skill-catalog` are modes layered over the same `sk-create-skill` packet rather than distinct ones, and `sk-create-manual-testing-playbook-benchmark` is layered over `sk-create-manual-testing-playbook` the same way.
- Every packet is `packetKind: "workflow"`, so there is no surface axis at this hub.
- The `sk-create-quality-control` validate/score/optimize pipeline is universal doctrine shared from `shared/`, not orthogonal stack-evidence.
- `backendKind` is `template-scaffold` for every `create-*` generator and `create-quality-control` for the quality-control mode itself.

#### Packet-authored vocabulary

- Each of the hub's eleven nested packets owns a single `Keyword triggers:` line as the source of truth for its routing vocabulary.
- Modes and packets are separately addressable: the `sk-create-skill` packet backs three modes (`sk-create-skill`, `sk-create-skill-parent` and `sk-create-skill-catalog`) and the `sk-create-manual-testing-playbook` packet backs two (`sk-create-manual-testing-playbook` and `sk-create-manual-testing-playbook-benchmark`), so the fourteen workflow modes span eleven packets rather than mapping one-to-one.
- Because each packet's `Keyword triggers:` line is authored at the packet, adding or changing routing vocabulary is a packet-local edit.
- `mode-registry.json` and `hub-router.json` are then kept synchronized as read-only runtime projections rather than a second, independently-maintained source of routing truth.
- The hub reads the projections without re-deriving the mapping during a request.
- The skill advisor routes any documentation- or component-authoring query to the single identity `sk-doc`. The hub then picks the packet.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-doc/SKILL.md` | Document | States the packet-authored/registry-projected contract and the discriminator. |
| `.skilled/skills/sk-doc/mode-registry.json` | Config | Synchronized runtime projection of all eleven packets. |
| `.skilled/skills/sk-doc/hub-router.json` | Config | Router signal data consumed alongside the registry. |
| `.skilled/commands/doctor/scripts/parent-skill-check.cjs` | Test | Structural hub conformance, including the tool-surface-union invariant and registry/packet-vocabulary synchronization checks. |

### Related

- [Compiled Routing And Legacy Fallback](#compiled-routing-and-legacy-fallback) - the opt-in compiled-routing layer that resolves ahead of this registry-driven routing when enabled

---

## Compiled Routing And Legacy Fallback

Use this to know which routing decision `sk-doc` serves. A default-on, flag-gated, additive directive in `sk-doc`'s `ROUTER.md` asks the compiled per-hub router contract to resolve the mode before the registry-driven routing in [Packet-Authored, Registry-Projected Routing](#packet-authored-registry-projected-routing).

**Example:** `node .skilled/bin/compiled-route-status.cjs --hub sk-doc`

### How it works

#### Resolution order

- By default (and always when `SPECKIT_COMPILED_ROUTING=1`), the directive shells out to `node .skilled/bin/compiled-route.cjs --hub sk-doc --prompt-file <task-file>` before running the registry-driven routing above. Write the task there with your file tool, never a heredoc.
- The front door is a thin, promoted delegate. It resolves `.skilled/bin/lib/compiled-routing/014-runtime-engine/lib/resolve.cjs` and calls `resolveRoute(hubId, taskText)`.
- `resolveRoute` authorizes a compiled decision only when BOTH the tri-state runtime flag permits it AND `sk-doc`'s promoted activation manifest (`.skilled/bin/lib/compiled-routing/013-live-activation/activation/sk-doc/manifest.json`) reports `servingAuthority: "compiled"`.
- Any other combination, or any error while resolving, prints the legacy sentinel `{"servingAuthority":"legacy"}` and `sk-doc` routes unchanged.
- As of this writing, `sk-doc`'s promoted manifest already reports `servingAuthority: "compiled"` and `shadowOnly: false`. `sk-doc` is a member of the per-hub default-on cohort, so with the flag unset compiled routing serves by default. `SPECKIT_COMPILED_ROUTING=0` is the only way to withhold it.
- Compiled routing was verified byte-identical to legacy on every scenario (Lane C parity, `compiledRouting.subVerdict: 'compiled-serving'`, measured before that harness was retired), so this is a transparent implementation swap, not a behavior change.

#### Tri-state flag

- `SPECKIT_COMPILED_ROUTING` is tri-state, parsed identically by the resolver and by the advisor-side consumption path.
- Both sides read one per-hub default-on cohort. `sk-doc`, like all seven eligible hubs, is now a member of the resolver's cohort, so `sk-doc`'s hub-routing directive resolves to compiled serving when the flag is unset.
- The advisor-side `compiledRoute` enrichment cohort, read in `system-skilled-advisor/runtime/lib/compiled-routing-flag.ts`, comes from the same hub registry as the resolver's, `.skilled/bin/lib/compiled-routing/hub-registry.json`.
- `1` force-enables compiled resolution wherever the manifest also authorizes it.
- `0`, `false`, or `off` is an explicit fleet-wide kill-switch that forces legacy registry-driven routing regardless of manifest state.
- Any other value fails closed to legacy.
- `SPECKIT_COMPILED_ROUTING_DEBUG` gates optional stderr-only breadcrumbs for a fallback decision and never changes the served outcome.

#### Outcome handling

- A served compiled decision returns one of four actions: `route` (use the returned `targets`), `clarify` or `defer` (disambiguate before proceeding), or `reject` (refuse). The `sk-doc` directive follows it directly.
- A `route` decision may also carry `resources`, the files the `ROUTER.md` map picks for the prompt. Read those and skip `ROUTER.md`. Without the key, read `ROUTER.md`.
- The same decision, when returned inside `advisor_recommend`, is additionally attached to that recommendation's `compiledRoute` field and threaded into brief rendering as `metadata.compiledRouteSummary`.
- See [advisor_recommend Command](../../../system-skilled-advisor/references/feature-catalog/features--advisor-recommend.md#advisor_recommend-command) for the shared advisor-side consumption path.

#### Serving status and drift

- The status probe reports `sk-doc`'s current serving posture as one stable JSON record with a `causeCode`.
- `compiled-serving` when the flag permits, the manifest authorizes and the engine actually routes.
- `flag-off` or `legacy-authority` when the manifest is ready but the flag or manifest authority withholds it, which is expected drift, not breakage.
- `missing-manifest` when no promoted manifest exists.
- `engine-throw` when the flag and manifest both authorize compiled serving but the engine itself fails, which is a genuine break, distinct from expected drift.
- See [Feature flag governance](../../../system-spec-kit/references/feature-catalog/features--doctor-flags-and-governance.md#feature-flag-governance) for the `SPECKIT_COMPILED_ROUTING` flag-governance entry.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-doc/ROUTER.md` | Document | Carries the default-on compiled-routing directive `sk-doc` follows. `SKILL.md` points at it. |
| `.skilled/bin/compiled-route.cjs` | Code | Promoted CLI front door the directive shells out to. |
| `.skilled/bin/lib/compiled-routing/014-runtime-engine/lib/resolve.cjs` | Code | Tri-state flag parsing and the manifest serving-authority gate. |
| `.skilled/bin/lib/compiled-routing/013-live-activation/activation/sk-doc/manifest.json` | Config | `sk-doc`'s promoted activation manifest (serving authority, shadow status, selected policy). |
| `.skilled/bin/compiled-route-status.cjs` | Code | Per-hub serving-status probe with a drift-vs-break `causeCode`. |
| `.skilled/bin/compiled-routing-foundation.vitest.ts` | Test | Resolver, tri-state flag and promoted-closure parity coverage. |
| `.skilled/skills/system-skilled-advisor/runtime/tests/compiled-routing-consumption.vitest.ts` | Test | Advisor-side attach/consume/invalidate coverage shared by every eligible hub. |

### Related

- [Packet-Authored, Registry-Projected Routing](#packet-authored-registry-projected-routing) - the registry-driven routing this directive resolves ahead of
- [Feature flag governance](../../../system-spec-kit/references/feature-catalog/features--doctor-flags-and-governance.md#feature-flag-governance) - `SPECKIT_COMPILED_ROUTING` flag governance (phased defaults, eligibility, serving status, drift, kill-switch)
- [advisor_recommend Command](../../../system-skilled-advisor/references/feature-catalog/features--advisor-recommend.md#advisor_recommend-command) - how `advisor_recommend` attaches or omits `compiledRoute`
