---
title: "mcp-click-up: Feature Catalog"
description: "Unified reference combining the complete feature inventory and current-reality reference for the mcp-click-up skill: cupt CLI (v0.7.1+) and the official hosted ClickUp MCP (67 live tools)."
version: 1.1.9.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "mcp-click-up feature catalog"
---

# mcp-click-up: Feature Catalog

## Overview

The mcp-click-up skill routes ClickUp work between the cupt CLI and the official hosted ClickUp MCP server.
Use cupt for daily task operations and the hosted MCP for what cupt does not cover: markdown task creation, documents and pages, search, lists and folders, task relations, chat and reminders.

| Category | Features | Details |
|---|---|---|
| [cupt authentication & configuration](#cupt-authentication--configuration) | 8 | [features--cupt-setup-and-time.md](features--cupt-setup-and-time.md) |
| [cupt task listing & filtering](#cupt-task-listing--filtering) | 14 | [features--cupt-tasks.md](features--cupt-tasks.md) |
| [cupt task details](#cupt-task-details) | 6 | [features--cupt-tasks.md](features--cupt-tasks.md) |
| [cupt task completion](#cupt-task-completion) | 4 | [features--cupt-tasks.md](features--cupt-tasks.md) |
| [cupt notes & comments](#cupt-notes--comments) | 2 | [features--cupt-tasks.md](features--cupt-tasks.md) |
| [cupt time tracking](#cupt-time-tracking) | 4 | [features--cupt-setup-and-time.md](features--cupt-setup-and-time.md) |
| [cupt tag management](#cupt-tag-management) | 2 | [features--cupt-tasks.md](features--cupt-tasks.md) |
| [cupt attachments](#cupt-attachments) | 3 | [features--cupt-tasks.md](features--cupt-tasks.md) |
| [cupt workspace discovery](#cupt-workspace-discovery) | 3 | [features--cupt-setup-and-time.md](features--cupt-setup-and-time.md) |
| [cupt global flags](#cupt-global-flags) | 4 | [features--cupt-setup-and-time.md](features--cupt-setup-and-time.md) |
| [Official ClickUp MCP: high priority (10 tools)](#official-clickup-mcp-high-priority-10-tools) | 10 | [features--mcp-high-priority.md](features--mcp-high-priority.md) |
| [Official ClickUp MCP: medium priority (27 tools)](#official-clickup-mcp-medium-priority-27-tools) | 27 | [features--mcp-lists-and-folders.md](features--mcp-lists-and-folders.md), [features--mcp-tasks-and-time.md](features--mcp-tasks-and-time.md) |
| [Official ClickUp MCP: low priority (30 tools)](#official-clickup-mcp-low-priority-30-tools) | 30 | [features--mcp-docs-and-files.md](features--mcp-docs-and-files.md), [features--mcp-chat-and-people.md](features--mcp-chat-and-people.md) |

---

## cupt authentication & configuration

| Feature | What it does |
|---|---|
| [Interactive auth](features--cupt-setup-and-time.md#interactive-auth) | Runs an interactive wizard that stores a Personal API Token or OAuth credentials for cupt. |
| [Direct token](features--cupt-setup-and-time.md#direct-token) | Stores a Personal API Token without the interactive wizard, for automation and CI. |
| [Workspace default](features--cupt-setup-and-time.md#workspace-default) | Saves a default workspace ID that later commands use when none is passed. |
| [List default](features--cupt-setup-and-time.md#list-default) | Saves a default list ID for commands that accept a list context. |
| [Show config](features--cupt-setup-and-time.md#show-config) | Prints the current configuration: workspace ID, default list, user ID and auth method. |
| [Clear cache](features--cupt-setup-and-time.md#clear-cache) | Deletes the local task data cache so the next command fetches fresh data. |
| [Auth status](features--cupt-setup-and-time.md#auth-status) | Checks your credentials against the ClickUp API and prints the user and workspace. |
| [Logout](features--cupt-setup-and-time.md#logout) | Removes the stored token and all cached task data from this machine. |

---

## cupt task listing & filtering

| Feature | What it does |
|---|---|
| [List assigned](features--cupt-tasks.md#list-assigned) | Lists the open tasks assigned to you in the configured workspace. |
| [Filter today](features--cupt-tasks.md#filter-today) | Lists your tasks due today, counted from local midnight to local midnight. |
| [Filter week](features--cupt-tasks.md#filter-week) | Lists your tasks due in a rolling 7-day window that starts at local midnight. |
| [Filter overdue](features--cupt-tasks.md#filter-overdue) | Lists open tasks whose due date is before now, including tasks due earlier today. |
| [Filter by tag](features--cupt-tasks.md#filter-by-tag) | Filters tasks by tag name on the server, with client-side AND logic when you stack tags. |
| [Exclude by tag](features--cupt-tasks.md#exclude-by-tag) | Drops tasks that carry a given tag from the results. |
| [Filter by team](features--cupt-tasks.md#filter-by-team) | Filters tasks by team assignment on the client, with OR logic when you stack teams. |
| [All tasks](features--cupt-tasks.md#all-tasks) | Expands the listing to all workspace tasks regardless of assignee, but the fetch is bounded and may truncate. |
| [Mine only](features--cupt-tasks.md#mine-only) | Restricts the listing to your own assigned tasks. |
| [Cap results](features--cupt-tasks.md#cap-results) | Limits the output to the first N rows after all filtering is done. |
| [Verbose output](features--cupt-tasks.md#verbose-output) | Adds assignee, time estimate and time tracked columns to the task table. |
| [JSON output](features--cupt-tasks.md#json-output) | Returns the task list as a JSON array that agents can parse. |
| [Offline listing](features--cupt-tasks.md#offline-listing) | Reads the task list from the local cache without a network call. |
| [Stacked filters](features--cupt-tasks.md#stacked-filters) | Combines several filters in one run, with AND logic for tags and OR logic for teams. |

---

## cupt task details

| Feature | What it does |
|---|---|
| [Show task](features--cupt-tasks.md#show-task) | Shows the full record of one task with all its fields. |
| [Show with notes](features--cupt-tasks.md#show-with-notes) | Shows one task with all its comments appended in chronological order. |
| [Show offline](features--cupt-tasks.md#show-offline) | Shows the cached version of one task without a network call. |
| [Task context](features--cupt-tasks.md#task-context) | Shows the parent, siblings and direct subtasks of a task. |
| [Status schema by task](features--cupt-tasks.md#status-schema-by-task) | Lists the statuses of the list that contains a task, with the closed status marked. |
| [Status schema by list](features--cupt-tasks.md#status-schema-by-list) | Lists the statuses of a list when you already know the list ID. |

---

## cupt task completion

| Feature | What it does |
|---|---|
| [Mark complete](features--cupt-tasks.md#mark-complete) | Marks a task complete using the closed status resolved for its list. |
| [Dry-run preview](features--cupt-tasks.md#dry-run-preview) | Previews the status a completion would apply, without writing anything. |
| [Complete with note](features--cupt-tasks.md#complete-with-note) | Marks a task complete and adds a comment in one call. |
| [Auto-note](features--cupt-tasks.md#auto-note) | Drafts a completion note with local AI and lets you accept, edit or skip it. |

---

## cupt notes & comments

| Feature | What it does |
|---|---|
| [Add comment](features--cupt-tasks.md#add-comment) | Appends a comment to a task as the authenticated user. |
| [List comments](features--cupt-tasks.md#list-comments) | Lists all comments on a task in chronological order with author and timestamp. |

---

## cupt time tracking

| Feature | What it does |
|---|---|
| [Start timer](features--cupt-setup-and-time.md#start-timer) | Starts a running timer on a task and allows only one timer at a time. |
| [Stop timer](features--cupt-setup-and-time.md#stop-timer) | Stops the running timer and logs the elapsed time as a time entry in ClickUp. |
| [Log manually](features--cupt-setup-and-time.md#log-manually) | Logs a time entry on a task after the fact, without running a timer. |
| [Timer status](features--cupt-setup-and-time.md#timer-status) | Shows the running timer's task ID and start time, or that no timer is running. |

---

## cupt tag management

| Feature | What it does |
|---|---|
| [Add tag](features--cupt-tasks.md#add-tag) | Applies an existing workspace tag to a task. |
| [Remove tag](features--cupt-tasks.md#remove-tag) | Removes a tag from a task and exits with an error if the tag is absent. |

---

## cupt attachments

| Feature | What it does |
|---|---|
| [List attachments](features--cupt-tasks.md#list-attachments) | Lists the files attached to a task with index, size and filename. |
| [Upload file](features--cupt-tasks.md#upload-file) | Uploads a local file as an attachment on a task. |
| [Download file](features--cupt-tasks.md#download-file) | Downloads a task attachment by index or partial filename. |

---

## cupt workspace discovery

| Feature | What it does |
|---|---|
| [List teams](features--cupt-setup-and-time.md#list-teams) | Lists the user groups in the workspace so you can use their names in filters. |
| [Task summary](features--cupt-setup-and-time.md#task-summary) | Prints a daily overview of time tracked, tasks due today, overdue tasks and completed tasks. |
| [Prefetch cache](features--cupt-setup-and-time.md#prefetch-cache) | Downloads your task details into the local cache so offline commands work without network. |

---

## cupt global flags

| Feature | What it does |
|---|---|
| [JSON output flag](features--cupt-setup-and-time.md#json-output-flag) | Adds structured JSON output to five cupt commands for agent workflows. |
| [Offline mode flag](features--cupt-setup-and-time.md#offline-mode-flag) | Makes list and show read from the local cache instead of calling the API. |
| [Debug logging flag](features--cupt-setup-and-time.md#debug-logging-flag) | Prints verbose internal logs to stderr for troubleshooting. |
| [Version flag](features--cupt-setup-and-time.md#version-flag) | Prints the installed cupt version string to verify the installation. |

---

## Official ClickUp MCP: high priority (10 tools)

| Feature | What it does |
|---|---|
| [clickup_create_task](features--mcp-high-priority.md#clickup_create_task) | Create one task in a ClickUp list, with a markdown description, assignees, tags, dates and custom fields. |
| [clickup_get_task](features--mcp-high-priority.md#clickup_get_task) | Read one task by ID, including custom IDs such as DEV-1234. |
| [clickup_update_task](features--mcp-high-priority.md#clickup_update_task) | Change task fields such as name, status, priority, dates, assignees, type and custom fields. |
| [clickup_delete_task](features--mcp-high-priority.md#clickup_delete_task) | Delete a task by ID, a deletion that cannot be undone from the MCP. |
| [clickup_filter_tasks](features--mcp-high-priority.md#clickup_filter_tasks) | List tasks that match field filters like tags, statuses, assignees, dates and custom fields. |
| [clickup_search](features--mcp-high-priority.md#clickup_search) | Find anything in the workspace by keyword, across tasks, docs, dashboards, attachments, whiteboards, chats and forms. |
| [clickup_get_workspace_hierarchy](features--mcp-high-priority.md#clickup_get_workspace_hierarchy) | Read the workspace structure of spaces, folders and lists, with paging and depth control. |
| [clickup_create_comment](features--mcp-high-priority.md#clickup_create_comment) | Post a comment or threaded reply on a task, list or view, with markdown support. |
| [clickup_get_task_comments](features--mcp-high-priority.md#clickup_get_task_comments) | List the comments on a task, with a reply count per comment. |
| [clickup_move_task](features--mcp-high-priority.md#clickup_move_task) | Move a task to a different home list. |

---

## Official ClickUp MCP: medium priority (27 tools)

| Feature | What it does |
|---|---|
| [clickup_create_document](features--mcp-lists-and-folders.md#clickup_create_document) | Create a document in a ClickUp space, folder, list, everything view or workspace. |
| [clickup_create_space_tag](features--mcp-tasks-and-time.md#clickup_create_space_tag) | Create a tag in a space so the tasks in it can carry the tag. |
| [clickup_add_tag_to_task](features--mcp-tasks-and-time.md#clickup_add_tag_to_task) | Add a tag that already exists in the space to a task. |
| [clickup_remove_tag_from_task](features--mcp-tasks-and-time.md#clickup_remove_tag_from_task) | Remove a tag from a task without deleting the tag from the space. |
| [clickup_update_comment](features--mcp-tasks-and-time.md#clickup_update_comment) | Edit a comment in place: replace its text, mark it resolved or reassign it. |
| [clickup_delete_comment](features--mcp-tasks-and-time.md#clickup_delete_comment) | Delete a comment by its ID, a deletion that cannot be undone. |
| [clickup_get_threaded_comments](features--mcp-tasks-and-time.md#clickup_get_threaded_comments) | Read the threaded replies under one comment. |
| [clickup_merge_tasks](features--mcp-tasks-and-time.md#clickup_merge_tasks) | Merge source tasks into a target task, which survives while the sources are consumed. |
| [clickup_add_task_to_list](features--mcp-tasks-and-time.md#clickup_add_task_to_list) | Add a task to an additional list while it keeps its home list. |
| [clickup_remove_task_from_list](features--mcp-tasks-and-time.md#clickup_remove_task_from_list) | Remove a task from an additional list, never from its home list. |
| [clickup_add_task_dependency](features--mcp-tasks-and-time.md#clickup_add_task_dependency) | Make one task block another with a waiting_on or blocking dependency. |
| [clickup_remove_task_dependency](features--mcp-tasks-and-time.md#clickup_remove_task_dependency) | Remove a dependency between two tasks. |
| [clickup_add_task_link](features--mcp-tasks-and-time.md#clickup_add_task_link) | Link two tasks with no ordering or blocking. |
| [clickup_remove_task_link](features--mcp-tasks-and-time.md#clickup_remove_task_link) | Remove a link between two tasks. |
| [clickup_create_list](features--mcp-lists-and-folders.md#clickup_create_list) | Create a list directly in a space. |
| [clickup_create_list_in_folder](features--mcp-lists-and-folders.md#clickup_create_list_in_folder) | Create a list inside a folder. |
| [clickup_get_list](features--mcp-lists-and-folders.md#clickup_get_list) | Read a list by ID or name, with its configured statuses. |
| [clickup_get_list_location](features--mcp-lists-and-folders.md#clickup_get_list_location) | Name and link the space and folders that contain a list. |
| [clickup_update_list](features--mcp-lists-and-folders.md#clickup_update_list) | Change a list's name, content or status. |
| [clickup_create_folder](features--mcp-lists-and-folders.md#clickup_create_folder) | Create a folder in a space, optionally with its own statuses. |
| [clickup_get_folder](features--mcp-lists-and-folders.md#clickup_get_folder) | Read a folder by ID or name. |
| [clickup_update_folder](features--mcp-lists-and-folders.md#clickup_update_folder) | Rename a folder or change its statuses. |
| [clickup_start_time_tracking](features--mcp-tasks-and-time.md#clickup_start_time_tracking) | Start a timer on a task. |
| [clickup_stop_time_tracking](features--mcp-tasks-and-time.md#clickup_stop_time_tracking) | Stop the running timer and return the finished entry. |
| [clickup_add_time_entry](features--mcp-tasks-and-time.md#clickup_add_time_entry) | Log a manual time entry on a task. |
| [clickup_get_current_time_entry](features--mcp-tasks-and-time.md#clickup_get_current_time_entry) | Read the running time entry, if there is one. |
| [clickup_get_time_entries](features--mcp-tasks-and-time.md#clickup_get_time_entries) | List time entries, filtered by task, dates, assignee or billable flag. |

---

## Official ClickUp MCP: low priority (30 tools)

| Feature | What it does |
|---|---|
| [clickup_list_document_pages](features--mcp-docs-and-files.md#clickup_list_document_pages) | List the page names and tree of a document, without page content. |
| [clickup_get_document_pages](features--mcp-docs-and-files.md#clickup_get_document_pages) | Read the full content of chosen pages of a document, as plain text or markdown. |
| [clickup_create_document_page](features--mcp-docs-and-files.md#clickup_create_document_page) | Add a new page or sub-page to a document, with a name and content. |
| [clickup_update_document_page](features--mcp-docs-and-files.md#clickup_update_document_page) | Change a page's name or content, replacing, appending or prepending. |
| [clickup_get_custom_fields](features--mcp-docs-and-files.md#clickup_get_custom_fields) | Read custom field definitions and dropdown options at list, folder, space or workspace level. |
| [clickup_list_document_page_attachments](features--mcp-docs-and-files.md#clickup_list_document_page_attachments) | List the files and images embedded in a document page, with metadata. |
| [clickup_download_document_page_attachment](features--mcp-docs-and-files.md#clickup_download_document_page_attachment) | Get a short-lived download URL for a file attached to a document page. |
| [clickup_attach_task_file](features--mcp-docs-and-files.md#clickup_attach_task_file) | Attach a small base64 file or a web URL to a task. |
| [clickup_request_attachment_upload](features--mcp-docs-and-files.md#clickup_request_attachment_upload) | Get the upload URL, ticket, HTTP method and field name for attaching a local file to a task. |
| [clickup_download_task_attachment](features--mcp-docs-and-files.md#clickup_download_task_attachment) | Get a short-lived download URL for a file attached to a task. |
| [clickup_create_task_comment](features--mcp-docs-and-files.md#clickup_create_task_comment) | Deprecated name for posting a task comment, replaced by clickup_create_comment. |
| [clickup_get_chat_channels](features--mcp-chat-and-people.md#clickup_get_chat_channels) | List the chat channels in the workspace. |
| [clickup_send_chat_message](features--mcp-chat-and-people.md#clickup_send_chat_message) | Post a message or a threaded reply to a chat channel. |
| [clickup_update_chat_message](features--mcp-chat-and-people.md#clickup_update_chat_message) | Edit a chat message or reply you posted, or resolve or reassign it. |
| [clickup_react_to_chat_message](features--mcp-chat-and-people.md#clickup_react_to_chat_message) | Add or remove your emoji reaction on a chat message. |
| [clickup_get_chat_channel_messages](features--mcp-chat-and-people.md#clickup_get_chat_channel_messages) | Read the messages of a chat channel. |
| [clickup_get_chat_message_replies](features--mcp-chat-and-people.md#clickup_get_chat_message_replies) | Read the replies in a chat thread. |
| [clickup_delete_chat_message](features--mcp-chat-and-people.md#clickup_delete_chat_message) | Delete a chat message, thread reply or post, which cannot be undone. |
| [clickup_create_reminder](features--mcp-chat-and-people.md#clickup_create_reminder) | Create a personal reminder with a due date. |
| [clickup_search_reminders](features--mcp-chat-and-people.md#clickup_search_reminders) | List and filter your reminders. |
| [clickup_update_reminder](features--mcp-chat-and-people.md#clickup_update_reminder) | Change a reminder or mark it complete. |
| [clickup_get_workspace_members](features--mcp-chat-and-people.md#clickup_get_workspace_members) | List every member of the workspace. |
| [clickup_find_member_by_name](features--mcp-chat-and-people.md#clickup_find_member_by_name) | Find one member by name or email. |
| [clickup_resolve_assignees](features--mcp-chat-and-people.md#clickup_resolve_assignees) | Turn names, emails or me into numeric user IDs. |
| [clickup_get_user](features--mcp-chat-and-people.md#clickup_get_user) | Read the signed-in user, with timezone and current time. |
| [clickup_get_task_time_in_status](features--mcp-docs-and-files.md#clickup_get_task_time_in_status) | Report the time a task has spent in its current status and in each earlier status. |
| [clickup_get_bulk_tasks_time_in_status](features--mcp-docs-and-files.md#clickup_get_bulk_tasks_time_in_status) | Show time in status for up to 100 tasks in one call. |
| [clickup_get_operators](features--mcp-docs-and-files.md#clickup_get_operators) | List the enabled Unified API operators with their routes, parameters and schemas. |
| [clickup_execute_operator](features--mcp-docs-and-files.md#clickup_execute_operator) | Run one enabled operator from the Unified API catalog as the signed-in user. |
| [clickup_get_schema](features--mcp-docs-and-files.md#clickup_get_schema) | Show the data model behind the enabled operators, as Markdown with a Mermaid ER diagram. |

---

## Notes

- Install cupt with `pipx install cupt`.
- Call a hosted MCP tool in Code Mode as `clickup_official.clickup_official_<tool_name>` with `call_tool_chain({ code: "..." })`. Every server tool name already starts with `clickup_`, for example `clickup_official.clickup_official_clickup_create_task`.
- The hosted MCP server has no tools for goals, bulk create, webhooks, checklist edits, spaces, views, task templates, guests, user groups or audit logs.
- Routing is operation-based: each feature belongs to exactly one tool. See `../../ROUTER.md` §3 MACHINE ROUTER for the routing pseudocode.
