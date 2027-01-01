---
title: "mcp-notion: Manual Testing Playbook"
description: "Operator-facing reference combining the manual testing directory, integrated review/orchestration guidance, and execution expectations for the mcp-notion skill: MCP tool round-trips via Code Mode, a direct-API gap call, backend selection, and auth/rate-limit failure -- read-only and scratch-safe, never destructive on a real workspace."
version: 0.1.7.0
---

# mcp-notion: Manual Testing Playbook

> **EXECUTION POLICY:** Every scenario MUST be executed for real against a scratch Notion workspace -- not mocked, not stubbed. Run actual Code Mode calls, inspect real return values, make real REST calls. Valid statuses: **PASS**, **FAIL**, or **SKIP** (with a documented blocker). "UNAUTOMATABLE" is not a valid status.

This playbook is the operator directory for the `mcp-notion` skill, and each scenario file carries its own execution truth. Notion is a live cloud workspace with no headless sandbox, so **every scenario here is read-only or scratch-safe**. Writes happen only inside a disposable scratch page or scratch data source, and the only "delete" used is Notion's reversible archive-to-trash. No scenario mutates real workspace content.

<!-- playbook-index:start, written by playbook.cjs sync -->
| Category | ID | Name | What it checks | Style |
| --- | --- | --- | --- | --- |
| pages | PAGE-001 | [Create a page](pages/create-a-page.md) | notion_create-a-page by creating a disposable scratch page under a shared parent and archiving it as cleanup. | single |
| pages | PAGE-002 | [Retrieve a page](pages/retrieve-a-page.md) | notion_retrieve-a-page by reading properties and metadata from a known scratch page. | single |
| pages | PAGE-003 | [Update page properties](pages/update-page-properties.md) | notion_update-page-properties by patching a property on a disposable scratch page, then archiving it as cleanup. | single |
| pages | PAGE-004 | [Archive a page](pages/archive-a-page.md) | notion_archive-a-page by creating a disposable scratch page and archiving it, confirming the reversible trash state. | single |
| pages | PAGE-005 | [Move a page](pages/move-page.md) | notion_move-page by creating a scratch page, moving it to a second scratch parent, then archiving it as cleanup. | single |
| pages | PAGE-006 | [Retrieve page as Markdown](pages/retrieve-page-markdown.md) | notion_retrieve-page-markdown by reading a known scratch page's block content as Markdown. | single |
| pages | PAGE-007 | [Update page via Markdown](pages/update-page-markdown.md) | notion_update-page-markdown by creating a scratch page, writing Markdown content, reading it back, then archiving as cleanup. | single |
| blocks | BLK-001 | [Retrieve a block](blocks/retrieve-a-block.md) | A read-only single-block fetch through the confirmed notion_retrieve-a-block tool against a scratch page's own block. | single |
| blocks | BLK-002 | [Retrieve block children](blocks/retrieve-block-children.md) | A paginated, read-only child-block listing through the confirmed notion_retrieve-block-children tool against a scratch page. | single |
| blocks | BLK-003 | [Append block children](blocks/append-block-children.md) | A scratch-safe block append through the confirmed notion_append-block-children tool, then archives the scratch page as cleanup. | single |
| blocks | BLK-004 | [Update a block](blocks/update-a-block.md) | A scratch-safe block edit through the confirmed notion_update-a-block tool, then archives the scratch page as cleanup. | single |
| blocks | BLK-005 | [Delete a block](blocks/delete-a-block.md) | A scratch-safe, reversible block trash through the confirmed notion_delete-a-block tool, then archives the scratch page as cleanup. | single |
| data-sources | DS-001 | [Retrieve a database](data-sources/retrieve-a-database.md) | A scratch-database container read through the confirmed notion_retrieve-a-database tool. | single |
| data-sources | DS-002 | [Retrieve a data source](data-sources/retrieve-a-data-source.md) | A scratch data-source schema read through the confirmed notion_retrieve-a-data-source tool. | single |
| data-sources | DS-003 | [Query a data source](data-sources/query-data-source.md) | A scratch data-source row query, including an empty-result outcome, through the confirmed notion_query-data-source tool. | single |
| data-sources | DS-004 | [Update a data source](data-sources/update-a-data-source.md) | A scratch data-source schema edit through the confirmed notion_update-a-data-source tool. | single |
| data-sources | DS-005 | [Create a data source](data-sources/create-a-data-source.md) | A scratch data-source creation through the confirmed notion_create-a-data-source tool. | single |
| data-sources | DS-006 | [List data source templates](data-sources/list-data-source-templates.md) | A scratch data-source template listing, including the common empty-result outcome, through the confirmed notion_list-data-source-templates tool. | single |
| comments | CMT-001 | [Create a comment](comments/create-a-comment.md) | A scratch-page create-comment-list-archive cycle through the confirmed notion_create-a-comment tool. | single |
| comments | CMT-002 | [List comments](comments/list-comments.md) | A read-only comment listing through the confirmed notion_list-comments tool. | single |
| users | USR-001 | [List all users](users/list-all-users.md) | A read-only paginated user listing through the confirmed notion_list-all-users tool. | single |
| users | USR-002 | [Retrieve a user](users/retrieve-a-user.md) | A targeted user read, sourced from list-all-users, through the confirmed notion_retrieve-a-user tool. | single |
| users | USR-003 | [Retrieve your bot user](users/retrieve-bot-user.md) | The no-input connectivity and auth preflight through the confirmed notion_retrieve-bot-user tool. | single |
| search | SRCH-001 | [Search](search/search.md) | title-only search behavior - a title match succeeds and a body-only phrase does not - through the confirmed notion_search tool. | single |
| api-gap-fills | GAP-001 | [File Uploads](api-gap-fills/file-uploads.md) | The direct-API file-upload flow (create -> send -> attach) against a scratch Notion page. | single |
| api-gap-fills | GAP-002 | [Views](api-gap-fills/views.md) | Creating, listing, querying, and deleting a saved database view via the direct Notion REST views API. | single |
| api-gap-fills | GAP-003 | [Page Property Items](api-gap-fills/page-property-items.md) | Recovering a full paginated relation property past the ~25-item MCP truncation via the direct page-property-item endpoint. | single |
| api-gap-fills | GAP-004 | [Async-Task Polling](api-gap-fills/async-task-polling.md) | Polling the direct async-tasks endpoint to completion for a long-running operation, or a named SKIP when no task id exists. | single |
| api-gap-fills | GAP-005 | [Daily Notes](api-gap-fills/daily-notes.md) | The query-then-create daily-notes convention resolves idempotently to a single dated page using only existing MCP tools. | single |
| backend-and-failure | BACKEND-001 | [Headless Backend Selection](backend-and-failure/backend-selection.md) | Headless Code Mode execution always selects the local stdio Notion backend, never the interactive remote OAuth backend. | single |
| backend-and-failure | FAIL-001 | [Missing Token](backend-and-failure/missing-token.md) | Calling retrieve-bot-user with no Notion token configured fails with a named-credential error, not a generic crash. | single |
| backend-and-failure | FAIL-002 | [Invalid Token](backend-and-failure/invalid-token.md) | Calling retrieve-bot-user with a deliberately wrong Notion token surfaces a 401 unauthorized error, never a silent empty success. | single |
| backend-and-failure | FAIL-003 | [Rate-Limit Backoff](backend-and-failure/rate-limit-backoff.md) | The mode honors Notion's ~3 requests/second limit and backs off on 429 per Retry-After plus jitter, instead of a tight retry loop. | single |

