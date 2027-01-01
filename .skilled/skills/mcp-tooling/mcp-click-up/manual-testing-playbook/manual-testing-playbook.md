---
title: "mcp-click-up: Manual Testing Playbook"
description: "Operator-facing reference combining the manual testing directory, integrated review and orchestration guidance, execution expectations, and per-feature validation files for the mcp-click-up skill. Covers all 117 features across cupt CLI and the official ClickUp MCP."
version: 1.1.8.0
---

# mcp-click-up: Manual Testing Playbook

> **EXECUTION POLICY**: Every scenario in this playbook MUST be executed for real — not mocked, not stubbed, not classified as unautomatable. Run actual commands, inspect real outputs, call real API endpoints. Valid statuses: **PASS**, **FAIL**, or **SKIP** (with a documented blocker). "UNAUTOMATABLE" is not a valid status.

This playbook is the operator directory for the `mcp-click-up` skill, and each scenario file carries its own execution truth. Every scenario validates a feature from the feature catalog against its defined behavior. Scenarios are organized into execution waves to support parallel and sequential orchestration across the cupt CLI and the official ClickUp MCP.

<!-- playbook-index:start, written by playbook.cjs sync -->
| Category | ID | Name | What it checks | Style |
| --- | --- | --- | --- | --- |
| cupt-lifecycle | CU-001 | [cupt Version Check](cupt-lifecycle/install-version.md) | Verify `cupt --version` exits 0 and prints a version string matching semver patt. | single |
| cupt-lifecycle | CU-002 | [cupt Authentication](cupt-lifecycle/session-auth.md) | Verify `cupt config --api-token pk_xxx` stores credentials and `cupt status` con. | single |
| cupt-lifecycle | CU-006 | [Config Show](cupt-lifecycle/config-show.md) | Verify `cupt config --show` prints workspace ID, default list ID, and masked tok. | single |
| cupt-lifecycle | CU-007 | [Auth Status Check](cupt-lifecycle/status-json.md) | Verify `cupt status` exits 0, shows workspace name, user email, and workspace ID. | single |
| recovery-and-failure | FAIL-001 | [Missing Auth Recovery](recovery-and-failure/missing-auth.md) | Missing Auth Recovery for `FAIL-001`. Objective: Verify that after `cupt logout`, commands fail with AuthError and `cupt auth` re. | single |
| task-operations | CU-010 | [Filter Today — cupt list --today --json](task-operations/list-today.md) | Filter Today — cupt list --today --json for `CU-010`. Objective: Verify `cupt list --today --json` returns valid JSON array of today's tasks. | single |
| cupt-advanced-listing | CU-013 | [Exclude by Tag — --no-tag](cupt-advanced-listing/exclude-tag.md) | Exclude by Tag — --no-tag for `CU-013`. Objective: Verify `cupt list --no-tag <name> --json` excludes tasks with that tag. | single |
| cupt-advanced-listing | CU-014 | [Cap Results — -n N](cupt-advanced-listing/cap-results.md) | Cap Results — -n N for `CU-014`. Objective: Verify `cupt list -n 3 --json` returns at most 3 tasks regardless of total queue. | single |
| cupt-advanced-listing | CU-015 | [Verbose Output — --verbose](cupt-advanced-listing/verbose.md) | Verbose Output — --verbose for `CU-015`. Objective: Verify `cupt list --verbose` adds assignee and time columns to the output. | single |
| cupt-advanced-listing | CU-016 | [Stacked Filters — AND logic for --tag](cupt-advanced-listing/stacked-filters.md) | Stacked Filters — AND logic for --tag for `CU-016`. Objective: Verify stacking two --tag flags returns only tasks with BOTH tags. | single |
| task-operations | CU-017 | [Show Task — cupt show --json](task-operations/show-task.md) | Show Task — cupt show --json for `CU-017`. Objective: Verify `cupt show TASK_ID --json` returns a complete task object. | single |
| cupt-offline-and-cache | CU-020 | [Prefetch + Offline Mode](cupt-offline-and-cache/prefetch-offline.md) | Prefetch + Offline Mode for `CU-020`. Objective: Verify `cupt prefetch` populates cache and `cupt show TASK_ID --offline` succeed. | single |
| task-operations | CU-023 | [Status Schema + Dry-Run — CRITICAL PATH](task-operations/statuses-dry-run.md) | Status Schema + Dry-Run — CRITICAL PATH for `CU-023`. Objective: Verify `cupt statuses TASK_ID` lists statuses and `cupt done TASK_ID --dry-run` . | single |
| task-operations | CU-025 | [Complete Task with Note](task-operations/done-with-note.md) | Complete Task with Note for `CU-025`. Objective: Verify `cupt done TASK_ID --note text` marks task complete AND adds comment in o. | single |
| time-and-notes | CU-027 | [Add Comment + List Comments](time-and-notes/note-and-notes.md) | Add Comment + List Comments for `CU-027`. Objective: Verify `cupt note TASK_ID text` adds a comment and `cupt notes TASK_ID` lists it. | single |
| time-and-notes | CU-029 | [Timer Lifecycle — start, status, stop](time-and-notes/time-start-stop.md) | Timer Lifecycle — start, status, stop for `CU-029`. Objective: Verify timer start/status/stop lifecycle: start exits 0, status shows running ti. | single |
| time-and-notes | CU-030 | [Log Time Manually](time-and-notes/time-add-manual.md) | Log Time Manually for `CU-030`. Objective: Verify `cupt time add TASK_ID 1h30m` creates a time entry visible in ClickUp. | single |
| cupt-offline-and-cache | CU-031 | [Clear Cache](cupt-offline-and-cache/clear-cache.md) | Clear Cache for `CU-031`. Objective: Verify `cupt config --clear-cache` removes cached data, forcing fresh API fetch. | single |
| cupt-offline-and-cache | CU-033 | [List Attachments](cupt-offline-and-cache/attachments.md) | List Attachments for `CU-033`. Objective: Verify `cupt attach list TASK_ID` returns attachment metadata or 'no attachments. | single |
| recovery-and-failure | FAIL-002 | [Empty Queue Is Valid](recovery-and-failure/empty-queue.md) | `cupt list --tag nonexistent_xyz --json` returns `[]` with exit 0, proving an empty queue is valid and not an error. | single |
| mcp-task-crud | MCP-H001 | [Create Task via MCP](mcp-task-crud/create-task.md) | Create Task via MCP for `MCP-H001`. Objective: Verify `clickup_create_task` creates a task in LIST_ID and returns its ID. | single |
| mcp-task-crud | MCP-H002 | [Get Task via MCP](mcp-task-crud/get-task.md) | Get Task via MCP for `MCP-H002`. Objective: Verify `clickup_get_task` returns the task created in MCP-H001. | single |
| mcp-task-crud | MCP-H003 | [Update Task via MCP](mcp-task-crud/update-task.md) | Update Task via MCP for `MCP-H003`. Objective: Verify `clickup_update_task` changes the test task's status to a valid value. | single |
| mcp-task-crud | MCP-H004 | [Delete Task via MCP (DESTRUCTIVE)](mcp-task-crud/delete-task.md) | Delete Task via MCP (DESTRUCTIVE) for `MCP-H004`. Objective: Verify `clickup_delete_task` removes the throwaway task from MCP-H001. | single |
| mcp-task-crud | MCP-H005 | [Filter Tasks via MCP](mcp-task-crud/filter-tasks.md) | Filter Tasks via MCP for `MCP-H005`. Objective: Verify `clickup_filter_tasks` lists the tasks in LIST_ID, including the test task. | single |
| mcp-task-crud | MCP-H006 | [Get Workspace Hierarchy (CRITICAL PATH)](mcp-task-crud/get-workspace-hierarchy.md) | Get Workspace Hierarchy for `MCP-H006`. Objective: Verify `clickup_get_workspace_hierarchy` answers, proving the MCP route and OAuth sign-in work. | single |
| mcp-task-crud | MCP-H007 | [Task Comments via MCP](mcp-task-crud/task-comments.md) | Task Comments via MCP for `MCP-H007`. Objective: Verify `clickup_create_comment` posts a comment and `clickup_get_task_comments` reads it back. | single |
| mcp-task-crud | MCP-H009 | [Search the Workspace via MCP](mcp-task-crud/search.md) | Search the Workspace via MCP for `MCP-H009`. Objective: Verify `clickup_search` finds the test task by keyword. | single |
| mcp-documents | MCP-M015 | [Create Document (CRITICAL PATH)](mcp-documents/create-document.md) | Create Document (CRITICAL PATH) for `MCP-M015`. Objective: Verify `clickup_create_document` creates a document in LIST_ID and returns its ID. | single |
| mcp-documents | MCP-M016 | [Read Document Pages](mcp-documents/read-document-pages.md) | Read Document Pages for `MCP-M016`. Objective: Verify `clickup_list_document_pages` and `clickup_get_document_pages` read the document from MCP-M015. | single |
| mcp-documents | MCP-M017 | [Create Document Page](mcp-documents/document-pages.md) | Create Document Page for `MCP-M017`. Objective: Verify `clickup_create_document_page` adds a markdown page to the test document. | single |
| mcp-documents | MCP-M018 | [Append to a Document Page](mcp-documents/update-document-page.md) | Append to a Document Page for `MCP-M018`. Objective: Verify `clickup_update_document_page` appends without overwriting the page. | single |
| mcp-documents | MCP-M019 | [First-Use Readiness Check](mcp-documents/readiness-check.md) | First-Use Readiness Check for `MCP-M019`. Objective: Verify the readiness check finds a missing approval or login, asks for it, rechecks and only then writes. | single |
| mcp-documents | MCP-M020 | [Remove Divider Gaps in a Background Tab](mcp-documents/divider-gap-pass.md) | Remove Divider Gaps for `MCP-M020`. Objective: Verify the pass removes empty blocks under a divider, leaves text unchanged and closes only its own tab. | single |
| mcp-structure | MCP-M007 | [Create a List](mcp-structure/create-list.md) | Create a List for `MCP-M007`. Objective: Verify `clickup_create_list` creates a list in SPACE_ID. | single |
| mcp-structure | MCP-L019 | [Set a Custom Field Value](mcp-structure/custom-field.md) | Set a Custom Field Value for `MCP-L019`. Objective: Verify a custom field value set through `clickup_update_task` reads back. | single |
| recovery-and-failure | FAIL-003 | [Status Resolution Error](recovery-and-failure/status-error.md) | Status Resolution Error for `FAIL-003`. Objective: Verify cupt provides a clear error when a list has no closed status defined. | single |
| intra-routing-recall | CU-R01 | [CUPT daily routing](intra-routing-recall/cupt-daily.md) | A realistic daily-ops task-queue prompt scores CUPT_DAILY and loads exactly RESOURCE_MAP['CUPT_DAILY']. | single |
| intra-routing-recall | CU-R02 | [MCP advanced routing](intra-routing-recall/mcp-advanced.md) | A documents/goals/bulk-create prompt scores MCP_ADVANCED and loads exactly RESOURCE_MAP['MCP_ADVANCED']. | single |
| intra-routing-recall | CU-R03 | [Install routing](intra-routing-recall/install.md) | A first-time setup/auth prompt scores INSTALL and loads exactly RESOURCE_MAP['INSTALL']. | single |
| intra-routing-recall | CU-R04 | [Troubleshoot routing](intra-routing-recall/troubleshoot.md) | A failure-report prompt scores TROUBLESHOOT and loads exactly RESOURCE_MAP['TROUBLESHOOT']. | single |
| intra-routing-recall | CU-H01 | [Blind holdout — daily task op](intra-routing-recall/holdout-daily.md) | Plain daily-ops phrasing still scores CUPT_DAILY via the recorded blindExceptions vocabulary. | single |
| intra-routing-recall | CU-H02 | [Blind holdout — advanced feature](intra-routing-recall/holdout-advanced.md) | Plain OKR/documents phrasing still scores MCP_ADVANCED via the recorded blindExceptions vocabulary. | single |
| intra-routing-recall | CU-N01 | [Negative — out of domain](intra-routing-recall/negative.md) | An out-of-domain prompt scores zero on every intent and loads no resources, only the disambiguation checklist and a suggested (not loaded) fallback. | single |

