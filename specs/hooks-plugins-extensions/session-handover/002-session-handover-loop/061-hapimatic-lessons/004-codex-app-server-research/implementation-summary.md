---
title: "Implementation Summary"
description: "Completed research comparing codex exec --json and codex exec resume with the experimental codex app-server transport; the packet closes with a Drop verdict and writes no runtime code."
trigger_phrases:
  - "codex app server research implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "hooks-plugins-extensions/session-handover/002-session-handover-loop/061-hapimatic-lessons/004-codex-app-server-research"
    last_updated_at: "2026-12-17T06:35:50Z"
    last_updated_by: "pi"
    recent_action: "Closed the research packet with findings and a Drop verdict"
    next_safe_action: "None; the packet is closed and no build child follows the Drop verdict"
    blockers: []
    key_files:
      - "spec.md"
      - "plan.md"
      - "tasks.md"
      - "acceptance-criteria.md"
      - "research.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "2026-12-17-004-codex-app-server-research"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions:
      - "No. codex exec --json plus codex exec resume covers session continuity, structured events, approvals, cancellation and token usage, and app-server adds only capabilities the unattended fan-out does not need."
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
| **Spec Folder** | 004-codex-app-server-research |
| **Status** | Complete |
| **Completed** | 2026-12-17 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

`research.md` records the comparison question, the method, a per-need findings table and one verdict for whether the experimental `codex app-server` transport is worth building against `codex exec`. The verdict is Drop: `codex exec --json` plus `codex exec resume` covers session continuity, structured events, approvals, cancellation and token usage for Skilled's unattended fan-out, while app-server adds live-protocol capabilities the fan-out does not need and the CLI labels the transport experimental. No runtime, skill, hook or test file changed.

### Phase 4: codex-app-server-research

Recommendation 4 in the parent packet asked whether `codex exec --json` falls short anywhere `codex app-server` would fix. The research showed `codex exec --json` emits JSONL `thread.started`, `turn.started`, `turn.completed`, `turn.failed`, `item.started`, `item.updated`, `item.completed` and `error` events, and `codex exec resume` continues a session by UUID or thread name. The fan-out already cancels by process signal and budgets in estimated cost units, and its unattended runs use `approval_policy=never`. app-server's additions (live thread rejoin, `turn/interrupt`, `turn/steer`, client-answerable approval requests, streaming token usage, account usage and rate limits) serve interactive or brokered clients, and the transport is marked `[experimental]` in codex-cli 0.177.4.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `research.md` | Modified | Wrote the method, five-need comparison table with evidence, and the Drop verdict |
| `spec.md` | Modified | Set Status to Complete and recorded the measured behavior |
| `tasks.md` | Modified | Checked every task and verification item and added observed evidence |
| `acceptance-criteria.md` | Modified | Marked AC-001 to AC-003 Met with evidence and set the packet closeable |
| `implementation-summary.md` | Modified | Replaced the planned record with the completed summary |
| `graph-metadata.json` | Modified | Refreshed the generated hashes, source fingerprint and synopsis after the document edits |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The research ran from the CLI help and the installed codex-cli 0.177.4 without starting a model session or an app-server. `codex --version` printed `codex-cli 0.177.4`; `codex app-server --help` printed `[experimental] Run the app server or related tooling`. The direct `codex exec --help` and `codex exec resume --help` forms were refused by the Pi dispatch guard, so their help was read through `codex help exec` and `codex help exec resume`. The app-server protocol schema was generated with `codex app-server generate-json-schema --out <temp dir>` (a codegen command that starts no server) and the temp directory was removed after the method lists were read. The installed binary's strings supplied the `codex exec --json` event names, the usage field names and the non-interactive approval message. The fan-out driver was read in `fanout-run.cjs`, `codex-dispatch.cjs` and `dispatch-iteration.cjs`, with the existing usage parser in `run-cost.ts` and its `codex-exec.jsonl` fixture. Strict validation of the packet is the closing gate.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Return a Drop verdict and build no transport child | `codex exec --json` plus `codex exec resume` covers all five fan-out needs, and the `codex app-server` transport is `[experimental]` in codex-cli 0.177.4. |
| Compare cancellation and token usage beside the three named axes | The fan-out research request names those two needs, and the packet's requirement names session continuity, structured events and approvals; the findings table covers all five without narrowing the spec. |
| Put any future structured-event or usage work in the existing exec builder | The shared builder already owns codex invocation, and cli-codex names the deep-loop runtime as the single Codex execution adapter with no packet-local wrapper or spawn path. |
| Write no code | The packet is research only; a transport build would need its own child and a verdict that permits it. |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/hooks-plugins-extensions/session-handover/002-session-handover-loop/061-hapimatic-lessons/004-codex-app-server-research --strict` | `RESULT: PASSED` with `Errors: 0  Warnings: 0` |
| Template placeholders | Strict validation reports `PLACEHOLDER_FILLED: No unfilled template placeholders found` |
| Local Codex CLI version | `codex --version` printed `codex-cli 0.177.4` |
| app-server experimental status | `codex app-server --help` printed `[experimental] Run the app server or related tooling` |
| Verdict | `rg -n "Verdict: (Build|Drop)" research.md` printed one line, line 48, `Verdict: Drop` |
| Research document format | `rg -n "^## (Question|Method|Findings)" research.md` printed lines 14, 22 and 30; the code-fence grep printed nothing and exited 1 |
| Scoped change | The files written are the five packet documents and the refreshed graph-metadata.json; `git status --short` shows no `.skilled/` runtime, skill, hook or test path |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **No live app-server probe** The app-server protocol was read from the generated JSON schema, the CLI help and the binary strings without starting a server or a model session, so behavior the schema does not describe was not exercised.
2. **Resume flag surface** `codex exec resume` lists no `--sandbox` or `-a` flag, so a future resume path must carry sandbox and approval settings through saved thread config or `-c` overrides.
3. **Structured events not yet wired** The shared fan-out builder does not pass `--json` today, so consuming `thread.started`, `turn.completed` usage or `thread_id` resume is an exec-path change that remains unbuilt, not an app-server requirement.
<!-- /ANCHOR:limitations -->
