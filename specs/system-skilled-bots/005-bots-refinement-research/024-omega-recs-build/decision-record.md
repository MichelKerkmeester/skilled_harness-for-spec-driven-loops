---
title: "Decision Record: Omega recommendations build for system-skilled-bots"
description: "The planning decisions that shaped the twelve phases of the Omega recommendations build, recorded on 2026-12-13."
trigger_phrases:
  - "omega recs build decisions"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/024-omega-recs-build"
    last_updated_at: "2026-12-13T09:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Recorded the planning decisions and the operator's build instruction"
    next_safe_action: "Run the loop from build-001 to build-005"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-024-parent"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Decision Record: Omega recommendations build for system-skilled-bots

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

D002 and D005 carry the operator's instructions. D001, D003 and D004 are planning decisions, and D006 to D012 are recommended options taken under D005 made while turning the research into phases. Each names why, so the coordinator can overturn one with a reason.

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| D001 | One phase per small group of ranks. A phase that builds beside a Draft child of 020 or 022 waits for that child's merge, through a gate item in `loop.md`. | Most ranks amend a seam a Draft child owns and is building now. Waiting for its merge means nothing is built twice and no merge fights over one function. | The research's phase 0, which amends the Draft specs instead | specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/loop.md |
| D002 | Builders are a DeepSeek Flash swarm at max thinking, dispatched by the coordinator through cli-mistral-vibe (`deepseek-flash`), one task per dispatch, each in its child's numbered worktree off the integration branch. Workers never commit: the coordinator reads each diff, runs the gates and commits. Reviewers were first opus-high; on 2026-12-13 the operator set the executor rule "we need to use only deepseek flash max from here on out through cli opencode with opencode go or cli vibe or use swe-2.1 through cli devin at high, extra high or max. for ui work however you can keep using opus medium", so reviewers are DeepSeek Flash max or SWE-2.1 priority, and Opus medium for UI children. The same day the operator approved the loop edit that names those executors and makes each merge verify run only the suites its child touched (answer "Approve both (Recommended)"), because the runner caps a verify at 120 s and the full suite could not finish under load; the full suite still runs as the coordinator's merge gate. On 2026-12-16 the operator narrowed the rule again: "we only use deepseek flash 1214 high or max workers from here, dont use native claude agents at all unless absolutely neccesary", and chose the route "OpenCode Go v4.1-flash (Recommended)", so builders and reviewers, UI children included, are DeepSeek V4.1 Flash at high or max through cli-opencode with OpenCode Go, and the operator approved amending the executor columns of the 020, 021, 022 and 024 loops to say so (answer "Amend and rebind (Recommended)"). | The operator first asked for opus medium, then the same day asked to implement with a DeepSeek Flash max swarm through cli vibe or cli opencode go. Vibe was chosen because its binary matches the skill's version pin, while OpenCode 2.5.1 drifts from the 2.3.2 pin, which the skill says needs approval first. This supersedes the per-child requests for an opus-high builder (005, 006, 007, 012). | Opus builders (the first instruction, superseded) | specs/system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/loop.md |
| D003 | Ranks 1 and 2 go into `022-cloud-hosting-build/010-credential-gateway`, not into a 024 child. A cost-capped run is never retried, the spend ledger is keyed by request id, and an unpriced model is refused under a cap. | 022/010 was not built yet and owns `cost-capped`. A separate child would build the same ledger twice. | The research's ranks 1 and 2 as separate work | specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/010-credential-gateway/spec.md |
| D004 | Omega's 60 s late-fire default stays out. 020/011 keeps its `run` default. | 60 s is stricter than the bots 120 s grace (`runtime/lib/slot-accounting.ts:43-45`), so it would skip normal launchd jitter and every fire after a laptop wake. | v1's part of rank 5 | specs/system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/011-schedule-and-queue-guards/spec.md |
| Q001 | Amend the executor columns of the 020, 021, 022 and 024 loops and D002 to DeepSeek V4.1 Flash at high or max through cli-opencode with OpenCode Go, and rebind each loop. | Not stated. | D002's earlier executor mix (cli-mistral-vibe, SWE-2.1 via cli-devin, Opus medium for UI) | D002, loop.md executor columns in 020, 021, 022 and 024 |
| Q002 | Add baseline skips for merge-002 to merge-005 in the 024 loop and rebind, because those merges landed before a baseline was recorded. | Not stated. | none | loop.md baseline lines |
| Q003 | LOOP_VERIFY_TIMEOUT_MS may raise the loop verify timeout up to a fixed 30-minute ceiling, so whole-suite merge and test-all verifies can record. | Not stated. | None | loop.md merge-003..005 and test-all, loop.cjs verifyTimeoutMs |
| Q004 | Add a baseline skip for merge-005 in the 022 loop and rebind, because the host deploy merge was committed before its baseline was captured, so the baseline ran on the merged tree. | Not stated. | Leaving merge-005 at baseline; reverting and redoing the merge | 022 loop.md baseline line |
| Q005 | Add baseline skips for 020 merge-012, merge-013 and merge-014, 021 merge-013 and 024 merge-008, rebind those loops, and record each with its full-suite verify, because each branch was merged into the integration branch before a baseline was recorded. | Not stated. | Leaving them unrecorded; reverting and redoing each merge | loop.md baseline lines in 020, 021 and 024 |
| Q006 | Widen 022/009 now: wire the argument binding into the run path (an `[ARGS]` line on a parked question, bind at park, spend the nonce at resume) inside the phase, adding dispatch.ts, runner.ts and USER-GUIDE.md to its files. | Not stated. | A new follow-up phase; holding 009 unmerged | 022/009 spec.md scope, REQ-006, REQ-007 |
| Q007 | Keep the safer grant behavior in 022/009: a standing grant no longer auto-answers a question that also names merge or deploy, and REQ-004 and AC-004 are amended to say so, with tests. | Not stated. | Restoring exact grant matching | 022/009 spec.md REQ-004, acceptance-criteria.md AC-004 |
| Q008 | 022/011 excludes delegated vendor runs from the egress proxy: REQ-003 and AC-003 are amended to say so, and the runner mints no egress token for a delegated run. | Not stated. | Routing the delegate child through the proxy | 022/011 spec.md REQ-003, acceptance-criteria.md AC-003 |
| Q009 | 022/011 keeps the proxy token in the `/usr/bin/env` argv and documents the same-account trust assumption in the INSTALL-GUIDE. | Not stated. | Moving the token into the spawn env through the deep-loop dispatch-env contract | 022/011 INSTALL-GUIDE.md egress section |
| Q010 | 022/011's nftables recipe runs the gateway and runner in one OS account, with the owner-match rule aimed at the executor child only; the guide is rewritten to say so. | Not stated. | A cross-account token and refusal design | 022/011 INSTALL-GUIDE.md egress section |
| Q011 | Each remaining bots child (022/012-015, 021/018 onward, 024/006, 007 and 009-012, 019/008) is built in its own sk-git numbered worktree off the integration branch and merged into it, as 022/009 and 022/011 were. | Not stated. | Asking before each child's workspace; building children directly on the integration branch | The worktree-versus-branch choice for the rest of the wave |
| Q012 | 022/009 accepts the fail-closed crash window: a bots runner that dies between spending a one-time approval and starting its child loses that approval, and the operator approves again; spec.md Out of Scope is amended to say so. | Not stated. | Recording the claiming request id with the spend so the same request can finish its claim after a crash | 022/009 spec.md Out of Scope, review-4 R3-001 |
| Q013 | Resolve the 024/006 merge's lone USER-GUIDE.md frontmatter version conflict by raising the merged guide to 1.2.125.0. | Not stated. | Keeping 1.2.124.0; aborting the merge | Merge commit cd900322f37 |
| Q014 | Conflicts while merging reviewed children into the integration branch are resolved by the coordinator, keeping both sides where each adds a separate thing, and halt for the operator only where both sides change the same logic; the bots, Rust and deep-loop suites must pass after each batch. | Not stated. | Halting on each conflict; aborting and leaving the merges to the operator | Merge batch 1: baeb405286f, 8ded862c0e5, 5045d9116d4, e783375b738 |
| D005 | Until 06:00 on 2026-12-17 the coordinator takes the recommended option at every decision instead of asking, and records each here. Merging the integration branch into main and pushing to origin still wait for the operator. | The operator's directive before sleeping on 2026-12-16: "dont stop and wait for me to answer questions untill i wake up at 06:00 do as recced untill than get whole scope of work complete epic and remainingphases to perfect implementation, verified, tested and alligned". | Asking at each decision overnight | This record, D006 to D011 |
| D006 | 022/015 builds now: merge-014 is dropped from build-015's `after` in the 022 loop.md and the loop is rebound. | The spec orders 015 after 014 for research reasons only, and the two phases share no file. Taken as recommended under D005. | Building 015 after 014 merges | specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/loop.md |
| D007 | 022/014's worktree is created from the review-clean 022/013 branch, not from the integration branch. | 014 modifies the state-service file 013 creates, and stacking removes 013's merge and suite from 014's critical path. Taken as recommended under D005. | Waiting for 013's merge | The 014 worktree base |
| D008 | Child worktrees commit with `SPECKIT_SKIP_DOC_VERSION_BUMP=1`, and skill-doc versions are raised once at the final gate on the integration branch. | Each child raising the same USER-GUIDE version line made every merge conflict on it. Taken as recommended under D005. | Raising versions in every child commit | Child commits; the final-gate version raise |
| D009 | Standing approval for two mechanical merge conflicts: a lone frontmatter version line takes the integration branch's side, and the CLI help golden is regenerated. Every other conflict halts. | Branches built before D008 already carry raised versions. Taken as recommended under D005. | Asking per conflict | Merge batches into the integration branch |
| D010 | Workers keep running on opencode 2.5.1 and vibe 3.2.4, the deep-loop runtime's pin; amending the cli skill docs' version text is a follow-up. | Every build this session ran on those binaries, and the runtime pins vibe 3.2.4. Taken as recommended under D005. | Halting dispatch until the binaries match the skill-doc pins | Dispatch routes |
| D011 | 024/011 adds an exported `verifiedByErrors(paths)` wrapper to the deep-loop documentation drift checker, a behavior-preserving split of its verified-by rule, and its spec's Out of Scope is amended to say so. | The rule was not callable over a file list, which blocked the phase; the split keeps one rule for both skills instead of a copy in the bots test. Taken as recommended under D005. | Stopping the phase as blocked; copying the rule into the bots test | 024/011 spec.md Out of Scope, check-documentation-drift.cjs |
| D012 | Two whole-suite flakes are fixed at the test: the vault's same-name race asserts that one whole value wins instead of deriving the winner from finish stamps, and the spend-window timing case takes the fastest of five calls instead of three, keeping its 200 ms bound. | Both failed 022 merge-012's whole-suite verify at load 20 and pass alone. The race oracle cannot know the last committer from stamps taken after each write returns. Taken as recommended under D005. | Raising the timing bound; skipping either test | runtime/tests/secrets.vitest.ts, runtime/tests/spend-window.vitest.ts |
| D013 | 022/014's worktree 768 is created from the integration branch, not from the 022/013 branch, which reverses D007 for this phase. | 013 merged into the integration branch in batch 1 before 014 started, so the integration branch already holds everything 014 builds on. | Stacking 014 on the 013 branch as D007 planned | The 768 worktree base |
| D014 | 024/007's withdrawn rule keeps the fatigue notice open while its bot is disabled: `withdrawnCause` returns `bot-disabled` for every question except the one the fatigue check writes, and REQ-001 is read with that exception. | The fatigue notice is raised exactly when the runtime disables the bot, and `bots enable` and the operator answer it while the switch is still set, so the plain rule would withdraw the one question that asks to lift the switch. Found by the batch 1 whole-suite run on the integration branch. | Withdrawing the fatigue notice with the rest, which leaves a fatigued bot with no question to answer | runtime/lib/needs-you.ts withdrawnCause |
| Q015 | 022/013's lease timing case reads NFR-P01 at the 99th percentile: the 99th percentile of 1,000 loopback acquire and renew calls stays under 50 ms, instead of the maximum. | The maximum failed only under whole-suite parallel load (53 ms in the 769 run, 195 ms on the integration branch) and passed alone, so one pause failed the suite while a slow service still fails the percentile. | Keeping the maximum and running the case serially; leaving the flake | runtime/tests/shared-lease.vitest.ts, 022/013 spec.md NFR-P01 |
| Q016 | A queued continuation is superseded when the bot's last run id differs from the run it names and starts in the same second or later, instead of only when the last id sorts higher. | Run ids carry a second stamp and a random suffix, so two runs in one second sorted by chance and the until-continue case failed 2 of 12 runs alone. The cost is at most one skipped continuation. | Millisecond run ids; deferring to a child phase | runtime/lib/runner.ts continuation check |
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Decision Wording As Received