Scenarios: 44 across 10 categories. Next free ID: CU-034.
<!-- playbook-index:end -->

## How to run

### Realistic Test Model

An operator reads: "show today's tagged task queue and complete one task." The skill routes this to cupt. The orchestrator calls:

1. `cupt list --today --tag ai_ready --json` — fetches the queue
2. `cupt statuses TASK_ID` — discovers the closed status for the list
3. `cupt done TASK_ID --dry-run` — previews completion
4. `cupt done TASK_ID --note "processed"` — completes with note

A scenario PASSES only when both the **execution process** (correct commands called, correct flags used) and the **user-visible outcome** (task is closed, note appears in ClickUp) are verified.

### Command notation

| Type | Notation | Example |
|------|---------|---------|
| cupt CLI | `cupt <subcommand> [args]` | `cupt list --today --json` |
| MCP tool | `clickup_official.clickup_official_clickup_<tool>({...})` | `clickup_official.clickup_official_clickup_create_task({list_id: "X", name: "Y"})` |
| Bash | `bash: <command>` | `bash: jq length <<< "$RESULT"` |
| Sequential | `->` separator | `cupt statuses ID -> cupt done ID --dry-run -> cupt done ID` |
| Expected output | `# → expected` | `cupt --version  # → cupt 0.7.1` |

