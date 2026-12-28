---
title: "Implementation Summary: The public tree from Skilled"
description: "One command builds the public bots repository from a Skilled commit. An empty Linux container installs, tests and runs it."
trigger_phrases:
  - "bots public export implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/014-bots-server-hosting/018-public-export"
    last_updated_at: "2026-12-28T12:00:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Closed the phase on main"
    next_safe_action: "None, the phase is complete"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "summary-018-014"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 1 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|---|---|
| **Spec Folder** | 018-public-export |
| **Completed** | 2026-12-28 |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

`scripts/public-export.mjs` builds the public tree from one commit under a rule for each folder. It stops on a secret, a private name, a broken link or a file without a rule, and it never pushes. The files that exist only there lie in `assets/public-repo/`.

### Files Changed

Paths are under `.skilled/skills/system-skilled-bots/` unless they start with a dot.

| File | Change |
|---|---|
| `scripts/public-export.mjs` | New: the export, its rules and its scans |
| `assets/public-repo/` | New: front page, guides, GitHub jobs and the short Vibe hooks file |
| `backend/tests/public-export.vitest.ts` | New: the cases of the export, one on the real commit |
| `docker/check-image.sh` | Copies the spec kit folder only where it exists |
| `INSTALL-GUIDE.md`, `USER-GUIDE.md`, `assets/recipes/README.md` | Say what a copy without Skilled lacks |
| `changelog/v1.9.0.0.md` | The release note |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

A worker built the export in its own copy, other models reviewed it three times and a reader with no knowledge of the project followed the front page. It landed on `main` as a01f68bfd3c. The suites ran on 6d611e810b8, the last commit of the copy. The commit on `main` differs from it in version lines of 12 documents only. Nothing was created on GitHub.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|---|---|
| The export reads a commit and not the working folder | A local file can then never become public by accident |
| Links to files that stay point to the source commit | A reader still reaches them |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|---|---|
| Whole suite on macOS, 6d611e810b8 | Passed, 6759 passed, 19 skipped, 0 failed |
| Whole suite on Linux, 6d611e810b8 | Passed, 6741 passed, 37 skipped, 0 failed |
| Test from nothing in a Linux container | `RESULT: PASSED`, `scratch/fresh-start.txt` |
| Two exports of one commit | Equal in `diff -r`, run again on a01f68bfd3c with 2,074 files |
| Planted secret, planted private name, broken link | Each ends the export, `public-export.vitest.ts` |
| Second and third review | Every real finding repaired with a case, `scratch/review-2.txt`, `scratch/review-3.txt`. The two last repairs had no reviewer of their own, only their cases |
| First reader | `scratch/first-reader.txt` |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Nothing is public.** The name, the repository and the first release wait for phase 019.
2. **The names list is private.** The export needs it and it stays outside the repository.
<!-- /ANCHOR:limitations -->
