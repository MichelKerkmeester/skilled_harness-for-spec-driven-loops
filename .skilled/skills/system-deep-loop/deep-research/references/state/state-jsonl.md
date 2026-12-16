---
title: Deep Research JSONL State Reference
description: Config, iteration, event, lineage, graph, and blocked-stop records for deep-research state logs.
trigger_phrases:
  - "research state jsonl"
  - "research config record"
  - "research iteration records"
  - "research negative knowledge"
  - "research graph events"
  - "research event records"
importance_tier: normal
contextType: implementation
version: 1.14.9.0
---

# Deep Research JSONL State Reference

`deep-research-state.jsonl` is append-only. Each line is one JSON object. The first line is normally the config record, followed by iteration and event records.

---

## 1. OVERVIEW

### Purpose

Define the append-only JSONL records used by deep-research config, iteration, lifecycle, graph, pause, stuck-recovery, and blocked-stop state.

### When to Use

Load this reference when validating state logs, adding event records, reconstructing a packet, or mapping legacy stop labels to current values.

### Core Principle

Raw JSONL is append-only evidence. Reducer-owned files derive from it, but they do not replace it.

### How Records Get Written

Canonical records are written by calling the append gateway, not by writing to the file:

```bash
node .skilled/skills/system-deep-loop/runtime/scripts/append-mode-event.cjs \
  --mode research \
  --run-directory <spec folder> \
  --event-json <path to one JSON record>
```

The gateway authorizes the write against the mode's durable authority record, serialises it behind
the ledger fence, returns a receipt, and refreshes this file from the ledger. Exit `0` means the
record is durable; exit `2` means it was refused and the refusal names the check that failed.

Writing to `deep-research-state.jsonl` directly bypasses all four of those properties. Two writers
with no shared ordering can interleave, and a record nobody authorized carries no receipt, so a
later reader cannot tell an accepted record from an invented one. The file below remains the
readable surface — six consumers depend on it — but under ledger authority it is a projection of the
ledger rather than the place writes land.

That split is authority-dependent: while the mode's authority record still names the legacy writer
(`authority-deep-research.json`, state `legacy_authoritative`), this file is the authoritative target
and no ledger backs it; the projection relationship begins when the record moves to
`new_authoritative_reversible` or `new_authoritative_final` with `selectedWriter: "dark"`. The
registered stems and their producer census live in `state-format.md` section 7, and
`.skilled/skills/system-deep-loop/runtime/scripts/check-ledger-stem-producers.cjs` fails when the
census and the emitter surface on disk disagree.

---

## 2. CONFIG RECORD

The config record captures the initialized loop contract.

```json
{
  "type": "config",
  "topic": "API response time optimization",
  "maxIterations": 10,
  "convergenceThreshold": 0.05,
  "stuckThreshold": 3,
  "specFolder": "028-auto-deep-research",
  "createdAt": "2026-05-24T00:00:00Z"
}
```

The full config file also stores executor, lineage, reducer, capability matrix, pause sentinel, archive, and file-protection settings.

A ledger projection rebuilds this row thin — only `type`, `topic`, `maxIterations`, `generation`, and `timestamp` — so a refresh that would replace the row while dropping keys from an existing `type: "config"` first line is refused (`ATTRIBUTION_COLLAPSE`) rather than published. Move or migrate the legacy row deliberately before cutting the mode over.

A legacy config row sent through the gateway must carry `generation` and `maxIterations` as non-negative whole numbers, `topic` as a string and `executor` as a string or an object. A count written as a plain digit string such as `"10"` is carried as that number with a warning. Any other wrongly typed field is refused with `run-initialized-fields-mistyped:<field>`, so fix that field in the row and send it again.

---

## 3. ITERATION RECORDS

```json
{
  "type": "iteration",
  "iteration": 1,
  "status": "complete",
  "focus": "Initial broad survey",
  "findingsCount": 5,
  "newInfoRatio": 1.0,
  "noveltyJustification": "First pass; all findings are new to this packet",
  "keyQuestions": ["What causes latency?"],
  "answeredQuestions": ["What causes latency?"],
  "timestamp": "2026-05-24T00:05:00Z",
  "durationMs": 45000
}
```

