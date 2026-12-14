---
title: "Decision Record: Phase 6: skill-proposal-hygiene"
description: "Where a confirmed skill proposal installs: a bots-owned folder in the Skilled tree that the bots loader reads and the advisor never scans, chosen over the skills tree with generated routing metadata."
trigger_phrases:
  - "skill proposal install location"
  - "bot-skills folder decision"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/006-skill-proposal-hygiene"
    last_updated_at: "2026-12-13T00:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Recorded the install location decision"
    next_safe_action: "Review and merge the phase"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-020-006"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Decision Record: Phase 6: skill-proposal-hygiene

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:adr-001 -->
### ADR-001: Confirmed skill proposals install in a bots-owned folder

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Accepted |
| **Date** | 2026-12-13 |
| **Deciders** | The phase builder, under the research's rank 9 order to decide the location before any metadata work |

---

<!-- ANCHOR:adr-001-context -->
### Context

A confirmed proposal was written to `.skilled/skills/<name>/SKILL.md`, the folder every Skilled skill lives in, and checked only by the bots loader reading it back. The advisor reads a skill folder only when it holds `graph-metadata.json` (`system-skilled-advisor/runtime/lib/scorer/projection.ts`, the filesystem projection), so the installed proposal sat among the real skills without ever routing. The research left two ways out: keep proposals out of the advisor's tree in a folder bots own, or make them real skills with generated `graph-metadata.json` and the skill validator run before install.

### Constraints

- The bots loader must still find an installed proposal by the name a `BOT.md` lists, or the install is pointless.
- A file under `.skilled/skills/*/graph-metadata.json` is an input of the routing CI: `.github/workflows/routing-registry-drift.yml` checks that the compiled skill graph matches every such file. A runtime-generated file would leave the compiled graph stale until someone recompiles and commits it.
- A proposal is drafted from one run with no model call. It holds the run's steps and a description the operator writes, not the intent signals, trigger phrases and domains the advisor scores.
<!-- /ANCHOR:adr-001-context -->

---

<!-- ANCHOR:adr-001-decision -->
### Decision

**We chose**: a bots-owned folder, `.skilled/bot-skills/<name>/SKILL.md` under the Skilled tree, which the bots loader reads and the advisor never scans.

**How it works**: a proposal targets `.skilled/bot-skills/<name>/SKILL.md`, and confirm installs there. The loader reads `.skilled/skills/<name>/SKILL.md` first and falls back to the bots-owned folder only when no Skilled skill holds the name, so a name in a `BOT.md` keeps meaning the Skilled skill it meant before. Because a Skilled skill would shadow it, confirm refuses `skill-exists` when `.skilled/skills/<name>/SKILL.md` exists. The check before install is the one confirm already ran (size, hidden characters, secrets, link safety) plus two new refusals, a description that still holds the placeholder and a draft that still names the run's absolute folder. After install the loader must read the body back from the bots-owned folder. A repeated confirm whose bytes already sit in either folder reads as `unchanged`, so a skill installed under `.skilled/skills/` before this change answers a re-sent confirm the way it did before.

**Tracked, not ignored**: `.skilled/bot-skills/` is tracked repository content, like the `bots/` definitions, and no `.gitignore` rule hides it (`git check-ignore -v .skilled/bot-skills/x/SKILL.md` exits 1 with no match). A bot skill is part of the repository's bot setup: the `BOT.md` that names it travels with the repository, so the body it names travels too, and the operator commits it by hand like any other change. The repository's skill-doc checks (the routing CI path filters and the pre-commit doc-version gate) cover only `.skilled/skills/**` and do not apply here. The proposal's own draft check validates a bot skill instead: size, hidden characters, secrets, the placeholder, the run folder and link safety at confirm, then the loader's read-back. This choice came from the coordinator's review of the phase.
<!-- /ANCHOR:adr-001-decision -->

---

<!-- ANCHOR:adr-001-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Bots-owned folder `.skilled/bot-skills/`** | The advisor's tree holds only real skills. No routing metadata to generate. The routing CI never sees a bot write. The same Skilled tree keeps the same isolation rules and the same `--skilled-tree` resolution | The loader learns a second folder. Other Skilled sessions cannot route to a proposal | 8/10 |
| Skills tree with generated `graph-metadata.json` and `validate_skill_package.py` before install (rejected) | An installed proposal routes like any skill | Each install changes a routing CI input and leaves the compiled graph stale. Generated metadata would hold invented intent signals for a body nobody wrote for routing. Every Skilled session could be routed to an unreviewed run transcript. The validator is a Python script the confirm path would have to spawn | 4/10 |

**Why this one**: the proposal's reader is a bot that names it, and the bots-owned folder serves that reader without putting generated, unreviewed text in front of every Skilled session or under the routing CI. A proposal worth routing can still be promoted into `.skilled/skills/` by hand, with real metadata.
<!-- /ANCHOR:adr-001-alternatives -->

---

<!-- ANCHOR:adr-001-consequences -->
### Consequences

**What improves**:
- `.skilled/skills/` holds only skills the advisor can route, so no installed folder silently never routes.
- A confirm no longer writes a routing CI input.

**What it costs**:
- The loader has a second place to look. Mitigation: the Skilled skill wins on a shared name, and confirm refuses a name a Skilled skill holds, so one name never means two bodies.
- A proposal installed before this change stays in `.skilled/skills/<name>/`. Mitigation: the loader still reads it there, a re-sent confirm of it prints `unchanged`, and a pending proposal that targeted the old folder is still read and installs in the new one.
- A committed bot skill passes no repository skill-doc gate. Mitigation: the draft check at confirm is its gate, and a reviewer sees it in the commit like any other file.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| A Skilled skill with the same name lands after a proposal was installed | L | The loader reads the Skilled skill, the same rule as before, and the bot's skill digest pin then refuses `skill-changed` until it is reinstalled |
| Phase 008 changes the loader for skill references | M | The fallback is one branch in `loadSkills` and one field on `LoadedSkill`, both named as merge seams |
<!-- /ANCHOR:adr-001-consequences -->

---

<!-- ANCHOR:adr-001-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | An installed proposal sits in the advisor's tree and never routes (`projection.ts`, the `graph-metadata.json` skip) |
| 2 | **Beyond Local Maxima?** | PASS | Both research options were weighed against the routing CI and the advisor's scoring inputs |
| 3 | **Sufficient?** | PASS | One folder name, one loader fallback and one name check, with no metadata generator |
| 4 | **Fits Goal?** | PASS | The phase goal is that a proposal lands where its readers find it, and its reader is a bot |
| 5 | **Open Horizons?** | PASS | Promoting a proposal into `.skilled/skills/` by hand stays open and needs no bots change |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-001-five-checks -->

---

<!-- ANCHOR:adr-001-impl -->
### Implementation

**What changes**:
- `runtime/lib/skill-proposal.ts`: the target path, the folder check and the install move to `.skilled/bot-skills/`, and confirm refuses a name a Skilled skill holds
- `runtime/lib/skills.ts`: `loadSkills` falls back to the bots-owned folder and records the folder a body came from, so the prompt's folder line names it

**How to roll back**: revert the phase merge commit. Skills installed under `.skilled/bot-skills/` would then be unknown to the loader. Move each `.skilled/bot-skills/<name>/` to `.skilled/skills/<name>/` to keep them loading.
<!-- /ANCHOR:adr-001-impl -->
<!-- /ANCHOR:adr-001 -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision. The options are included so the record preserves the full offered choice set.
<!-- /ANCHOR:operator-answers-verbatim -->
