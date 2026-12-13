---
title: "Decision Record: Phase 12: doc-truth-and-run-scheduling"
description: "Ten design choices for the drift check rules, the run index and scheduled runs, each with the options weighed. All are Proposed until the build confirms them."
trigger_phrases:
  - "doc truth and run scheduling decision record"
  - "run index decisions"
  - "drift check rule decisions"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/012-doc-truth-and-run-scheduling"
    last_updated_at: "2026-12-13T07:40:00Z"
    last_updated_by: "spec-writer"
    recent_action: "Recorded ten proposed ADRs for R21 and R52 to R56"
    next_safe_action: "Confirm or revise each ADR during the WP1 build"
    blockers: []
    key_files:
      - "spec.md"
      - "plan.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-012-doc-truth-and-run-scheduling"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
# Decision Record: Phase 12: doc-truth-and-run-scheduling

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:adr-001 -->
## ADR-001: State library wiring in the lib README and compare it

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Phase 12 planning worker, pending operator review |

---

<!-- ANCHOR:adr-001-context -->
### Context

`runtime/lib/README.md` lists 40 domains by purpose with no wiring status, and an import trace reaches 15 of them. The study's R21 asks for an inventory of each library and its first real caller so docs stop crediting unwired safety.

### Constraints

- The checker must stay zero-dependency CommonJS.
- Siblings 004, 005 and 007 will wire three of the unwired libraries after or before this phase.
<!-- /ANCHOR:adr-001-context -->

---

<!-- ANCHOR:adr-001-decision -->
### Decision

**We chose**: a `Wired` column in the domain table of `runtime/lib/README.md` that the facts run compares with the computed inventory.

**How it works**: `libraryWiring(root)` computes the inventory and `factsWiringErrors` fails a row that disagrees or a domain with no row. `--wiring` prints the inventory for a writer.
<!-- /ANCHOR:adr-001-decision -->

---

<!-- ANCHOR:adr-001-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Wired column compared by the check (chosen)** | The doc that credits a library says whether it loads. A sibling flips one row. | Every wiring change edits the README too | 9/10 |
| Report only, no gate | No doc edit | Nothing fails when a doc credits a dark library | 4/10 |
| Hard-coded unwired list in the checker | Simple | The truth lives in code, and each sibling edits checker code | 5/10 |

**Why this one**: The failure the study names is a doc claim, so the doc must carry the status the check proves.
<!-- /ANCHOR:adr-001-alternatives -->

---

<!-- ANCHOR:adr-001-consequences -->
### Consequences

**What improves**:
- A doc can no longer imply a dark library runs.
- A sibling that wires a library learns which row to flip from the error.

**What it costs**:
- Each wiring change touches one README row. Mitigation: the error names the line.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| A sibling lands a wiring change without the row flip | M | The live-tree facts case fails in CI until the row is flipped |
<!-- /ANCHOR:adr-001-consequences -->

---

<!-- ANCHOR:adr-001-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | REQ-001 needs this choice to be buildable |
| 2 | **Beyond Local Maxima?** | PASS | 3 options weighed above |
| 3 | **Sufficient?** | PASS | The chosen option adds no dependency or process |
| 4 | **Fits Goal?** | PASS | It serves the omega recommendation REQ-001 carries |
| 5 | **Open Horizons?** | PASS | The choice is additive and reverts in one commit |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-001-five-checks -->

---

<!-- ANCHOR:adr-001-impl -->
### Implementation

**What changes**:
- `check-documentation-drift.cjs`: `libraryWiring`, `factsWiringErrors`, `--wiring`
- `runtime/lib/README.md`: a `Wired` column

**How to roll back**: Revert the WP1 commit. The column is plain text and can stay or go.
<!-- /ANCHOR:adr-001-impl -->
<!-- /ANCHOR:adr-001 -->

---
<!-- ANCHOR:adr-002 -->
## ADR-002: Trace wiring by static specifiers with type-only imports dropped

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Phase 12 planning worker, pending operator review |

---

<!-- ANCHOR:adr-002-context -->
### Context

A flat grep counts `typeof import('../stopping-clocks/index.js')` in `mode-contracts/substrate-ports.ts:104` as use, so it reports libraries as wired that never load. The study's risk column says a flat grep misreports.