Scenarios: 33 across 8 categories. Next free ID: PAGE-008.
<!-- playbook-index:end -->

## How to run

### Realistic Test Model

An operator reads: "create a scratch page, add a paragraph, then read it back." The mode routes this to the official Notion MCP through Code Mode. The orchestrator calls:

1. `notion["notion_retrieve-bot-user"] ({})` -- auth/connectivity preflight (returns the bot user).
2. `notion["notion_create-a-page"] ({...})` -- create the scratch page under a known parent.
3. `notion["notion_append-block-children"] ({...})` -- append a paragraph block.
4. `notion["notion_retrieve-a-page"] ({...})` -- read the page back and confirm.
5. `notion["notion_archive-a-page"] ({...})` -- trash the scratch page (reversible cleanup).

A scenario PASSES only when both the **execution process** (correct tool called, correct arguments) and the **observable outcome** (the returned object matches, the page is visible then trashed) are verified.

### Command notation

| Type | Notation | Example |
|------|----------|---------|
| MCP tool (Code Mode) | `notion["notion_<tool>"] ({...})` | `notion["notion_retrieve-a-page"] ({ page_id: "X" })` |
| Direct REST | `GET/POST <endpoint>` | `GET /v1/pages/{id}/properties/{prop}` |
| Bash | `bash: <command>` | `bash: grep -c '"name": "notion"' .utcp_config.json` |
| Sequential | `->` separator | `retrieve-bot-user -> create-a-page -> retrieve-a-page -> archive-a-page` |
| Expected output | `# -> expected` | `node -v  # -> v18 or newer` |