### D002

The operator's own wording, 2026-12-13.

```text
plan omega recs create phases and implement using ultracode max opus medium parallel
```

The operator's follow-up the same day, which replaced the builder choice:

```text
Implement whenndone using deepseek flash max swarm cli vibe or cli opencode go
```

### Q001
<!-- source: claude:649c5e9f-93ba-4068-ab77-d6f8ccdf1db4:toolu_01UoVW8vAnGaDVnDov98xJm9:1 -->

Question:
```text
Your standing rule is "we only use deepseek flash 1214 high or max workers from here, dont use native claude agents at all unless absolutely neccesary." The executor columns in the 020, 021, 022 and 024 loop.md files and 024's decision D002 still name the earlier mix: cli-mistral-vibe, SWE-2.1 via cli-devin, and Opus medium for UI. Should I amend them to DeepSeek V4.1 Flash, high or max, via cli-opencode with OpenCode Go, quote your rule, and rebind each loop?
```

Options:
```text
Amend and rebind (Recommended)
Amend 024 only
Leave as is
```

Answer:
```text
Amend and rebind (Recommended)
```

### Q002
<!-- source: claude:649c5e9f-93ba-4068-ab77-d6f8ccdf1db4:toolu_01UoVW8vAnGaDVnDov98xJm9:0 -->