### Constraints

- No TypeScript compiler or bundler is a dependency of the checker.
- One computed `require` exists at `divergent-pivot.cjs:211`.
<!-- /ANCHOR:adr-002-context -->

---

<!-- ANCHOR:adr-002-decision -->
### Decision

**We chose**: a regex parse of relative `require`, `import`, `import()` and `export from` specifiers, with `import type`, `export type` and `typeof import()` stripped first.

**How it works**: Breadth-first from each entry point, resolving `.js` to `.ts` the way the sources write specifiers. The entry points include the mode script folders, which cover the computed `require` targets.
<!-- /ANCHOR:adr-002-decision -->

---

<!-- ANCHOR:adr-002-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Static specifier parse (chosen)** | Fast, no dependency, drops type-only edges | Misses a fully computed path | 8/10 |
| Flat grep for the folder name | Trivial | Counts type-only and string mentions as use | 2/10 |
| TypeScript compiler API graph | Exact | Heavy dependency and slow start for a doc check | 5/10 |

**Why this one**: It is the cheapest method that gets the runtime edge right, and the one known computed path is covered by an entry point.
<!-- /ANCHOR:adr-002-alternatives -->

---

<!-- ANCHOR:adr-002-consequences -->
### Consequences

**What improves**:
- The inventory matches what loads at run time on today's tree.

**What it costs**:
- A future computed `require` can hide a caller. Mitigation: a fixture case names the limit.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| A new computed require hides a real caller | L | Entry points include every script folder, and the reported row would be a visible false negative |
<!-- /ANCHOR:adr-002-consequences -->

---

<!-- ANCHOR:adr-002-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | REQ-001 needs this choice to be buildable |
| 2 | **Beyond Local Maxima?** | PASS | 3 options weighed above |
| 3 | **Sufficient?** | PASS | The chosen option adds no dependency or process |
| 4 | **Fits Goal?** | PASS | It serves the omega recommendation REQ-001 carries |
| 5 | **Open Horizons?** | PASS | The choice is additive and reverts in one commit |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-002-five-checks -->

---

<!-- ANCHOR:adr-002-impl -->
### Implementation

**What changes**:
- `check-documentation-drift.cjs`: specifier scan and resolver

**How to roll back**: Revert with ADR-001, since the column depends on the trace.
<!-- /ANCHOR:adr-002-impl -->
<!-- /ANCHOR:adr-002 -->

---
<!-- ANCHOR:adr-003 -->
## ADR-003: A verified-by marker must name a file that mentions the fence's script

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Phase 12 planning worker, pending operator review |

---

<!-- ANCHOR:adr-003-context -->
### Context

omega's gate checks only that the marker's path exists. In this hub the drift check's own README fence promises exit 0 while the command exits 1, so a documented command can break unseen.

### Constraints

- The check must stay a static doc read with no command execution.
<!-- /ANCHOR:adr-003-context -->

---

<!-- ANCHOR:adr-003-decision -->
### Decision

**We chose**: a marker passes when its path is an existing file and that file mentions the basename of at least one script the fence runs.

**How it works**: `factsVerifiedByErrors` reads the fence, collects script basenames from `node <path>` and `bash <path>` lines and searches the named file for one of them.
<!-- /ANCHOR:adr-003-decision -->

---

<!-- ANCHOR:adr-003-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Exists and mentions the script (chosen)** | Catches a marker pointing at an unrelated test | A test that runs the script through a variable is missed | 8/10 |
| Exists only, omega's rule | Simplest | Passes any file | 5/10 |
| Run the fenced commands | Proves the command | Slow and side effects in a doc check | 3/10 |

**Why this one**: One string search turns the marker from a decoration into a link a reader can trust.
<!-- /ANCHOR:adr-003-alternatives -->

---

<!-- ANCHOR:adr-003-consequences -->
### Consequences

**What improves**:
- A marker cannot point at a test that never runs the command.

**What it costs**:
- A test that builds its script path at run time needs the basename in a comment or constant. Mitigation: the error says which basename was looked for.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| A real test is refused because it composes the path | L | Name the basename in the test's constant |
<!-- /ANCHOR:adr-003-consequences -->

