---
title: "Decision Record: Vibe shared keychain sign-in"
description: "Operator decisions and their record for the Vibe sign-in model, including the move from private file-token copies to the shared macOS Keychain sign-in."
trigger_phrases:
  - "007-vibe-native-sign-in operator decisions"
importance_tier: "normal"
contextType: "implementation"
---
# Decision Record: Vibe shared keychain sign-in

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| Q001 | Retire the Vibe account pools and use the native file-mode sign-in for every Vibe run | The operator signs in with one account and wants no pool configuration | Vibe pool rows from 006-vibe-account-pools | `~/.vibe/oidc_tokens.json`, `~/.vibe/auth_mechanism.json` |
| Q002 | Keep the OpenCode Go and pi quota pool logic unchanged | Only Vibe changed its sign-in model | None | `runtime/scripts/lib/quota-pool-registry.cjs` |
| Q003 | Remove the Vibe entries and the two-account guidance from the repo and docs | The retired pool model must not be offered as a route | None | `.skilled/skills/system-cli-orchestration/cli-mistral-vibe/`, deep-loop docs |
| ADR-002 | Every Vibe dispatch reads the shared macOS Keychain sign-in `ai.mistral.vibe.oidc` instead of seeding private file-token copies into its temp home | Mistral rotates refresh tokens, so concurrent private copies revoked the shared sign-in. The operator needs 20 or more concurrent Vibe runs from 10 or more parent sessions. Vibe serializes refreshes with a lock keyed to the OS user and keychain slot, not `VIBE_HOME`, and re-reads the stored token after taking it | Q001 file-token seeding and copy-back | `vibe-account-home.cjs`, the Vibe runners, `shared-keychain-sign-in` hard rule and the cli-mistral-vibe docs |
| ADR-003 | Add the `shared-keychain-sign-in` hard rule and set no token-store switch or `MISTRAL_API_KEY` on a Vibe child | A private token copy forks the shared sign-in and revokes it for every other run. Inherited switches would also leave the shared keychain path | None | `hard-rules.json`, `dispatch-rule-checks.mjs`, `executor-audit.ts` |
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
