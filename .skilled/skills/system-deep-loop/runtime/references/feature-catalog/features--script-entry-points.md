---
title: "runtime/: Script entry points"
description: "Feature catalog for the script entry points category of the runtime skill."
version: 1.4.14.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "convergence.cjs"
  - "deep_loop_graph_convergence"
  - "check convergence decision"
  - "stop allowed stop blocked"
  - "graph-aware loop convergence"
  - "upsert.cjs"
  - "deep_loop_graph_upsert"
  - "upsert graph nodes edges"
  - "iteration graph event file"
  - "store coverage graph records"
  - "query.cjs"
  - "deep_loop_graph_query"
  - "read coverage graph views"
  - "session-scoped graph query"
  - "gaps claims contradictions provenance"
  - "status.cjs"
  - "deep_loop_graph_status"
  - "report graph health"
  - "coverage graph schema version"
  - "graph counts and signals"
  - "append-mode-event.cjs"
  - "append mode event"
  - "mode append gateway"
  - "typed ledger append"
  - "legacy projection refresh"
  - "frontier-admit.cjs"
  - "frontier node store"
  - "frontier-nodes.jsonl"
  - "frontier admission checks"
  - "expansive frontier seed budget"
  - "phased-folder.cjs"
  - "phased folder resolver"
  - "deep-loop run placement"
  - "run must live in a child phase"
  - "follow-up phases at completion"
---

# runtime/: Script entry points