---

<!-- ANCHOR:adr-003-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | REQ-002 needs this choice to be buildable |
| 2 | **Beyond Local Maxima?** | PASS | 3 options weighed above |
| 3 | **Sufficient?** | PASS | The chosen option adds no dependency or process |
| 4 | **Fits Goal?** | PASS | It serves the omega recommendation REQ-002 carries |
| 5 | **Open Horizons?** | PASS | The choice is additive and reverts in one commit |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-003-five-checks -->

---

<!-- ANCHOR:adr-003-impl -->
### Implementation

**What changes**:
- `check-documentation-drift.cjs`: `factsVerifiedByErrors`
- Hub and mode READMEs: markers on tested fences

**How to roll back**: Revert the WP2 commit and the markers become inert comments.
<!-- /ANCHOR:adr-003-impl -->
<!-- /ANCHOR:adr-003 -->

---
<!-- ANCHOR:adr-004 -->
## ADR-004: Include markers are opt-in and checked when present

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Phase 12 planning worker, pending operator review |

---

<!-- ANCHOR:adr-004-context -->
### Context

omega requires an include marker on every code fence of certain languages. Here 42 json, yaml and typescript fences are candidates and none is a verbatim copy of a source file, because most are filled-in illustrations.

### Constraints

- Illustrations with sample values cannot be included from a template asset without losing their point.
<!-- /ANCHOR:adr-004-context -->

---

<!-- ANCHOR:adr-004-decision -->
### Decision

**We chose**: markers are optional and every present marker is checked in full.

**How it works**: `factsIncludeErrors` runs only on fences with a marker. The first adoption is the three `state-format.md` excerpts that claim to show source types.
<!-- /ANCHOR:adr-004-decision -->

---

<!-- ANCHOR:adr-004-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Opt-in (chosen)** | No exemption list, adopts where a fence mirrors source | A copied fence without a marker is not caught | 8/10 |
| Every typed fence must carry one | Total coverage | Forces redaction or exemptions on 42 of 42 fences | 3/10 |

**Why this one**: Study correction 15 already dropped the every-fence rule for verified-by, and the same reasoning holds for illustrations.
<!-- /ANCHOR:adr-004-alternatives -->

---

<!-- ANCHOR:adr-004-consequences -->
### Consequences

**What improves**:
- The drifted type excerpts are fixed and stay fixed.

**What it costs**:
- Coverage depends on writers adding markers. Mitigation: the README section on the rule names when to add one.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| A new excerpt is pasted without a marker | M | Review sees the rule in the reference doc |
<!-- /ANCHOR:adr-004-consequences -->

---

<!-- ANCHOR:adr-004-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | REQ-003 needs this choice to be buildable |
| 2 | **Beyond Local Maxima?** | PASS | 2 options weighed above |
| 3 | **Sufficient?** | PASS | The chosen option adds no dependency or process |
| 4 | **Fits Goal?** | PASS | It serves the omega recommendation REQ-003 carries |
| 5 | **Open Horizons?** | PASS | The choice is additive and reverts in one commit |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-004-five-checks -->

---

<!-- ANCHOR:adr-004-impl -->
### Implementation

**What changes**:
- `check-documentation-drift.cjs`: `factsIncludeErrors`, `applyIncludeFixes`, `--fix`

**How to roll back**: Revert the WP3 commit. Marked fences keep their last fixed body.
<!-- /ANCHOR:adr-004-impl -->
<!-- /ANCHOR:adr-004 -->

---
<!-- ANCHOR:adr-005 -->
## ADR-005: Anchor TypeScript includes by exported symbol

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Phase 12 planning worker, pending operator review |

---

<!-- ANCHOR:adr-005-context -->
### Context

omega anchors includes with `#L<start>-L<end>`. A line span goes stale as soon as a line is added above the declaration, which is the drift R55 is meant to remove.

### Constraints

- JSON and YAML have no exported symbol.
<!-- /ANCHOR:adr-005-context -->

---

<!-- ANCHOR:adr-005-decision -->
### Decision

**We chose**: `#<ExportedName>` for TypeScript sources, resolved to the declaration's line span by a brace count, and `#L<start>-L<end>` for JSON and YAML.