### Run order

| Wave | Scenarios | Parallelizable | Constraint |
|------|----------|--------------|-----------|
| Wave 1 — Install & Auth | CU-001, CU-002, CU-007, CU-010, CU-011 | Yes | Must complete before all other waves |
| Wave 2 — Read-Only cupt | CU-012–CU-020, CU-028, CU-029 | Yes (no writes) | Requires Wave 1 PASS |
| Wave 3 — Write cupt | CU-021–CU-027, CU-030–CU-034 | Sequential | Use dry-run before each write; requires Wave 2 PASS |
| Wave 4 — MCP Read | MCP-H006, MCP-H005, MCP-H002, MCP-M016 | Yes | Requires MCP configured; independent of cupt waves |
| Wave 5 — MCP Write | MCP-M019, MCP-H001, MCP-H009, MCP-H003, MCP-H007, MCP-M015, MCP-M017, MCP-M018, MCP-M020, MCP-M007, MCP-L019 | Sequential | Requires Wave 4 PASS |
| Wave 6 — Destructive | CU-008 (logout), MCP-H004 (delete), failure scenarios | Sequential, last | Run last; against throwaway tasks only |

### Result persistence

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
A scenario run is complete only after its `PASS`, `FAIL`, or `SKIP` outcome and reason are recorded into `mcp-click-up/manual-testing-playbook/z_benchmark/reports/<dated-run-label>/`.

