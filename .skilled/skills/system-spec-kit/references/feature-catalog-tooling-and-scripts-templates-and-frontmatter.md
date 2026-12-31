---
title: "Spec Kit: TOOLING AND SCRIPTS"
description: "Feature catalog for the TOOLING AND SCRIPTS category of the system-spec-kit skill."
version: 2.7.0.2
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "example drift guard"
  - "check-example-drift"
  - "example anchor drift"
  - "example description check"
  - "shared frontmatter value list"
  - "frontmatter-values.json"
  - "FRONTMATTER_VALUES rule"
  - "contextType value list"
  - "importance_tier value list"
  - "spec authoring card"
  - "authoring card"
  - "write a spec packet"
  - "fill a spec scaffold"
  - "template compliance contract enforcement"
  - "template-compliance-contract.md"
  - "structural validation on first write"
  - "agent spec authoring contract"
  - "anchor-to-H2 mapping"
  - "template composition system"
  - "create.sh"
  - "scaffold spec packet"
  - "level-contract-resolver"
  - "inline gate renderer"
  - "Template phrase lint commit gate"
  - "SPECKIT_SKIP_PHRASE_LINT"
  - "template-phrase-lint.mjs"
  - "template default trigger phrase"
  - "template section fill guidance"
  - "section fill instruction"
  - "good and weak example"
  - "template fill line"
  - "versioned placeholder gate"
  - "placeholder token warning"
  - "Draft placeholder rule"
  - "v2.3 template stamp"
---

# Spec Kit: TOOLING AND SCRIPTS

## Example drift guard

Compares every hand-written example with its template and fails when an anchor or a description drifts.

The example drift guard is a read-only script that compares the hand-written example packets with the templates they came from. A model copies an example, so a drifted example teaches the model a structure the validator no longer expects.

The guard reports one `FAIL` line per problem and exits 1 on any drift. It exits 0 and prints `EXAMPLE_DRIFT_OK` when every example agrees with its template. It exits 2 before any check when `rg` is not on PATH, because the anchor checks read the compare report through `rg` and a failed search would otherwise read as a pass.

### How It Works

#### Anchor Comparison

The guard calls `runtime/cli/utils/template-structure.js compare <level> <doc> <example> anchors`. It fails on every `missing_anchor`, `out_of_order_anchor` and `extra_anchor` line, so an example must keep the template's required anchors in the template's order and add none the template does not allow. The compare step reads the level contract, so the guard inherits the required and optional anchor lists instead of hard-coding a copy.

#### Level Coverage

The guard checks Levels 1, 2 and 3 and fails when any of them has no example document, because a model reads the example at its own level.

#### Description Check

The guard reads the first `description:` line of each example. It fails when the line holds the end of an HTML comment, starts lowercase, or lacks a closing period. Those three defects are what a leaked comment ending looks like in a description, and the check keeps them out of the examples.

#### Invocation

