---
title: "mcp-click-up: Feature Catalog"
description: "Unified reference combining the complete feature inventory and current-reality reference for the mcp-click-up skill: cupt CLI (v0.7.1+) and the official hosted ClickUp MCP (67 live tools)."
version: 1.1.5.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "mcp-click-up feature catalog"
---

# mcp-click-up: Feature Catalog

Complete feature inventory for both tools in the mcp-click-up skill. This catalog describes **what ships today** — not roadmap aspirations. Execution detail (exact prompts, commands, expected signals, pass/fail criteria) lives in the manual testing playbook.

## OVERVIEW

The mcp-click-up skill routes ClickUp work between two complementary tools:

- **cupt CLI** (`pipx install cupt`), with 50 features across 10 command areas. Purpose-built for agent use: per-list status resolution, dry-run safety, offline cache and `--json` output on the commands [JSON output flag](feature-catalog-cupt-global-flags.md#json-output-flag) lists.
- **Official ClickUp MCP** (the `clickup_official` manual: the hosted server at `https://mcp.clickup.com/mcp`, launched over stdio via `npx -y mcp-remote`, signed in with OAuth, registered in `.utcp_config.json`, via Code Mode `call_tool_chain({ code: "..." })`). Covers what cupt cannot do: task creation with a markdown description, documents and pages, search, lists and folders, task relations, chat and reminders.

> **Verification status (2026-11-06):** the `clickup_official` manual runs ClickUp's hosted server through `mcp-remote`, after the npm package `@clickup/mcp-server` returned 404 on 2026-07-10 and again on 2026-10-08. The hosted server registered 61 tools on 2026-10-08, and every MCP card below was generated from a server tool list, one card per tool, with each parameter table taken from the server's own schema. A registration on 2026-11-06 listed 67: the six new ones (`clickup_create_space_tag`, `clickup_get_list_location`, `clickup_get_user`, `clickup_update_chat_message`, `clickup_react_to_chat_message` and `clickup_delete_chat_message`) have cards from that date. The server has no tools for goals, bulk create, webhooks, checklist edits, spaces, views, task templates, guests, user groups or audit logs. Its operator catalog had no operators enabled on 2026-10-08, so those features have no MCP route.

Routing is **operation-based**: each feature belongs to exactly one tool. See `../ROUTER.md` §3 MACHINE ROUTER for the routing pseudocode.

| Metric | Value |
|--------|-------|
| cupt features | 50 |
| Official MCP tools | 67, one card each, live-verified 2026-11-06 |
| Total catalog entries | 117 |
| cupt install | `pipx install cupt` |
| MCP server | `clickup_official`, the hosted ClickUp server via `npx -y mcp-remote`, OAuth sign-in, registered in `.utcp_config.json` |
| MCP invocation | `clickup_official.clickup_official_<tool_name>`, where every server tool name already starts with `clickup_`, for example `clickup_official.clickup_official_clickup_create_task` |

See `feature-catalog.md` for the agent decision guide.

## CUPT AUTHENTICATION & CONFIGURATION

8 features covering credential setup, workspace defaults, and config management.

### Interactive auth

`cupt auth` — interactive wizard for OAuth or Personal API Token. Guides through token entry or browser-redirect OAuth flow.

See [feature-catalog-cupt-authentication.md](feature-catalog-cupt-authentication.md#interactive-auth)

### Direct token

`cupt config --api-token pk_xxx` — set Personal API Token non-interactively. Token must start with `pk_`.

See [feature-catalog-cupt-authentication.md](feature-catalog-cupt-authentication.md#direct-token)

### Workspace default

`cupt config --workspace-id <id>` — persist a default workspace ID for all subsequent commands.

See [feature-catalog-cupt-authentication.md](feature-catalog-cupt-authentication.md#workspace-default)

### List default

`cupt config --default-list <id>` — persist a default list ID.

See [feature-catalog-cupt-authentication.md](feature-catalog-cupt-authentication.md#list-default)

### Show config

`cupt config --show` — display workspace, default list, and masked auth state.

See [feature-catalog-cupt-authentication.md](feature-catalog-cupt-authentication.md#show-config)

### Clear cache

`cupt config --clear-cache` — remove all locally cached task data.

See [feature-catalog-cupt-authentication.md](feature-catalog-cupt-authentication.md#clear-cache)

### Auth status

`cupt status` — workspace name, user, and auth health check. Use as preflight before starting any agent workflow.

See [feature-catalog-cupt-authentication.md](feature-catalog-cupt-authentication.md#auth-status)

### Logout

`cupt logout` — revoke stored credentials and clear the local cache.

See [feature-catalog-cupt-authentication.md](feature-catalog-cupt-authentication.md#logout)

## CUPT TASK LISTING & FILTERING

14 features covering all listing modes, date filters, tag/team filters, and output options.

### List assigned

`cupt list` — tasks assigned to the current user in the default workspace.

See [feature-catalog-cupt-task-listing.md](feature-catalog-cupt-task-listing.md#list-assigned)

### Filter today

`cupt list --today` — tasks due today only.

See [feature-catalog-cupt-task-listing.md](feature-catalog-cupt-task-listing.md#filter-today)

### Filter week

`cupt list --week` — tasks due within the current week.

See [feature-catalog-cupt-task-listing.md](feature-catalog-cupt-task-listing.md#filter-week)

### Filter overdue

`cupt list --overdue` — past-due tasks only.

See [feature-catalog-cupt-task-listing.md](feature-catalog-cupt-task-listing.md#filter-overdue)

### Filter by tag

`cupt list --tag <name>` — server-side filter (fast). Multiple `--tag` flags use AND logic: task must carry all specified tags.

See [feature-catalog-cupt-task-listing.md](feature-catalog-cupt-task-listing.md#filter-by-tag)

### Exclude by tag

`cupt list --no-tag <name>` — exclude tasks carrying the specified tag. Useful for filtering out already-processed work.

See [feature-catalog-cupt-task-listing.md](feature-catalog-cupt-task-listing.md#exclude-by-tag)

### Filter by team

`cupt list --team <name>` — client-side filter (5-20s on large workspaces). Multiple `--team` flags use OR logic: task may belong to any specified team.

See [feature-catalog-cupt-task-listing.md](feature-catalog-cupt-task-listing.md#filter-by-team)

### All tasks

`cupt list --all` — include tasks assigned to anyone on the team, not just the current user.

See [feature-catalog-cupt-task-listing.md](feature-catalog-cupt-task-listing.md#all-tasks)

### Mine only

`cupt list --mine` — restrict to self-assigned tasks. Equivalent to default but explicit when combined with `--all`.

See [feature-catalog-cupt-task-listing.md](feature-catalog-cupt-task-listing.md#mine-only)

### Cap results

`cupt list -n <N>` — limit output to N rows. Useful for large workspaces when only the first N results are needed.

See [feature-catalog-cupt-task-listing.md](feature-catalog-cupt-task-listing.md#cap-results)

### Verbose output

`cupt list --verbose` — add extra columns: assignee, time estimate, and time tracked.

See [feature-catalog-cupt-task-listing.md](feature-catalog-cupt-task-listing.md#verbose-output)

### JSON output

`cupt list --json` — structured JSON array. Required for agent workflows — never parse human-readable output programmatically.

See [feature-catalog-cupt-task-listing.md](feature-catalog-cupt-task-listing.md#json-output)

### Offline listing

`cupt list --offline` — use local cache, no network call. Requires prior `cupt list` (auto-caches) or `cupt prefetch`.

See [feature-catalog-cupt-task-listing.md](feature-catalog-cupt-task-listing.md#offline-listing)

### Stacked filters

`--tag A --tag B` (AND: task has both), `--team X --team Y` (OR: task in either), combined freely with date/scope flags.

See [feature-catalog-cupt-task-listing.md](feature-catalog-cupt-task-listing.md#stacked-filters)

## CUPT TASK DETAILS

6 features covering task inspection, context, and status schema discovery.

### Show task

`cupt show <id>` — full task: name, description, status, assignees, tags, due date, custom fields.

See [feature-catalog-cupt-task-details.md](feature-catalog-cupt-task-details.md#show-task)

### Show with notes

`cupt show <id> --notes` — appends all comments below the task detail output.

See [feature-catalog-cupt-task-details.md](feature-catalog-cupt-task-details.md#show-with-notes)

### Show offline

`cupt show <id> --offline` — returns cached task data without network call.

See [feature-catalog-cupt-task-details.md](feature-catalog-cupt-task-details.md#show-offline)

### Task context

`cupt context <id>` — shows parent task, all siblings at the same level, and direct subtasks. Use before acting to avoid orphaning work.

See [feature-catalog-cupt-task-details.md](feature-catalog-cupt-task-details.md#task-context)

### Status schema by task

`cupt statuses <id>` — lists all statuses for the task's list, marking the closed status. Always run this before `cupt done`.

See [feature-catalog-cupt-task-details.md](feature-catalog-cupt-task-details.md#status-schema-by-task)

### Status schema by list

`cupt statuses --list <list-id>` — query the status schema for a specific list without a task ID. Useful when planning batch operations.

See [feature-catalog-cupt-task-details.md](feature-catalog-cupt-task-details.md#status-schema-by-list)

## CUPT TASK COMPLETION

4 features for safely marking tasks complete with status resolution and dry-run support.

### Mark complete

`cupt done <id>` — marks task complete using the list's resolved closed status. Never requires specifying the status name.

See [feature-catalog-cupt-task-completion.md](feature-catalog-cupt-task-completion.md#mark-complete)

### Dry-run preview

`cupt done <id> --dry-run` — shows which status would be applied without writing. Required before any batch completion loop.

See [feature-catalog-cupt-task-completion.md](feature-catalog-cupt-task-completion.md#dry-run-preview)

### Complete with note

`cupt done <id> --note "<text>"` — marks complete and adds a comment in one call. Preferred for agent handoff patterns.

See [feature-catalog-cupt-task-completion.md](feature-catalog-cupt-task-completion.md#complete-with-note)

### Auto-note

`cupt done <id> --auto-note` — uses local AI (if configured) to draft a completion note automatically.

See [feature-catalog-cupt-task-completion.md](feature-catalog-cupt-task-completion.md#auto-note)

## CUPT NOTES & COMMENTS

2 features for adding and reading task comments.

### Add comment

`cupt note <id> "<text>"` — appends a comment to the task. Used for agent handoff messages and progress notes.

See [feature-catalog-cupt-notes-comments.md](feature-catalog-cupt-notes-comments.md#add-comment)

### List comments

`cupt notes <id>` — displays all comments on the task in chronological order with author and timestamp.

See [feature-catalog-cupt-notes-comments.md](feature-catalog-cupt-notes-comments.md#list-comments)

## CUPT TIME TRACKING

4 features for timer management and manual time logging.

### Start timer

`cupt time start <id>` — starts a running timer on the task. Only one timer can run at a time.

See [feature-catalog-cupt-time-tracking.md](feature-catalog-cupt-time-tracking.md#start-timer)

### Stop timer

`cupt time stop` — stops the currently running timer and logs the elapsed time to ClickUp automatically.

See [feature-catalog-cupt-time-tracking.md](feature-catalog-cupt-time-tracking.md#stop-timer)

### Log manually

`cupt time add <id> <duration>` — log time retroactively without using a timer. Duration formats: `1h30m`, `45m`, `2h`, `30m`.

See [feature-catalog-cupt-time-tracking.md](feature-catalog-cupt-time-tracking.md#log-manually)

### Timer status

`cupt time status` — shows running task name + elapsed time, or "no timer running" when idle.

See [feature-catalog-cupt-time-tracking.md](feature-catalog-cupt-time-tracking.md#timer-status)

## CUPT TAG MANAGEMENT

2 features for applying and removing task tags.

### Add tag

`cupt tag add <id> <name>` — applies a named tag to the task. Tag must already exist in the workspace.

See [feature-catalog-cupt-tag-management.md](feature-catalog-cupt-tag-management.md#add-tag)

### Remove tag

`cupt tag remove <id> <name>` — removes a named tag from the task.

See [feature-catalog-cupt-tag-management.md](feature-catalog-cupt-tag-management.md#remove-tag)

## CUPT ATTACHMENTS

3 features for listing, uploading, and downloading task files.

### List attachments

`cupt attach list <id>` — shows all files attached to the task with names, sizes, and upload dates.

See [feature-catalog-cupt-attachments.md](feature-catalog-cupt-attachments.md#list-attachments)

### Upload file

`cupt attach add <id> <file>` — uploads a local file as a task attachment.

See [feature-catalog-cupt-attachments.md](feature-catalog-cupt-attachments.md#upload-file)

### Download file

`cupt attach get <id> <selector>` — downloads an attachment by index number or partial name match.

See [feature-catalog-cupt-attachments.md](feature-catalog-cupt-attachments.md#download-file)

## CUPT WORKSPACE DISCOVERY

3 features for discovering workspace structure and pre-caching data.

### List teams

`cupt teams` — lists all user-groups in the workspace. ClickUp UI calls these "Teams"; the REST API calls them "groups".

See [feature-catalog-cupt-workspace.md](feature-catalog-cupt-workspace.md#list-teams)

### Task summary

`cupt summary` — generates a workspace-wide overview of task counts and status distribution.

See [feature-catalog-cupt-workspace.md](feature-catalog-cupt-workspace.md#task-summary)

### Prefetch cache

`cupt prefetch` — eagerly downloads and caches task details. Enables all `--offline` flags without prior `cupt list`.

See [feature-catalog-cupt-workspace.md](feature-catalog-cupt-workspace.md#prefetch-cache)

## CUPT GLOBAL FLAGS

4 flags that apply across multiple cupt commands.

### JSON output flag

`--json` returns structured JSON on the commands its card lists, not globally. Required for agent workflows. Never parse human-readable output.

See [feature-catalog-cupt-global-flags.md](feature-catalog-cupt-global-flags.md#json-output-flag)

### Offline mode flag

`--offline` — uses local cache instead of the API on `list` and `show` commands. Requires prior caching.

See [feature-catalog-cupt-global-flags.md](feature-catalog-cupt-global-flags.md#offline-mode-flag)

### Debug logging flag

`--debug` — enables verbose internal logs for troubleshooting auth, API calls, and cache misses.

See [feature-catalog-cupt-global-flags.md](feature-catalog-cupt-global-flags.md#debug-logging-flag)

### Version flag

`--version` — prints the installed cupt version string (e.g. `cupt 0.7.1`).

See [feature-catalog-cupt-global-flags.md](feature-catalog-cupt-global-flags.md#version-flag)

## OFFICIAL CLICKUP MCP: HIGH PRIORITY (10 TOOLS)

Task create, read, update and delete, task search and filtering, comments, and the connection smoke test.

### clickup_create_task

Create one task in a list, with a markdown description, assignees, tags, dates and custom fields.

See [feature-catalog-mcp-high-priority.md](feature-catalog-mcp-high-priority.md#clickup_create_task)

### clickup_get_task

Read one task by ID, including custom IDs such as `DEV-1234`.

See [feature-catalog-mcp-high-priority.md](feature-catalog-mcp-high-priority.md#clickup_get_task)

### clickup_update_task

Change task fields: name, markdown description, status, priority, dates, assignees, type and custom fields.

See [feature-catalog-mcp-high-priority.md](feature-catalog-mcp-high-priority.md#clickup_update_task)

### clickup_delete_task

Delete a task permanently.

See [feature-catalog-mcp-high-priority.md](feature-catalog-mcp-high-priority.md#clickup_delete_task)

### clickup_filter_tasks

List tasks that match field filters: tags, lists, folders, spaces, statuses, assignees, dates and custom fields.

See [feature-catalog-mcp-high-priority.md](feature-catalog-mcp-high-priority.md#clickup_filter_tasks)

### clickup_search

Keyword search across the workspace: tasks, docs, dashboards, attachments, whiteboards, chats and forms.

See [feature-catalog-mcp-high-priority.md](feature-catalog-mcp-high-priority.md#clickup_search)

### clickup_get_workspace_hierarchy

Read the workspace structure: spaces, folders and lists, with paging and depth control.

See [feature-catalog-mcp-high-priority.md](feature-catalog-mcp-high-priority.md#clickup_get_workspace_hierarchy)

### clickup_create_comment

Post a comment or threaded reply on a task, list or view, with markdown support.

See [feature-catalog-mcp-high-priority.md](feature-catalog-mcp-high-priority.md#clickup_create_comment)

### clickup_get_task_comments

List a task's comments, with a reply count per comment.

See [feature-catalog-mcp-high-priority.md](feature-catalog-mcp-high-priority.md#clickup_get_task_comments)

### clickup_move_task

Move a task to a different home list.

See [feature-catalog-mcp-high-priority.md](feature-catalog-mcp-high-priority.md#clickup_move_task)

## OFFICIAL CLICKUP MCP: MEDIUM PRIORITY (27 TOOLS)

Documents, tags, comment upkeep, task relations, lists and folders, and time tracking.

### clickup_create_document

Create a ClickUp document in a space, folder, list, everything view or workspace.

See [feature-catalog-mcp-medium-priority-lists-and-folders.md](feature-catalog-mcp-medium-priority-lists-and-folders.md#clickup_create_document)

### clickup_create_space_tag

Create a tag in a space so tasks can carry it.

See [feature-catalog-mcp-medium-priority-tasks-and-time.md](feature-catalog-mcp-medium-priority-tasks-and-time.md#clickup_create_space_tag)

### clickup_add_tag_to_task

Add an existing space tag to a task.

See [feature-catalog-mcp-medium-priority-tasks-and-time.md](feature-catalog-mcp-medium-priority-tasks-and-time.md#clickup_add_tag_to_task)

### clickup_remove_tag_from_task

Remove a tag from a task. The tag stays defined in the space.

See [feature-catalog-mcp-medium-priority-tasks-and-time.md](feature-catalog-mcp-medium-priority-tasks-and-time.md#clickup_remove_tag_from_task)

### clickup_update_comment

Edit a comment in place: replace its text, resolve it or reassign it.

See [feature-catalog-mcp-medium-priority-tasks-and-time.md](feature-catalog-mcp-medium-priority-tasks-and-time.md#clickup_update_comment)

### clickup_delete_comment

Delete a comment permanently.

See [feature-catalog-mcp-medium-priority-tasks-and-time.md](feature-catalog-mcp-medium-priority-tasks-and-time.md#clickup_delete_comment)

### clickup_get_threaded_comments

Read the replies under one comment.

See [feature-catalog-mcp-medium-priority-tasks-and-time.md](feature-catalog-mcp-medium-priority-tasks-and-time.md#clickup_get_threaded_comments)

### clickup_merge_tasks

Merge source tasks into a target task. The sources are consumed.

See [feature-catalog-mcp-medium-priority-tasks-and-time.md](feature-catalog-mcp-medium-priority-tasks-and-time.md#clickup_merge_tasks)

### clickup_add_task_to_list

Show a task in an additional list while it keeps its home list.

See [feature-catalog-mcp-medium-priority-tasks-and-time.md](feature-catalog-mcp-medium-priority-tasks-and-time.md#clickup_add_task_to_list)

### clickup_remove_task_from_list

Remove a task from an additional list. The home list cannot be removed.

See [feature-catalog-mcp-medium-priority-tasks-and-time.md](feature-catalog-mcp-medium-priority-tasks-and-time.md#clickup_remove_task_from_list)

### clickup_add_task_dependency

Make one task block another: `waiting_on` or `blocking`.

See [feature-catalog-mcp-medium-priority-tasks-and-time.md](feature-catalog-mcp-medium-priority-tasks-and-time.md#clickup_add_task_dependency)

### clickup_remove_task_dependency

Remove a dependency between two tasks.

See [feature-catalog-mcp-medium-priority-tasks-and-time.md](feature-catalog-mcp-medium-priority-tasks-and-time.md#clickup_remove_task_dependency)

### clickup_add_task_link

Link two tasks with no ordering or blocking.

See [feature-catalog-mcp-medium-priority-tasks-and-time.md](feature-catalog-mcp-medium-priority-tasks-and-time.md#clickup_add_task_link)

### clickup_remove_task_link

Remove a link between two tasks.

See [feature-catalog-mcp-medium-priority-tasks-and-time.md](feature-catalog-mcp-medium-priority-tasks-and-time.md#clickup_remove_task_link)

### clickup_create_list

Create a list directly in a space.

See [feature-catalog-mcp-medium-priority-lists-and-folders.md](feature-catalog-mcp-medium-priority-lists-and-folders.md#clickup_create_list)

### clickup_create_list_in_folder

Create a list inside a folder.

See [feature-catalog-mcp-medium-priority-lists-and-folders.md](feature-catalog-mcp-medium-priority-lists-and-folders.md#clickup_create_list_in_folder)

### clickup_get_list

Read a list by ID or name, including its configured statuses.

See [feature-catalog-mcp-medium-priority-lists-and-folders.md](feature-catalog-mcp-medium-priority-lists-and-folders.md#clickup_get_list)

### clickup_get_list_location

Name and link the space and folders that contain a list.

See [feature-catalog-mcp-medium-priority-lists-and-folders.md](feature-catalog-mcp-medium-priority-lists-and-folders.md#clickup_get_list_location)

### clickup_update_list

Change a list's name, content or status.

See [feature-catalog-mcp-medium-priority-lists-and-folders.md](feature-catalog-mcp-medium-priority-lists-and-folders.md#clickup_update_list)

### clickup_create_folder

Create a folder in a space, optionally with its own statuses.

See [feature-catalog-mcp-medium-priority-lists-and-folders.md](feature-catalog-mcp-medium-priority-lists-and-folders.md#clickup_create_folder)

### clickup_get_folder

Read a folder by ID or name.

See [feature-catalog-mcp-medium-priority-lists-and-folders.md](feature-catalog-mcp-medium-priority-lists-and-folders.md#clickup_get_folder)

### clickup_update_folder

Rename a folder or change its statuses.

See [feature-catalog-mcp-medium-priority-lists-and-folders.md](feature-catalog-mcp-medium-priority-lists-and-folders.md#clickup_update_folder)

### clickup_start_time_tracking

Start a timer on a task.

See [feature-catalog-mcp-medium-priority-tasks-and-time.md](feature-catalog-mcp-medium-priority-tasks-and-time.md#clickup_start_time_tracking)

### clickup_stop_time_tracking

Stop the running timer and return the finished entry.

See [feature-catalog-mcp-medium-priority-tasks-and-time.md](feature-catalog-mcp-medium-priority-tasks-and-time.md#clickup_stop_time_tracking)

### clickup_add_time_entry

Log a manual time entry on a task.

See [feature-catalog-mcp-medium-priority-tasks-and-time.md](feature-catalog-mcp-medium-priority-tasks-and-time.md#clickup_add_time_entry)

### clickup_get_current_time_entry

Read the running time entry, if there is one.

See [feature-catalog-mcp-medium-priority-tasks-and-time.md](feature-catalog-mcp-medium-priority-tasks-and-time.md#clickup_get_current_time_entry)

### clickup_get_time_entries

List time entries, filtered by task, dates, assignee or billable flag.

See [feature-catalog-mcp-medium-priority-tasks-and-time.md](feature-catalog-mcp-medium-priority-tasks-and-time.md#clickup_get_time_entries)

## OFFICIAL CLICKUP MCP: LOW PRIORITY (30 TOOLS)

Document pages and their attachments, task attachments, chat, reminders, members, time in status, and the operator catalog.

### clickup_list_document_pages

List the page tree of a document, names only.

See [feature-catalog-mcp-low-priority-docs-and-files.md](feature-catalog-mcp-low-priority-docs-and-files.md#clickup_list_document_pages)

### clickup_get_document_pages

Read the full content of chosen document pages.

See [feature-catalog-mcp-low-priority-docs-and-files.md](feature-catalog-mcp-low-priority-docs-and-files.md#clickup_get_document_pages)

### clickup_create_document_page

Add a page, or a sub-page, to a document.

See [feature-catalog-mcp-low-priority-docs-and-files.md](feature-catalog-mcp-low-priority-docs-and-files.md#clickup_create_document_page)

### clickup_update_document_page

Rename a page or change its content, by replacing, appending or prepending.

See [feature-catalog-mcp-low-priority-docs-and-files.md](feature-catalog-mcp-low-priority-docs-and-files.md#clickup_update_document_page)

### clickup_get_custom_fields

Read custom field definitions at list, folder, space or workspace level.

See [feature-catalog-mcp-low-priority-docs-and-files.md](feature-catalog-mcp-low-priority-docs-and-files.md#clickup_get_custom_fields)

### clickup_list_document_page_attachments

List the files and images embedded in a document page.

See [feature-catalog-mcp-low-priority-docs-and-files.md](feature-catalog-mcp-low-priority-docs-and-files.md#clickup_list_document_page_attachments)

### clickup_download_document_page_attachment

Get a short-lived download URL for a document page attachment.

See [feature-catalog-mcp-low-priority-docs-and-files.md](feature-catalog-mcp-low-priority-docs-and-files.md#clickup_download_document_page_attachment)

### clickup_attach_task_file

Attach a small file or a web URL to a task.

See [feature-catalog-mcp-low-priority-docs-and-files.md](feature-catalog-mcp-low-priority-docs-and-files.md#clickup_attach_task_file)

### clickup_request_attachment_upload

Get upload details for attaching a local file of any size to a task.

See [feature-catalog-mcp-low-priority-docs-and-files.md](feature-catalog-mcp-low-priority-docs-and-files.md#clickup_request_attachment_upload)

### clickup_download_task_attachment

Get a short-lived download URL for a task attachment.

See [feature-catalog-mcp-low-priority-docs-and-files.md](feature-catalog-mcp-low-priority-docs-and-files.md#clickup_download_task_attachment)

### clickup_create_task_comment

Deprecated alias for task comments. Use `clickup_create_comment`.

See [feature-catalog-mcp-low-priority-docs-and-files.md](feature-catalog-mcp-low-priority-docs-and-files.md#clickup_create_task_comment)

### clickup_get_chat_channels

List the workspace's chat channels.

See [feature-catalog-mcp-low-priority-chat-and-people.md](feature-catalog-mcp-low-priority-chat-and-people.md#clickup_get_chat_channels)

### clickup_send_chat_message

Post a chat message or threaded reply, with markdown support.

See [feature-catalog-mcp-low-priority-chat-and-people.md](feature-catalog-mcp-low-priority-chat-and-people.md#clickup_send_chat_message)

### clickup_update_chat_message

Edit a chat message or reply you posted, or resolve or reassign it.

See [feature-catalog-mcp-low-priority-chat-and-people.md](feature-catalog-mcp-low-priority-chat-and-people.md#clickup_update_chat_message)

### clickup_react_to_chat_message

Add or remove your emoji reaction on a chat message.

See [feature-catalog-mcp-low-priority-chat-and-people.md](feature-catalog-mcp-low-priority-chat-and-people.md#clickup_react_to_chat_message)

### clickup_get_chat_channel_messages

Read a chat channel's messages.

See [feature-catalog-mcp-low-priority-chat-and-people.md](feature-catalog-mcp-low-priority-chat-and-people.md#clickup_get_chat_channel_messages)

### clickup_get_chat_message_replies

Read the replies in a chat thread.

See [feature-catalog-mcp-low-priority-chat-and-people.md](feature-catalog-mcp-low-priority-chat-and-people.md#clickup_get_chat_message_replies)

### clickup_delete_chat_message

Delete a chat message, thread reply or post. It cannot be undone.

See [feature-catalog-mcp-low-priority-chat-and-people.md](feature-catalog-mcp-low-priority-chat-and-people.md#clickup_delete_chat_message)

### clickup_create_reminder

Create a personal reminder with a due date.

See [feature-catalog-mcp-low-priority-chat-and-people.md](feature-catalog-mcp-low-priority-chat-and-people.md#clickup_create_reminder)

### clickup_search_reminders

List and filter the user's reminders.

See [feature-catalog-mcp-low-priority-chat-and-people.md](feature-catalog-mcp-low-priority-chat-and-people.md#clickup_search_reminders)

### clickup_update_reminder

Change a reminder or mark it complete.

See [feature-catalog-mcp-low-priority-chat-and-people.md](feature-catalog-mcp-low-priority-chat-and-people.md#clickup_update_reminder)

### clickup_get_workspace_members

List every member of the workspace.

See [feature-catalog-mcp-low-priority-chat-and-people.md](feature-catalog-mcp-low-priority-chat-and-people.md#clickup_get_workspace_members)

### clickup_find_member_by_name

Find one member by name or email.

See [feature-catalog-mcp-low-priority-chat-and-people.md](feature-catalog-mcp-low-priority-chat-and-people.md#clickup_find_member_by_name)

### clickup_resolve_assignees

Turn names, emails or `me` into numeric user IDs.

See [feature-catalog-mcp-low-priority-chat-and-people.md](feature-catalog-mcp-low-priority-chat-and-people.md#clickup_resolve_assignees)

### clickup_get_user

Read the signed-in user, with their timezone and current time.

See [feature-catalog-mcp-low-priority-chat-and-people.md](feature-catalog-mcp-low-priority-chat-and-people.md#clickup_get_user)

### clickup_get_task_time_in_status

Show how long a task has spent in each status.

See [feature-catalog-mcp-low-priority-docs-and-files.md](feature-catalog-mcp-low-priority-docs-and-files.md#clickup_get_task_time_in_status)

### clickup_get_bulk_tasks_time_in_status

Show time in status for up to 100 tasks at once.

See [feature-catalog-mcp-low-priority-docs-and-files.md](feature-catalog-mcp-low-priority-docs-and-files.md#clickup_get_bulk_tasks_time_in_status)

### clickup_get_operators

List the operators this server has enabled beyond its dedicated tools.

See [feature-catalog-mcp-low-priority-docs-and-files.md](feature-catalog-mcp-low-priority-docs-and-files.md#clickup_get_operators)

### clickup_execute_operator

Run one enabled operator, as the signed-in user.

See [feature-catalog-mcp-low-priority-docs-and-files.md](feature-catalog-mcp-low-priority-docs-and-files.md#clickup_execute_operator)

### clickup_get_schema

Return the data model behind the enabled operators.

See [feature-catalog-mcp-low-priority-docs-and-files.md](feature-catalog-mcp-low-priority-docs-and-files.md#clickup_get_schema)

## Feature Count Summary

| Category | Count |
|----------|-------|
| cupt Authentication & Config | 8 |
| cupt Task Listing & Filtering | 14 |
| cupt Task Details | 6 |
| cupt Task Completion | 4 |
| cupt Notes & Comments | 2 |
| cupt Time Tracking | 4 |
| cupt Tag Management | 2 |
| cupt Attachments | 3 |
| cupt Workspace Discovery | 3 |
| cupt Global Flags | 4 |
| **cupt subtotal** | **50** |
| MCP HIGH Priority | 10 |
| MCP MEDIUM Priority | 27 |
| MCP LOW Priority | 30 |
| **MCP subtotal** | **67** |
| **TOTAL** | **117** |