Question:
```text
In the 024 loop, merge-002 to merge-005 are merged and their verifies pass when I run them, but the loop refuses to record them as verified. Their baselines were taken after the merges, so they already pass. Should I add four lines to 024's loop.md, each reading `baseline: skip merge-00N because it was merged into the integration branch before a baseline was recorded`, rebind, and then record them with `record --run`?
```

Options:
```text
Add the skips (Recommended)
Leave them unrecorded
```

Answer:
```text
Add the skips (Recommended)
```

### Q003
<!-- source: claude:c626e54f-0281-4c53-81b1-8b32c75a61b5:toolu_01FhLGcxxSgRvbbxgRPFz9cL:0 -->

Question:
```text
The 024 loop is blocked: merge-003/004/005 verify runs the branch's vitest files (~200 s) but loop.cjs hard-caps any verify at 120 s, and a verify repair may not change the command. test-all (full bots suite + cargo) will hit the same cap. How should I unblock it?
```

Options:
```text
Engine: env may raise cap (Recommended)
loop.md: narrow merge verifies
Leave blocked for now
```

Answer:
```text
Engine: env may raise cap (Recommended)
```

### Q004
<!-- source: claude:1b24f7c7-9f0a-440a-a66c-a341a8ccd2d2:toolu_01H8rYyrQCitpbjb11N2VqwT:0 -->