**How it works**: The resolver finds `export (type|interface|const|function) <Name>` and counts braces to the matching close. An unknown symbol fails by name.
<!-- /ANCHOR:adr-005-decision -->

---

<!-- ANCHOR:adr-005-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Symbol anchor with line fallback (chosen)** | Survives edits above the type | A brace count can misread a brace inside a string | 8/10 |
| Line span only | Matches omega | Stale on any edit above the type | 5/10 |

**Why this one**: Judgment confirmed by the three drifted excerpts: all three are whole exported declarations.
<!-- /ANCHOR:adr-005-alternatives -->

---

<!-- ANCHOR:adr-005-consequences -->
### Consequences

**What improves**:
- An excerpt follows its type when the file around it changes.

**What it costs**:
- A declaration with a brace in a string literal may resolve wrongly. Mitigation: a fixture case covers it and the fallback is a line span.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| The brace count misreads a declaration | L | Fall back to a line span for that fence |
<!-- /ANCHOR:adr-005-consequences -->

---

<!-- ANCHOR:adr-005-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | REQ-003 needs this choice to be buildable |
| 2 | **Beyond Local Maxima?** | PASS | 2 options weighed above |
| 3 | **Sufficient?** | PASS | The chosen option adds no dependency or process |
| 4 | **Fits Goal?** | PASS | It serves the omega recommendation REQ-003 carries |
| 5 | **Open Horizons?** | PASS | The choice is additive and reverts in one commit |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-005-five-checks -->

---

<!-- ANCHOR:adr-005-impl -->
### Implementation

**What changes**:
- `check-documentation-drift.cjs`: symbol resolver

**How to roll back**: Switch the three markers to line spans and revert the resolver.
<!-- /ANCHOR:adr-005-impl -->
<!-- /ANCHOR:adr-005 -->

---
<!-- ANCHOR:adr-006 -->
## ADR-006: Keep the claims registry as counters inside the checker

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Phase 12 planning worker, pending operator review |

---

<!-- ANCHOR:adr-006-context -->
### Context

omega keeps a generated `claims.json` that pages cite with `<!-- n: key -->value<!-- /n -->`. This hub has three counts worth citing today: executor kinds, mode packets and library domains.

### Constraints

- The check must compute each value from source so it cannot go stale.
<!-- /ANCHOR:adr-006-context -->

---

<!-- ANCHOR:adr-006-decision -->
### Decision

**We chose**: a `FACT_CLAIMS` map from key to `{ noun, from, count(root) }` inside the checker, printed by `--claims`.

**How it works**: `factsClaimErrors` reads each span, parses digits or a number word and compares with `count(root)`. The existing executor-kind sentence rule stays, so unmarked sentences keep their check.
<!-- /ANCHOR:adr-006-decision -->

---

<!-- ANCHOR:adr-006-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Counters in the checker (chosen)** | One truth, no generator | Adding a key is a code change | 8/10 |
| Committed claims.json from a generator | Writers can read the file | A second truth that needs its own staleness gate | 5/10 |

**Why this one**: For three to five keys, a file that restates what a counter computes adds a sync problem without a reader.
<!-- /ANCHOR:adr-006-alternatives -->

---

<!-- ANCHOR:adr-006-consequences -->
### Consequences

**What improves**:
- A count sentence fails the check the moment the source count changes.

**What it costs**:
- A new fact needs a counter function. Mitigation: each counter is a few lines over existing helpers such as `registryCounts`.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| A writer cites a count with no span | M | The registry is listed by `--claims` and named in the README |
<!-- /ANCHOR:adr-006-consequences -->

---

<!-- ANCHOR:adr-006-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | REQ-004 needs this choice to be buildable |
| 2 | **Beyond Local Maxima?** | PASS | 2 options weighed above |
| 3 | **Sufficient?** | PASS | The chosen option adds no dependency or process |
| 4 | **Fits Goal?** | PASS | It serves the omega recommendation REQ-004 carries |
| 5 | **Open Horizons?** | PASS | The choice is additive and reverts in one commit |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-006-five-checks -->

---

<!-- ANCHOR:adr-006-impl -->
### Implementation

