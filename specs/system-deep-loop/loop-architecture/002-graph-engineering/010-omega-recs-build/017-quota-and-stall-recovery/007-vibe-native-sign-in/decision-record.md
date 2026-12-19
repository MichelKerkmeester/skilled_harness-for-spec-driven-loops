---
title: "Decision Record: Vibe native file-mode sign-in"
description: "Operator decisions and their record for replacing Vibe account pools with the native file-mode sign-in."
trigger_phrases:
  - "007-vibe-native-sign-in operator decisions"
importance_tier: "normal"
contextType: "implementation"
---
# Decision Record: Vibe native file-mode sign-in

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| Q001 | Retire the Vibe account pools and use the native file-mode sign-in for every Vibe run | The operator now signs in with `VIBE_TOKEN_STORE=file vibe --setup` and wants one account with no pool configuration | Vibe pool rows from 006-vibe-account-pools | `~/.vibe/oidc_tokens.json`, `~/.vibe/auth_mechanism.json` |
| Q002 | Keep the OpenCode Go and pi quota pool logic unchanged | Only Vibe changed its sign-in model | None | `runtime/scripts/lib/quota-pool-registry.cjs` |
| Q003 | Remove the Vibe entries and the two-account guidance from the repo and docs | The retired pool model must not be offered as a route | None | `.skilled/skills/system-cli-orchestration/cli-mistral-vibe/`, deep-loop docs |
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

### Q001

Question:
```text
Should Vibe runs keep the dual account pools or seed from the native ~/.vibe sign-in?
```

Answer:
```text
remove all vibe dual pool logic from repo and adjust to this native stuff
```
<!-- /ANCHOR:operator-answers-verbatim -->
