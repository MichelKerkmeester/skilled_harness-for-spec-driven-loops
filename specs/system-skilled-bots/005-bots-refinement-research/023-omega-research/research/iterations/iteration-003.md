# Iteration 3: Q3, scheduling, sandboxing and human approval

## Focus

Q3: Omega's triggers and scheduling (`crons`), sandboxing (`sandbox-shell-confinement.ts`, `sandbox-command-risk.ts`, the command approval gate) and human approval (`ApprovalRecordV1`), set against the bots schedule and run modes. I also took the two inbox questions this evidence bears on: seatbelt confinement of cli-* children, and the needs-you record shape with the 022/009 nonce. Omega's hub entry gate and the gateway modules are deferred to a later iteration. Omega paths below are relative to the Omega root `/Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-deep-loop/loop-architecture/002-graph-engineering/context/omega`.

## Actions Taken

1. Read Omega `docs/public-docs/deploy/crons.md` (schedules, DST, API) and `approvals.md` (record fields, decisions, withdrawn and expired).
2. Read the header of Omega `packages/agent-server/src/serve/crons.ts` and grepped `packages/studio/src/runs/crons.ts` for lateness, skip, idempotency and owner rules.
3. Read the headers of Omega `packages/core/src/sandbox-shell-confinement.ts`, `sandbox-command-risk.ts` and `sandbox-command-approval-gate.ts`, plus the double-wrap guard at `sandbox-shell-confinement.ts:749-765`.
4. Read bots `cron-translator.ts`, `systemd-render.ts`, `needs-you.ts`, `approval.ts`, `posture.ts`, `isolation.ts` and grepped `runner.ts`, `dispatch.ts` and `run-control.ts` for lateness and sandbox handling.
5. Grepped the build plans 020/011 (schedule guards), 022/009 (approval narrowing) and 022/015 and 022/001 (sandboxes), and the deep-loop `executor-config.ts` sandbox capability table.

## Findings