| Field | Required | Notes |
|-------|----------|-------|
| `type` | Yes | `iteration` |
| `iteration` | Yes | 1-indexed iteration number. The fan-out stop-policy validator reads only this field |
| `run` | Legacy | Older name for `iteration`. Readers still accept it; new records write `iteration` |
| `status` | Yes | See status values below |
| `focus` | Yes | Single focus investigated |
| `findingsCount` | Yes | Number of findings reported |
| `newInfoRatio` | Yes | Novelty score used by convergence |
| `noveltyJustification` | Recommended | One-sentence explanation of the ratio |
| `keyQuestions` | Recommended | Questions considered during this iteration |
| `answeredQuestions` | Recommended | Questions answered by evidence |
| `ruledOut` | Optional | Negative knowledge entries |
| `graphEvents` | Optional | Coverage graph mutations |
| `timestamp` | Yes | The row time. The iteration writes it, but a row recorded through the append gateway is timed by the gateway clock: the ledger event and the projected row take the append time, and a time field on the row, including `occurredAt` or `occurred_at`, never sets it |
| `claimedTimestamp` | Projected | The `timestamp` the iteration wrote, kept beside the gateway time as a claim in the ledger event data and on the projected row, so a wrong or future stamp stays visible without timing the row. A stamp that is not a UTC instant is not kept, and the gateway reports a warning |

Only the iteration row is timed this way. Other rows that carry their own UTC `timestamp` keep it.

Event records in §7 keep their own `run` field, which names the iteration the event occurred in.

Status values:

| Status | Meaning |
|--------|---------|
| `complete` | Normal evidence-gathering iteration |
| `timeout` | Time/tool budget exceeded |
| `error` | Tool, parse, or unexpected failure |
| `stuck` | No new information and no clear next direction |
| `insight` | Low ratio but important conceptual breakthrough |
| `thought` | Analytical-only iteration; excluded from stuck and signal math |

---

## 4. CONVERGENCE SIGNAL FIELDS

When the composite algorithm runs, the iteration may include signal values:

```json
{
  "type": "iteration",
  "iteration": 5,
  "convergenceSignals": {
    "rollingAvg": 0.12,
    "madScore": 0.08,
    "entropyCoverage": 0.71,
    "compositeStop": 0.42
  }
}
```

Signal rules live in `../convergence/convergence-signals.md`.

---

## 5. NEGATIVE KNOWLEDGE

Use `ruledOut` to preserve eliminated approaches.

```json
{
  "type": "iteration",
  "iteration": 3,
  "status": "complete",
  "ruledOut": [
    {
      "approach": "HTTP/3 multiplexing",
      "reason": "No server-side support in target environment",
      "evidence": "file:docs/protocols.md:42"
    }
  ]
}
```

Ruled-out directions should also appear in strategy and synthesis outputs.

---

## 6. GRAPH EVENTS

`graphEvents` records coverage graph mutations from an iteration.

```json
{
  "type": "iteration",
  "iteration": 4,
  "graphEvents": [
    {"type": "question", "id": "q-reconnect", "label": "How should reconnect work?"},
    {"type": "finding", "id": "f-backoff", "label": "Exponential backoff is required"},
    {"type": "edge", "from": "f-backoff", "to": "q-reconnect", "relation": "ANSWERS"}
  ]
}
```

Valid node types are `question`, `finding`, `claim`, and `source`; `edge` records connect nodes. IDs must be unique within a single `(specFolder, loopType, sessionId)` namespace. Reusing the same logical ID across independent sessions is allowed because the coverage graph uses a composite key.

---

## 7. EVENT RECORDS

Lifecycle event:

```json
{
  "type": "event",
  "event": "resumed",
  "mode": "research",
  "sessionId": "dr-2026-05-24T00-00-00Z",
  "parentSessionId": "dr-2026-05-24T00-00-00Z",
  "lineageMode": "resume",
  "continuedFromRun": 4,
  "generation": 1,
  "archivedPath": null,
  "timestamp": "2026-05-24T00:00:00Z"
}
```

Blocked stop event, as `convergence.cjs` sends it to the append gateway:

```json
{
  "type": "event",
  "event": "blocked_stop",
  "mode": "research",
  "run": 7,
  "blockedBy": ["source_diversity_guard"],
  "gateResults": {
    "convergence": { "pass": false, "score": 0.42 },
    "keyQuestionCoverage": { "pass": true, "answered": 4, "total": 4 },
    "evidenceDensity": { "pass": false, "sources": 1.00 }
  },
  "recoveryStrategy": "Source diversity (1.00) is below the blocking threshold (1.5). STOP is blocked until diverse sources cover key questions.",
  "timestamp": "2026-05-24T00:00:00Z",
  "sessionId": "dr-2026-05-24T00-00-00Z",
  "generation": 1
}
```