Question:
```text
The 022 loop won't record merge-005 as verified. I committed the 749 merge on 679 (acbe54dc5d4) before recording it, so the loop's first baseline ran on the already-merged tree and passed, and loop.cjs refuses 'verified' when the baseline passed. The merge itself is real: the full suite passed apart from a load-only flake, and typecheck is clean. merge-005 blocks build-009 and test-all. How should I clear it?
```

Options:
```text
Baseline skip (Recommended)
Leave it at baseline
Revert and redo
```

Answer:
```text
Baseline skip (Recommended)
```

### Q005
<!-- source: claude:82df7f2e-fbc4-4bf9-ad3b-a32887f9d0e0:toolu_01CyNsbEHrARokN4BLBP7KYo:0 -->

Question:
```text
Five loop merge items are already merged into 679 but have no failing baseline, so loop.cjs refuses to record them as verified: 020 merge-012, merge-013 and merge-014, 021 merge-013, and 024 merge-008. They block 020 test-all, 021's later items and 024 merge-008's dependents. Should I add a 'baseline: skip <id> because it was merged into the integration branch before a baseline was recorded' line for each to its loop.md, rebind, then record each with the full-suite verify (the same fix you approved for merge-005)?
```

Options:
```text
Add all five (Recommended)
Leave them unrecorded
Revert and redo
```