**What changes**:
- `check-documentation-drift.cjs`: `FACT_CLAIMS`, `factsClaimErrors`, `--claims`

**How to roll back**: Revert the WP4 commit. Spans become inert comments.
<!-- /ANCHOR:adr-006-impl -->
<!-- /ANCHOR:adr-006 -->

---
<!-- ANCHOR:adr-007 -->
## ADR-007: Start scheduled runs through a bots recipe

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Phase 12 planning worker, pending operator review |

---

<!-- ANCHOR:adr-007-context -->
### Context

R52 asks for a schedule or event binding that starts a fresh run with a deterministic firing key, first through an external scheduler. The bots hub already installs cron starts held disabled, accounts each slot before dispatch, never backfills missed slots and holds a lease per bot, repository and spec folder.

### Constraints

- No new long-running process to operate.
- A deep run needs a writable executor and a bound spec folder.
<!-- /ANCHOR:adr-007-context -->

---

<!-- ANCHOR:adr-007-decision -->
### Decision

**We chose**: a `deep-loop-sweep` recipe in the bots gallery whose cron fire runs `/deep:<mode>:auto {{topic_or_target}} --spec-folder={{spec_folder}} --restart --max-iterations={{max_iterations}}` against a bound spec folder. `topic_or_target` is a required recipe parameter, because `:auto` fails fast on a missing research topic or review target and never starts a run.

**How it works**: The operator creates the bot with `/bots:create --recipe deep-loop-sweep`, installs it with `/bots:schedule` and enables it. `--restart` opens a new session and archives the prior packet, which is the fresh-run semantics.
<!-- /ANCHOR:adr-007-decision -->

---

<!-- ANCHOR:adr-007-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Bots recipe (chosen)** | Reuses slot accounting, no backfill and the lease | Depends on a bot child running the command headlessly | 8/10 |
| A deep-loop scheduler or --schedule flag | Self-contained | Duplicates the bots runtime and adds a process | 3/10 |
| A documented crontab line | No code | No duplicate or overlap guard | 4/10 |

**Why this one**: Every guard R52 needs already exists and is tested in the bots runtime.
<!-- /ANCHOR:adr-007-alternatives -->

---

<!-- ANCHOR:adr-007-consequences -->
### Consequences

**What improves**:
- Recurring sweeps with one run per slot and no overlap.

**What it costs**:
- Each fire archives the prior packet. Mitigation: the recipe body and the README name the archive growth.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| A cli-codex child cannot run the deep command headlessly | M | CHK-024 runs one fire before the recipe is called working |
<!-- /ANCHOR:adr-007-consequences -->

---

<!-- ANCHOR:adr-007-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | REQ-006 needs this choice to be buildable |
| 2 | **Beyond Local Maxima?** | PASS | 3 options weighed above |
| 3 | **Sufficient?** | PASS | The chosen option adds no dependency or process |
| 4 | **Fits Goal?** | PASS | It serves the omega recommendation REQ-006 carries |
| 5 | **Open Horizons?** | PASS | The choice is additive and reverts in one commit |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-007-five-checks -->

---

<!-- ANCHOR:adr-007-impl -->
### Implementation

**What changes**:
- `system-skilled-bots/assets/recipes/deep-loop-sweep/`: `bot.txt` and `recipe.json`
- `recipe-gate.vitest.ts` and the gallery README

**How to roll back**: Delete the recipe folder and revert the gate list and README row.
<!-- /ANCHOR:adr-007-impl -->
<!-- /ANCHOR:adr-007 -->

---
<!-- ANCHOR:adr-008 -->
## ADR-008: Use the bot run id as the firing key

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Phase 12 planning worker, pending operator review |

---

<!-- ANCHOR:adr-008-context -->
### Context

omega's `firingKey` names each firing. The bots child receives `SKILLED_BOT_RUN_ID` and the bot run record maps that id to its scheduled slot, but the slot time itself is not passed to the child.

### Constraints

- No change to the bots runtime in this phase.
<!-- /ANCHOR:adr-008-context -->

---

<!-- ANCHOR:adr-008-decision -->
### Decision

**We chose**: record `SKILLED_BOT_RUN_ID` as `trigger.run_id` in the run index rows and read the slot from the bot run record when needed.

