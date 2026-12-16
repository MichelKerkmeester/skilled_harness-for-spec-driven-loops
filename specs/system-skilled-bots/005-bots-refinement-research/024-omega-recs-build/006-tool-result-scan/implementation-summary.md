---
title: "Implementation Summary"
description: "A post-run scan of web and fetch tool results in the redacted Claude Code stream, recorded as contentScan, whose high hit or unreadable stream stops a standing grant from answering."
trigger_phrases:
  - "tool result scan implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/006-tool-result-scan"
    last_updated_at: "2026-12-16T21:50:00Z"
    last_updated_by: "deepseek-flash-builder"
    recent_action: "Built and verified the tool-result scan phase"
    next_safe_action: "Coordinator reads the diff and commits"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-006-tool-result-scan"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions:
      - "Open question 2: per-kind tool output from saved/fixture logs"
      - "Open question 3: saved stream replay counts"
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 006-tool-result-scan |
| **Completed** | 2026-12-16 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A `cli-claude-code` run whose saved, redacted stream holds a high-trip web or fetch tool result can no longer have its `[NEEDS-DECISION]` question answered silently by a standing grant: the run parks for the operator with reason `tool-result-injection-high`. Every dispatched run now records `contentScan`, saying whether its tool results were scanned or why they were unavailable, without storing any tool-result text.

### Phase 6: tool-result-scan

- **Scan module.** `tool-result-scan.ts` reads `claude-stream-json` streams only, pairs each `tool_result` with an earlier `tool_use` by id, and runs the existing `scanInboundText` rules over `WebFetch`, `WebSearch` and `mcp__` tools whose name contains `fetch` only. Result content may be a string or an array of text blocks; image and other blocks are ignored. Interior malformed lines are skipped, an empty input returns `results: 0`, and a stream whose final non-empty line does not parse or that carries no `result` event records `unavailable` with reason `stream-unreadable`. A thrown scan records `scan-error`. Other formats return `unavailable` with `no-tool-results-in-stream`.
- **Runner hook.** After `scanRunOutput` redacts stdout, `runner.ts` calls the scan on the redacted stdout, writes `contentScan` on the seed for every dispatched run (stopped and failed runs included), and carries a parked run's high `contentScan` warning or unavailable taint into its resume and the resume's own record (high warnings merged and de-duplicated) so every later resume keeps skipping the standing grant. The grant guard treats a high hit or an unreadable/failed scan as flagged, keeping the request-text reason first when both flags are high.
- **Record field.** `run-record.ts` adds `ContentScan`, the optional `contentScan` field and validation refusing malformed values with `record-field-invalid` detail `contentScan`; records without the field read unchanged.
- **Claude stub and fixtures.** `claude-stub.cjs` gained `STUB:tool-result=<tool>|<text>`, which prints one `tool_use` and its `tool_result` before the answer. Saved-shape fixtures cover a web high hit, non-web high hit, medium hit, malformed lines and a 5 MB large stream.
- **Docs.** `lib/README.md`, `ARCHITECTURE.md` and `USER-GUIDE.md` state the scan's reach, the unavailable kinds and that it acts after the run, only stops a standing grant and undoes nothing.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-skilled-bots/runtime/lib/tool-result-scan.ts` | Created | Stream pairing, web/fetch filter, content shapes, unavailable and fail-closed results, skip-reason helper |
| `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts` | Modified | Calls the scan after redaction, writes `contentScan`, persists the carried resume taint on each resumed record, feeds the grant-skip guard |
| `.skilled/skills/system-skilled-bots/runtime/lib/injection-scan.ts` | Modified | Made `fake-role-tag` whitespace classes line-local so repeated newline-space input scans in linear time |
| `.skilled/skills/system-skilled-bots/runtime/lib/run-record.ts` | Modified | `ContentScan` type, optional record field and validation |
| `.skilled/skills/system-skilled-bots/runtime/tests/tool-result-scan.vitest.ts` | Created | Unit cases for format, tool filter, pairing, content shapes, malformed lines, truncated tail and no result event, unavailable kinds, scan-error, 5 MB timing |
| `.skilled/skills/system-skilled-bots/runtime/tests/runner.vitest.ts` | Modified | Eleven `tool result scan` integration cases, including two-hop resume carry |
| `.skilled/skills/system-skilled-bots/runtime/tests/injection-scan.vitest.ts` | Modified | Fake-role-tag role-form and 200 KB newline-space timing cases |
| `.skilled/skills/system-skilled-bots/runtime/tests/run-record.vitest.ts` | Modified | `contentScan` round-trip, absent-field compatibility and malformed refusal |
| `.skilled/skills/system-skilled-bots/runtime/tests/fixtures/stub-executor/claude-stub.cjs` | Modified | `STUB:tool-result=<tool>|<text>` directive |
| `.skilled/skills/system-skilled-bots/runtime/tests/fixtures/tool-results/` | Created | Five saved-shape `claude-stream-json` fixtures (`web-hit`, `non-web-hit`, `medium-hit`, `malformed-lines`, `large-stream`) |
| `.skilled/skills/system-skilled-bots/runtime/lib/README.md` | Modified | Module row for `tool-result-scan.ts` |
| `.skilled/skills/system-skilled-bots/ARCHITECTURE.md` | Modified | Module row, runner call edge, tagged module row, scan reach bullet |
| `.skilled/skills/system-skilled-bots/USER-GUIDE.md` | Modified | Paragraph on what the scan reads, what a hit does and unavailable kinds |
| Phase `tasks.md`, `acceptance-criteria.md`, `goal.md`, `implementation-summary.md` | Modified | Evidence, answers and completion state |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