[All features](feature-catalog.md) · [convergence.cjs](#convergencecjs) · [upsert.cjs](#upsertcjs) · [query.cjs](#querycjs) · [status.cjs](#statuscjs) · [append-mode-event.cjs](#append-mode-eventcjs) · [frontier-admit.cjs](#frontier-admitcjs) · [phased-folder.cjs](#phased-foldercjs)

---

## convergence.cjs

Use this script to decide whether a deep-loop run continues or stops. It reads the session's coverage graph and answers CONTINUE, STOP_ALLOWED or STOP_BLOCKED for the session namespace.

### How it works

- Catalogued as F014 in the `runtime/` inventory, in the script entry points group.
- Direct replacement for `deep_loop_graph_convergence`. It emits graph decision bindings.
- The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

#### Depth Mode

- `stopDecisionConfig` reads `depthMode` from the `--depth-mode` flag first, for example `--depth-mode expansive`, or `--depth_mode`, then from `antiConvergence.depthMode` in the config.
- It adds `depthMode: 'expansive'` to the stop-decision config only when the value is `expansive`, so a default run echoes the same config it did before.

#### Frontier Facts

- When the registry carries `frontier.nodes`, the research and review facts gain `frontierOpen`, the count of `open` or `active` nodes, `frontierTotal` and `frontierAnswered`.
- The research facts also gain `fanoutLineage: true` when the config carries `fanout_lineage_artifact_dir`, which only the fan-out runner writes.
- Under expansive depth with a non-empty `registry.frontier.activeNodeId`, the stuck count passed to the decision counts only that node's passes, for research and review alike.

#### Review frontier_drained Candidate

- An expansive review forms the hard stop candidate `frontier_drained` when its frontier holds at least one node, none is open or active, and at least one is answered.
- It is the last check in the review candidate chain, after `all_dimensions_clean` and `composite_converged`.
- A frontier that closed with nothing answered forms no candidate.
- Every other legal-stop gate still applies, so a failed gate still turns it into BLOCKED.

#### Research frontier_drained Candidate

- An expansive research fan-out lineage (`fanoutLineage`) forms the same hard candidate `frontier_drained` when its frontier share holds at least one node, none is open or active, and at least one is answered.
- It comes after `all_questions_answered` and `composite_converged`.
- A single-executor expansive run and a default run never form it.
- The `minIterations` floor still applies, a failed quality guard still turns it into BLOCKED, and the graph decision still settles it.

#### Minimum Iterations Floor

- Once a stop candidate exists, a run below a `minIterations` above 1 returns CONTINUE with `reasonDetail` `minIterationsNotReached`.
- A floor of 0 or 1 does nothing. The floor applies to review as well as research.
- It reads `config.minIterations`, then `antiConvergence.minIterations`, and is capped at `maxIterations`.

#### frontierOpen Veto

- Under `depthMode: 'expansive'`, a stop candidate becomes CONTINUE with `reasonDetail` `frontierOpen` while `frontierOpen` is above 0.
- A research run vetoes only a soft candidate. A review run vetoes any candidate, because a review clean candidate is a hard stop.
- The veto never creates a stop.
- The cap, consecutive failures, stuck recovery, convergence mode `off` (`--convergence-mode off` or `antiConvergence.convergenceMode`), the max-iterations policy and the minimum iterations floor all decide before it.

#### Source Diversity on an Empty Graph

- The research quality guard `sourceDiversity` reports `insufficient` with `passed: false` when the graph reads cleanly but holds no answered QUESTION node.
- `notEvaluated` is kept for a graph read that failed.
- Only a guard whose status is `failed` blocks a stop, so `insufficient` changes no stop decision. The guard just no longer reads as a pass on evidence it never saw.

#### Blocked-Stop Streak

- A BLOCKED decision, from a failed review gate, a failed research quality guard (`reasonDetail` `qualityGuardFailed`) or a graph `STOP_BLOCKED`, becomes STOP with `stopReason` `blockedStop` and `reasonDetail` `blockedStreakReached` once the same sorted blocker set, this pass included, has blocked `stuckThreshold` runs in a row (review 2, research 3).
- `deriveLoopCounters` builds the streak from the `blocked_stop` rows, one per run, ignoring rows at or after `--iteration`.
- A different set restarts it at 1.
- A review pass that records a new finding resets it, and so does a research pass with status `insight` or a `newInfoRatio` at or above the convergence threshold.
- The cap and stuck recovery are checked first, and the stopping pass records no row.

#### Verifier Independence Telemetry

- Every stop decision carries `telemetry.verifierIndependence`, the tenth `stop_decision` field after `inputs`. It counts the distinct executor identities behind each key and changes no decision.
- `status` reads `evaluated` when the facts were read and `notEvaluated` when they were not. A failed graph or a FINDING node with no `iteration` leaves the research facts null, and a review call with no dimension facts has nothing to count.
- `perKey` maps each answered question or reviewed dimension to its identity count, `multiIdentityShare` is the share of keys with two or more identities (`0` when there are no keys), and `singleIdentityKeys` lists the sorted keys with exactly one.
- An identity is the iteration's executor kind and model written `<kind>:<model>` in lower case, `<kind>` alone when the executor row names no model, and `native` when the iteration has no executor row or the state log does not map it, so a native-only run reads one identity per answer.
- No guard, gate or `blockedBy` entry reads the block, so the same input without it produces the same decision.

#### Flag Spellings

- Flags are read as `--kebab-case`, which the parser turns into camelCase.
- A few settings also accept a snake_case flag: `--depth_mode`, `--convergence_mode`, `--sliding_window_size` and `--min_observations`.
- The observation guard turns on with `--observation-threshold-guard` or `--min-observations-guard`, and the improvement-effect trace with `--improvement-effect`, `--improvement-effect-trace` or `--trace-improvement-effect`.
- Every accepted spelling is listed in `CONVERGENCE_FLAGS`.
- The script does not split a `--flag=value` form.

#### Recording a Blocked Stop

- `--record-blocked-stop` makes the command record a blocked research or review stop itself, so a leaf that reads a BLOCKED decision and skips the recording step still leaves a state row.
- It needs `--stop-decision` and `--iteration` as a positive integer.
- When the decision is BLOCKED, the command appends the record through `append-mode-event.cjs`, whether the graph has nodes, is empty or cannot be read.
- For research it builds the `blocked_stop` event row the research workflow sends. The row's `recoveryStrategy` names, when it applies, the iterations that recorded findings but left no FINDING node in the graph, the usual sign of a graph upsert that never ran.
- For review it builds the `deep_review.blocked_stop_recorded` event: scope from the config `sessionId` and `generation`, one gate row per legal-stop gate plus one fail row per graph blocker, finding counts from the registry, `recoveryStrategy` as the first blocked gate in kebab form, and `targetDimensionId` as the dimension the next iteration is steered to, or `all-dimensions-covered` when none is left.
- The payload gains `blocked_stop_record` with `status` `recorded` (plus `eventId` when the gateway returns a receipt), `already_recorded` when the state log already holds a row for this run with the same blocker set, or `failed` with the gateway's `exitCode` and `reason`. A review record also carries `recoveryHint` and `gateResults`.
- A changed blocker set is a new attempt and gets its own row. A failed record exits with the gateway's code, after the decision is printed.

### Limits

- Any flag other than the accepted spellings, and any positional argument, is an input error.
- `--record-blocked-stop` is refused with `--read-only`, and each refusal is an input error.

### Source

| File | Type | Role |
|---|---|---|
| `scripts/convergence.cjs` | Code | Direct replacement for `deep_loop_graph_convergence` and emits graph decision bindings. `buildStopDecision` holds the `frontier_drained` candidate, the `minIterationsNotReached` floor and the `frontierOpen` veto. `stopDecisionConfig` reads `depthMode`. `iterationIdentities`, `answeredQuestionVerifiers` and `dimensionVerifiers` derive the verifier facts that `buildStopDecision` reports as `telemetry.verifierIndependence`. |
| `tests/integration/convergence-script.vitest.ts` | Test | Primary regression coverage for convergence.cjs. |
| `tests/integration/review-depth-convergence.vitest.ts` | Test | Review convergence fixture coverage. |
| `tests/integration/convergence-blocked-stop.vitest.ts` | Test | `--record-blocked-stop`: one row per run and blocker set, a new row for a changed blocker set, a failed command when the gateway refuses, nothing without the flag, the `--read-only` refusal, and the iterations named for a missing graph upsert. |
| `tests/integration/convergence-review-blocked-stop.vitest.ts` | Test | `--record-blocked-stop` for review: one `deep_review.blocked_stop_recorded` event the gateway accepts, no second event for the same run, a block only the graph raises with a fail row for its blocker, a block on an unreadable graph, nothing without the flag, and the target dimension order. |
| `tests/unit/stop-decision.vitest.ts` | Test | Source diversity reported as `insufficient` on a graph with no answered question, without blocking the stop. |
| `manual-testing-playbook/script-entry-points/convergence-script.md` | Playbook | Validates the documented behavior, the JSON stdout, the exit codes and the DB close. |

### Related

- [upsert.cjs](#upsertcjs) stores the graph nodes and edges this decision reads.

---

## upsert.cjs

Use this script when a loop iteration writes coverage graph data. It stores nodes and edges from JSON arrays or iteration graph event files, and it can derive review finding evidence from an iteration's state log and delta.

### How it works

- Catalogued as F015 in the `runtime/` inventory, in the script entry points group.
- Direct replacement for `deep_loop_graph_upsert`. It validates kinds, relations and self-loops.
- The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

#### Review Finding Evidence

- A review upsert can take `--state-log`, `--delta-dir` and `--iteration`.
- `readReviewIterationFindings` reads the iteration's `finding` rows from `{delta-dir}/iter-NNN.jsonl` and the `findingDetails` of that iteration's record in the state log, one entry per finding id.
- A missing delta file reads as no rows. A missing or unreadable state log is an input error.
- `deriveReviewFindingEvidence` turns each finding into one FINDING node.
- When the finding's `file` parses as a `path:line` ref through `parseFindingRef`, it also adds a FILE node for that path and an EVIDENCE_FOR edge from the finding to the file.
- A bare path with no line adds no edge, and a trailing column or range is dropped.
- A derived node never overwrites a node the leaf sent or the graph already stores.

#### Research Finding Evidence

- A research upsert takes the same three flags, which `iteration-graph-upsert.cjs` passes.
- `readResearchIterationEvidence` reads the iteration's `finding` rows from the delta and its `answeredQuestions` from the delta's iteration record, or from the state log when the delta has none.
- When an answered question's text matches a QUESTION node in the stored graph, the batch or the `frontier-nodes.jsonl` store beside the state log, `deriveResearchFindingEvidence` adds one FINDING node per finding row, one SOURCE node and CITES edge per cited file (the line ref is dropped and the quality class is derived from the path) and an ANSWERS edge to each matched question.
- A frontier node not yet in the graph is declared under the frontier mirror's id, which the mirror's own write then replaces.
- Nothing is derived when no question matches or when the leaf declared its own FINDING nodes, and such a call with no other node or edge exits 0 with `skipped`.

#### Reused Finding Ids

- Finding ids are unique only per source.
- When an earlier iteration stored the same id for a finding with a different file and a different title, the new node is keyed `finding:{id}#{iteration}`, so the two findings stay apart.
- With `--state-log` or `--delta-dir` set, `resolveReviewFindingId` folds a leaf-sent FINDING node id onto the node the finding is stored under. It accepts the bare id and prefixed forms such as `finding-`, `FIND-` and `node:finding:`, in any case.
- Edge endpoints that name a known finding fold the same way.
- The iteration's own findings register before the stored ones, so when a reused id was split to `finding:{id}#{iteration}`, the leaf's FINDING node and every edge that names that id land on the new split node, not on the earlier finding.
- A leaf finding node that folds onto a finding this iteration derived keeps its own metadata keys and gains the derived `finding_id`, `file` and `line` it left out, so a later reused-id check can still compare files.

#### Orphan Edges

- On every upsert, an edge whose source or target is declared neither in the batch nor in the stored graph is dropped before the write, because it would fail the foreign key and roll back the batch.
- The output lists the dropped edge ids in `rejectedOrphanEdges` when there are any, and stderr names them.
- The research SOURCE `quality_class` derivation is described in [Source quality class](features--graph-council-and-checks.md#source-quality-class).

### Limits

- The three flags apply to review and research. Each guard throws an INPUT_VALIDATION error, which exits 3: the flags on the context loop type, `--state-log` or `--delta-dir` without a path, `--iteration` without `--state-log` or `--delta-dir`, and an `--iteration` that is not a positive integer.

### Source

| File | Type | Role |
|---|---|---|
| `scripts/upsert.cjs` | Code | Direct replacement for `deep_loop_graph_upsert` and validates kinds, relations and self-loops. Review finding evidence via `readReviewIterationFindings`, `deriveReviewFindingEvidence`, `parseFindingRef` and `resolveReviewFindingId`. Orphan-edge skip into `rejectedOrphanEdges`. |
| `tests/integration/upsert-script.vitest.ts` | Test | Primary regression coverage for upsert.cjs. |
| `tests/integration/review-depth-graph.vitest.ts` | Test | Graph event fixture coverage. |
| `manual-testing-playbook/script-entry-points/upsert-script.md` | Playbook | Validates the documented behavior and the derived review finding evidence. |

### Related

- [convergence.cjs](#convergencecjs) reads the graph this script writes when it decides to stop.
- [query.cjs](#querycjs) reads the same graph.

---

## query.cjs

Use this script to read the session's coverage graph. It prints the view you ask for as JSON on stdout.

### How it works

- Catalogued as F016 in the `runtime/` inventory, in the script entry points group.
- Direct replacement for `deep_loop_graph_query`. It serves gaps, claims, contradictions, provenance and hot nodes through a direct JSON stdout script interface.
- The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

### Source

| File | Type | Role |
|---|---|---|
| `scripts/query.cjs` | Code | Direct replacement for `deep_loop_graph_query` and serves gaps, claims, contradictions, provenance and hot nodes. |
| `tests/integration/query-script.vitest.ts` | Test | Primary regression coverage for query.cjs. |
| `manual-testing-playbook/script-entry-points/query-script.md` | Playbook | Validates the documented behavior, the JSON stdout, the exit codes and the DB close. |

### Related

- [upsert.cjs](#upsertcjs) writes the graph this script reads.
- [status.cjs](#statuscjs) reports the health of the same graph.

---

## status.cjs

Use this script to check the health of the session's coverage graph. It reports the counts, the schema version, the DB size and the current signals.

### How it works

- Catalogued as F017 in the `runtime/` inventory, in the script entry points group.
- Direct replacement for `deep_loop_graph_status`. It reports counts, schema, DB size and signals for the session namespace.
- The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

### Source

| File | Type | Role |
|---|---|---|
| `scripts/status.cjs` | Code | Direct replacement for `deep_loop_graph_status` and reports counts, schema, DB size and signals. |
| `tests/integration/status-script.vitest.ts` | Test | Primary regression coverage for status.cjs. |
| `tests/lifecycle/db-open-close.vitest.ts` | Code | DB close behavior after script calls. |
| `manual-testing-playbook/script-entry-points/status-script.md` | Playbook | Validates the documented behavior, the JSON stdout, the exit codes and the DB close. |

### Related

- [query.cjs](#querycjs) reads the views this script reports on.

---

## append-mode-event.cjs

Use this script to append an event to a mode's state log, the sanctioned way every canonical record reaches it.

### How it works

- Catalogued as F055 in the `runtime/` inventory, in the script entry points group.
- The gateway authorizes a mode event against the mode's durable authority record, appends it to the typed ledger behind a fence, returns a receipt, and refreshes the legacy projection so existing consumers keep reading the same file.
- This path writes no authority record. Authority is moved separately by the flip, so the gateway behaves identically before a cutover and after modes reach `new_authoritative_final`. Each append authorizes against whatever durable record the mode already holds.
- In review mode it also takes the bare canonical iteration record a review worker hands over (`"type":"iteration"`, no `stem`), records it whole under `deep_review.iteration_recorded`, and the refreshed state log carries it back as the same row with one change: its `timestamp`.
- The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

#### Legacy Rows Get a Gateway-Minted Identity

- A legacy research row or legacy review row (`type` of `iteration`, `iteration_start` or `event`), the shape a model writes, does not choose its own identity.
- The gateway drops the row's `eventId`, `idempotencyKey`, `producer`, `authorityEpoch`, `streamId`, `streamSequence`, `correlationId`, `causationId` and `recordedAt` (and their snake_case forms) and mints them: an `event-<uuid>` id, the key `deep-research:input:<sha256>` derived from the row as sent, producer `deep-loop-cli`, the admission epoch, the stream id `<mode>-ledger` and the sequence after the ledger head, a fresh correlation id, no causation id, and a recorded time from the gateway clock.
- None of them is kept as a claim, because `claimedTimestamp` is the only claim field.
- A row that reused an earlier row's key or id therefore cannot pass as its retry or collide with it, and an identical row appended twice is still stored once.

#### Rows with a Stem or an event_type

- A row with a `stem` or an `event_type` gets the same strip, with two fields kept: the event id and idempotency key the caller names.
- The reducer and the review workflow name those two on purpose, so that a re-emitted row is recognized as the same event, and no leaf writes these rows. Such a row also keeps its own `occurredAt`.
- A canonical envelope (a row carrying `canonicalDigest`, `canonicalBytes`, `identity` and `envelope`) passes through as handed over, because stripping it would break its digest.

#### Iteration Rows Are Timed by the Gateway Clock

- A model writes the iteration row, so the time on it is a claim, not the row time.
- The gateway times every research iteration row (`deep_research.iteration_completed`) and every review `"type":"iteration"` record from its own clock, and ignores an `occurredAt` or `occurred_at` the row carries.
- The stamp the model wrote is kept as a claim. A research row's UTC `timestamp` moves to `claimedTimestamp` in the event data. A review record is stored whole, its own `timestamp` included.
- For both, the projected state-log row carries the gateway time as `timestamp` and the model's stamp as `claimedTimestamp`.
- A research stamp that is not a UTC instant is dropped with a warning. Every other row keeps its own timestamp.

#### Flags

- Flags: `--mode` (required), the run directory as `--run-directory`, `--run-dir` or `--spec-folder` (one is required), the event file as `--event-json` or `--event-json-path` (one is required), and an optional `--policy-id`, which defaults to `<mode>-append-policy`.

### Limits

The script prints one JSON object on stdout and exits with one of four codes.

| Exit | Meaning |
|---|---|
| `0` | The gateway appended the event (`ok: true`). |
| `1` | The event JSON could not be read or parsed (`code: INPUT_ERROR`), or any other thrown error (`code: RUNTIME_ERROR`): a missing required flag, a positional argument, an unsupported mode, a row shape the gateway does not recognize or a refused legacy row. |
| `2` | Authority denied the write (`code: AUTHORITY_DENIED`), an authority flip could not be bound (`code: BINDING_FAILED`), or the gateway returned `ok: false`, such as `IDEMPOTENCY_CONFLICT` or a projection refusal. |
| `3` | An unknown flag (`code: INPUT_VALIDATION`). |

- The bootstrap parent that loads the TypeScript runtime exits `130` on SIGINT, `143` on SIGTERM and `1` on any other signal.
- A reused key with other content is refused as `IDEMPOTENCY_CONFLICT`, and the CLI writes the reason to stderr.

### Source

| File | Type | Role |
|---|---|---|
| `scripts/append-mode-event.cjs` | Code | Authorizes a mode event against the mode's durable authority record, appends it to the typed ledger behind a fence, returns a receipt, and refreshes the legacy projection. |
| `tests/unit/mode-append-gateway.vitest.ts` | Test | Primary regression coverage for append-mode-event.cjs. 11 tests, and its fixture pins authority at `legacy_authoritative` and asserts the legacy projection is refreshed. |
| `tests/unit/append-mode-event-legacy-seam.vitest.ts` | Test | Research iteration rows timed by the gateway clock, with the model's stamp kept as `claimedTimestamp`. A model-written research or review row's event id, idempotency key, producer and epoch are minted by the gateway. A row's own stream id, sequence, correlation, causation and recorded time are replaced by the gateway's on the stem, event_type, legacy research and review-record branches. An identical model-written row appended twice is stored once. A reused key with other content is refused as `IDEMPOTENCY_CONFLICT`. |
| `tests/unit/append-mode-event-cli.vitest.ts` | Test | Review iteration records timed by the gateway clock, with the model's stamp kept as `claimedTimestamp`. |
| `scripts/check-protocol-append-sites.cjs` | Test | Fails any workflow asset whose appends are undeclared or uncounted. |
| `manual-testing-playbook/script-entry-points/append-mode-event-script.md` | Playbook | Validates the receipt shape, the exit codes and the legacy projection refresh. |

---

## frontier-admit.cjs

Use this script to run the expansive frontier node store. The orchestrating workflow calls it. Leaves only propose, and they never call it.

### How it works

- It belongs to the script entry points group and owns the expansive frontier node store: it seeds depth-1 nodes, admits or prunes leaf proposals through seven ordered checks, closes nodes, renders the frontier prompt block and projects the store to graph events.
- The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

#### Commands

- The CLI takes one command and value flags. The commands are `seed`, `admit`, `close`, `graph`, `block`, `budget` and `scope`.
- Every command needs `--artifact-dir`. `--target research|review` picks the loop, and it defaults to `research`.
- Research reads `deep-research-config.json` and review reads `deep-review-config.json`. A missing config means the defaults apply. A config that exists but cannot be read or parsed is an error.
- `seed --input <file>` reads a JSON array of candidates and places each one at depth 1 under the synthetic `root`. `--max-iterations-source` says where the run's budget came from, and it defaults to `default`. `--max-iterations <N>`, a positive integer, is the bound budget and wins over the root config's `maxIterations`, because a fan-out seed runs before its root config is written.
- `admit --input <file>` reads the `frontier_proposal` rows of an iteration delta and runs them through admission.
- `close --node-id <id> --status <status>` appends a new row for that node with the given status and an optional `--reason`. The status must be `active`, `answered`, `blocked`, `exhausted`, `abstained` or `pruned`.
- `graph --output <file>` writes the graph projection of the store.
- `block` prints the frontier prompt block. Research needs `--focus-file <file>`, a file holding the focus line. The workflow writes it with its file tool, so the focus text, which can carry a question a leaf proposed, never reaches a shell argument. `--focus` is gone. Review needs `--node-id` and takes an optional `--dimension`.
- `budget` sizes a defaulted expansive budget from the seed (`seedBudget` with source `default`), writes `maxIterations` into the target's config by temp-file rename when it differs, and prints `{derivedMaxIterations, growthSlots, warning?}`. A missing config exits 2. `step_frontier_budget` in both workflows runs it.
- `scope` writes `git diff --name-only <range> -- <pathspec>` into `reviewScopeFiles` for a commit-range review target and prints `{touchedFiles, range, pathspec}` or `{skipped}`. `step_frontier_scope` runs it right after config creation, on every fan-out lineage too. A target that is not a commit range is left untouched.
- `seed`, `admit` and `close` also take `--iteration`, a non-negative integer. `seed` and `admit` take `--known-texts`, a file that must hold a JSON array of question texts that count for dedupe.
- The record commands print one JSON result, and so does `budget`. `block` prints raw prompt text.
- Warnings go to stderr with the prefix `[frontier-admit]` and leave the exit at 0. `seed` reports its budget line there. `admit` reports each delta line it could not parse and skipped.
- `readNodeStore` reports each node-store line it could not parse and skipped as `[frontier-admit] warning: skipped frontier-nodes.jsonl line N: ...`.

#### Node Store

- The store is `frontier-nodes.jsonl` in the artifact directory. It is append-only, one JSON object per line, and the last row per `nodeId` wins.
- `readNodeStore` skips a torn or malformed line, reports its file and line on stderr, and the rows after it still count.
- A store that exists but cannot be read is an error, never an empty frontier.
- Node ids take the form `F-{depth}-{NNN}`.
- A research admission also appends one row to `inbox.jsonl` with `origin` `frontier`. A review run writes no inbox row. The store alone queues its nodes.

#### Admission Checks

`checkProposal` runs seven checks in a fixed order. The first one that fails prunes the proposal, and its name becomes the prune reason.

1. `relevance` fails a proposal with no question, no evidence or no usable scope. It also fails a parent that is not in the store or was pruned, and a question, or any scope entry, longer than 500 characters.
   - Before the checks run, admission replaces every control character (U+0000-U+001F, U+007F) in the question and scope with a space and collapses repeated spaces, so the stored row, the focus line and the inbox text never carry a newline.
   - On review, a file-list target narrows relevance to scopes inside that target: every word of a scope entry must lie inside, so free text after an in-target path fails.
   - A target that holds a revision range (`base..tip` or `base...tip`) anywhere, even with a label around it such as `commit range base..tip (label)`, narrows it to the files the range touches, read from `reviewScopeFiles` as one list or as named lists by kind.
   - An open-ended range such as `main..`, `..HEAD` or `origin/main...` reads as a range. A token with a `../` or `/..` path segment is never read as a range.
   - A token that names a file or directory on disk, resolved against the working directory, is a path, so an existing `docs/notes..v2.md` is not a range, while slashed refs such as `origin/main..HEAD` or `feature/x...main` still are. A missing path of that shape reads as a range.
   - A `.` or `./` target names the repo root, which holds every path that does not climb out of it, and a glob entry such as `src/**/*.ts` is bounded by the directory before its first glob segment.
2. `dedupe` fails a question whose normalized key matches any stored node, in any status, or any known text. The key is NFKC-normalized and lowercased, keeps the letters, digits and combining marks of every script, and collapses every other run to one space. A leading id such as `Q3:` or `F-1-001:` is dropped before the match.
3. `depth` fails a proposal past `maxDepth`.
4. `fanout` fails a parent that already holds its child cap.
5. `node-cap` fails when the live node count has reached the run-wide node cap. The seed pass skips this check.
6. `budget` fails a proposal whose `budget` is above the budget its parent recorded. A proposal budget must be a positive whole number. Anything else reads as no budget. An admitted proposal keeps its `budget` on the row for that reason. The root records no budget, so a depth-1 proposal is never budget-checked.
7. `cycle` fails a proposal whose parent chain loops or runs past the depth cap.

#### Seeding

- A run is seeded once. When the store already holds a depth-1 node, `seed` returns `skipped: 'already-seeded'`.
- The seed pass answers to the root-children cap but is exempt from the run-wide node cap.
- The root-children cap is the larger of the per-node cap and 6 for research or 8 for review.
- A review candidate may carry its own `pruneReason`, and it is stored as pruned with that reason. Research ignores the field.

#### Caps And Budget

- `readCaps` returns `maxDepth` (default 3), `maxChildrenPerNode` (default 6), `maxRootChildren` and `maxFrontierNodes`.
- The node cap is half of the config's `maxIterations`, never below 1, or 10 when no `maxIterations` is set. `expansiveDepth.maxFrontierNodes` overrides it.
- `seed` returns the result of `seedBudget` with the admission result. Only a `default` budget source derives a budget. Any other source keeps the configured value, even below the derived one.
- `expansiveBudget` derives `min(24, max(loopDefault, 2 × perNode × (S + maxDepth − 1)))`. S is the count of live depth-1 nodes.
- The loop default is the config's `maxIterations` when set, else 10 for research and 7 for review. Per-node cost is 1 for research.
- For review the per-node cost is the size of the reducer's dimension universe (`buildDimensionUniverse`): the canonical four less traceability when `reviewDimensions` leaves it out, plus each distinct custom name in that list, so never below three.
- When S is 0 the loop default stays.
- The result also holds `growthSlots`, the node cap left past depth 1, and a `warning` when none is left.
- The CLI writes the budget line to stderr from `seed`, and `budget` prints the same fields as JSON on stdout after it writes the config.

#### Prompt Block

- `renderFrontierBlock` builds the FRONTIER block a leaf prompt carries.
- Research finds the node from a focus string that starts `Frontier node <id>`. Review takes the node id directly.
- The block names the node, its depth and scope, and how many `frontier_proposal` rows the leaf may append.
- That slot count is the smaller of the node's free child slots and the free run-wide slots.
- A node at the depth cap or with no slot left is told not to propose children.
- An unknown or closed node gets an empty block.

#### Graph Projection

- `buildFrontierGraphEvents` turns the store into coverage graph events.
- An open, active or answered node becomes a QUESTION node.
- An exhausted, blocked or abstained node is re-kinded to a CLAIM with `verification_status` `closed`, so an unanswered close does not hold question coverage down.
- Pruned nodes are not written.
- A child links to its written parent with a DERIVED_FROM edge.
- `graph` writes the events as one JSON array, the shape `upsert.cjs` parses.

### Limits

- Any error goes to stderr, prefixed `[frontier-admit]`, and exits 2.
- A node admission pruned can be closed only as `pruned`, since it never reached the inbox.
- A node already closed as `answered`, `blocked`, `exhausted` or `abstained` accepts only a repeat of that status, so a settled node never reopens through `close`.
- A pruned proposal is still written to the store with status `pruned` and its reason. It never reaches the inbox.

### Source

| File | Type | Role |
|---|---|---|
| `scripts/frontier-admit.cjs` | Code | Frontier node store and its CLI. `checkProposal`, `admitProposals`, `seedNodes`, `closeNode`, `readCaps`, `expansiveBudget`, `seedBudget`, `writeSeedBudget`, `renderFrontierBlock` and `buildFrontierGraphEvents`. |
| `tests/unit/frontier-admit.vitest.ts` | Test | Check order and prune reasons, seeding, close, graph projection, block rendering, focus-file block CLI with shell metacharacters, proposal text limits, torn-row warning, budget CLI, node cap and seed budget. |
| `tests/unit/frontier-admit-review.vitest.ts` | Test | Review target relevance including commit range with surrounding text, review seeding and root cap, review block and the dimension-scaled budget. |
| `manual-testing-playbook/script-entry-points/frontier-admit-script.md` | Playbook | DLR-065: the CLI seeds, admits with a prune reason, closes and refuses to revive a pruned node. |

### Related

- [convergence.cjs](#convergencecjs) reads the frontier facts this store feeds.
- [upsert.cjs](#upsertcjs) stores the graph events this script projects.

---

## phased-folder.cjs

Use this script before a deep-loop run starts and when it completes. It places every deep-loop run in a child phase of a phase parent and appends the follow-up phases a run's conclusion calls for. `/deep:research`, `/deep:review` and `/deep:loop` all call it, so the placement rule lives in one place for the three commands.

### How it works

- Catalogued as F056 in the `runtime/` inventory, in the script entry points group.
- `resolve --mode research|review|loop --candidate <path>` reads the folder the operator named and prints one JSON decision.
- A track root or a new `NNN-name` path gets a new phase parent with the run as its first child (`create-parent`).
- A phase parent gets its next child (`create-child`).
- A phase child named for that mode's run is kept (`use`), and any other phase child gets a sibling under the same parent (`create-sibling`).
- A folder that already holds a run of that mode resumes in place, and a phase parent holding such a run resumes only under `--resume`.
- A plain packet is refused (`refuse`) rather than converted, because a standard packet may not gain phase children. A missing candidate answers `needs-folder`.
- `--topic` names the new child, and `--apply` creates the folders through `create.sh`.
- `followups --parent <phase parent> --phase "<name>::<description>"` appends one to four follow-up phases when a run completes, at `--level 1|2|3`, and writes only under `--apply`.
- Each command workflow re-checks the bound folder at its first step and stops with "Phased folder required" when the folder is not a run child, so nothing is written to a plain packet.
- The exit code is 0 on a decision the caller can act on, 2 on `refuse` or `needs-folder`, 1 when creating a folder failed and 64 on a usage error.

### Source

| File | Type | Role |
|---|---|---|
| `scripts/phased-folder.cjs` | Code | Resolves the run folder and appends follow-up phases. |
| `.skilled/commands/deep/assets/deep-research.yaml` | Config | Re-checks the bound folder and appends the research follow-up phases. |
| `.skilled/commands/deep/assets/deep-review.yaml` | Config | Re-checks the bound folder and appends the remediation phases. |
| `.skilled/commands/deep/assets/deep-loop.yaml` | Config | Re-checks the bound folder and appends the loop's follow-up phases. |
| `tests/unit/phased-folder.vitest.ts` | Test | Primary regression coverage for phased-folder.cjs. |
| `manual-testing-playbook/script-entry-points/phased-folder-script.md` | Playbook | Resolves a track root, a plain packet and no folder, and tries a follow-up on a plain packet. |