1. **Late fires: Omega skips them by default, bots runs them, and 020/011 keeps run as the default.** Omega skips a firing more than 60 s late and records the latest one as `lastSkippedAt` (`packages/studio/src/runs/crons.ts:16-17,40-41,65`). A paused cron that resumes skips the firings it missed and fires next at the first time after now (`crons.ts:187-188`). Bots runs late fires: a launchd calendar job catches up a fire missed while the Mac slept, and a systemd calendar timer with `Persistent=true` runs a fire missed while the machine was off once at boot [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/systemd-render.ts:10-14]. 020/011 plans an optional `catch_up` key (`run`, `skip` or a maximum lateness) whose default stays `run` [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/011-schedule-and-queue-guards/spec.md:49,88,124]. Recommendation: keep 020/011, cite Omega's 60 s bound as precedent, and show the last skipped slot in status the way Omega's view does. Whether a time-sensitive bot class (a digest) should default to `skip` is a design choice for the 020/011 ADR [INFERENCE: based on Omega crons.ts:16 and 020/011 spec.md:3].
2. **Per-bot time zones and Omega's DST rules are not worth taking.** Omega gives each cron an IANA zone and two DST rules: a clock-following cron skips the missing minutes and fires twice in a repeated hour, and a fixed-time cron fires once (`docs/public-docs/deploy/crons.md:44-47`). Bots reads every slot in the host's local zone [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/cron-translator.ts:328-330], and launchd calendar dictionaries hold local wall-clock integers [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/cron-translator.ts:21]. 020/011 records DST and time-zone fixes as already eliminated [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/011-schedule-and-queue-guards/spec.md:43,93]. A per-bot zone would need a local-time translation that changes at each DST transition, which costs more than it gives a single-operator host [INFERENCE: launchd has no zone key per calendar entry, per cron-translator.ts:21]. Revisit this only for the 022/004 Linux host, where systemd `OnCalendar` accepts a zone (UNKNOWN; not checked here).
3. **Bots already has an equivalent of the owner reauthorization at each firing.** Omega reauthorizes a delegated schedule's owner for each start (`packages/agent-server/src/serve/crons.ts:6`). Bots re-checks the approved digests of BOT.md, config, AGENTS.md and the skill pins before a fire obeys an edited definition [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/approval.ts:5-7,47-52]. This is parity, so nothing to take.
4. **A per-firing idempotency key is low value for bots.** Omega starts each firing with an Idempotency-Key named after the cron and its slot, so a second start returns the first run (`packages/studio/src/runs/crons.ts:9,136-137`; `packages/agent-server/src/serve/crons.ts:10-12,103`). Bots owns one launchd job per bot and guards overlap with a lease whose owner is checked by pid and start token [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/run-control.ts:76-84,91-120]. The double run bots can still have is on the request queue's claim sidecar, and 020/011 already fixes it [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/011-schedule-and-queue-guards/spec.md:61]. A slot key would only add an audit name for each fire in the run record [INFERENCE: based on run-control.ts and 020/011].
5. **Needs-you vs ApprovalRecordV1: bots already has deny and an edit path, and lacks only a withdrawn state.** Omega's record has four states, `pending`, `resolved`, `withdrawn` and `expired`, where withdrawn means the run ended or moved on first, plus `onDeny` (`stop_run`, `continue`, `branch`), a required deny reason and an `edit` decision (`docs/public-docs/deploy/approvals.md:32-36,154,162-164`). Bots derives three states, open, answered and expired, and never stores state [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts:7-9,139-140,314-322]. A bots answer scope is `once` or `deny` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts:37]. A deny resumes the run with a fixed instruction to skip the action and continue other work, which matches Omega's `onDeny: continue` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts:554-583]. The free-text answer is passed into the resumed prompt, which already covers what Omega's `edit` and `respond` decisions do [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts:576]. In bots a parked run has already ended [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts:5-6], so "the run ended" cannot mean withdrawn. The analogue is an item made stale because the bot was uninstalled or disabled, or its approved digest changed after the item was written [INFERENCE: based on approval.ts:5-7 and needs-you.ts:96-118]. Recommendation (S, Low): add a derived `withdrawn` state for those cases, keeping bots' rule that state is derived, never stored, and refuse a resume of a withdrawn item. Do not add an `edit` decision or an `onDeny` field. Whether resume re-checks the definition digest today is UNKNOWN.
6. **The 022/009 nonce should stay per item, not per command.** Omega gives a sandbox command its own call id, `<tool call id>.sandbox-command-<n>-<nonce>`, so that approving a tool call does not also approve the commands the tool runs (`packages/core/src/sandbox-command-approval-gate.ts:7-9`). Bots has no tool-call seam: one parked run writes at most one item [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts:105]. 022/009 already binds a 128-bit one-time nonce and an argument digest to each item and refuses reuse or a mismatch at the point of use [SOURCE: specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/009-approval-narrowing/spec.md:49,83-84,159,162]. Per item is the right granularity for bots, and the per-command layering has nothing to attach to [INFERENCE: based on the two sources].
7. **Seatbelt confinement fits the gate-only executor kinds, not the kinds that already confine themselves.** Omega's seatbelt confines shell writes and deliberately leaves reads unconfined (`packages/core/src/sandbox-shell-confinement.ts:18-26`). It runs on macOS through `/usr/bin/sandbox-exec` (`:42-46,76`) with modes `off`, `auto` and `required`, where `required` fails closed (`:62-70`). Its only guard against double-wrapping skips a command that is already `sandbox-exec` (`:749-765`). It does not detect a child that applies its own seatbelt later. In bots, cli-codex and cli-cursor already have a preventive OS sandbox [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts:299-312], and Devin's `--sandbox` also uses Seatbelt on macOS [SOURCE: .skilled/skills/system-cli-orchestration/cli-devin/references/devin-tools.md:147]. Wrapping those kinds would nest seatbelt inside seatbelt, which is expected to fail (UNKNOWN: unverified here, needs a one-command test). cli-claude-code and cli-opencode are gate-only: posture admits them for read-only only, and only a kind with an OS boundary may write [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/posture.ts:8-11,77-83]. A write-confining seatbelt around those two children would let them honor `workspace-write` on macOS, which they cannot today. No 020-022 plan names seatbelt (grep of 022/001 and 022/015 found no hit), and 010 does not build it per the study check. Recommendation (M, Medium): a spike in `runtime/lib/deep-loop`, since posture already reads the capability table from there [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/posture.ts:14-20]. It should cover only kinds without their own boundary, fail closed in `required`, and report reads as unconfined. Coordinate with 010/009, which is editing `executor-config.ts`. Note that seatbelt is macOS-only and the 022/004 Linux host would need bwrap or landlock instead [INFERENCE: Omega implements macOS only, sandbox-shell-confinement.ts:42-44].
8. **Omega's command risk list is a reusable data source, not a module to port.** Omega grades as `high` any command that touches peer agent credential stores (`~/.codex/auth.json`, `~/.claude/.credentials.json`, `~/.ssh`, `~/.aws`, `~/.git-credentials` and others), package runners such as `npx` and `uvx`, egress tools such as `git push`, `curl` uploads and `nc`, and inline eval (`packages/core/src/sandbox-command-risk.ts:14-28`). Bots classifies the action a question asks about [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts:16], but it does not see the executor's commands. The list could seed the 022/011 egress allowlist and the seatbelt profile's protected paths in finding 7 [INFERENCE: based on sandbox-command-risk.ts and posture.ts].
9. **Omega's cron surface adds an end time and a run-now action. Pause is parity.** Omega crons take an optional `endTime` after which nothing fires, and a `POST .../run` that starts a run now without changing the schedule (`docs/public-docs/deploy/crons.md:71,83,86`). Bots already skips paused and disabled fires and records them [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/routine-state.ts:294]. Whether bots has an end date or a run-now action that leaves the schedule alone is UNKNOWN, so check it against the run mode in the Q5 coverage pass.