The gateway keeps the blocker ids and the recovery strategy, so the row the state log holds after projection is thinner:

```json
{
  "type": "event",
  "event": "blocked_stop",
  "run": 7,
  "iteration": 7,
  "blockedBy": ["source_diversity_guard"],
  "stopReason": "legacy-blocked-stop",
  "recoveryStrategy": "Source diversity (1.00) is below the blocking threshold (1.5). STOP is blocked until diverse sources cover key questions.",
  "timestamp": "2026-05-24T00:00:00Z"
}
```

`convergence.cjs` writes this row itself. The workflow's convergence step passes `--record-blocked-stop` with `--stop-decision` (live run only; a dry run passes `--read-only` instead, so it appends no blocked-stop row, persists no snapshot and writes no observability event), and on a `BLOCKED` decision the script appends the row through the append gateway. It writes once per run and blocker set: a recomputed decision for a run whose state log already holds a row with the same `run` and `blockedBy` writes nothing, and a changed blocker set writes a new row. A failed quality guard writes this row too, with the failed guards in `blockedBy`. `recoveryStrategy` is the first blocker's description, or "Collect deeper graph evidence before stopping." when that blocker has none; for a failed guard it is `Clear the failed quality guards before stopping: <guard> (<violations>).` When iterations recorded findings but left no FINDING node in the graph, it also names them, which points at a graph upsert that did not run for them. `generation` is omitted when the config lineage has none. The flag needs loop type `research`, `--stop-decision` and a positive `--iteration`, and it is refused with `--read-only`.

The loop counters rebuild a blocked streak from these rows. A run's last row stands for that run, a row whose sorted `blockedBy` set matches the one before it adds one, a different set restarts at one, and an evidence-bearing iteration with status `insight` or a `newInfoRatio` at or above the convergence threshold resets it. Once the streak, the current pass included, reaches `stuckThreshold` (3 by default), the decision is STOP with `stopReason` `blockedStop` and `reasonDetail` `blockedStreakReached` instead of another BLOCKED. That stopping pass writes no `blocked_stop` row; the synthesis takes `blockedStop` as its stop reason. The iteration cap is checked first.

Pause event:

```json
{
  "type": "event",
  "event": "userPaused",
  "mode": "research",
  "run": 7,
  "stopReason": "userPaused",
  "sentinelPath": "research/.deep-research-pause",
  "timestamp": "2026-05-24T00:00:00Z"
}
```

Stuck recovery event:

```json
{
  "type": "event",
  "event": "stuckRecovery",
  "mode": "research",
  "run": 7,
  "stopReason": "stuckRecovery",
  "fromFocus": "Connection pooling",
  "toFocus": "Transport alternatives",
  "strategy": "try_opposites",
  "timestamp": "2026-05-24T00:00:00Z"
}
```

Idea observation event:

```json
{
  "type": "event",
  "event": "idea_observed",
  "mode": "research",
  "run": 7,
  "ideaId": "idea-cache-stampede",
  "idea": "Investigate cache stampede mitigation as a follow-up focus",
  "category": "ideas",
  "source": "iteration-007.md",
  "timestamp": "2026-05-24T00:00:00Z"
}
```

Leaf agents may record `idea_observed` through the gateway for promising tangents. They must not record `idea_promoted`; promotion is reducer-owned.

Idea promotion event:

```json
{
  "type": "event",
  "event": "idea_promoted",
  "mode": "research",
  "run": 8,
  "ideaId": "idea-cache-stampede",
  "idea": "Investigate cache stampede mitigation as a follow-up focus",
  "category": "ideas",
  "observationCount": 2,
  "minIdeaObservations": 2,
  "firstObservedRun": 6,
  "lastObservedRun": 7,
  "timestamp": "2026-05-24T00:02:00Z"
}
```

The reducer emits `idea_promoted` once per idea after replay shows `observationCount >= minIdeaObservations`. `minIdeaObservations` defaults to `2` and is clamped to the inclusive range `1..10`.

Rejected idea event:

```json
{
  "type": "event",
  "event": "idea_rejected",
  "mode": "research",
  "run": 7,
  "ideaId": "idea-cache-stampede",
  "idea": "Investigate cache stampede mitigation as a follow-up focus",
  "category": "ideas",
  "reason": "Already rejected by environment evidence",
  "timestamp": "2026-05-24T00:00:00Z"
}
```

`idea_rejected` durably suppresses the matching promoted idea and also enters the reducer-owned rejected-pattern cache. Use `category: "general"` only when the rejection should suppress matching text across next-focus, recovery, and ideas candidates.