Answer:
```text
Add all five (Recommended)
```

### Q006
<!-- source: claude:82df7f2e-fbc4-4bf9-ad3b-a32887f9d0e0:toolu_01P5YYLZDKAznhurDb3FMpYX:0 -->

Question:
```text
The 022/009 review's P0: the argument-bound, one-use approval check exists but nothing calls it, because bots never executes the send, merge or deploy itself. The executor CLI does it after the run resumes. Making it binding needs a new protocol in which the resumed child presents the arguments and the nonce before it acts. That's outside 009's frozen file list (runner.ts, resume path, executor prompt). How should I handle it?
```

Options:
```text
New follow-up phase (Recommended)
Widen 009 now
Hold 009 unmerged
```

Answer:
```text
Widen 009 now
```

### Q007
<!-- source: claude:82df7f2e-fbc4-4bf9-ad3b-a32887f9d0e0:toolu_01P5YYLZDKAznhurDb3FMpYX:1 -->

Question:
```text
Review finding F-005 on 022/009: adding merge and deploy as kinds means a question like 'Pay the invoice for the server deployment?' now names two kinds, so an existing pay grant no longer auto-answers it. That breaks REQ-004's 'other kinds behave exactly as before'. The new behavior is safer, because a send grant can no longer approve a deploy. Which way?
```

Options:
```text
Keep it, amend REQ-004 (Recommended)
Restore exact behavior
```

Answer:
```text
Keep it, amend REQ-004 (Recommended)
```

### Q008
<!-- source: claude:53f72577-8c04-46c1-94fe-9be09b0a6f6e:toolu_01GCzrg8CXUkHddzggVxvvnc:0 -->

Question:
```text
022/011 egress review F-008: with egress.enforce on, delegated vendor runs (delegate: claude-cloud / codex-cloud) never get the proxy, while the runner still mints a token. REQ-003 says every executor child carries the proxy. Which way?
```

Options:
```text
Amend spec, skip mint (Recommended)
Proxy the delegate child
```

Answer:
```text
Amend spec, skip mint (Recommended)
```

### Q009
<!-- source: claude:53f72577-8c04-46c1-94fe-9be09b0a6f6e:toolu_01GCzrg8CXUkHddzggVxvvnc:1 -->

Question:
```text
022/011 review F-005: the per-run proxy token goes into /usr/bin/env argv, so other local users can see it in ps for the short exec window. Moving it into the spawn env means extending the shared deep-loop dispatch-env contract. Which way?
```

Options:
```text
Keep argv, document (Recommended)
Move to spawn env
```

Answer:
```text
Keep argv, document (Recommended)
```

### Q010
<!-- source: claude:53f72577-8c04-46c1-94fe-9be09b0a6f6e:toolu_01GCzrg8CXUkHddzggVxvvnc:2 -->

Question:
```text
022/011 review F-011: the INSTALL-GUIDE nftables recipe puts the gateway and executor on separate OS accounts, but token and refusal files are 0600/0700 runner-owned, so a split-account gateway gets 407 on every CONNECT. Which way?
```

Options:
```text
Same account, fix guide (Recommended)
Cross-account design
```

Answer:
```text
Same account, fix guide (Recommended)
```

