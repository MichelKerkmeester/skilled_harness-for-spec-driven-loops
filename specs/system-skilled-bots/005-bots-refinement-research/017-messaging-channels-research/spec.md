---
title: "Feature Specification: Phase 17: messaging channels research"
description: "Ten Opus medium deep-research iterations on which messaging channels system-skilled-bots should support next, how two-way flows, identity, security and delivery should work, and what the reference projects do."
trigger_phrases:
  - "messaging channels research"
  - "bots messaging channels"
  - "bots channel support research"
importance_tier: "normal"
contextType: "research"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 17: messaging channels research

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P2 |
| **Status** | Complete |
| **Created** | 2026-12-12 |
| **Branch** | `worktrees/682-bots-deep-research` |
| **Parent Spec** | ../spec.md |
| **Phase** | 17 |
| **Handoff Criteria** | `research/research.md` holds ranked, cited channel recommendations and the packet passes strict validation |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 17** of the bots refinement research. It is one `/deep:research` run of ten iterations on native Opus subagents at medium effort, with a max-iterations stop policy.

**Scope Boundary**: read-only research over `system-skilled-bots`, its runtime, catalog, playbook and specs, the reference repositories and the web. No bots code changes.

**Dependencies**:
- The bots runtime under `.skilled/skills/system-skilled-bots/`.
- The reference repositories index `REFERENCE-REPOS.md` in the operator's primary checkout, read only.

**Deliverables**:
- `research/research.md` in this child, with ranked recommendations, architecture sketches, effort and risk.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The bots runtime delivers notices and takes answers through a small set of channels, and no study has ranked which channels to add next or how two-way flows, identity, permissions and delivery guarantees should work across them. Without that study, a channel added next may duplicate effort or open an unsafe inbound path.

### Purpose
A ranked, evidence-backed list of channel recommendations, each with an architecture sketch, effort and risk, that a later build packet can plan from.
### Research Findings
<!-- BEGIN GENERATED: deep-research/spec-findings -->
Source of truth: `research/research.md`. Ten iterations, stop reason maxIterationsReached, 5 of 5 questions answered.

- Fix the existing queue before adding reach: classify pre-connect fetch errors by `cause.code` and add a send timeout (D1, D5), then a per-part cursor so long messages resume (D2).
- Split owner and member powers, then add opt-in approval escalation across a member's chats under the existing per-item lock.
- Add a per-conversation pacer, a provider retry classifier and retention, folded into a versioned channel declaration with an open registry.
- New reach in order: ntfy, Discord, rich-message degradation and files, email; then Matrix, iMessage, web push; Teams and SMS last.
- Stay local-first: keep the named cloudflared tunnel, build a self-hosted outbound relay only for a second webhook-only channel, reject a vendor relay.
<!-- END GENERATED: deep-research/spec-findings -->
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
N/A: research only. The current channel surface is measured by the iterations and cited in research/research.md.
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Map what the bots runtime does today for channels, intake, delivery and history, with `path:line` citations.
- Compare candidate channels: Slack, Telegram, Discord, WhatsApp, Signal, iMessage, Matrix, Microsoft Teams, email, SMS, web push and mobile push.
- Study two-way flows, identity and account linking, security and permissions, rate limits, delivery guarantees, rich messages, attachments and threading.
- Compare local-first and hosted relay designs, and read what the reference projects do.
- Rank recommendations with architecture sketches, effort and risk.

### Out of Scope
- Changing bots code - this packet only researches.
- Building or running anything from a reference repository - they are read as untrusted data.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `017-messaging-channels-research/research/` | Create | The ten-iteration run and its synthesis |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | Run ten iterations through `/deep:research` on native Opus subagents | `ls research/iterations/iteration-*.md \| wc -l` prints 10 |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-002 | Rank the recommendations with evidence, effort and risk | `research/research.md` holds a ranked list where each row cites a source and names effort and risk |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `validate.sh <this folder> --strict` prints `RESULT: PASSED`.
- **SC-002**: Each claim about today's runtime in the synthesis cites a `path:line` that exists.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Native subagent dispatch from the orchestrator seat | The run cannot start | Stop and report; do not swap the executor |
| Risk | Web facts about platform limits and terms drift | Med | Cite the URL and date of each web fact and mark inferences |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- Which messaging channels should system-skilled-bots support next, and how should two-way flows, identity, security and delivery work across them?

### Research Context
Deep research is active for this topic. `research/research.md` in this folder stays the canonical record.
<!-- /ANCHOR:questions -->

---