**How it works**: `appendRunIndexRow` adds `trigger: { kind: "bot", run_id }` when the variable is set and `{ kind: "operator" }` otherwise.
<!-- /ANCHOR:adr-008-decision -->

---

<!-- ANCHOR:adr-008-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Bot run id (chosen)** | No bots change, links to the slot through the run record | Two lookups to see the slot | 8/10 |
| Export the slot time as a new variable | One lookup | Changes the bots dispatcher for a field the run record already holds | 5/10 |

**Why this one**: Duplicate firing is already refused by the bots slot snapshot, so the key only needs to link, not to dedupe.
<!-- /ANCHOR:adr-008-alternatives -->

---

<!-- ANCHOR:adr-008-consequences -->
### Consequences

**What improves**:
- A scheduled run in the index points back to its fire.

**What it costs**:
- The slot is one step away. Mitigation: `bots status` shows the run record.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| The bots run id format changes | L | The field is stored as an opaque string |
<!-- /ANCHOR:adr-008-consequences -->

---

<!-- ANCHOR:adr-008-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | REQ-006 needs this choice to be buildable |
| 2 | **Beyond Local Maxima?** | PASS | 2 options weighed above |
| 3 | **Sufficient?** | PASS | The chosen option adds no dependency or process |
| 4 | **Fits Goal?** | PASS | It serves the omega recommendation REQ-006 carries |
| 5 | **Open Horizons?** | PASS | The choice is additive and reverts in one commit |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-008-five-checks -->

---

<!-- ANCHOR:adr-008-impl -->
### Implementation

**What changes**:
- `run-index.cjs`: trigger field

**How to roll back**: Drop the trigger field. Rows stay readable.
<!-- /ANCHOR:adr-008-impl -->
<!-- /ANCHOR:adr-008 -->

---
<!-- ANCHOR:adr-009 -->
## ADR-009: Keep the run index as gitignored JSONL with its own reader

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Phase 12 planning worker, pending operator review |

---

<!-- ANCHOR:adr-009-context -->
### Context

Each fan-out run writes `orchestration-summary.json` inside its own spec folder, single-executor runs stage a close-out event and `/deep:loop` derives its stop. `status.cjs` is a session-scoped coverage-graph read with three required flags.

### Constraints

- Concurrent runs may append at once.
- The index must not be committed.
<!-- /ANCHOR:adr-009-context -->

---

<!-- ANCHOR:adr-009-decision -->
### Decision

**We chose**: one append-only `run-index.jsonl` under `<git toplevel>/.skilled/skills/.state/deep-loop/`, written by one `appendFileSync` per row and read by `run-index.cjs list`.

**How it works**: `foldRuns` groups rows by `run_id`. A started fan-out row without a finished row reads `running` when `isLineageAlive(pid)` holds and `interrupted` otherwise. A single-executor row has a null pid, so it reads `interrupted` only when its lock file is gone or stale (`isStaleLoopLock` on `lastHeartbeatIso`) and no finished row exists. A `/deep:loop` row has no process to probe, so it reads `running` until its finished row lands and never reads `interrupted`. A loop reopened by `rollback` and stopped again writes a second finished row, and `foldRuns` keeps the latest one.
<!-- /ANCHOR:adr-009-decision -->

---

<!-- ANCHOR:adr-009-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **JSONL with run-index.cjs list (chosen)** | Cheap, gitignored, sees every runner | One index per checkout | 8/10 |
| A table in the coverage-graph SQLite | Queryable | Ties run bookkeeping to graph migrations | 4/10 |
| Scan every orchestration-summary.json at read time | No new writer | Blind to single and loop runs, slow over many packets | 3/10 |
| Extend status.cjs | One status entry point | Changes a session-scoped contract with three required flags | 3/10 |

**Why this one**: It answers what ran last night for every runner without touching the graph or an existing contract.
<!-- /ANCHOR:adr-009-alternatives -->

---

<!-- ANCHOR:adr-009-consequences -->
### Consequences

**What improves**:
- One command lists recent runs with status, stop reason and cost.

**What it costs**:
- Worktrees keep separate indexes. Mitigation: the README says so.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| A torn line from a killed writer | L | Rows are single writes under 4 KB and the reader skips and counts a torn tail |
<!-- /ANCHOR:adr-009-consequences -->

