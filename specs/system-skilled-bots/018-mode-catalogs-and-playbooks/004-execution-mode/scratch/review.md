# Review — skilled-bot-execution uncommitted changes (reviewer session r2)

Model: Mistral Vibe leaf worker (AI_SESSION_CHILD=1). No model id variable exists in this session (env names VIBE_*/AI_* checked), so the exact model id is not exposed; same limit the writer reported.

## Findings

| # | Grade | Page and line | What is wrong | Proof | Repair |
|---|-------|---------------|---------------|--------|--------|
| 1 | P1 | conversations/chat-list-and-search.md:33,135 | Pass/fail and Pass bullet still demand "the search runs under a second", but the repair at line 31 dropped the timing bound; a correct run grades FAIL by the page's own rule | My lane run printed `search ms: 2782` with stub receipts 2 before and 2 after; writer's lane/bot115.out printed `search ms: 6043` | Drop the timing clause from lines 33 and 135, keep the receipt-count proof |
| 2 | P2 | run-control/stall-watchdog-and-progress.md:105 | Expected bullet names "the two opening event lines of the stub" as printed output; no line of the block shows them (child stdout is not echoed) | My run and lane/bot147.out show only the progress line, the text row, run.log's audit and failure lines, the record row | Reword: the 69 bytes are the stub's two opening event lines |
| 3 | P2 | run-control/retry-timeout-opt-in.md:90 | Says the first drain "ends with" the remain line after the two request lines; in a merged capture the stderr remain line can print first | My run printed the remain line before `quarantined`/`retry`; writer's lane/bot357.out printed it after | State the signals without fixing their relative order |
| 4 | P2 | feature-catalog/operator-loop/needs-you-answer.md:36 | "Both forms run from the terminal or the app only": no app surface exists and take-back refuses any non-terminal surface | answer.ts:98 (AnswerSurface = terminal\|channel), needs-you.ts:60, answer.ts:1040 (take-back-terminal-only); the writer's own BOT-350 page says "terminal only" | Say "from the terminal only" |
| 5 | P2 | conversations/grants-on-the-item.md:15,25,31,138,144 | Phase labels ("this phase", "pre-phase", "phase 006", "before 006"); pre-existing at HEAD, page is in the changed set | `git show HEAD:` page contains the same lines | Drop the phase labels |
| 6 | P2 | conversations/memory-proposal-confirm.md:171,175 | "phase 005" labels; pre-existing at HEAD | `git show HEAD:` page contains the same lines | Drop the phase labels |

No P0: no page is false or harmful to follow, and no page holds a real key, address or name.

## Scenarios run in the lane (block-lane <page> from the repo root, output vs Expected line by line)

| Scenario | Verdict |
|---|---|
| BOT-350 answer-take-back.md | PASS — reopened/already-started/child-refused all matched, same request id reused |
| BOT-351 answer-hold-delays-resume.md | PASS — hold-invalid exit 4, notBefore ~45 s, both drains and both ls matched |
| BOT-352 answer-several-with-answers-flag.md | PASS — all four refusals with exits, duplicate same id, stored entries matched |
| BOT-353 run-inside-bot-run-refused.md | PASS — five child-write-refused exit 2, reads exit 0, normal run completed |
| BOT-354 cursor-moves-on-completed-runs.md | PASS — cursor handed, plain bot none, failed run moved nothing, not-json refused exit 4 |
| BOT-355 stuck-judge-ends-run.md | PASS — stuck-repeating-error/author with count detail, clean twin converged |
| BOT-356 output-cap-cuts-long-output.md | PASS — output-capped/budget, "1245203 bytes written of a 1048576 byte ceiling" |
| BOT-357 retry-timeout-opt-in.md | PASS — quarantined vs retry, attempts=1, notBefore ~30 s, both records timeout (see finding 3) |
| BOT-358 grant-kind-always-asks-refused.md | PASS — grant-kind-always-asks: pay exit 4, item open, no live grants, once answer accepted |
| BOT-359 person-runs-bot-answers-sees-end.md | PASS — park exit 5, answer, drain ran, two records, resumed file, empty inbox |
| BOT-115 chat-list-and-search.md | PASS on signals (receipts 2 to 2, human hits 2, pattern 0, in-run exit 0); page self-contradicts (finding 1) |
| BOT-162 chat-title-cut-and-secret-free.md | PASS (stub) — portable ptty probe worked, both opening lines exact, title 57, rename exit 4, withheld list exit 0 |
| BOT-112 signal-chat-follows-its-history.md | PASS (stub) — id form signal-_15550111-<10 hex> matched code, three drains ran, roles and counts matched |
| BOT-030 grants-on-the-item.md | PASS — approval item carries grants, legacy reads null, yes accepted, record grant object matched |
| BOT-031 memory-proposal-confirm.md | PASS — JSON-protocol stand-in worked, maybe exit 4, confirm appended one entry, reject appended none |
| BOT-221 grants-list-and-revoke.md | PASS — $HOME world repair works, grant listed, revoke reopened item, grant-unknown exit 4, child exit 2 |
| BOT-147 stall-watchdog-and-progress.md | PASS (stub) — poll landed in silent stretch, progress 69 bytes turn.started, stalled at 77 s (finding 2) |
| BOT-091 busy-bot-request-waits.md | PASS stub block (deferred, remain exit 1, ran, records); external block SKIP, no pi in lane |
| BOT-093 reused-pid-claim-and-lease.md | PASS stub block (claim-orphaned, lease poll copy, reclaim, lease-held exit 4); external block SKIP, no pi |

The four changed pages with no bash block (feature-catalog.md, needs-you-answer.md, run-guards.md, manual-testing-playbook.md) were verified by reading against the code and by the checks below; index rows BOT-350..359 and the Run guards root entry all resolve.

## Checks (block-lane /srv/agents/lead/bin/checks.md)

Playbook check: PASS for all six bots packages. system-skilled-bots scenarios=92 violations=0 warnings=7; skilled-bot-execution scenarios=81 violations=0 warnings=3; cloud, creation, scheduling, status PASS violations=0. All ten warnings name pages outside the changed set. Catalog check: exit=0, all six packages PASS tier=fail violations=0. Broken links of the bots skill: none.

## Dropped pages and the reported code fault

All three drops hold: standing grants are covered by needs-you-answer.md:38-40 (grant paragraph and Kinds bullet; grant-kind-too-wide exists at standing-permission.ts:524); --as is covered by BOT-042 skilled-bot-status/manual-testing-playbook/activity/actor-on-answer-and-record.md; the skill proposal by BOT-032 conversations/skill-proposal-review.md. The reported fault is CONFIRMED: readSecretFromPrompt (.skilled/bin/bots.cjs:4411-4434) reads fd 0 with no EAGAIN retry, unlike readTerminalLine (:3654-3673, 50 ms retry) and readSecretFromPipe (:4436+, 10 ms retry); the report's line cites for the two contrast functions (3664, 4447) are off by about ten lines. Note: runs.md says "block-lane <page>", but the writer's lane outputs for BOT-091/092/093/096 show one world each while those pages hold two bash blocks (try/*-block1.md extracts); block-lane on the page runs both, and the external block fails in the lane for want of pi, which each page's Skip rule covers.

## Not checked

External VARIANT passes (no pi CLI or network in the lane): BOT-115/112/162/147 external and the external blocks of BOT-091/093, each covered by its page's Skip rule. The writer's pty EAGAIN runtime reproduction (code asymmetry confirmed by reading only). vitest suites were not executed; test-anchor claims were spot-checked by grep. BOT-017/050/184/197/200 are outside the changed set.

Open: P0 0, P1 1, P2 5
