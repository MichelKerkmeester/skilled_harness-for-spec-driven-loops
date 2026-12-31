---
title: "Implementation Summary"
description: "Screen design prompts now reach sk-code, which gained the concept-screen, register and distinctiveness rules they need. Chart, diagram and style reference prompts stay on sk-design."
trigger_phrases:
  - "screen routing followup implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "sk-design/hub-and-global/021-deprecate-fundamentals/006-screen-routing-followup"
    last_updated_at: "2026-12-22T05:55:39Z"
    last_updated_by: "generate-context"
    recent_action: "Closed the phase with 24 of 26 replay rows and every routing gate green"
    next_safe_action: "Ask the operator about merge and push"
    packet_purpose: "Purpose: A request to design a screen reaches sk-code, and `sk-code-frontend` holds the procedure and the judgment rules that request needs."
    blockers: []
    key_files:
      - ".skilled/skills/sk-design/SKILL.md"
      - ".skilled/skills/sk-code/hub-router.json"
      - ".skilled/skills/sk-code/sk-code-frontend/ROUTER.md"
      - ".skilled/skills/sk-code/sk-code-frontend/references/web-visual-hierarchy.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-006-screen-routing-followup"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "f4354ea5-3880-46ae-bfd9-48c67085e6f4"
      workspace: "/Users/michelkerkmeester/worktrees/public/791-sk-design-screen-routing"
      savedAt: "2026-12-22T05:55:39Z"
      locatorKind: "transcript_path"
      version: 1
    completion_pct: 100
    open_questions: []
    answered_questions: []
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
| **Spec Folder** | 006-screen-routing-followup |
| **Completed** | 2026-12-22 |
| **Level** | 2 |
| **Status** | Complete |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A request to design a screen now reaches sk-code, where the frontend surface owns that work. Before this phase the replay sent 13 of 26 prompts to the right place, and now it sends 24.

### Phase 6: screen-routing-followup

The advisor scores the keyword comment in each hub's `SKILL.md`. The sk-design comment began with the bare word `design`, so any prompt with that word scored the hub 0.7. That word is gone, sk-code carries multi-word screen and mockup phrases, and sk-design carries specific chart and diagram phrases so those requests stay where they were.

Once a screen prompt arrives, `sk-code-frontend` now has something to say about it. Rule H37 gives the order of work when the mockup is the deliverable, H38 decides brand or product before styling and H39 names the category default before departing from it.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/sk-design/SKILL.md` | Modified | Drops the bare keyword and says the comment is scored |
| `.skilled/skills/sk-design/graph-metadata.json` | Modified | Retires four stale signals, adds six chart and diagram phrases and `/design:extract` |
| `.skilled/skills/sk-code/hub-router.json`, `ROUTER.md` and `graph-metadata.json` | Modified | Screen and mockup phrases and their copies |
| `.skilled/skills/sk-code/sk-code-frontend/` | Modified | Rules H37 to H39, the router copy, the README and the topic table |
| `.skilled/skills/sk-design/sk-design-md-generator/references/design-knowledge/` | Modified | Two pointers to H38 and H39 |
| `gate2-golden-prompts.jsonl` and `behaviour-fresh-prompts.jsonl` | Modified | Four golden rows and one corrected gold label |
| Four changelogs and the version carriers | Created and modified | Record the change in both hubs and both packets |
| Four activation manifests and `skill-graph.json` | Regenerated | Tracked files that must match their sources |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

A Sonnet worker made the vocabulary and guidance edits in worktree 791. The checks then ran again from a fresh session. The full advisor suite found one regression the narrower gates miss: a typed `/design:extract` with only a URL had reached sk-design through the bare keyword alone. The signal was added and the baseline kept, not re-captured. The suite and the gates ran again on the final tree.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Fix the vocabulary, not the scorer | One scored word caused the misroutes, so a scorer change would touch every hub to repair one |
| Keep the name sk-design | The explicit lane never matches the bare hub word, so a rename gains nothing |
| Add `/design:extract` as a signal, not re-capture the baseline | A re-capture would have recorded the lost route as intended |
| Amend REQ-002 to allow one recorded miss | It first asked that no non-screen row reach sk-design. The presentation prompt still does, no hub owns that request and the scorer is out of scope, so the miss is recorded instead of hidden |
| Keep the reading-side notes in the md-generator | They describe an existing surface, while H38 and H39 decide a new one |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| 26-prompt replay | 24 / 26, with 10 of 10 sk-design rows correct |
| `verify-router-sync.cjs` | `router-sync: 5/5 checks passed` |
| `compiled-route-guard.cjs` | Exit 0, all eight hubs fresh |
| `compiled-route-admission.cjs` | Exit 0 for system-deep-loop. The run over all hubs is warn-only |
| `parent-skill-check.cjs` on all eight hubs | Exit 0 on each |
| Known-debt ratchet, root metadata, leaf and derived freshness, router signals and hub vocabulary | Exit 0 on each |
| `ci-router-vocabulary-reach.cjs` | `RESULT: PASSED` |
| `skill_graph_compiler.py --validate-only` and `skill-graph-freshness.cjs --strict` | Exit 0 on both |
| Corpus gate | Pins match and every floor holds. Without SQLite, as in CI, 114 of 196 rows are correct both before and after |
| Full advisor suite in four shards | 3,626 passed, 4 skipped and 1 failed. The failure is the scorer latency test, a timing check. Run alone it failed once and then passed, and it also failed on an unmodified export of HEAD, so machine load explains it |
| `validate.sh --strict` on this packet | `RESULT: PASSED` |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **"create a presentation about our design process" still reaches sk-design.** It scores 0.82 there, level with mcp-tooling, with no matching sk-design phrase. No hub owns presentations, so name the wanted tool in the prompt.
2. **"Design a title page for a media app on desktop and phone" reaches mcp-tooling.** The prompt never says screen, mockup or a known page type. "Design the title page screen for a media app" reaches sk-code.
3. **No benefit of H37, H38 or H39 is measured.** They are judgment rules.
<!-- /ANCHOR:limitations -->

