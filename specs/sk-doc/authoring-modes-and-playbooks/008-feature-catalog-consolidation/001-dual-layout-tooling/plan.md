---
title: "Implementation Plan: Phase 1: dual-layout-tooling"
description: "Extract one feature reader that yields title, body and tables from any of the three places a feature can live."
trigger_phrases:
  - "dual layout tooling plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 1: dual-layout-tooling

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|---|---|
| **Language/Stack** | Python 3, Node.js, Markdown |
| **Framework** | None |
| **Storage** | Markdown files in git |
| **Testing** | Fixture scripts, vitest |

### Overview
Extract one feature reader that yields title, body and tables from any of the three places a feature can live. Every existing check then runs on that reader. The link checker, report, templates and command follow the same contract.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] None. The phase starts from Skilled `main`.

### Definition of Done
- [ ] The validator reports 0 fail over all 30 shipped packages
- [ ] The new fixture cases fail on the old validator and pass on the new one
- [ ] Every row in `acceptance-criteria.md` is Met
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
One reader, many checks

### Key Components
- **Feature reader**: yields each feature from a category file, a pinned feature file or the root
- **Heading check**: resolves `file.md#slug` for catalog targets
- **Category template**: the scaffold that `/create:feature-catalog` writes

### Data Flow
The root lists each feature and links to `<category>.md#<slug>`. The reader resolves that link to an H2. The checks run on its Implementation and Validation And Tests tables.

### Location: the skill's references folder

The operator asked on 2026-12-31 for the catalog to be part of the skill references, and not a separate folder. The contract below states that place.

- The index is `references/feature-catalog/feature-catalog.md`.
- A category file is `references/feature-catalog/<category>.md`, or `references/feature-catalog/<category>-<topic>.md` when split. The folder is how the validator, link checker, report and export recognise a catalog file.
- A pinned feature gets its own file with the same prefix, and the router, export or validator rule that names it changes in the same commit. No `feature-catalog/` folder remains in a converted package.
- `references/` is read by the advisor harvest and the leaf manifests. Catalog files stay out of both at first, except the files a router loads today, so this move does not change which skill is chosen.
- The lanes that ran before this decision built for the old folder. One follow-up lane moves the paths, and the pilot shows the result.

### Layout contract

```text
Root index: references/feature-catalog/feature-catalog.md (an old folder may spell it FEATURE-CATALOG.md; compare names case-insensitively). H2 = category, H3 = feature entry with its short summary and one link.

A feature's detail lives in exactly one of three homes:
1. Category file: references/feature-catalog/<category>.md. Frontmatter (title, description, trigger_phrases, version), one H1, optional intro, then one H2 per feature. The H2 text equals the root H3 text. The root links to feature-catalog-<category>.md#<slug>. A big category may be several files, feature-catalog-<category>-<topic>.md. This is the default home.
2. Folded in the root: the root H3 entry itself holds the detail and has no link to a detail file. Recognised by an "Implementation" heading one level below that H3.
3. Pinned feature file: references/feature-catalog/<category>-<feature>.md, a category file that holds one feature. Only for the few files that a router, export or validator rule names by path. A catalog that is not converted yet keeps feature-catalog/<category>/<feature>.md.

Inside a feature section whose own heading has level L (2 in a category file, 3 in the root):
- overview text directly under the heading
- level L+1 "How It Works", with its own sub-headings from L+2 on
- level L+1 "Implementation" with a | File | Layer | Role | table
- level L+1 "Validation And Tests" with a | File | Type | Role | table, when tests exist
- level L+1 "Related", optional
No numbered sections, no SOURCE METADATA section and no per-feature frontmatter inside a category file.

Slug = GitHub heading slug: lower case, drop everything except letters, digits, spaces, hyphens and underscores, spaces to hyphens, a repeated slug in one file gets -1, -2. Ignore headings inside code fences. A category file is at most 40,000 bytes.
```

### Worker dispatch

Mistral 5 Flash does the lanes marked Mistral in `tasks.md`, on high through Vibe. Michel chose this on 2026-12-31, after the free Mistral model reached its limit. A lane gets one order file with its goal, its own files and its verify commands.

```bash
node "$REPO/.skilled/skills/system-deep-loop/runtime/scripts/quota-failover-run.cjs" vibe -p "$(cat "$ORDER")" \
  --model mistral-5-flash --thinking high --auto-approve --add-dir "$WORKTREE" --output-dir "$RUN_DIR/out" </dev/null
```

The run starts in a scratch folder inside the worktree, with its own `VIBE_HOME` outside it that holds only the Mistral row.

- Lanes that run together own different files.
- A worker never commits, pushes, switches branches or runs a generator.
- The main session reads each diff, runs the gates and lands the work.
- Two failed repairs on one lane stop it. The main session then takes the lane over.
- When the allowance runs out, the lane waits or the operator names another model.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup creates the worktree and records the baseline. Implementation runs three Mistral lanes with separate files. Verification breaks each fixture and runs the full gates.

Follow the ordered tasks in `tasks.md`. It owns the phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|---|---|---|
| Unit | Validator cases for both layouts | `test_validator_fixtures.py`, `test_validate_catalog_package.py` |
| Integration | All 30 shipped packages, capability report | Validator, vitest |
| Manual | Read the rendered template once | Editor |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|---|---|---|---|
| Mistral allowance in Vibe | External | Green, the remaining amount is not visible | Lanes wait or the operator names another model |
| The shared Skilled checkout holds staged bots work of another session | Internal | Yellow | A shared edit could collide |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A shipped package fails after the change
- **Procedure**: Revert the phase commit. No catalog changed, so nothing else moves.
<!-- /ANCHOR:rollback -->

---

