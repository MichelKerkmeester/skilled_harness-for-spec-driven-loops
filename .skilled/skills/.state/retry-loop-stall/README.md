---
title: "Retry Loop Stall State"
description: "Per-session failure counters the retry-loop-stall hook writes, one small JSON file per session, gitignored apart from this README."
trigger_phrases:
  - "retry loop stall state"
version: 1.0.0.0
---

# Retry Loop Stall State

---

## 1. OVERVIEW

This folder holds the counters of the retry-loop-stall hook. Each session that has had a tool fail gets one file, named by the first 16 hex characters of the SHA-256 of its session id. A file holds tool names, the number of consecutive failures for each and one timestamp. It holds no command text, no tool output and no path.

Only this README is tracked. The `.gitignore` rule for `.skilled/skills/.state/*/*` keeps the state files out of git.

---

## 2. WHAT MAY DELETE IT

Any state file here may be deleted at any time, by hand or by a sweeper. A deleted file only restarts that session's counts, so the next advisory needs three fresh failures. Nothing reads these files apart from the hook.

Do not delete this README or the folder itself. The hook recreates the folder when it is missing, but the README is the tracked record of what the folder is for. The hook prunes nothing, so old files stay until something removes them.

---

## 3. RELATED

- [`.skilled/hooks/retry-loop-stall/README.md`](../../../hooks/retry-loop-stall/README.md): the hook that writes these files.