Rejected idea removal event:

```json
{
  "type": "event",
  "event": "idea_rejected_removed",
  "mode": "research",
  "pattern": "Retry HTTP/3 as the primary latency fix",
  "category": "next-focus",
  "timestamp": "2026-05-24T00:00:00Z"
}
```

Rejected idea reset event:

```json
{
  "type": "event",
  "event": "idea_rejected_reset",
  "mode": "research",
  "reason": "Operator wants previously rejected ideas eligible again",
  "timestamp": "2026-05-24T00:00:00Z"
}
```

The reducer derives a bounded active rejected-pattern cache from these events. `idea_rejected` adds or refreshes one pattern, `idea_rejected_removed` removes a single matching pattern or id, and `idea_rejected_reset` clears the active cache. Legacy `ideaRejected`, `ideaRejectedRemoved`, and `ideaRejectedReset` rows remain replayable for existing state logs, and the projection writes each one back under the name it was recorded with. The active cache is capped at 100 entries; when more are added, the oldest active entry is evicted and the reducer emits a warning.

Candidate checks compare normalized exact text first, then apply fuzzy matching only when the candidate category is compatible with the rejected category. Omit `category` for a general rejection that can suppress candidates across next-focus, recovery, or ideas surfaces.

When every candidate matches an active rejected pattern, the workflow halts for operator input. In a ledger-backed run, one with a `deep-research-ledger/frames` folder beside the state log, the next projection replaces a hand-edited state log, so record the removal or reset through the append gateway. Write the row to a file, then hand it over:

```bash
node .skilled/skills/system-deep-loop/runtime/scripts/append-mode-event.cjs \
  --mode research \
  --run-directory <artifact dir> \
  --event-json <file holding the idea_rejected_removed or idea_rejected_reset row>
```

The row takes the shapes shown above with a UTC `timestamp`. Exit `0` means the row is durable. Rerun the reducer before resuming so the rejected-pattern cache reflects it.

Graph convergence event shape lives in `../convergence/convergence-graph.md`.

---

## 8. NORMALIZATION

Emission-time normalization maps legacy labels into canonical `stopReason` values before persistence. The mapping lives in `../convergence/convergence.md`.

Malformed lines are handled by the reducer according to its strict/lenient mode. Fault tolerance and reconstruction are documented in `state-reducer-registry.md`.

---

## 9. DELTA ROWS AND THE EVIDENCE SIDECAR

A delta file, `deltas/iter-NNN.jsonl`, holds the iteration's own records: the iteration row plus its finding, invariant, observation, edge and ruled_out rows. The leaf writes it. Three of its fields are declarations the runner checks instead of trusting, and the runner answers them in a sidecar per accepted iteration.

### Leaf Declarations

```json
{"type":"iteration","iteration":3,"evidenceUse":{"benchmarkGold":false,"privateData":false,"note":"Synthetic fixture data"}}
{"type":"finding","id":"f-iter003-001","iteration":3,"sources":["src/retry.ts"],"citations":[{"ref":"src/retry.ts:12-14","quote":"const attempts = retries + 1;"}],"oracleKind":"citation"}
```

| Field | Row | Notes |
|-------|-----|-------|
| `citations` | finding | `[{ref, quote, snapshot?}]`. `ref` is `<repo-relative path>:<start>-<end>` or a URL. `quote` is verbatim text from the cited lines, because a path that resolves proves only that the lines exist. `snapshot` names a leaf-written page copy under `{artifact_dir}/source-snapshots/iter-NNN/`; the runner redacts it in place, hashes the rewritten bytes and keeps the file untracked |
| `oracleKind` | finding | One of `execution`, `static_analysis`, `citation`, `external`, `model_judgment`, `benchmark` or `human_review`. A declaration only: the runner derives the trust tier from it and ignores any tier the leaf writes |
| `evidenceUse` | iteration | `{benchmarkGold, privateData, note}` declares that the iteration used an answer key or private data. Omit it when neither applies; a missing field reads as not declared |

### Evidence Sidecar

`evidence/iter-NNN.json` is written by the runner after `post_dispatch_validate` passes, one file per accepted iteration. It holds hashes, refs, statuses and derived values only: no snapshot text and no log text. It is not a delta row and the leaf never writes it.