---

<!-- ANCHOR:adr-009-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | REQ-005 needs this choice to be buildable |
| 2 | **Beyond Local Maxima?** | PASS | 4 options weighed above |
| 3 | **Sufficient?** | PASS | The chosen option adds no dependency or process |
| 4 | **Fits Goal?** | PASS | It serves the omega recommendation REQ-005 carries |
| 5 | **Open Horizons?** | PASS | The choice is additive and reverts in one commit |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-009-five-checks -->

---

<!-- ANCHOR:adr-009-impl -->
### Implementation

**What changes**:
- `runtime/scripts/run-index.cjs`
- `runtime/tests/unit/run-index.vitest.ts`

**How to roll back**: Revert the WP5 commit and delete the gitignored file.
<!-- /ANCHOR:adr-009-impl -->
<!-- /ANCHOR:adr-009 -->

---
<!-- ANCHOR:adr-010 -->
## ADR-010: All three runners write rows, with the loop runner last

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Phase 12 planning worker, pending operator review |

---

<!-- ANCHOR:adr-010-context -->
### Context

R53 asks for one row per run. Fan-out, single-executor and `/deep:loop` runs all count. `loop.cjs` belongs to the parent's chain 002, 003 and 007 (003 after 002, 007 after 003). This phase builds after every other phase, so 007 is built before it starts. The parent spec holds the full build order.

### Constraints

- A `loop.cjs` edit before 007 breaks the chain.
<!-- /ANCHOR:adr-010-context -->

---

<!-- ANCHOR:adr-010-decision -->
### Decision

**We chose**: fan-out, single-executor and `/deep:loop` all write rows, and the `loop.cjs` task is last and blocked until 007 is merged.

**How it works**: Each run kind has one writer pair. `fanout-run.cjs` writes both rows of a fan-out run, and its lineages and root write none. The deep YAML step and `closeOut` write a single-executor run's rows. The `deep-loop.yaml` step and `loop.cjs` write a loop run's rows under one run id, the finished row from `record` or from the final-verify run in `next`. T024 stays `[B]` until `git log` shows 007's commit on `loop.cjs`. The other writers land first.
<!-- /ANCHOR:adr-010-decision -->

---

<!-- ANCHOR:adr-010-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **All three, loop last (chosen)** | Complete answer to what ran | This phase cannot close before 007 | 8/10 |
| Fan-out only | Smallest change | Blind to most runs | 3/10 |
| Fan-out and single-executor | No loop.cjs conflict | Blind to /deep:loop runs | 5/10 |

**Why this one**: An index that omits a whole run kind cannot answer the question it exists for.
<!-- /ANCHOR:adr-010-alternatives -->

---

<!-- ANCHOR:adr-010-consequences -->
### Consequences

**What improves**:
- Every deep run kind appears in one list.

**What it costs**:
- The phase waits on every other phase, 007 among them. Mitigation: the build graph in the parent spec puts this phase last, so no task here races a sibling hunk.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| 007 slips | M | The blocked task is named in tasks.md and the closure statement |
<!-- /ANCHOR:adr-010-consequences -->

---

<!-- ANCHOR:adr-010-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | REQ-005 needs this choice to be buildable |
| 2 | **Beyond Local Maxima?** | PASS | 3 options weighed above |
| 3 | **Sufficient?** | PASS | The chosen option adds no dependency or process |
| 4 | **Fits Goal?** | PASS | It serves the omega recommendation REQ-005 carries |
| 5 | **Open Horizons?** | PASS | The choice is additive and reverts in one commit |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-010-five-checks -->

---

<!-- ANCHOR:adr-010-impl -->
### Implementation

**What changes**:
- `fanout-run.cjs`, `synthesis-closeout.cjs`, the three deep YAML assets and `loop.cjs`

**How to roll back**: Revert the writer hunks one file at a time.
<!-- /ANCHOR:adr-010-impl -->
<!-- /ANCHOR:adr-010 -->

---
<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision. The options are included so the record preserves the full offered choice set.
<!-- /ANCHOR:operator-answers-verbatim -->

---
