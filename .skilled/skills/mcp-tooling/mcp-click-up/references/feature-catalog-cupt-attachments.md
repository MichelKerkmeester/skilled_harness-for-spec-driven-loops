---
title: "mcp-click-up: CUPT ATTACHMENTS"
description: "Feature catalog for the CUPT ATTACHMENTS category of the mcp-click-up skill."
version: 1.0.0.3
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "list attachments"
  - "cupt attach list"
  - "show task files"
  - "attachment metadata"
  - "list uploaded files"
  - "upload file"
  - "cupt attach add"
  - "attach file to task"
  - "upload attachment"
  - "multipart file upload"
  - "download file"
  - "cupt attach get"
  - "download attachment"
  - "fetch task file"
  - "retrieve attachment by name"
---

# mcp-click-up: CUPT ATTACHMENTS

3 features for listing, uploading, and downloading task files.

## List attachments

cupt attach list <id> — index, size, and filename for each attached file.

Returns metadata for all files attached to the task: 1-based index, human-readable file size, and filename. Does not include uploader name or upload timestamp.

### How It Works

Output is human-readable. Use to discover available attachments before downloading. No `--json` flag on this command.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/attachments.py` | CLI | Attachment metadata listing via ClickUp API |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [Upload file](#upload-file)

## Upload file

cupt attach add <id> <file> — upload a local file as a task attachment.

Uploads a file from the local filesystem to the specified task as an attachment. The file path must be accessible from the current working directory.

### How It Works

Files are uploaded via multipart form data to the ClickUp attachments API. Large files may take several seconds. No size limit documented by cupt beyond ClickUp's plan limits.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/attachments.py` | CLI | File upload via ClickUp attachments API |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [List attachments](#list-attachments)
- [Download file](#download-file)

## Download file

cupt attach get <id> <selector> — download an attachment by index or name.

Downloads a task attachment to the current directory. The selector can be a numeric index (from `cupt attach list` output) or a partial filename match.

### How It Works

Downloaded file is saved with its original name in the current working directory (or `--output` path, if given). If a partial name matches more than one attachment, cupt raises an error instead of guessing — use the 1-based index from `cupt attach list`, or a substring specific enough to match exactly one file.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/attachments.py` | CLI | File download via ClickUp attachments API |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [Upload file](#upload-file)