The script takes one optional directory. With no argument it reads `templates/examples`. With an argument it reads that directory, which lets a test run it against a scratch copy. A vitest wrapper runs it in the suite.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `.skilled/skills/system-spec-kit/runtime/cli/spec/check-example-drift.sh` | Script | Compares every example with its template and checks the description |
| `.skilled/skills/system-spec-kit/runtime/cli/utils/template-structure.js` | Shared | Compares anchors for one level and document |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `.skilled/skills/system-spec-kit/runtime/cli/tests/example-drift.vitest.ts` | Vitest | Runs the guard in the suite |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/template-authoring/example-drift-guard-catches-leak.md` | Manual playbook | Scenario 479, the clean run and the injected leak |

### Related

- [Template section fill guidance](#template-section-fill-guidance) - the guidance that decides the section shape an example must keep
- [Template compliance contract enforcement](#template-compliance-contract-enforcement) - the anchor contract the compare step reads

## Shared frontmatter value list

**Shared frontmatter value list (frontmatter-values.json)**

One JSON list holds the legal contextType and importance_tier values, the save CLI reads its sets from it, and the FRONTMATTER_VALUES rule warns when a packet doc carries a value outside it.

One JSON list holds the legal contextType and importance_tier values, the save CLI reads its sets from it, and the FRONTMATTER_VALUES rule warns when a packet doc carries a value outside it.

sk-create-frontmatter's `assets/frontmatter-values.json` is the single place a legal document value or tier is written down. The save path, the frontmatter migration and the validator all read the same file, so a value the writer accepts is a value the validator accepts. The validator side only warns: a value outside the list never fails a run.

### How It Works

#### The Value List

The file holds two lists. The document `contextType` list has four canonical values, `implementation`, `research`, `planning` and `general`, plus aliases that map onto them: `decision`, `spec`, `specification`, `plan` and `tasks` map to `planning`, `discovery`, `reference` and `documentation` map to `general`, and `review` maps to `research`. The `importance_tier` list has `constitutional`, `critical`, `important`, `normal`, `temporary` and `deprecated`, plus the aliases `high` for `important` and `supporting`, `useful`, `medium` and `standard` for `normal`. The session `contextType` list is not in the file: it classifies saves, so `shared/context-types.ts` keeps its eleven values, `implementation`, `research`, `debugging`, `review`, `planning`, `decision`, `architecture`, `configuration`, `documentation`, `general` and `discovery`.

#### Who Reads It

`shared/context-types.ts` reads the file at run time, from source and from its built `dist/` copy alike, and exports `CANONICAL_CONTEXT_TYPES`, `DOCUMENT_CONTEXT_TYPE_ALIASES`, `SESSION_CONTEXT_TYPES`, `IMPORTANCE_TIERS` and `IMPORTANCE_TIER_ALIASES`. The save CLI's input normalizer and session extractor import those sets, and so does the frontmatter migration, so none of them keeps a private copy of the values.

#### The FRONTMATTER_VALUES Rule

`FRONTMATTER_VALUES` is registered at warn severity in the validator registry. It checks the `contextType` and `importance_tier` of each top-level packet doc. An alias is legal. A value outside the list prints one warning that names the canonical values to use instead. The rule never fails a run, with `--strict` or without it. When the shared list cannot be read, the rule warns that it skipped the check rather than passing silently.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/sk-doc/sk-create-frontmatter/assets/frontmatter-values.json` | Shared | The document contextType and importance_tier lists with their aliases |
| `.skilled/skills/system-spec-kit/shared/context-types.ts` | Shared | Reads the list, holds the session list, and exports the canonical, alias, session and tier sets |
| `.skilled/skills/system-spec-kit/runtime/cli/utils/input-normalizer.ts` | Script | Save-path input normalization that imports the shared sets |
| `.skilled/skills/system-spec-kit/runtime/cli/extractors/session-extractor.ts` | Script | Session extraction that imports the shared sets |
| `.skilled/skills/system-spec-kit/runtime/cli/lib/frontmatter-migration.ts` | Script | Frontmatter migration that imports the shared sets |
| `.skilled/skills/system-spec-kit/runtime/cli/rules/check-frontmatter-values.sh` | Script | The `FRONTMATTER_VALUES` rule over each top-level packet doc |
| `.skilled/skills/system-spec-kit/runtime/cli/rules/check-frontmatter-values-helper.cjs` | Script | Compares one document's values with the list and prints one `WARN` line per value outside it |
| `.skilled/skills/system-spec-kit/runtime/cli/lib/validator-registry.json` | Shared | Registers `FRONTMATTER_VALUES` at warn severity |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-spec-kit/shared/tests/context-types.test.ts` | Unit | Script-style assertions over canonical and alias resolution, the eleven session values and the importance tiers |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/phase-status-from-payload.vitest.ts` | Vitest | Phase status for planning, debugging and decision sessions |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/tooling-and-scripts/shared-frontmatter-value-list.md` | Manual playbook | Runs the helper on a scratch copy with a value outside the list and with an alias |

### Related

- [Setup, native module health and prerequisite validation](feature-catalog-tooling-and-scripts-runtime-services.md#setup-native-module-health-and-prerequisite-validation) - the entry before this one in the category
- [sk-git numbered worktree convention](feature-catalog-tooling-and-scripts-code-guards.md#sk-git-numbered-worktree-convention) - the entry after this one in the category
- [Spec validation rule engine](feature-catalog-tooling-and-scripts-validation.md#spec-validation-rule-engine) - the orchestrator that runs the rule from the registry

## Spec authoring card

One short card that the five authoring intents load instead of the long template guide, held in sync with the router and the checklist.

The spec authoring card is the short authoring path for a model. It lives at `references/workflows/spec-authoring-card.md` and fits in one read. The `PLAN`, `IMPLEMENT`, `INTAKE`, `TEMPLATE_AUTHORING` and `WRITE` intents load the card. `WRITE` holds six plain write verbs at weight 1, so it never outscores a stronger intent. The long template guide stays reachable from the on demand list only.

The card covers the bounds of a packet write, the level choice, the scaffold command, the fill rules, the validation command and the close steps. Each step carries one action, one acceptance line and one command.

### How It Works

#### Router Change

`RESOURCE_MAP` in [`ROUTER.md`](../ROUTER.md) §3 MACHINE ROUTER lists the resources each intent loads. Four rows changed from the long guide to the card. The `ON_DEMAND` list keeps one guide entry, so a reader can still ask for the long path.

#### Sync Guard

`runtime/cli/spec/check-card-sync.sh` reads the card, the router, the generated leaf inventory files and the authoring checklist. It runs every check and prints one `PASS` or `FAIL` line for each. It fails when any of them disagrees. The checks cover the card length, the five intent rows, the guide level, the two inventory files, the checklist's route to an example folder that exists and the card's pointer to the checklist. It exits 2 without running a check when `rg` is not on `PATH`.

#### Inventory Regeneration

The card is a leaf resource, so the two generated inventory files list it. Both files are written by their generator scripts and are never edited by hand. The sync guard reads them, and the leaf inventory check reports a missing card entry.

#### Authoring Use

A model reads the card, scaffolds with `create.sh`, fills every section, removes every token, and runs `validate.sh --strict --quiet`, reading the full report only on `FAILED` and stopping after three rounds. Three smoke runs measure the path, and the manual playbook holds a full end to end scenario.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `.skilled/skills/system-spec-kit/references/workflows/spec-authoring-card.md` | Reference | The short authoring path |
| `.skilled/skills/system-spec-kit/SKILL.md` | Skill entry | Defines when the skill applies and points to the authoring card |
| `.skilled/skills/system-spec-kit/ROUTER.md` | Machine router | Intent map, resource map and loading levels |
| `.skilled/skills/system-spec-kit/runtime/cli/spec/check-card-sync.sh` | Script | Compares the four surfaces and fails when any check disagrees |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `.skilled/skills/system-spec-kit/runtime/cli/tests/card-sync.vitest.ts` | Vitest | Runs the sync guard in the suite |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/template-authoring/authoring-card-router-intents.md` | Manual playbook | Scenario 481, the five intent rows |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/template-authoring/authoring-card-sync-guard.md` | Manual playbook | Scenario 482, the guard on the tree and on a copy |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/template-authoring/level-1-packet-authored-from-card.md` | Manual playbook | Scenario 483, the end to end write |

