---
title: "mcp-click-up: CUPT TIME TRACKING"
description: "Feature catalog for the CUPT TIME TRACKING category of the mcp-click-up skill."
version: 1.0.0.3
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "start timer"
  - "cupt time start"
  - "begin time tracking"
  - "start running timer"
  - "track time on task"
  - "stop timer"
  - "cupt time stop"
  - "end time tracking"
  - "log elapsed time"
  - "stop running timer"
  - "log time manually"
  - "cupt time add"
  - "manual time entry"
  - "retroactive time log"
  - "log duration without timer"
  - "timer status"
  - "cupt time status"
  - "check running timer"
  - "current timer state"
  - "orphaned timer check"
---

# mcp-click-up: CUPT TIME TRACKING

4 features for timer management and manual time logging.

## Start timer

cupt time start <id> — starts a running timer on the task.

Starts a timer on the specified task. Only one timer can run at a time — starting a new timer while one is active fails with an error. The timer begins at the moment the command is called.

### How It Works

Exit 0 and confirmation message on success. Error if a timer is already running. Check current state with `cupt time status` before starting.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/time_tracker.py` | CLI | Timer start via ClickUp time tracking API |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [Stop timer](#stop-timer)

## Stop timer

cupt time stop — stops the current timer and logs elapsed time automatically.

Stops the currently running timer and logs the elapsed duration as a time entry on the task. The time entry is created in ClickUp with start and end timestamps.

### How It Works

Exit 0 with duration confirmation. Error if no timer is running. Follow with `cupt time status` to verify no orphaned timer remains.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/time_tracker.py` | CLI | Timer stop and time entry creation |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [Start timer](#start-timer)
- [Log manually](#log-manually) — Log Time Manually

## Log manually

**Log Time Manually**

cupt time add <id> <duration> — log time retroactively without a timer.

Creates a time entry for the specified task without requiring a running timer. Useful for logging time after the fact. Duration formats: `1h30m`, `45m`, `2h`, `30m`.

### How It Works

Duration is parsed and converted to milliseconds for the ClickUp API. The time entry is created with the current timestamp as the end time. No start/stop timestamps are recorded — just the duration.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/time_tracker.py` | CLI | Manual time entry creation |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [Stop timer](#stop-timer)
- [Timer status](#timer-status)

## Timer status

cupt time status — current timer state: task ID + start time, or 'no timer running'.

Returns the current timer state: if a timer is running, shows the task ID and the start timestamp — not the task name, and not a computed elapsed duration. If no timer is running, prints "No timer is currently running".

### How It Works

Use as cleanup verification after `cupt time stop`. Pattern: always check `cupt time status` at the end of a work session to confirm no orphaned timer.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/time_tracker.py` | CLI | Timer state query |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [Log manually](#log-manually) — Log Time Manually