## Ruled Out

- A per-bot IANA time zone and Omega's DST rules (finding 2): launchd works in local wall-clock time, and 020/011 has already ruled DST out.
- A per-command approval nonce (finding 6): bots has no tool-call seam.
- An `edit` decision and an `onDeny` field on needs-you items (finding 5): bots' free-text answer and its fixed declined instruction already cover them.

## Dead Ends

- Porting Omega's cron store, routes and scheduler loop (`packages/studio/src/runs/crons.ts`). They are a server API over a SQLite run store, and bots' schedules are launchd and systemd jobs rendered from BOT.md [INFERENCE: crons.ts:160 SQL insert vs plist-render.ts:418].

## Edge Cases

- Ambiguous input: Q3 also names the hub. It was deferred to keep this iteration narrow.
- Contradictory evidence: none.
- Missing dependencies: whether macOS refuses nested seatbelt is not verified (UNKNOWN), and running a test is out of scope for read-only research.
- Partial success: Q3's scheduling, approval and sandbox parts are covered. The hub and gateway are not, so Q3 is not marked answered.

## Sources Consulted

- Omega `docs/public-docs/deploy/crons.md:1-90`, `docs/public-docs/deploy/approvals.md:1-80,144-233`
- Omega `packages/agent-server/src/serve/crons.ts:1-40,95-115`, `packages/studio/src/runs/crons.ts` (grep)
- Omega `packages/core/src/sandbox-shell-confinement.ts:1-80,740-765`, `sandbox-command-risk.ts:1-30`, `sandbox-command-approval-gate.ts:1-25`
- .skilled/skills/system-skilled-bots/runtime/lib/{cron-translator,systemd-render,needs-you,approval,posture,isolation,run-control,routine-state}.ts
- .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts:198-312
- specs/system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/011-schedule-and-queue-guards/spec.md
- specs/system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/009-approval-narrowing/spec.md

## Assessment

- New information ratio: 0.72 (5 fully new, 3 partially new, 1 parity confirmation)
- Questions addressed: Q3; the seatbelt inbox question; the needs-you and nonce inbox question
- Questions answered: "Should bots needs-you items gain a withdrawn state, a deny outcome and an approve-with-edits decision like Omega's ApprovalRecordV1, and should 022/009's nonce follow Omega's per-command call id?" The answer: a derived withdrawn state only. Deny already exists, the free-text answer covers edits, and the nonce stays per item.

## Questions Answered

- The needs-you and ApprovalRecordV1 and nonce question (findings 5 and 6).

## Questions Remaining

- Q3 hub part: Omega's `hub/README.md` entry gate (no-API-key test run, recorded demo, call cap) against bots create-mode recipes.
- Seatbelt: an empirical nesting test, and the Linux equivalent.
- The gateway port, adapt or cite question; run taint; lesson promotion; spend cap reuse.

## Reflection

- What worked and why: reading Omega's docs pages first (crons.md, approvals.md) gave the whole contract at once, with source line pointers, and the code was then needed only for headers.
- What did not work and why: the nesting question cannot be settled by reading. Omega's guard only checks the command name, so the evidence is silent on runtime behavior.
- What I would do differently: pair each Omega module with the matching 020-022 child spec grep in the same call, because the plan coverage check settled half the recommendations.

## Recommended Next Focus

The Q3 remainder and the gateway inbox question: Omega `hub/README.md` (the entry gate) against bots create recipes and 020/007, then `packages/gateway/src/{send-retry,webhook-dlq,pairing,gate,session-key}.ts` against 021/001, 021/003, 021/012 and 020/012, deciding port, adapt or cite for each.
