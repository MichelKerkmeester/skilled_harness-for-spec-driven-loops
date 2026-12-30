# Iteration 6: Observability: action log, engineering log, evaluation, scoring and self-checks

## Focus
Muse area 6. Rupert judges (per-surface rubrics, rubric hash in subject columns, planJudges skips tool-only/chat draft, grounding facts scored against, cut transparency), notability judge (median/MAD z, percentile, insufficient-baseline), versus ours run records, live events.jsonl steps, fixture regression checks, activity read. Engineering-log phrase searched; no dedicated module found in life/src this pass, recorded honestly.

## Actions Taken
Read judges/plan.ts, quality.ts header/grounding, notability.ts judge(). Searched ours run-record/activity/fixture. Searched Rupert life/src for engineering log terms.

## Findings

1. Adapt: opt-in per-surface judge rubrics hashed into score record (rubric file per judge, fullRubricHash truncated in subject columns) [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/judges/plan.ts:12-16] Rupert planJudges maps rubrics to judgeSurfaceId/dimension/rubricFile and prompt_versions hashes. Ours: acceptance fixtures judge pass/fail samples [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/fixture-candidate.ts:750-754], no scored quality rubric per bot output. Gain: a bot that writes prose can be scored 0-10 against operator rubric, trend visible next to fixtures. Smallest build: optional rubric file per bot under state root, score stored in run folder with rubricHash; judge is separate capped call (iter5 finding 6). Extends execution/status. Effort M. Risk: judge noise/cost; opt-in only. Verdict: adapt. Idea only.
2. Take: judge planning skips outputs that owe no verdict (tool-only calls, chat drafts rewritten on stronger model) [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/judges/plan.ts:1-3] Rupert header lines 1-3. Ours fixture check always replays promoted fixtures; no equivalent skip rule for draft/tool steps. Gain: avoids paying to judge throwaway drafts and penalizing tool calls. Smallest build: score only final deliverable step type declared in BOT.md; drafts/tool-only marked unscored. Extends execution. Effort S. Risk: mislabelled final step; BOT.md declares. Verdict: take. Idea only.
3. Take: grounding-facts self-check - score output against raw inputs producer actually read, flag contradictions, and mark cuts transparently [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/judges/quality.ts:55-65] Rupert formatGroundingFacts and shown() CUT marker (quality.ts lines checked). Ours: run steps recorder removes secrets and writes events [ARCHITECTURE run-steps note], but no producer-inputs-vs-output contradiction check. Gain: catches hallucinated numbers against the bot's own inputs before operator reads result. Smallest build: judge prompt includes named input facts from run record (never secrets), score stored with contradictions list. Extends execution. Effort M. Risk: facts list leaks sensitive text; names/values from run record only, secrets excluded. Verdict: take. Idea only.
4. Take: robust notability statistics for numeric bot outputs (median/MAD z with 1.4826, percentile, insufficient-baseline below n=10) [SOURCE: specs/system-skilled-bots/context/Rupert/agents/life/src/brain/notability.ts:28-35] Rupert judge() MIN_BASELINE_N=10. Ours day-load analogue in iter2 is Rupert too; our fixture pairing is boolean pass/fail, not numeric drift. Gain: watch bots flag unusually high cost/duration/counts with stated level, not just threshold breach. Smallest build: notability helper in signal-threshold.ts (iter2) feeding status rows. Extends status. Effort S. Risk: small-n misuse; insufficient level required. Verdict: take. Idea only.
5. Already have: run records plus live step events and fixture regression verdicts as the action log; no separate engineering-log module adopted [SOURCE: .skilled/skills/system-skilled-bots/backend/lib/fixture-candidate.ts:750-754] Ours activity/run-record/fixture system records what ran, outcome classes, lost-pass verdicts. Rupert engineering-log phrase search in life/src found no dedicated module this pass (only miner actionability). Gain of a parallel log file would duplicate run records. Smallest build: optional why-line in run record (bot-declared reason per step) if operator wants why, not new store. Verdict: no new store; later why-field only. Good idea turned down as duplicate store.

## Ruled Out
- Separate engineering-log store: duplicates run records/events
- Always-on judging every step: cost + draft noise (planJudges skip rule is the fix)

## Dead Ends
- Engineering log as named Rupert module: not found by rg in life/src *.ts/*.md this pass; treated as prompt phrase for run-record why-lines, not evidenced module.

## Edge Cases
- Ambiguous input: Engineering log phrase ambiguous; resolved narrowly as why-field on existing run record, deferred alternatives noted.
- Contradictory evidence: none
- Missing dependencies: Dedicated engineering-log module not located; documented, findings do not depend on it.
- Partial success: none

## Sources Consulted
- specs/system-skilled-bots/context/Rupert/agents/life/src/judges/plan.ts:1-16
- specs/system-skilled-bots/context/Rupert/agents/life/src/judges/quality.ts:1-10
- specs/system-skilled-bots/context/Rupert/agents/life/src/judges/quality.ts:55-65
- specs/system-skilled-bots/context/Rupert/agents/life/src/brain/notability.ts:28-35
- .skilled/skills/system-skilled-bots/backend/lib/fixture-candidate.ts:750-754

## Assessment
- New information ratio: 0.8
- Questions addressed: Observability: action log, engineering log, evaluation, scoring and self-checks - what transfers?
- Questions answered: Observability: action log, engineering log, evaluation, scoring and self-checks - what transfers?

## Reflection
- What worked and why: Judge plan/quality/notability are small pure modules with explicit skip and baseline rules.
- What did not work and why: Lens/aperture scoring transport is heavy; kept to rubric+hash+skip ideas.
- What I would do differently: Bundle judge cost cap (iter5) before any judge build.

## Recommended Next Focus
Iteration 7: new skill modes or bot kinds judged against the five existing modes.
