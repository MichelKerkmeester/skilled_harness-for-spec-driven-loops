---
title: "Feature Specification: Phase 11: egress-allowlist"
description: "An executor run on the host can reach any domain, so a prompt-injected run can send repository content or a token anywhere. This phase routes executor traffic through a loopback proxy that allows only listed domains and records every refusal."
trigger_phrases:
  - "egress allowlist"
  - "phase 11 egress allowlist"
  - "executor egress allowlist"
  - "connect proxy domain allowlist"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 11: egress-allowlist

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P2 |
| **Status** | Complete |
| **Created** | 2026-12-12 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | ../spec.md |
| **Phase** | 11 of 15 |
| **Predecessor** | 010-credential-gateway |
| **Successor** | 012-team-roles |
| **Handoff Criteria** | An executor child routed through the egress proxy reaches an allowlisted loopback upstream and is refused a non-listed one, with the refusal in the run record |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 11** of the cloud hosting build, which moves system-skilled-bots onto one always-on Linux VM and gives it the push-and-PR output of the hosted coding agents. It plans recommendation rank 8 (the egress half) of the cloud hosting research (wave 3, effort M, risk Medium).

**Scope Boundary**: A domain allowlist for executor network calls through a loopback CONNECT proxy, plus a host firewall recipe as documentation. No change to how bots itself talks to chat providers.

**Dependencies**:
- 010-credential-gateway (the egress proxy runs in the same kept-alive gateway service)

**Deliverables**:
- A CONNECT proxy in the gateway service that allows only listed domains
- `HTTPS_PROXY`, `HTTP_PROXY` and `NO_PROXY` set on executor children
- An allowlist from repo config plus per-bot additions, covered by the approval digest
- Blocked attempts recorded in the run record, and an nftables recipe for the VM in the install guide
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
An executor child on the host can open a connection to any domain, so a run that reads hostile input can send repository content or a credential anywhere it is told to. The hosted products all run a domain egress allowlist; bots has no proxy setting and no egress notion at all.

### Purpose
Executor runs reach only allowlisted domains through a loopback proxy, and every blocked attempt is recorded on the run.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -c -e 'HTTPS_PROXY' -e 'egress' .skilled/skills/system-skilled-bots/runtime/lib
exit 1
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add a CONNECT proxy to the gateway service, bound to 127.0.0.1, that tunnels only to listed host names and ports and answers 403 otherwise.
- Set `HTTPS_PROXY` and `HTTP_PROXY` to the proxy and `NO_PROXY` to loopback on every executor child when `egress.enforce` is on.
- Read the allowlist from `bots/config.json` `egress.allow` plus a bot's own `egress.allow` in BOT.md, both covered by the approval digest, and always include the model API and GitHub hosts the run needs.
- Record each refusal (host, port, time) in the run record evidence, and document an nftables owner-match recipe for the VM so tools that ignore proxy variables are also held.

### Out of Scope
- Applying the nftables recipe on a real VM - an operator step after OA1.
- Filtering bots' own outbound chat traffic - the channels are not executor children.
- TLS interception - the proxy sees host names only.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| .skilled/skills/system-skilled-bots/runtime/lib/egress.ts | Create | The CONNECT proxy and allowlist matcher |
| .skilled/skills/system-skilled-bots/runtime/lib/gateway.ts | Modify | Start the proxy with the gateway service |
| .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts | Modify | Proxy variables on the child |
| .skilled/skills/system-skilled-bots/runtime/lib/repo-config.ts | Modify | The `egress` block |
| .skilled/skills/system-skilled-bots/runtime/tests/egress.vitest.ts | Create | Allowed, refused, recorded, NO_PROXY |
| .skilled/skills/system-skilled-bots/INSTALL-GUIDE.md | Modify | Egress allowlist and the nftables recipe |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | A child routed through the proxy connects to an allowlisted loopback upstream and gets its reply. |
| REQ-002 | A CONNECT to a host not on the list is answered 403 and recorded in the run record with host and port. |
| REQ-003 | With `egress.enforce` on, every local executor child carries `HTTPS_PROXY`, `HTTP_PROXY` and a loopback `NO_PROXY`; with it off, none is set. A run delegated to a vendor sandbox is not routed through the proxy, and no egress token is minted for it. |
| REQ-004 | A per-bot allowlist addition takes effect only through the approved definition: an edit by a run drifts the approval and the run is refused. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-005 | The install guide carries the nftables owner-match recipe and says proxy variables are advisory for tools that ignore them. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: A routed child reaches only listed hosts in a test.
- **SC-002**: Every refusal appears in the run record.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | 010's gateway service | No process to host the proxy | The proxy starts with the gateway job; without it, `egress.enforce` refuses the run |
| Risk | A tool ignores proxy variables | Med | The nftables recipe holds the executor user to loopback at the host level; the guide says the env form alone is advisory |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: The proxy adds under 10 ms to connection setup on loopback.

### Security
- **NFR-S01**: The proxy binds only 127.0.0.1 and matches exact host names, never suffix wildcards unless written as `*.example.com`.

### Reliability
- **NFR-R01**: A proxy restart refuses new connections until it is back; it never opens a direct path.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: An empty allowlist with enforce on: only the always-included model API and GitHub hosts pass.
- Maximum input: A thousand-entry list: matching stays a set lookup.
- Failure path: A CONNECT with no port: refused 400.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 10/25 | About 400 LOC over 6 files |
| Risk | 13/25 | Network policy for every executor child |
| Research | 5/20 | Proxy variable support per executor CLI |
| **Total** | **28/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Which executor CLIs honour `HTTPS_PROXY`? T002 checks each CLI's docs and records the list in goal.md; any that do not are named in the guide next to the nftables recipe.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Verification Checklist**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
