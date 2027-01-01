---
title: "Spec Kit: Tooling and scripts, templates and frontmatter"
description: "Feature catalog for the tooling and scripts category of the system-spec-kit skill."
version: 2.7.5.0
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

# Spec Kit: Tooling and scripts, templates and frontmatter

[All features](feature-catalog.md) · [Example drift guard](#example-drift-guard) · [Shared frontmatter value list](#shared-frontmatter-value-list) · [Spec authoring card](#spec-authoring-card) · [Template compliance contract enforcement](#template-compliance-contract-enforcement) · [Template composition system](#template-composition-system) · [Template phrase lint commit gate](#template-phrase-lint-commit-gate) · [Template section fill guidance](#template-section-fill-guidance) · [Versioned placeholder gate](#versioned-placeholder-gate)

---

## Example drift guard

Use this guard before you copy an example packet into new work. It is a read-only script that compares each hand-written example with the template it came from. A model copies an example, so a drifted example would teach the model a structure the validator no longer expects.

### How it works

- The guard reports one `FAIL` line per problem and exits 1 on any drift.
- It exits 0 and prints `EXAMPLE_DRIFT_OK` when every example agrees with its template.
- Anchor comparison calls `runtime/cli/utils/template-structure.js compare <level> <doc> <example> anchors`. It fails on every `missing_anchor`, `out_of_order_anchor` and `extra_anchor` line.
- An example must keep the template's required anchors in the template's order and add none the template does not allow. The compare step reads the level contract, so the guard inherits the required and optional anchor lists instead of hard-coding a copy.
- Level coverage checks Levels 1, 2 and 3. It fails when any level has no example document, because a model reads the example at its own level.
- The description check reads the first `description:` line of each example. It fails when the line holds the end of an HTML comment, starts lowercase or lacks a closing period. Those three defects are what a leaked comment ending looks like, and the check keeps them out of the examples.
- The script takes one optional directory. With no argument it reads `templates/examples`. With an argument it reads that directory, which lets a test run it against a scratch copy. A vitest wrapper runs it in the suite.

### Limits

- It exits 2 before any check when `rg` is not on PATH. The anchor checks read the compare report through `rg`, and a failed search would otherwise read as a pass.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-spec-kit/runtime/cli/spec/check-example-drift.sh` | Code | Compares every example with its template and checks the description |
| `.skilled/skills/system-spec-kit/runtime/cli/utils/template-structure.js` | Code | Compares anchors for one level and document |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/example-drift.vitest.ts` | Test | Runs the guard in the suite |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/template-authoring/example-drift-guard-catches-leak.md` | Playbook | Scenario 479, the clean run and the injected leak |

### Related

- [Template section fill guidance](#template-section-fill-guidance) - decides the section shape an example must keep
- [Template compliance contract enforcement](#template-compliance-contract-enforcement) - the anchor contract the compare step reads

---

## Shared frontmatter value list

Read this list before you write a `contextType` or `importance_tier` value into a packet doc. The save path, the frontmatter migration and the validator all read the same file, so a value the writer accepts is a value the validator accepts.

### How it works

#### The value list

- sk-create-frontmatter's `assets/frontmatter-values.json` is the single place a legal document value or tier is written down.
- The file holds two lists. The document `contextType` list has four canonical values: `implementation`, `research`, `planning` and `general`.
- `decision`, `spec`, `specification`, `plan` and `tasks` map to `planning`.
- `discovery`, `reference` and `documentation` map to `general`.
- `review` maps to `research`.
- The `importance_tier` list has `constitutional`, `critical`, `important`, `normal`, `temporary` and `deprecated`.
- `high` is an alias for `important`.
- `supporting`, `useful`, `medium` and `standard` are aliases for `normal`.
- The session `contextType` list is not in the file. It classifies saves, so `shared/context-types.ts` keeps its eleven values: `implementation`, `research`, `debugging`, `review`, `planning`, `decision`, `architecture`, `configuration`, `documentation`, `general` and `discovery`.

#### Who reads it

- `shared/context-types.ts` reads the file at run time, from source and from its built `dist/` copy alike.
- It exports `CANONICAL_CONTEXT_TYPES`, `DOCUMENT_CONTEXT_TYPE_ALIASES`, `SESSION_CONTEXT_TYPES`, `IMPORTANCE_TIERS` and `IMPORTANCE_TIER_ALIASES`.
- The save CLI's input normalizer and session extractor import those sets, and so does the frontmatter migration. None of them keeps a private copy of the values.

#### The FRONTMATTER_VALUES rule

- `FRONTMATTER_VALUES` is registered at warn severity in the validator registry. It checks the `contextType` and `importance_tier` of each top-level packet doc.
- An alias is legal. A value outside the list prints one warning that names the canonical values to use instead.

### Limits

- The rule only warns. A value outside the list never fails a run, with `--strict` or without it.
- When the shared list cannot be read, the rule warns that it skipped the check rather than passing silently.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-doc/sk-create-frontmatter/assets/frontmatter-values.json` | Config | The document contextType and importance_tier lists with their aliases |
| `.skilled/skills/system-spec-kit/shared/context-types.ts` | Code | Reads the list, holds the session list, and exports the canonical, alias, session and tier sets |
| `.skilled/skills/system-spec-kit/runtime/cli/utils/input-normalizer.ts` | Code | Save-path input normalization that imports the shared sets |
| `.skilled/skills/system-spec-kit/runtime/cli/extractors/session-extractor.ts` | Code | Session extraction that imports the shared sets |
| `.skilled/skills/system-spec-kit/runtime/cli/lib/frontmatter-migration.ts` | Code | Frontmatter migration that imports the shared sets |
| `.skilled/skills/system-spec-kit/runtime/cli/rules/check-frontmatter-values.sh` | Code | The `FRONTMATTER_VALUES` rule over each top-level packet doc |
| `.skilled/skills/system-spec-kit/runtime/cli/rules/check-frontmatter-values-helper.cjs` | Code | Compares one document's values with the list and prints one `WARN` line per value outside it |
| `.skilled/skills/system-spec-kit/runtime/cli/lib/validator-registry.json` | Config | Registers `FRONTMATTER_VALUES` at warn severity |
| `.skilled/skills/system-spec-kit/shared/tests/context-types.test.ts` | Test | Script-style assertions over canonical and alias resolution, the eleven session values and the importance tiers |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/phase-status-from-payload.vitest.ts` | Test | Phase status for planning, debugging and decision sessions |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/tooling-and-scripts/shared-frontmatter-value-list.md` | Playbook | Runs the helper on a scratch copy with a value outside the list and with an alias |

### Related

- [Spec validation rule engine](features--validation.md#spec-validation-rule-engine) - the orchestrator that runs the rule from the registry

---

## Spec authoring card

Read this card when you author a spec packet. It is the short authoring path for a model. It fits in one read and takes the place of the long template guide for the authoring intents.

### How it works

- The card lives at `references/workflows/spec-authoring-card.md`. The `PLAN`, `IMPLEMENT`, `INTAKE`, `TEMPLATE_AUTHORING` and `WRITE` intents load it.
- `WRITE` holds six plain write verbs at weight 1, so it never outscores a stronger intent. The long template guide stays reachable from the on demand list only.
- The card covers the bounds of a packet write, the level choice, the scaffold command, the fill rules, the validation command and the close steps. Each step carries one action, one acceptance line and one command.

#### Router change

- `RESOURCE_MAP` in [the machine router](../../ROUTER.md) §3 MACHINE ROUTER lists the resources each intent loads. Four rows changed from the long guide to the card.
- The `ON_DEMAND` list keeps one guide entry, so a reader can still ask for the long path.

#### Sync guard

- `runtime/cli/spec/check-card-sync.sh` reads the card, the router, the generated leaf inventory files and the authoring checklist. It runs every check and prints one `PASS` or `FAIL` line for each. It fails when any of them disagrees.
- The checks cover the card length, the five intent rows, the guide level, the two inventory files, the checklist's route to an example folder that exists and the card's pointer to the checklist.

#### Inventory regeneration

- The card is a leaf resource, so the two generated inventory files list it. Both files are written by their generator scripts and are never edited by hand.
- The sync guard reads them, and the leaf inventory check reports a missing card entry.

#### Authoring use

- A model reads the card, scaffolds with `create.sh`, fills every section, removes every token and runs `validate.sh --strict --quiet`. It reads the full report only on `FAILED` and stops after three rounds.
- Three smoke runs measure the path, and the manual playbook holds a full end to end scenario.

### Limits

- The sync guard exits 2 without running a check when `rg` is not on `PATH`.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-spec-kit/references/workflows/spec-authoring-card.md` | Document | The short authoring path |
| `.skilled/skills/system-spec-kit/SKILL.md` | Document | Defines when the skill applies and points to the authoring card |
| `.skilled/skills/system-spec-kit/ROUTER.md` | Document | Intent map, resource map and loading levels |
| `.skilled/skills/system-spec-kit/runtime/cli/spec/check-card-sync.sh` | Code | Compares the four surfaces and fails when any check disagrees |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/card-sync.vitest.ts` | Test | Runs the sync guard in the suite |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/template-authoring/authoring-card-router-intents.md` | Playbook | Scenario 481, the five intent rows |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/template-authoring/authoring-card-sync-guard.md` | Playbook | Scenario 482, the guard on the tree and on a copy |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/template-authoring/level-1-packet-authored-from-card.md` | Playbook | Scenario 483, the end to end write |

### Related

- [Spec validation rule engine](features--validation.md#spec-validation-rule-engine) - the strict run the card closes with
- [Versioned placeholder gate](#versioned-placeholder-gate) - the rule that decides when a token must be gone

---

## Template compliance contract enforcement

Use this contract when an agent writes spec folder documents. It is a three-layer defense in depth that makes agent-generated documents pass structural validation on the first write.

### How it works

The problem is that AI agents writing spec folder markdown files frequently produce documents that fail structural validation, with wrong heading levels, missing anchors or skipped required sections. Fixing these after the fact wastes cycles and clutters commit history.

1. Layer 1, agent knowledge (prevention). A compact structural contract is embedded directly in all four CLI spec-authoring runtime definitions. Before an agent writes any spec folder document, it already knows the exact heading structure, required anchors and content minimums for each documentation level.
2. Layer 2, post-write validation (detection and repair). Immediately after writing any spec folder `.md` file, the agent must run `validate.sh --strict` against the spec folder.
3. Layer 3, content minimum rules (depth safeguard). Section-count and minimum-content rules enforce that documents are not only structurally valid but also substantive enough to pass the level-specific quality bar. These checks backstop the agent contract and the validator so thin placeholder content cannot slip through.

Together the three layers mean agents know structure before writing, validate after writing and must satisfy content minimums before the workflow can be considered compliant.

The system has 4 components across references, agent definitions and the validation workflow.

#### Shared contract source of truth

- The shared reference file `references/validation/template-compliance-contract.md` is the canonical source of truth for structural contracts at all documentation levels (L1, L2, L3). It is generated from `template-structure.js loadTemplateContract()` output.
- It defines the exact heading hierarchy, required anchors and enforcement rules that all agents must follow. It is versioned at 1.0.0.

#### Agent knowledge embedding (Layer 1)

- Each agent definition includes a 49-line compact version of the contract.
- The 49-line compact version was embedded in the per-CLI `@speckit` agent definitions, the 3 CLI distributed-governance spec-authoring flow definitions. Those definitions were retired. The contract now ships through the shared reference file above, which carries the anchor-to-H2 mappings for each document type at each level.

#### Content minimums (Layer 3)

- The contract defines minimum section counts per document per level in a content minimums table, the SECTION_COUNTS thresholds per level.
- These thresholds are enforced both by the embedded agent contracts (Layer 1 prevention) and by the validation engine (Layer 2/3 detection). Agents reference these minimums when generating content to ensure documents are substantive, not just structurally correct.

#### Post-write validation (Layer 2)

- Exit code semantics: 0 = pass, 1 = warnings (acceptable), 2 = errors (must fix).
- On exit 2, the validator reports the failing sections and rules so the agent can apply targeted fixes and re-run validation before continuing.

### Limits

- The contract is post-write validation plus explicit violation reporting. It is not a validator-managed automatic retry engine.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-spec-kit/references/validation/template-compliance-contract.md` | Document | Canonical structural contract for L1-L3 |
| `.skilled/skills/system-spec-kit/runtime/cli/utils/template-structure.js` | Code | Contract extraction CLI |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/tooling-and-scripts/template-compliance-contract-enforcement-blocks-non-compliant.md` | Playbook | Blocks a non-compliant document in strict validation |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/tooling-and-scripts/template-compliance-contract-enforcement-produces-compliant.md` | Playbook | A compliant document passes strict validation on first write |

No test.

### Related

- [Completion verification workflow](features--validation.md#completion-verification-workflow)

---

## Template composition system

Use this system when you scaffold a packet. It is the current Spec Kit document-generation path. It resolves a public Level value, selects the required packet documents, renders the inline Level gates and writes the documents into the target spec folder.

### How it works

The same Level contract drives fresh packet creation, phase-parent creation, lazy support documents and validator expectations. Scaffolding and validation stay on one contract, so generated packets and strict validation stay aligned.

1. `create.sh` accepts Level 1, Level 2, Level 3 and phase-parent requests, then asks the Level contract resolver which documents belong in the target packet.
2. The resolver returns the required document list, the lazy support-document list, the section gates and the Level marker expected by downstream validation.
3. Whole-document template files carry inline `<!-- IF level:N -->` gates. `inline-gate-renderer.ts` strips blocks that do not apply to the requested Level before the document is written.
4. Level 1 packets receive the baseline four documents: `spec.md`, `plan.md`, `tasks.md` and `implementation-summary.md`. Level 2 adds `acceptance-criteria.md`, and the verification checklist is a section of `tasks.md`. Level 3 adds the architecture sections, with `decision-record.md` on request. Phase-parent packets stay lean and write only the parent control documents.
5. The review-record level (public label Review Record, resolver value `review`, template `review.spec.md.tmpl`) is a lean packet type. It requires only `spec.md` plus `review/review-report.md` and waives the numbered-level plan, tasks and implementation-summary documents.
6. Lazy support documents such as `handover.md`, `debug-delegation.md` and `research.md` are rendered from the same template source when their owning workflow or scaffold flag needs them.
7. Validators consume the same Level contract instead of carrying a separate file matrix. The missing-file and Level-match checks read the contract's required list, the template-source check reads the wider list of documents a template renders for an author and the acceptance-closure check reads the closure document against its rollout cutoff. None of them carries a document set of its own.
8. The workflow-invariance test protects public surfaces from leaking private implementation taxonomy. Public docs and generated packets keep Level vocabulary, while private maintainer files remain isolated.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-spec-kit/runtime/lib/templates/level-contract-resolver.ts` | Code | Returns the document contract for each public Level |
| `.skilled/skills/system-spec-kit/runtime/cli/templates/inline-gate-renderer.ts` | Code | Applies inline Level gates before a document is written |
| `.skilled/skills/system-spec-kit/runtime/cli/templates/inline-gate-renderer.sh` | Code | Lets shell scripts call the renderer without duplicating logic |
| `.skilled/skills/system-spec-kit/runtime/cli/lib/template-utils.sh` | Code | Exposes `resolve_level_contract` and shared template helpers |
| `.skilled/skills/system-spec-kit/runtime/cli/spec/create.sh` | Code | Creates Level and phase-parent packets from the resolver output |
| `.skilled/skills/system-spec-kit/runtime/cli/rules/check-files.sh` | Code | Verifies required files from the Level contract |
| `.skilled/skills/system-spec-kit/runtime/lib/validation/orchestrator.ts` | Code | Native `ANCHORS_VALID` and `SPEC_DOC_SUFFICIENCY` rules verify rendered anchors and sections |
| `runtime/cli/tests/level-contract-resolver.vitest.ts` | Test | Resolver output for Level 1, Level 2, Level 3, and phase-parent packets |
| `runtime/cli/tests/inline-gate-renderer.vitest.ts` | Test | Inline gate grammar and render behavior |
| `runtime/cli/tests/scaffold-golden-snapshots.vitest.ts` | Test | Fresh scaffold snapshots across public Levels |
| `runtime/cli/tests/template-structure.vitest.ts` | Test | Rendered template structure and section expectations |
| `runtime/cli/tests/workflow-invariance.vitest.ts` | Test | Public vocabulary invariance across command, agent, catalog, playbook, and generated-doc surfaces |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/tooling-and-scripts/template-composition-system.md` | Playbook | Scenario that names this feature |

---

## Template phrase lint commit gate

This gate protects search. A packet whose trigger phrases are a template's placeholder text names no topic, so the pre-commit hook refuses a commit that adds such a phrase.

### How it works

- The gate lives in the pre-commit hook and runs as one of its blocking gates. It refuses the commit with exit 1 when it finds a blocking phrase.
- It judges only the phrases that the commit adds, so a phrase already in HEAD is never graded again.
- The hook runs the lint only in a toolchain repository, one whose source tree carries the spec-kit `SKILL.md`, and only when `SPECKIT_SKIP_PHRASE_LINT` is not `1`.
- The lint lists the staged Markdown files, reads each staged version and its HEAD version and judges every trigger phrase the staged version adds that HEAD does not already hold.
- Two classes block the commit. The `template-default` class covers the placeholder phrases of the spec, acceptance criteria, plan, tasks and implementation summary templates. The `editor-fallback` class covers the two terminal words that the frontmatter editor adds when a document has no phrases.
- Every other negative class is printed as a warning and lets the commit through.

#### Refusal and bypass

- A blocked commit exits 1 and names the file, the phrase, its class and the reason.
- The refusal then prints the bypass, `SPECKIT_SKIP_PHRASE_LINT=1 git commit ...`, which skips the gate for that one commit.
- A persistent switch also exists. A `speckit.hooks.templatePhraseLint` key set to `off` in git config turns the gate off for the repository, and the hook prints which gate it found switched off.

### Limits

- The gate fails open. When the linter file is missing, when node is unavailable, when the repository root cannot be located or when the staged changes cannot be read, it prints a WARNING line and lets the commit proceed. Only a judged blocking phrase stops a commit.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/scripts/git-hooks/pre-commit` | Code | Runs the lint, prints the refusal and the bypass, and honours the environment variable and the git-config switch |
| `.skilled/scripts/git-hooks/lib/gates.tsv` | Code | Registers the gate, its git-config key and its skip variable |
| `.skilled/skills/system-spec-kit/runtime/cli/spec/template-phrase-lint.mjs` | Code | Lists the staged Markdown files, compares each phrase with HEAD and judges the new ones |
| `.skilled/skills/system-spec-kit/runtime/cli/retrieval/lib/phrase-judge.mjs` | Code | Holds the negative classes and the template default phrase sets the lint relies on |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/template-phrase-lint-hook.vitest.ts` | Test | Covers the warning-only single-token case, the HEAD comparison, the environment bypass and the persistent switch |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/template-phrase-integration.vitest.ts` | Test | Covers the seeding, cleanup and lint path together for a newly added default phrase |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/tooling-and-scripts/template-phrase-lint-bypass.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/tooling-and-scripts/template-phrase-lint-blocked-commit.md` | Playbook | Scenario that names this feature |

### Related

- [Spec lifecycle automation](features--lifecycle-and-decisions.md#spec-lifecycle-automation) - the scaffold step that seeds the phrases this gate protects

---

## Template section fill guidance

Read the fill line under a template heading when you write a section. It names the one action the section needs and shows a good answer next to a weak one.

### How it works

- Each fill line is one HTML comment that starts with `FILL:`, in the shape `<!-- FILL: ... -->`. It sits directly below the section heading and stays on one physical line, so a renderer cannot break the section.
- The line names the action, then a good example, then a weak example where the section needs both. A token alone says what to replace. The fill line says what a finished answer looks like.
- The guidance covers every content section of the four core templates and the seven add-on templates.
- The text never holds an authoring token or an open question marker. A test renders the templates and fails when a section lacks its fill line, holds two of them or carries a token inside one.
- The fill guidance test renders all 16 level and document pairs. It compares the anchor count with a frozen table and checks one fill line per section.
- The golden snapshot test renders every level and compares the result with a stored file, so a change that moves a heading or prunes a gated block fails before it ships.
- The hand-written examples a model copies carry the same anchors as their templates. The example drift guard compares each example with its template and reports a missing or extra anchor.
- The fill line and the anchor count are tested together, because a fill line inside a pruned block changes the rendered shape.

### Limits

- The `TEMPLATE INSTRUCTIONS` and `Author Instructions` headings hold fixed instructions and get no fill line.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-spec-kit/templates/core/spec.md.tmpl` | Code | Carries the fill lines for the specification sections |
| `.skilled/skills/system-spec-kit/templates/core/plan.md.tmpl` | Code | Carries the fill lines for the plan sections |
| `.skilled/skills/system-spec-kit/templates/core/tasks.md.tmpl` | Code | Carries the fill lines for the task sections |
| `.skilled/skills/system-spec-kit/templates/core/implementation-summary.md.tmpl` | Code | Carries the fill lines for the summary sections |
| `.skilled/skills/system-spec-kit/templates/addons/*.tmpl` | Code | Carries the fill lines for the addon sections |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/template-fill-guidance.vitest.ts` | Test | Renders 16 documents and checks one fill line and the anchor count |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/scaffold-golden-snapshots.vitest.ts` | Test | Compares every rendered level with a stored snapshot |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/template-authoring/golden-render-all-levels.md` | Playbook | Scenario 480, both template guards |

### Related

- [Versioned placeholder gate](#versioned-placeholder-gate) - the rule that reads a token a writer left behind
- [Example drift guard](#example-drift-guard) - the guard that keeps the examples aligned

---

## Versioned placeholder gate

This gate decides how severely an unfilled authoring token is judged. The `PLACEHOLDER_FILLED` rule reads the template stamp a document carries, so a planning commit can land with tokens still in place while a finished packet cannot. Every existing packet keeps its old verdict, because a new rule that failed them would break an external repository on update.

### How it works

#### Stamp detection

- The rule reads the first 70 lines of each document for a `SPECKIT_TEMPLATE_SOURCE` line. A version of v2.3 or later opens the gate. A document stamped v2.3 or later warns while the packet status is Draft and fails at any other status.
- A version of v2.2 or earlier, or no line at all, leaves the document on the old rule and keeps the error it always had.

#### Draft lifecycle

- When the gate is open, the rule reads the first Status row of the packet's `spec.md`, unless a v2.3 `spec.md` has a later Complete row, which wins.
- The exact word Draft, ignoring case, bold marks, backticks, quotes and trailing punctuation, makes an unfilled token a warning. Every other value, and a missing Status row, makes it an error. An open question marker is an error in both cases.

#### Scope

- The orchestrator reads every authored document that is present. The shell mirror reads `spec.md`, `plan.md`, `tasks.md` and `decision-record.md`, and it adds `acceptance-criteria.md`, `implementation-summary.md` and `goal.md` only when they carry the stamp.
- One parity test drives both across nine marker shapes. For a v2.3 doc they give the same verdict on each. For an older doc each keeps its earlier verdict, so the two still differ there on an indented fence, the `<YOUR_VALUE_HERE:` form and a `[template:` title. Both still flag a token inside a tilde fence in an older doc.
- The standalone `spec/check-placeholders.sh`, which the post-edit hook runs on the folder of an edited spec doc, sources the shell mirror's marker scan. For a v2.3 doc it flags the same markers with the same fence and inline-code handling as both implementations.
- For an older doc it keeps a legacy scan that matches neither implementation exactly. It skips a backtick fence at any indent and flags the `<YOUR_VALUE_HERE:` form, as the orchestrator does, where the shell mirror flags a token in an indented fence and passes that form. Like both, it still flags a token inside a tilde fence.
- It reads every `.md` file in the folder except `memory/`, `scratch/`, `research/` and `review/`. It leaves a `[template:` title to the scaffold rule and counts a marker in a Draft packet too, because the marker is still unfilled.

#### Edge cases

- A fenced code block is skipped, so a token shown in an example does not fail a document. A token inside an inline code span is skipped for the same reason.
- In a v2.3-or-later doc a fence may open with backticks or tildes at any indent, every marker on a line is read and a `[template:` title is an error.
- A status such as `Draft (phase 3)` is not the word Draft, so it counts as any other value.

### Limits

- A warning does not fail `--strict`. The run passes when no other rule reports an error.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-spec-kit/runtime/lib/validation/orchestrator.ts` | Code | Reads the stamp and the status and returns the rule entry |
| `.skilled/skills/system-spec-kit/runtime/cli/rules/check-placeholders.sh` | Code | Shell mirror used by the isolated rule harness |
| `.skilled/skills/system-spec-kit/runtime/cli/spec/check-placeholders.sh` | Code | Standalone folder scan the post-edit hook runs, built on the shell mirror's marker scan |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/placeholder-token-gate.vitest.ts` | Test | Drives both implementations across the stamp and status matrix |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/template-authoring/placeholder-token-warning-while-draft.md` | Playbook | Scenario 476, the Draft warning |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/template-authoring/placeholder-token-error-after-draft.md` | Playbook | Scenario 477, the error after Draft |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/template-authoring/placeholder-gate-legacy-stamp-unchanged.md` | Playbook | Scenario 478, the older stamp |

### Related

- [Spec validation rule engine](features--validation.md#spec-validation-rule-engine) - the orchestrator that runs the rule
- [Template section fill guidance](#template-section-fill-guidance) - the instruction that tells a writer what to put in a token