## Rules

### Preconditions

All scenarios share these preconditions. Verify before starting any wave.

1. Working directory is the project root (`pwd` shows the repo root).
2. cupt v0.7.1+ installed: `cupt --version` prints `cupt X.Y.Z`.
3. cupt authenticated: `cupt status` shows workspace name and user.
4. A ClickUp workspace is available with at least one list and one task.
5. For MCP scenarios: the `clickup_official` manual configured in `.utcp_config.json` (hosted server through `mcp-remote`) and a valid OAuth approval.
6. For MCP scenarios: AI client (OpenCode / Claude Code) restarted after last config change.
7. Internet access to `api.clickup.com`.
8. **Destructive tests** (delete task, logout): run only against throwaway test tasks and a test workspace, never against production data.
9. **Timer tests**: confirm `cupt time status` shows "no timer running" before starting timer scenarios.

### Evidence

Each scenario MUST capture:

1. Full command transcript with exit codes (copy terminal output).
2. For MCP scenarios: the Code Mode tool call and return value.
3. User-visible outcome (screenshot or description of what the user sees in ClickUp).
4. Failure triage notes if the scenario fails.
5. Cleanup confirmation for destructive scenarios (task deleted, timer stopped, logged out).

### Review

A scenario is **PASS** when:
- All preconditions were verified before execution.
- Every command in the sequence ran and produced the expected output.
- All expected signals were observed.
- The user-visible outcome matches the defined desired outcome.
- No contradictory evidence exists.

A scenario is **FAIL** when any of the above conditions is not met.

A **feature PASSES** when all scenarios mapped to it are PASS.

Per-feature files contain the 9-column execution table with exact prompts and commands, step-by-step execution sequence, failure triage with root causes, and source file references linking back to the feature catalog. The root playbook provides global rules, the scenario index, wave planning, and cross-references.

## Release

A **release is ready** when all critical-path scenarios are PASS and no P0 features are FAIL.

Critical-path scenarios (BLOCK RELEASE if FAIL):

| ID | Scenario | Why Critical |
|----|----------|-------------|
| CU-001 | cupt version check | Nothing else works without a functioning install |
| CU-007 | cupt status (auth) | All cupt commands require authentication |
| CU-012 | cupt list --json | Primary agent operation — queue fetch |
| CU-021 | cupt statuses (schema discovery) | Required before any completion — agent safety |
| CU-022 | cupt done --dry-run | Safety gate for task completion |
| MCP-H006 | clickup_get_workspace_hierarchy | MCP connection smoke test |
| MCP-M015 | clickup_create_document | Primary MCP-only feature |

## Intra-routing recall

Routing-recall contracts validate that the ROUTER.md §3 MACHINE ROUTER's `INTENT_SIGNALS`/`RESOURCE_MAP` model routes realistic prompts to the right references. Routing-stage files may use router vocabulary; holdout files were authored blind to obvious router keywords (their `blindExceptions` frontmatter records any natural-language vocabulary later bound into the router); the negative file must route to `UNKNOWN_FALLBACK` with no loaded resource. Every file is linked in the index above.

## Automated test cross-reference

| Test Module | Coverage |
|-------------|---------|
| `test_tasks.py` | Task listing, filtering, show, done, statuses |
| `test_auth.py` | Auth flow, token handling, logout |
| `test_time_tracker.py` | Timer start/stop/add/status |
| `test_notes.py` | Note add, notes list |
| `test_tags.py` | Tag add/remove |
| `test_config.py` | Config show, workspace/list defaults, clear-cache |
| `test_attachments.py` | Attach list, add, get |

These test modules live under `cupt/` in the upstream [cupt repository](https://github.com/newz2000/cupt), not in this repo. All of them are at 86% coverage per that repository.
