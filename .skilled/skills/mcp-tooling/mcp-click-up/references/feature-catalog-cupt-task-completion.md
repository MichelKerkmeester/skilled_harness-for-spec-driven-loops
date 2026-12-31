---
title: "mcp-click-up: CUPT TASK COMPLETION"
description: "Feature catalog for the CUPT TASK COMPLETION category of the mcp-click-up skill."
version: 1.0.0.3
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "mark complete"
  - "cupt done"
  - "complete task"
  - "close task status"
  - "mark task as done"
  - "dry-run preview"
  - "cupt done --dry-run"
  - "preview completion"
  - "dry run task close"
  - "simulate task completion"
  - "complete with note"
  - "cupt done --note"
  - "mark complete and comment"
  - "completion with handoff note"
  - "done with audit comment"
  - "auto-note"
  - "cupt done --auto-note"
  - "ai-drafted completion note"
  - "automatic handoff note"
  - "local ai note generation"
---

# mcp-click-up: CUPT TASK COMPLETION

4 features for safely marking tasks complete with status resolution and dry-run support.

## Mark complete

cupt done <id> — marks task complete using the list's resolved closed status.

Calls `cupt statuses` internally to discover the closed status for the task's list, then updates the task status to that value. Agents never need to know or hardcode the status name.

### How It Works

Exit 0 on success with a confirmation message. Exit non-zero if no closed status is found for the list (check ClickUp list settings) or on API error.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/tasks.py` | CLI | Task completion with status auto-resolution |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [Dry-run preview](#dry-run-preview)

## Dry-run preview

cupt done <id> --dry-run — show resolved status without writing.

Performs all status resolution logic but does not make the update API call. Prints the task name, list name, and the resolved closed status that WOULD be applied.

### How It Works

REQUIRED before any batch completion loop. Cost: one API read (status discovery). Benefit: confirms correct status resolution before irreversible writes. Pattern: `for id in $IDS; do cupt done $id --dry-run; done`.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/tasks.py` | CLI | Dry-run completion preview |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [Mark complete](#mark-complete)
- [Complete with note](#complete-with-note)

## Complete with note

cupt done <id> --note "<text>" — mark complete and add a comment in one call.

Marks the task complete AND appends a comment in a single operation. Preferred over separate `cupt done` + `cupt note` calls for efficiency.

### How It Works

Used in agent handoff patterns: `cupt done $id --note 'Processed by AI agent. Removed ai_ready, added needs_review.'`. The note appears in task comments with the authenticated user as author.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/tasks.py` | CLI | Completion + comment in one call |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [Dry-run preview](#dry-run-preview)
- [Auto-note](#auto-note)

## Auto-note

cupt done <id> --auto-note — AI-drafted completion note using local AI.

Uses Apple Intelligence (via `apple-fm-sdk`, requires a supported macOS system with Apple Intelligence enabled) to draft a suggested completion note from the task description and recent comments, then prompts to accept, edit, or skip it — the note is not appended automatically. Apple Intelligence is the only local AI backend implemented today. Windows Copilot+ and Ollama are listed in the source as future providers.

### How It Works

Requires local AI configuration (see cupt docs). Falls back to no note if AI is unavailable. Availability depends on the installed cupt version and the local AI setup. Check `cupt --version` and the local AI configuration.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/ai.py` | CLI | Local AI note generation on completion |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [Complete with note](#complete-with-note)