```json
{"sidecarVersion":1,"iteration":3,"loopType":"research",
 "seal":{"binding":{},"files":{"narrative":"<sha256>","delta":"<sha256>"},"material":{}},
 "citations":[{"findingId":"f-iter003-001","ref":"src/retry.ts:12-14","excerptSha256":"<sha256>","status":"bound"},
              {"findingId":"f-iter003-001","ref":"https://example.test/retry","snapshotPath":"source-snapshots/iter-003/page.html","excerptSha256":"<sha256>","status":"bound"}],
 "readCoverage":{"status":"supported","logFormat":"claude-stream-json","unreadCitations":[],"unchecked":[],"uncertain":false},
 "findings":[{"findingId":"f-iter003-001","oracleKind":"citation","trustTier":"weak"}],
 "evidenceUse":{"benchmarkGold":false,"privateData":false}}
```

| Field | Notes |
|-------|-------|
| `sidecarVersion` | `1` |
| `iteration` | The iteration the sidecar was captured for |
| `loopType` | `research` or `review` |
| `seal` | `{binding, files, material}`. `files` holds the sha256 of the iteration narrative and of its delta, `binding` is the reference derived from those digests, and `material` is the parser material it was derived from, recorded so a reader can inspect the fixed ids beside the two digests. Verify compares `files` and the merge re-derives `binding` from the bytes on disk, so a recorded `material` never outranks the files it names |
| `citations` | `[{findingId, ref, excerptSha256, status, snapshotPath?}]`, one entry per finding citation. `excerptSha256` is the sha256 of the cited lines, or of the truncated, masked snapshot for a URL ref. `status` is `bound`, `quote_not_found`, `unresolved`, `unbound` or `unverifiable`. `snapshotPath` is the artifact-relative path of the rewritten snapshot, and it appears only on a URL ref whose snapshot bound |
| `readCoverage` | `{status, logFormat, unreadCitations?, unchecked?, uncertain?, reason?}`. `status` is `supported`, `deferred` or `unsupported`. A `supported` row lists the file citations no read covered in `unreadCitations`, the URL citations in `unchecked` because a read log cannot check a web page, and sets `uncertain` when a shell read, a citation under a folder the pass only searched, or a log the parser cannot time leaves a miss unproven. `unsupported` carries `reason: "log_missing"` when the format has a parser but the log is absent, and no `reason` when the format has none. A fan-out lineage records `deferred` with its log format only, because its log is written after capture and the merge computes its unread citations |
| `findings` | `[{findingId, oracleKind, trustTier}]`. `trustTier` is runner-derived as `strong`, `medium`, `weak` or `unrated`, and a leaf-written tier is ignored |
| `evidenceUse` | The iteration row's declaration, copied for readers that never open the delta |

### What Capture Rewrites

Capture rewrites the two inputs it can mask before it hashes either. A leaf snapshot is cut at 256 KB, masked with `redactSecrets` when that library resolves and with `redactProviderText` until it does, and written back in place, so the hash covers the truncated, masked bytes on disk and a later verify re-hashes that same file; the snapshot root stays ignored by git. The narrative is masked with `redactSecrets` only, never the provider mask, which would replace the URLs its citations need, and the masked text is renamed over the file so a crash leaves the previous complete one. The seal is then derived over the masked narrative, so its digest covers the bytes a reader sees, and a rerun on an already masked narrative writes no bytes and derives the same reference.

### Warnings

`verify-iteration.cjs` reads the sidecars of every iteration below the current one, because an iteration's own sidecar is written only after its verify passes. It warns and never fails the iteration:

| Warning | Meaning |
|---------|---------|
| `citation_drift` | A cited excerpt no longer hashes to the `excerptSha256` recorded for it |
| `evidence_seal_mismatch` | The narrative or the delta no longer hashes to the digest in `seal.files` |
| `evidence_sidecar_malformed` | The sidecar does not parse or misses a required field |
| `evidence_use_malformed` | `evidenceUse` is not an object of two booleans and one string |

The fan-out merge re-derives each lineage's seal and marks a finding untrusted with the reason `evidence_seal_mismatch:<n>` when the pass that first reported it is one whose seal failed, where `<n>` is that pass's iteration number.

### Seal Limits

The seal is not a signature. It is a digest list plus the reference derived from it, so anyone who can write the files can recompute both and write a sidecar that matches. A match shows the bytes did not change after capture; it never shows who wrote them. Read a match as tamper evidence only, and a mismatch as a reason to distrust that pass rather than proof of tampering.

Old rows are never rewritten. A finding with no `oracleKind` reads as `oracleKind: unspecified`, and a missing or unrecognized tier reads as `trustTier: unrated`. Both defaults are applied at read time by the research reducer, the review reducer and the fan-out merge, so an existing state log and its deltas stay valid as written.