1. Baseline before edits: `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run --no-coverage tests/runner.vitest.ts tests/run-record.vitest.ts)` printed 2 files passed, 119 passed, 0 failed.
2. Failing tests and fixtures were written first and run: 3 files failed, 11 tests failed (10 runner cases and the malformed record case), `tool-result-scan.vitest.ts` failed to import its missing module, and 120 passed with no old failure.
3. The stub directive, scan module, record field, runner hook and docs were built; each targeted suite passed.
4. Targeted gates and typecheck ran on the final state; `command-assets.vitest.ts` and `cli-golden-output.vitest.ts` stayed green without regenerating the golden output.
5. Review findings F-001, F-002 and F-003 were fixed test-first, with the new cases observed failing before the implementation passed the six-file verification run (165 passed, 0 failed).
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Type-only import from `run-record.ts` | Keeps `tool-result-scan.ts` with one value edge to `injection-scan.ts`, preserving the request-pipeline import group and closing no cycle |
| Fail-closed skip uses reason `tool-result-scan-unavailable` | Separates an unreadable/failed scan from a high rule hit (`tool-result-injection-high`) while still stopping the standing grant |
| Scan runs even on stopped/failed dispatched runs | Requirement says every dispatched run records `contentScan`; question parsing is separate and still skipped |
| Web/fetch-only default stands | Saved-log replay: all tools had 31 high-hit results of 2,167, web/fetch only 0 of 18; ordinary source reads falsely trip high rules |
| `cli-opencode` saved log answer recorded as positive, no scan added | Frozen D3 scans only `claude-stream-json`; a positive log answer becomes a follow-up child |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `(cd $R && npx vitest run --no-coverage tests/tool-result-scan.vitest.ts tests/runner.vitest.ts tests/run-record.vitest.ts tests/injection-scan.vitest.ts tests/command-assets.vitest.ts tests/cli-golden-output.vitest.ts)` | 6 files passed, 165 passed, 0 failed |
| `(cd $R && npx vitest run --no-coverage tests/runner.vitest.ts -t 'tool result')` | 11 passed, 98 skipped, 0 failed |
| `(cd $R && npx vitest run --no-coverage tests/tool-result-scan.vitest.ts)` | 13 passed, 0 failed |
| `(cd $R && npx vitest run --no-coverage tests/injection-scan.vitest.ts)` | 8 passed, 0 failed |
| `(cd $R && npx vitest run --no-coverage tests/run-record.vitest.ts tests/command-assets.vitest.ts tests/cli-golden-output.vitest.ts)` | 3 files passed, 35 passed, 0 failed; golden output unchanged |
| `npm --prefix $R run typecheck` | exit 0 |
| 5 MB timing case | passed in the 13-passed tool-result-scan run; 200 KB newline-space case passed under 200 ms in the 8-passed injection-scan run |
| Open questions | `goal.md` section 4 holds 7 per-kind rows and replay counts (44 streams, 31 high-hit results of 2,167 all, 0 of 18 web/fetch) |
| `validate.sh --strict` | RESULT: PASSED (0 errors, 0 warnings) |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Only `claude-stream-json` is scanned.** `cli-opencode`'s saved stdout log carries `tool_use` output, so it is a follow-up child; `cli-codex`, `cli-pi`, `cli-mistral-vibe` and native record `contentScan: unavailable` with `no-tool-results-in-stream` for now.
2. **Post-run only.** The scan cannot stop or rewrite a tool call mid-run; it only stops a standing grant from answering the run's question and undoes nothing the child already did.
3. **Web and fetch results only.** A high-trip result from `Read`, `Bash` or another non-web tool is intentionally not scanned; the saved-log replay shows why the default is narrow.
<!-- /ANCHOR:limitations -->
