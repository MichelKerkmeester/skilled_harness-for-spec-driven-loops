---
title: "Decision Record: Messaging channels build"
description: "The operator's binding answers and the planning decisions for the messaging channels build, recorded on 2026-12-12 and carried by the phase children."
trigger_phrases:
  - "messaging channels build decisions"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build"
    last_updated_at: "2026-12-12T20:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Recorded the operator's binding answers and the planning decisions"
    next_safe_action: "Run the loop"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-021-parent"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Decision Record: Messaging channels build

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

D001 to D006 are the operator's binding answers, which reached this packet through the coordinator's planning brief on 2026-12-12. Only the answers that touch this build are listed.

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| D001 | The hosting target is one always-on Linux VM. | The operator's answer for every bots build. For channels it removes the sleeping host the research planned around: webhooks land on the VM's HTTPS ingress, no relay is needed (P001), and iMessage can run only on a separate Mac. | The research's laptop host and its relay trigger | specs/system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/016-teams-channel/spec.md, specs/system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/017-sms-channel/spec.md, specs/system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/014-imessage-host-mac/spec.md |
| D002 | No bypass or skip-permission mode for any executor. | The operator's answer. Every builder and reviewer in the loop runs with normal permissions. | None | specs/system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/goal.md |
| D003 | GPT models run only on the GPT provider, never DevPass. | The operator's answer. The loop names Opus executors only, so this binds any substitution. | None | specs/system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/goal.md |
| D004 | Old CLI verbs keep their own output plus a one-line notice. | The operator's answer. Every CLI change here adds verbs or one notice line and keeps existing output: the quick-tunnel warning and the dead-letter verbs. | None | specs/system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/002-channel-names-and-hygiene/spec.md, specs/system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/012-reconcile-dead-letter/spec.md |
| D005 | The bots terminal screen is dark only. | The operator's answer. No phase here changes the screen; any later screen work for channels draws dark only. | None | specs/system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/spec.md |
| D006 | Never photograph a real screen. | The operator's answer. No phase here takes pictures; channel docs use text and fixtures only. | None | specs/system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/spec.md |
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:planning-decisions -->
## Planning Decisions

P001 to P007 are the planner's choices where the research left room. Each can be changed by the operator; changing one is an amendment of the phase that carries it.

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| P001 | No self-hosted relay. Teams and SMS webhooks listen on loopback behind the VM's existing named tunnel or TLS proxy, as WhatsApp already does. | The research built a relay only for a second webhook-only channel or for buffering past a day of host sleep. An always-on VM (D001) never sleeps and already has ingress, and the cloud hosting research gives ingress only to webhook channels through the same tunnel or proxy. | Research section 10a, option B | specs/system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/016-teams-channel/spec.md, specs/system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/017-sms-channel/spec.md |
| P002 | Executor effort follows the research's ratings: opus-high for M-L or L effort or a Medium or High risk. Where the research rates no risk, the planner judged it: email, Matrix, iMessage, Teams and SMS opus-high (spoofable or weak senders, a crypto store, L effort); web push and the reconcile view opus-medium (operational risk only). | The brief asks for opus-high on M-L, L, medium or high risk; ranks 11 to 19 carry an effort but no risk rating. | None | specs/system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/loop.md |
| P003 | The quick-tunnel guard warns and still installs; it never refuses. | Rank 14 allows refuse or warn. A warning keeps old setups working, in the spirit of D004. | None | specs/system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/002-channel-names-and-hygiene/spec.md |
| P004 | Rank 5 step one, rank 13 and rank 14 join rank 7 and rank 8 in one phase, and rank 1 and rank 6 share one phase. | All are size S with no dependency; the research's wave 1 lists them together as quick wins. Splitting further would add merge points with no review benefit. | None | specs/system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/001-offline-send-classification/spec.md, specs/system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/002-channel-names-and-hygiene/spec.md |
| P005 | A new npm dependency is an operator approval, never a loop step. Email and Matrix encryption sit behind interfaces with fakes until approved; Discord, Matrix and web push use Node built-ins and `node:crypto`. | An install needs the operator's yes. | None | specs/system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/010-email-channel/spec.md, specs/system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/013-matrix-adapter/spec.md, specs/system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/015-web-push-pwa/spec.md |
| P006 | One prompt may be held by several chats, but only by opt-in escalation, never broadcast. The single-holder index stays the default, and its existing fallback (the second chat's buttons work once the first chat's entry is gone) is documented. | The research asks a build packet to record the change to the single-holder choice as a new decision. The roster check and the per-item lock stay the security gate. | The single-holder approval index as the only shape | specs/system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/006-prompt-escalation/spec.md |
| P007 | A drain that dies part way through a long message ends the part it was posting, and the entry, `unknown`. It never resumes that message, while the parts recorded as landed stay on record. | The landed callback writes the next part as `sending` before it is posted, and a dead drain cannot say whether that post went out. Resuming there could post it twice, which breaks the queue's at-most-once rule. Only an offline code, a rate limit or a definite refusal leave a long message resumable. | The phase spec's first reliability line, which said the next drain resumes | specs/system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/004-per-part-cursor/spec.md |
<!-- /ANCHOR:planning-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Decision Wording As Received

The operator gave these answers in conversation with the coordinating session, which passed them to this packet in its planning brief. The wording below is the brief's, not a verbatim operator transcript, so it carries no source marker.

```text
hosting target is one always-on Linux VM; "Claude duet" means the hosted model is Claude Code cloud sessions plus scheduled tasks; GPT models only on the GPT provider, never DevPass; no bypass or skip-permission modes for any executor; never photograph a real screen; the bots terminal screen is dark only (no light theme); old CLI verbs keep their own output plus a one-line notice.
```

The "Claude duet" answer does not touch this build, so it has no row above.
<!-- /ANCHOR:operator-answers-verbatim -->