### Q011
<!-- source: claude:68db28e7-5c1e-42ec-97e7-9d620d8fc508:toolu_014UZzaGGAN8kuH78R77he5p:1 -->

Question:
```text
The bots build wave has more children to build after 022/009 merges: 022/012-015 (serial), 021/018 onward, 024 build-009..012 plus 006/007, and 019/008. The handoff goal says each child gets its own worktree, but AGENTS.md says the worktree-or-branch choice must be answered per change, never by a handoff note. How should I place these remaining children?
```

Options:
```text
Worktree per child (Recommended)
Ask per child
Work on 679 directly
```

Answer:
```text
Worktree per child (Recommended)
```

### Q012
<!-- source: claude:68db28e7-5c1e-42ec-97e7-9d620d8fc508:toolu_01PxGWp14MgkYzvUwBiYmdV4:0 -->

Question:
```text
022/009 approval narrowing, review-4: if the bots runner process dies between spending a one-time approval and starting its child, the approval stays spent, so the operator must approve again and no action runs twice. The reviewer flags this as still open against spec.md's "one approval releases exactly one resumed run". Which way?
```

Options:
```text
Accept fail-closed (Recommended)
Claim by request id
```

Answer:
```text
Accept fail-closed (Recommended)
```

### Q013
<!-- source: claude:8449096b-a64d-4a3a-ae73-c011dc6901ff:toolu_01SWcAjvB2gn5QQywbtPk9MC:0 -->

Question:
```text
Merging 024/006 (tool-result scan, worktree 759) into the 679 integration branch hit one conflict: only the USER-GUIDE.md frontmatter version line. 679 has 1.2.124.0 (raised when 022/012 merged), the branch has 1.2.123.0. The guide body merged cleanly. How should I resolve it?
```

Options:
```text
Bump to 1.2.125.0 (Recommended)
Keep 1.2.124.0
Abort the merge
```

Answer:
```text
Bump to 1.2.125.0 (Recommended)
```

### Q014
<!-- source: claude:e0320e6c-f1fe-4bfb-a985-bcd8dc3720cd:toolu_01KF8e2cy2XPRZWMnYutgATo:0 -->

Question:
```text
Merge batch 1 into the bots integration branch (679) stopped on a conflict in answer.ts: each side added one name to the same import line, so keeping both is the fix. Seven more files are changed on both sides in this batch, so more conflicts are likely. How should I handle conflicts while merging the reviewed children into 679 (not main)?
```

Options:
```text
Resolve, rerun suite (Recommended)
Stop on each conflict
Abort, you merge
```

Answer:
```text
Resolve, rerun suite (Recommended)
```

### Q015
<!-- source: claude:645ac871-7837-4bdb-a0d8-89635b43fed0:toolu_017w3yigCTWLioU72uHSemiC:0 -->

Question:
```text
The shared-lease timing test (022/013, NFR-P01: "Acquire and renew answer in under 50 ms on loopback, measured over 1,000 calls") asserts the MAX of 1,000 calls is under 50 ms. Under the full bots suite's parallel load one call took 53 ms; alone it passes. How should the test read NFR-P01?
```

Options:
```text
p99 under 50 ms (Recommended)
Keep max, run serially
Leave as is
```

Answer:
```text
p99 under 50 ms (Recommended)
```

### Q016
<!-- source: claude:645ac871-7837-4bdb-a0d8-89635b43fed0:toolu_01DTmkDWRX5Bb4yCyZSVos43:0 -->

Question:
```text
Bots continuation bug on the integration branch (679): run ids are `YYYYMMDDTHHMMSSZ-<random hex>` (runner.ts:511-514), so two runs started in the same second sort at random. The continuation check `last > series.previous` (runner.ts:2108) then lets a continuation run after a newer same-second run, or would refuse it wrongly. The until-continue test fails 2 of 12 runs alone. How should I fix it?
```

Options:
```text
Superseded on any other id (Recommended)
Millisecond run ids
Defer to a child phase
```

Answer:
```text
Superseded on any other id (Recommended)
```

<!-- /ANCHOR:operator-answers-verbatim -->