> **Tool names are illustrative.** The `notion_<tool>` identifiers shown here follow the local stdio server's kebab pattern. Notion tool names are hyphenated, so bracket access (`notion["notion_<tool>"]`) is the hyphen-safe form -- dot access (`notion.notion_<tool>`) is invalid JavaScript for a hyphenated name. Confirm the live callable form with `list_tools()` / `tool_info()` before running -- do not trust this file's names blindly.

### Run order

1. Probe runtime capacity at start (run USR-003 first -- it is the connectivity gate every other scenario depends on).
2. Reserve one coordinator.
3. Saturate remaining worker slots.
4. Pre-assign explicit scenario IDs to each wave before execution.
5. Run token-perturbing scenarios (FAIL-001, FAIL-002) in a dedicated last wave and restore `notion_NOTION_TOKEN` to a valid value immediately after each. mcp-notion has no destructive scenarios; this is the nearest equivalent isolation requirement.
6. After each wave, save context and evidence, then begin the next wave.
7. Record utilization table and evidence paths in the final report.

| Wave | Scenarios | Parallelizable | Constraint |
|------|-----------|-----------------|-----------|
| Wave 1 -- Connectivity Gate | USR-003 | No | Must PASS before any other wave starts |
| Wave 2 -- Read-Only | PAGE-002, PAGE-006, BLK-001, BLK-002, DS-001, DS-002, DS-003, DS-006, CMT-002, USR-001, USR-002, SRCH-001, GAP-003, GAP-004, BACKEND-001 | Yes (no writes) | Requires Wave 1 PASS |
| Wave 3 -- Scratch Write Round-Trips | PAGE-001, PAGE-003, PAGE-004, PAGE-005, PAGE-007, BLK-003, BLK-004, BLK-005, DS-004, DS-005, CMT-001, GAP-001, GAP-002, GAP-005 | Sequential within a shared scratch fixture; parallel across independent scratch pages/data sources | Requires Wave 1 PASS; reuse the scratch fixture a scenario file names, rather than creating a new one |
| Wave 4 -- Auth and Rate-Limit Failure | FAIL-001, FAIL-002, FAIL-003 | Sequential, last | Restore `notion_NOTION_TOKEN` after each of FAIL-001 and FAIL-002 before proceeding |

### Result persistence

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
A scenario run is complete only after its `PASS`, `FAIL`, or `SKIP` outcome and reason are recorded into `<skill>/manual-testing-playbook/z_benchmark/reports/<dated-run-label>/`. The run folder is written by `record-playbook-run.cjs`, never by hand.