### Related

- [Spec validation rule engine](feature-catalog-tooling-and-scripts-validation.md#spec-validation-rule-engine) - the strict run the card closes with
- [Versioned placeholder gate](#versioned-placeholder-gate) - the rule that decides when a token must be gone

## Template compliance contract enforcement

Three-layer defense ensuring agent-generated spec documents pass structural validation on first write: injected anchor-to-H2 contracts, post-write validation, and content minimum rules.

Template Compliance Contract Enforcement is a 3-layer defense-in-depth system that ensures all spec folder documents generated by AI agents pass structural validation on first write.

The problem: AI agents writing spec folder markdown files frequently produce documents that fail structural validation — wrong heading levels, missing anchors, skipped required sections. Fixing these after the fact wastes cycles and clutters commit history.

The solution uses three complementary layers:

1. **Layer 1 — Agent Knowledge (Prevention):** A compact structural contract is embedded directly in all four CLI spec-authoring runtime definitions. Before an agent writes any spec folder document, it already knows the exact heading structure, required anchors, and content minimums for each documentation level. The canonical source of truth is a shared reference file; each agent definition includes a 49-line compact version.

2. **Layer 2 — Post-Write Validation (Detection + Repair):** Immediately after writing any spec folder `.md` file, the agent runs `validate.sh --strict` against the spec folder. Exit codes are parsed (0 = pass, 1 = warnings, 2 = errors). On failure, validation flags the exact issues so the agent can apply targeted fixes and re-run validation before continuing.

3. **Layer 3 — Content Minimum Rules (Depth Safeguard):** Section-count and minimum-content rules enforce that documents are not only structurally valid, but also substantive enough to pass the level-specific quality bar. These checks backstop the agent contract and the validator so thin placeholder content cannot slip through.

Together, the three layers mean agents know structure before writing, validate after writing, and must satisfy content minimums before the workflow can be considered compliant.

### How It Works

The system comprises 4 components spanning references, agent definitions, and validation workflow:

#### Shared Contract Source of Truth

**1. Shared reference file (`references/validation/template-compliance-contract.md`):** Canonical source of truth for structural contracts at all documentation levels (L1, L2, L3). Generated from `template-structure.js loadTemplateContract()` output. Defines the exact heading hierarchy, required anchors, and enforcement rules that all agents must follow. Versioned at 1.0.0.

#### Agent Knowledge Embedding (Layer 1)

**2. Compact structural contract in 3 CLI distributed-governance spec-authoring flow definitions (retired):** The 49-line compact version was embedded in the per-CLI `@speckit` agent definitions, which were retired. The contract now ships through the shared reference file above, which carries the anchor-to-H2 mappings for each document type at each level.

#### Content Minimums (Layer 3)

**3. Content minimums table (SECTION_COUNTS thresholds per level):** The contract defines minimum section counts per document per level. These thresholds are enforced both by the embedded agent contracts (Layer 1 prevention) and by the validation engine (Layer 2/3 detection). Agents reference these minimums when generating content to ensure documents are substantive, not just structurally correct.

#### Quality Gates & Validation (Layer 2)

**4. Post-Write Validation Protocol:** After writing any spec folder `.md` file, the agent must run `validate.sh --strict` against the spec folder. Exit code semantics: 0 = pass, 1 = warnings (acceptable), 2 = errors (must fix). On exit 2, the validator reports the failing sections and rules so the agent can apply targeted fixes and re-run validation. The contract is post-write validation plus explicit violation reporting, not a validator-managed automatic retry engine.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `.skilled/skills/system-spec-kit/references/validation/template-compliance-contract.md` | Reference | Canonical structural contract for L1-L3 |
| `.skilled/skills/system-spec-kit/runtime/cli/utils/template-structure.js` | Engine | Contract extraction CLI |

### Related

- [JSON-primary deprecation posture](feature-catalog-tooling-and-scripts-session-input.md#json-primary-deprecation-posture)
- [Completion verification workflow](feature-catalog-tooling-and-scripts-validation.md#completion-verification-workflow)

## Template composition system

Level contract and inline rendering pipeline that generates packet documents from the current template source.

The Template Composition System is the current Spec Kit document-generation path. It resolves a public Level value, selects the required packet documents, renders inline Level gates, and writes the resulting `spec.md`, `plan.md`, `tasks.md`, `implementation-summary.md`, and any Level-specific verification or decision files directly into a target spec folder.

Its job is to keep scaffolding and validation on one contract. The same Level contract drives fresh packet creation, phase-parent creation, lazy support documents, and validator expectations, so generated packets and strict validation stay aligned.

### How It Works

The shipped behavior currently works as follows:

1. `create.sh` accepts Level 1, Level 2, Level 3, and phase-parent requests, then asks the Level contract resolver which documents belong in the target packet.
2. The resolver returns the required document list, lazy support-document list, section gates, and Level marker expected by downstream validation.
3. Whole-document template files carry inline `<!-- IF level:N -->` gates. `inline-gate-renderer.ts` strips blocks that do not apply to the requested Level before the document is written.
4. Level 1 packets receive the baseline four documents. Level 2 adds `acceptance-criteria.md`, and the verification checklist is a section of `tasks.md`. Level 3 adds the architecture sections, with `decision-record.md` on request. Phase-parent packets stay lean and write only the parent control documents. The review-record level (public label Review Record, resolver value `review`, template `review.spec.md.tmpl`) is a lean packet type that requires only `spec.md` plus `review/review-report.md` and waives the numbered-level plan, tasks and implementation-summary documents.
5. Lazy support documents such as `handover.md`, `debug-delegation.md`, and `research.md` are rendered from the same template source when their owning workflow or scaffold flag needs them.
6. Validators consume the same Level contract instead of carrying a separate file matrix. The missing-file and Level-match checks read the contract's required list, the template-source check reads the wider list of documents a template renders for an author, and the acceptance-closure check reads the closure document against its rollout cutoff; none of them carries a document set of its own.
7. The workflow-invariance test protects public surfaces from leaking private implementation taxonomy. Public docs and generated packets keep Level vocabulary, while private maintainer files remain isolated.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `.skilled/skills/system-spec-kit/runtime/lib/templates/level-contract-resolver.ts` | Resolver | Returns the document contract for each public Level |
| `.skilled/skills/system-spec-kit/runtime/cli/templates/inline-gate-renderer.ts` | Renderer | Applies inline Level gates before a document is written |
| `.skilled/skills/system-spec-kit/runtime/cli/templates/inline-gate-renderer.sh` | Shell wrapper | Lets shell scripts call the renderer without duplicating logic |
| `.skilled/skills/system-spec-kit/runtime/cli/lib/template-utils.sh` | Shell helper | Exposes `resolve_level_contract` and shared template helpers |
| `.skilled/skills/system-spec-kit/runtime/cli/spec/create.sh` | Scaffolder | Creates Level and phase-parent packets from the resolver output |
| `.skilled/skills/system-spec-kit/runtime/cli/rules/check-files.sh` | Validator | Verifies required files from the Level contract |
| `.skilled/skills/system-spec-kit/runtime/lib/validation/orchestrator.ts` | Validator | Native `ANCHORS_VALID` and `SPEC_DOC_SUFFICIENCY` rules verify rendered anchors and sections |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `runtime/cli/tests/level-contract-resolver.vitest.ts` | Automated test | Resolver output for Level 1, Level 2, Level 3, and phase-parent packets |
| `runtime/cli/tests/inline-gate-renderer.vitest.ts` | Automated test | Inline gate grammar and render behavior |
| `runtime/cli/tests/scaffold-golden-snapshots.vitest.ts` | Automated test | Fresh scaffold snapshots across public Levels |
| `runtime/cli/tests/template-structure.vitest.ts` | Automated test | Rendered template structure and section expectations |
| `runtime/cli/tests/workflow-invariance.vitest.ts` | Automated test | Public vocabulary invariance across command, agent, catalog, playbook, and generated-doc surfaces |

### Related

- [Setup, native module health and prerequisite validation](feature-catalog-tooling-and-scripts-runtime-services.md#setup-native-module-health-and-prerequisite-validation) — Setup, Native Module Health, and MCP Installation

## Template phrase lint commit gate

**Template phrase lint commit gate (template-phrase-lint.mjs)**

Blocks a commit that stages a trigger phrase copied from a template default or a frontmatter editor fallback, and names the bypass in the refusal.

A packet whose trigger phrases are a template's placeholder text is hard to find by search, because the phrase names no topic. The phrase lint gate stops such a phrase from entering a commit. It judges only the phrases that the commit adds, so a phrase already in HEAD is never graded again.

The gate lives in the pre-commit hook. It runs as one of the blocking gates of the hook, and it refuses the commit with exit 1 when it finds a blocking phrase.

### How It Works

#### Commit Check

The hook runs the lint only in a toolchain repository, which is one whose source tree carries the spec-kit `SKILL.md`, and only when `SPECKIT_SKIP_PHRASE_LINT` is not `1`. The lint lists the staged Markdown files, reads each staged version and its HEAD version, and judges every trigger phrase the staged version adds that HEAD does not already hold.

Two classes block the commit. The `template-default` class covers the placeholder phrases of the spec, acceptance criteria, plan, tasks and implementation summary templates. The `editor-fallback` class covers the two terminal words that the frontmatter editor adds when a document has no phrases. Every other negative class is printed as a warning and lets the commit through.

#### Refusal and Bypass

A blocked commit exits 1 and names the file, the phrase, its class and the reason. The refusal then prints the bypass, `SPECKIT_SKIP_PHRASE_LINT=1 git commit ...`, which skips the gate for that one commit. A persistent switch also exists: a `speckit.hooks.templatePhraseLint` key set to `off` in git config turns the gate off for the repository, and the hook prints which gate it found switched off.

#### Fail-Open Cases

The gate fails open. When the linter file is missing, when node is unavailable, when the repository root cannot be located or when the staged changes cannot be read, the gate prints a WARNING line and lets the commit proceed. Only a judged blocking phrase stops a commit.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `.skilled/scripts/git-hooks/pre-commit` | Script | Runs the lint, prints the refusal and the bypass, and honours the environment variable and the git-config switch |
| `.skilled/scripts/git-hooks/lib/gates.tsv` | Script | Registers the gate, its git-config key and its skip variable |
| `.skilled/skills/system-spec-kit/runtime/cli/spec/template-phrase-lint.mjs` | Script | Lists the staged Markdown files, compares each phrase with HEAD and judges the new ones |
| `.skilled/skills/system-spec-kit/runtime/cli/retrieval/lib/phrase-judge.mjs` | Shared | Holds the negative classes and the template default phrase sets the lint relies on |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `.skilled/skills/system-spec-kit/runtime/cli/tests/template-phrase-lint-hook.vitest.ts` | Vitest | Covers the warning-only single-token case, the HEAD comparison, the environment bypass and the persistent switch |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/template-phrase-integration.vitest.ts` | Vitest | Covers the seeding, cleanup and lint path together for a newly added default phrase |

### Related

- [Spec lifecycle automation](feature-catalog-tooling-and-scripts-lifecycle-and-decisions.md#spec-lifecycle-automation) - The scaffold step that seeds the phrases this gate protects

## Template section fill guidance

Places one imperative fill instruction below every template section heading, with a good and a weak example, and holds the rendered result with a golden test.

Template section fill guidance is the line below each content heading in the packet templates. It tells a writer the one action the section needs, then shows a good answer and a weak answer. A token alone says what to replace. The fill line says what a finished answer looks like.

The guidance covers every content section of the four core templates and the seven add-on templates. The `TEMPLATE INSTRUCTIONS` and `Author Instructions` headings hold fixed instructions and get no fill line.

### How It Works

#### The Fill Line

Each line is one HTML comment that starts with `FILL:`. It sits directly below the section heading and stays on one physical line, so a renderer cannot break the section. The line names the action, then a good example, then a weak example where the section needs both.

The text never holds an authoring token or an open question marker. A test renders the templates and fails when a section lacks its fill line, holds two of them, or carries a token inside one.

#### Render and Anchor Guards

The fill guidance test renders all 16 level and document pairs. It compares the anchor count with a frozen table and checks one fill line per section. The golden snapshot test renders every level and compares the result with a stored file, so a change that moves a heading or prunes a gated block fails before it ships.

#### Example Alignment

The hand-written examples a model copies carry the same anchors as their templates. The example drift guard compares each example with its template and reports a missing or extra anchor. The fill line and the anchor count are tested together, because a fill line inside a pruned block changes the rendered shape.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `.skilled/skills/system-spec-kit/templates/core/spec.md.tmpl` | Template | Carries the fill lines for the specification sections |
| `.skilled/skills/system-spec-kit/templates/core/plan.md.tmpl` | Template | Carries the fill lines for the plan sections |
| `.skilled/skills/system-spec-kit/templates/core/tasks.md.tmpl` | Template | Carries the fill lines for the task sections |
| `.skilled/skills/system-spec-kit/templates/core/implementation-summary.md.tmpl` | Template | Carries the fill lines for the summary sections |
| `.skilled/skills/system-spec-kit/templates/addons/*.tmpl` | Template | Carries the fill lines for the addon sections |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `.skilled/skills/system-spec-kit/runtime/cli/tests/template-fill-guidance.vitest.ts` | Vitest | Renders 16 documents and checks one fill line and the anchor count |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/scaffold-golden-snapshots.vitest.ts` | Vitest | Compares every rendered level with a stored snapshot |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/template-authoring/golden-render-all-levels.md` | Manual playbook | Scenario 480, both template guards |

### Related

- [Versioned placeholder gate](#versioned-placeholder-gate) - the rule that reads a token a writer left behind
- [Example drift guard](#example-drift-guard) - the guard that keeps the examples aligned

## Versioned placeholder gate

Gates unfilled value tokens by the template stamp, warning while a v2.3-or-later packet is Draft and failing it at any other status.

The versioned placeholder gate decides the severity of an unfilled authoring token from the template stamp a document carries. A document stamped v2.3 or later warns while the packet status is Draft and fails at any other status. A document with an older stamp, or with no stamp, keeps the error it always had.

The gate exists so a planning commit can land with tokens still in place, while a finished packet cannot. It also keeps every existing packet on its old verdict, because a new rule that failed them would break an external repository on update.

### How It Works

#### Stamp Detection

The rule reads the first 70 lines of each document for a `SPECKIT_TEMPLATE_SOURCE` line. A version of v2.3 or later opens the gate. A version of v2.2 or earlier, or no line at all, leaves the document on the old rule.

#### Draft Lifecycle

When the gate is open, the rule reads the first Status row of the packet's `spec.md`, unless a v2.3 `spec.md` has a later Complete row, which wins. The exact word Draft, ignoring case, bold marks, backticks, quotes and trailing punctuation, makes an unfilled token a warning. Every other value, and a missing Status row, makes it an error. An open question marker is an error in both cases.

A warning does not fail `--strict`. The run passes when no other rule reports an error.

#### Scope

The orchestrator reads every authored document that is present. The shell mirror reads `spec.md`, `plan.md`, `tasks.md` and `decision-record.md`, and it adds `acceptance-criteria.md`, `implementation-summary.md` and `goal.md` only when they carry the stamp. One parity test drives both across nine marker shapes, and for a v2.3 doc they give the same verdict on each. For an older doc each keeps its earlier verdict, so the two still differ there on an indented fence, the `<YOUR_VALUE_HERE:` form and a `[template:` title. Both still flag a token inside a tilde fence in an older doc.

The standalone `spec/check-placeholders.sh`, which the post-edit hook runs on the folder of an edited spec doc, sources the shell mirror's marker scan. For a v2.3 doc it flags the same markers with the same fence and inline-code handling as both implementations. For an older doc it keeps a legacy scan that matches neither implementation exactly: it skips a backtick fence at any indent and flags the `<YOUR_VALUE_HERE:` form, as the orchestrator does, where the shell mirror flags a token in an indented fence and passes that form, and like both it still flags a token inside a tilde fence. It reads every `.md` file in the folder except `memory/`, `scratch/`, `research/` and `review/`, leaves a `[template:` title to the scaffold rule, and counts a marker in a Draft packet too, because the marker is still unfilled.

#### Edge Cases

A fenced code block is skipped, so a token shown in an example does not fail a document. A token inside an inline code span is skipped for the same reason. In a v2.3-or-later doc a fence may open with backticks or tildes at any indent, every marker on a line is read and a `[template:` title is an error. A status such as `Draft (phase 3)` is not the word Draft, so it counts as any other value.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `.skilled/skills/system-spec-kit/runtime/lib/validation/orchestrator.ts` | Handler | Reads the stamp and the status and returns the rule entry |
| `.skilled/skills/system-spec-kit/runtime/cli/rules/check-placeholders.sh` | Script | Shell mirror used by the isolated rule harness |
| `.skilled/skills/system-spec-kit/runtime/cli/spec/check-placeholders.sh` | Script | Standalone folder scan the post-edit hook runs, built on the shell mirror's marker scan |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `.skilled/skills/system-spec-kit/runtime/cli/tests/placeholder-token-gate.vitest.ts` | Vitest | Drives both implementations across the stamp and status matrix |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/template-authoring/placeholder-token-warning-while-draft.md` | Manual playbook | Scenario 476, the Draft warning |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/template-authoring/placeholder-token-error-after-draft.md` | Manual playbook | Scenario 477, the error after Draft |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/template-authoring/placeholder-gate-legacy-stamp-unchanged.md` | Manual playbook | Scenario 478, the older stamp |

### Related

- [Spec validation rule engine](feature-catalog-tooling-and-scripts-validation.md#spec-validation-rule-engine) - the orchestrator that runs the rule
- [Template section fill guidance](#template-section-fill-guidance) - the instruction that tells a writer what to put in a token