## Rules

### Preconditions

1. Working directory is the project root (`pwd` shows the repo root).
2. Node and npx present: `node -v` prints v18 or newer; `npx --version` succeeds.
3. The `notion` manual is registered in `.utcp_config.json` (`grep -c '"name": "notion"' .utcp_config.json` returns 1).
4. `notion_NOTION_TOKEN` is set in the environment (or resolvable by the Code Mode runtime). Never print the token value.
5. A **scratch** Notion workspace or a scratch parent page is available, shared with the integration, and holds nothing real.
6. The integration (the token's bot user) has been granted access to that scratch parent -- Notion tokens see only explicitly shared content.
7. Internet access to `api.notion.com`.
8. **Cleanup discipline:** every scratch page or block created in a scenario is archived (trashed) at the end of that scenario. Trash is reversible; no hard delete exists.
9. mcp-notion has no destructive scenarios. The nearest equivalent is FAIL-001 and FAIL-002, which deliberately break auth: both MUST restore `notion_NOTION_TOKEN` to a valid value immediately after execution and before any other scenario runs.

### Evidence

Each scenario MUST capture:

1. The Code Mode `call_tool_chain` code (or the direct REST request) that was run.
2. The tool/endpoint return value (redact any secret; never paste the token).
3. The observable outcome -- the object created, read, or archived, described or shown in the Notion UI.
4. Failure triage notes if the scenario fails (status code, error body, which precondition was unmet).
5. Cleanup confirmation -- the scratch page or block was archived at the end.

### Review

For each executed scenario, check:

1. Preconditions were satisfied.
2. Prompt and command sequence were executed as written.
3. Expected signals are present.
4. Evidence is complete and readable.
5. Outcome rationale is explicit.

Scenario verdict:
- `PASS`: all acceptance checks true
- `FAIL`: expected behavior missing, contradictory output, or a critical check failed
- `SKIP`: a specific sandbox or runtime blocker prevents execution (the blocker must be named -- e.g. GAP-003 with no pre-seeded many-item relation)

Feature verdict:
- `PASS`: all mapped scenarios for the feature are `PASS`
- `FAIL`: any mapped scenario is `FAIL`
- `SKIP`: every mapped scenario is blocked by a named sandbox or runtime blocker

Hard rule:
- Any critical-path scenario `FAIL` forces the feature verdict to `FAIL`. USR-003 (retrieve-bot-user) is the critical-path gate -- its `FAIL` blocks every downstream scenario from running at all.

Keep global verdict logic in this root section. Scenario-specific acceptance caveats (for example GAP-003's pre-seeded-data dependency, or BACKEND-001's interactive-OAuth contrasting branch) stay inline with each scenario's own per-feature file under `manual-testing-playbook/{category}/` -- this root section keeps only the global verdict logic.

## Release

Release is releasable only when:

1. No feature verdict is `FAIL`.
2. USR-003 (the critical-path gate) is `PASS`.
3. Coverage is 100% of the 33 scenarios defined in the index above (`COVERED_SCENARIOS == 33`).
4. No unresolved blocking triage item remains.

## Automated test cross-reference

| Test Module | Coverage | Playbook Overlap |
|---|---|---|
| _None_ | mcp-notion has no automated test suite. `scripts/doctor.sh` performs read-only Node/npx/manual/token diagnostics; `scripts/install.sh` prints registration state. Neither asserts a pass/fail scenario outcome. | All 33 scenarios remain manual-only |

No automated regression tests exist for this mode yet. `scripts/doctor.sh` and `scripts/install.sh` are non-mutating diagnostics, not tests -- they confirm the preconditions but provide no scenario-level assertion overlap.

## Feature catalog

The catalog root is [`../references/feature-catalog/feature-catalog.md`](../references/feature-catalog/feature-catalog.md). Each scenario file names its catalog entry in its source table.
