# Adversarial Review: 018-channel-list-alignment

**Change under review:** `git diff a647a0a7b4a..HEAD`, one commit, `035acaad751`
**Baseline commit:** `a647a0a7b4a290a4244b8421e3c0e5b0d3ff6066` (the `Base commit` row of `implementation-summary.md`)
**Worktree state:** clean (`git status --porcelain` printed nothing)

## Verdict

The change does not hold as delivered. The guard test this change adds fails on this HEAD, so the packet's own combined acceptance run is red, and three acceptance rows plus the audit ledger row they rest on state a result the worktree contradicts. One audit item the phase records as closed is not closed.

Everything else in the diff holds. The listener health writes, the help derivation, the command asset rewrites, the registry-derived test loops and the regenerated golden all behave as the packet says, and I checked each against the code and a run.

## What I ran

| Command (in `.skilled/skills/system-skilled-bots/runtime` unless noted) | Observed |
|---|---|
| `npx vitest run --no-coverage tests/answer.vitest.ts tests/channel-transports.vitest.ts tests/installer.vitest.ts tests/channel-list-alignment.vitest.ts tests/listener-health-channels.vitest.ts tests/cli-golden-output.vitest.ts tests/command-assets.vitest.ts` | 6 files passed, 1 failed. `Tests 1 failed \| 391 passed (392)`. exit 1 |
| `npm run typecheck` | no output, exit 0 |
| `npx vitest run --no-coverage tests/installer.vitest.ts` | 136 passed, exit 0 |
| `npx vitest run --no-coverage tests/channel-transports.vitest.ts` | 141 passed, exit 0 |
| `npx vitest run --no-coverage tests/channel-list-alignment.vitest.ts -t help` | 1 passed, 7 skipped |
| `npx vitest run --no-coverage tests/channel-list-alignment.vitest.ts -t command` | 1 passed, 7 skipped |
| `npx vitest run --no-coverage tests/channel-list-alignment.vitest.ts -t reference` | 2 passed, 1 failed, 5 skipped |
| `npx vitest run --no-coverage tests/channel-list-alignment.vitest.ts -t operator` | 1 failed, 7 skipped, exit 1 |
| `node .skilled/bin/bots.cjs help all` (repo root) | prints the 12-channel `channel link` and 13-name `channel listen` lines |
| `node .skilled/bin/bots.cjs --help` (repo root) | prints 20 lines of `SHORT_USAGE`, no `channel link` entry |
| `rg -c 'telegram, slack, signal or whatsapp' .skilled/commands/bots` | no output, exit 1 |
| `rg -c '^\| [CN][0-9]+ ' goal.md` | 53 |
| `/usr/bin/time -p node .skilled/bin/bots.cjs --help`, three runs | real 0.02, 0.03, 0.03 |

The three per-file counts above plus the 16 health cases, the 8 alignment cases and the 1 golden case account for the 392 tests in the combined run, so no other file in the list has a hidden failure.

## Findings

### R-01 (P1) The channel-list guard fails on this HEAD, and audit item G16 is not closed

**File:line:** `.skilled/skills/system-skilled-bots/graph-metadata.json:167-170` and `:379-382` against the guard site at `.skilled/skills/system-skilled-bots/runtime/tests/channel-list-alignment.vitest.ts:263-266`, asserted by the loop at `:557`. Ledger row claiming closure: `goal.md:140` (C32).

**Failure scenario:** the guard's `graph metadata link phrases` site requires every network channel to appear in `graph-metadata.json`. The file holds four link phrases, `telegram`, `slack`, `signal` and `whatsapp`, in both copies, and the only change this diff makes to that file is reordering the slack and telegram entries. So `tests/channel-list-alignment.vitest.ts` fails with eight missing channels: ntfy, discord, teams, webpush, imessage, sms, email, matrix.

Three consequences follow, all observed:

1. The combined acceptance run is `391 passed, 1 failed, exit 1`, not the `392 passed, exit 0` that `implementation-summary.md:93` and `acceptance-criteria.md:63` (AC-010) record.
2. AC-004 (`acceptance-criteria.md:57`) cites the whole file as `exited 0: 8 passed`. It is 7 passed and 1 failed. AC-006 (`:59`) cites `-t operator` as `exited 0: 1 passed` and it fails. AC-007 (`:60`) cites `-t reference` as `3 passed`; that filter also matches the failing operator test because its name ends "the channel reference", and the observed result is 2 passed and 1 failed.
3. Audit item G16 is still open. `goal.md:140` records C32 as `closed` with the evidence "`graph-metadata.json` has one link phrase per network channel in both copies". The file was not changed to do that, so the ledger row is false and AC-010's "each has a closed ledger row" does not hold. This is the behavioural gap the audit named: `link my discord chat` and the other five new channels still match no phrase.

**Fix:** declare one link phrase per missing network channel in the hub router vocabulary and regenerate with `node .skilled/skills/sk-doc/sk-create-skill/scripts/generate-router-intent-signals.cjs --write` so a later `--check` does not prune the entries as orphans, or add the phrases by hand to `intent_signals` and keep them in step with `intent_signals_generated` in both copies. Then correct the three acceptance rows and the `implementation-summary.md:93` row to the observed counts. If `graph-metadata.json` is deliberately not a channel list, the alternative the audit itself allows is dropping the four channel-specific phrases for the generic `~link chat` entry, but then the guard site must go and C32 must say what was decided rather than `closed`.

**REPRO:** run from the repository root:

```
bash -c 'cd .skilled/skills/system-skilled-bots/runtime && npx vitest run --no-coverage tests/channel-list-alignment.vitest.ts -t operator'
```

Observed: exit 1, `Tests 1 failed | 7 skipped (8)`, and eight `graph-metadata.json [graph metadata link phrases]: missing channel "<name>"` lines.

fixed: `.skilled/skills/system-skilled-bots/ROUTER.md:52`, `.skilled/skills/system-skilled-bots/hub-router.json:59`, `.skilled/skills/system-skilled-bots/graph-metadata.json:174`

### R-02 (P2) The third copy of the same phrase list is neither fixed nor guarded

**File:line:** `.skilled/skills/system-skilled-bots/hub-router.json:59`, guard table `.skilled/skills/system-skilled-bots/runtime/tests/channel-list-alignment.vitest.ts:263-266`.

**Failure scenario:** the audit's own consequence line for G16 names three copies of the four phrases: `graph-metadata.json:167`, `graph-metadata.json:379` and `hub-router.json:59`. This diff touches only the first two, by reordering, and the guard reads only `graph-metadata.json`. `hub-router.json:59` still lists `link my slack channel`, `link my telegram chat`, `link my signal chat` and `link my whatsapp chat` and no other channel, and no test reads it. Fixing R-01 by regenerating from the router would fix this copy by construction, but a hand fix to the metadata alone would leave the drift in place with the suite green. This is the source the generator reads, so a phrase added only to `graph-metadata.json` is at risk of being pruned on the next `--write`.

**Fix:** put the phrases in `hub-router.json` and regenerate, and add that file to the guard table as an enumerated site so the next new channel cannot drift it.

### R-03 (P2) `bots.cjs` says channel names are read only by a channel verb, and its own `USAGE` makes that false

**File:line:** `.skilled/bin/bots.cjs:32` (the comment) against `:73` (`const USAGE = [`) and `:35` (`channelLists()`).

**Failure scenario:** the comment says the channel list "is read ... once per process and only by a verb that names a channel". `USAGE` is a module-level array built at require time and two of its entries call `channelLists()`, so the read happens for every invocation. I proved it by wrapping `fs.readFileSync` before requiring the CLI and seeing the `channel.ts` read happen for a plain require. The widening matters beyond the comment: if `lib/channel.ts` is unreadable or its `CHANNEL_NAMES` line is rewritten, `require` now throws for every command, including `bots setup`, which the same file documents as the stage that "needs no installed package, so the verb can start on a checkout whose node_modules folders are missing". Before this diff the read happened only inside a channel verb's refusal path.

**Fix:** either build the two channel entries lazily, for example a getter that computes the lines when the usage is printed, or correct the comment and state that every invocation reads the file. The performance target is not at risk: `bots --help` measured 0.02 to 0.03 seconds against NFR-P01's 200 ms, so laziness is for the failure domain, not the latency.

**Evidence command (no REPRO required at P2):** from the repository root,

```
node -e "const fs=require('node:fs');const o=fs.readFileSync;fs.readFileSync=function(p,...a){if(String(p).includes('channel.ts'))console.log('EAGER READ');return o.call(this,p,...a);};require('./.skilled/bin/bots.cjs');"
```

prints `EAGER READ`.

### R-04 (P2) AC-002 verifies a command that does not print the text it describes

**File:line:** `acceptance-criteria.md:55` (AC-002) against `.skilled/bin/bots.cjs:325` (`SHORT_USAGE`) and `:73` (`USAGE`).

**Failure scenario:** the criterion reads "When `bots --help` prints, Then the `channel link` entry names every network channel". `--help` prints `SHORT_USAGE`, twenty lines with no `channel link` or `channel listen` entry at all. The property does hold, and the guard proves it against `cli.USAGE`, which `bots help all` prints. So the row is `Met` on evidence that contradicts its own When, and the next person who checks the criterion as written will find it unmet. This is the same wiring the row calls the working path, so the fix is one word in the row.

**Fix:** say `bots help all` in the criterion, or add the two channel lines to `SHORT_USAGE` if the intent was that `--help` carries them.

**Evidence command (no REPRO required at P2):** `node .skilled/bin/bots.cjs --help | grep -c 'channel link'` prints `0`, while the same grep on `help all` prints the entry.

### R-05 (P2) The playbook still hand-lists every channel, and its guard site cannot see it

**File:line:** `.skilled/skills/system-skilled-bots/manual-testing-playbook/channels/queue-unknown-not-retried.md:114`, guard site `.skilled/skills/system-skilled-bots/runtime/tests/channel-list-alignment.vitest.ts:220-223`.

**Failure scenario:** Turn 6's expected line still spells out the full set by hand: "`desktop` followed by every network channel in `CHANNEL_NAMES` order (`telegram slack signal whatsapp ntfy discord teams webpush imessage sms email matrix`)". The guard site for that file runs `mode: 'rule'` with no `checkPartial`, so the channel comparison never runs; it checks only that the text contains `CHANNEL_NAMES` and `desktop` and does not contain four named stale phrases. A thirteenth channel therefore leaves this line wrong with the suite green, which is the drift the phase exists to stop. The view is also the identity function at `:532`, so no narrowing is applied.

**Fix:** make the expected line derive its list from the runtime read the command above it already performs, or set `checkPartial: true` on the site and drop the literal names so the guard compares the named set against `NETWORK`.

## Criterion verdicts

| AC | Verdict |
|---|---|
| AC-001 | Holds. 16 cases pass. The base commit had `createListenerHealthWriter` in discord, email, signal, slack, teams and telegram only, so the six new cases cover code absent at base and would fail without this diff. |
| AC-002 | Property holds, the named command does not carry the text. See R-04. |
| AC-003 | Holds. `rg` prints nothing and the command sites pass. |
| AC-004 | Criterion holds: both drift-mutation cases are among the 7 passing tests. Its recorded evidence is false. See R-01. |
| AC-005 | Holds. `queue-unknown-not-retried.md:85-86` reads `CHANNEL_NAMES` at runtime. The guard around it is weak. See R-05. |
| AC-006 | Does not hold. The `graph metadata link phrases` site fails. See R-01. |
| AC-007 | Property holds (2 passed). The recorded `3 passed` is wrong; the filter also matched the failing operator test. See R-01. |
| AC-008 | Holds. installer 136 passed and channel-transports 141 passed, run separately and observed. The loops now derive from `NETWORK_CHANNEL_NAMES`, `TIER_VERBS` and `CAPABILITY_MATRIX`, and the installer loop runs every `CONFIGURED_CHANNELS` entry. |
| AC-009 | Holds. The golden diff is confined to the `channel link` entry, which now reads the registry and wraps inside 100 columns. |
| AC-010 | Row count and "no refuted item changed" hold: 53 rows, the four refuted files are absent from the diff. C32 does not hold. See R-01. |

## Observations

- The health writer's read is safe by construction: `record` wraps `writeStateFile` in `try/catch` and logs `health file did not write`, so NFR-R01 holds and a failed write cannot stop a listener.
- The `secret` and `unreachable` probe refusals in `bots.cjs:2874-2888` still return without writing a health record, while `rejected` and `refused` do. A listener refused for a missing secret therefore reads `down` in status rather than carrying its reason. AC-001 does not require it, and the audit may not have covered it, so this is recorded rather than scored.
- The no-secret test at `listener-health-channels.vitest.ts:590-606` checks the teams record only. The other channels' `halted(reason)` strings are unexamined, though every writer passes a reason or a detail and never a message body.
- `namedChannels` matches channel names as whole words over the whole view, so `signal`, `matrix`, `teams` and `email` also match ordinary prose. That weakens the guard's precision, not its coverage: it caught the real gap in R-01.
- `buildSites()` reads `schedule`, `arch`, `messaging` and `installGuide` and then keeps them alive only through `void` at `:527`. Those four reads are dead weight except as a missing-path probe.
- The "guard exclusions carry their reasons" case at `:574-584` asserts against the test's own table, not against product code, so it cannot fail for a product reason.
- `-t` filters match describe-block names as well as test names, which is why `-t reference` matched an operator-block test. Per-filter counts in acceptance rows are therefore ambiguous evidence; full-file runs are the safer citation.

## Not checked

The whole runtime suite, `channel-conformance.vitest.ts`, the deep-loop suite and any merge or cross-worktree gate were barred by the dispatch brief, so spec SC-003's whole-suite claim is unverified here. I did not read the 43 audit items outside the ones the packet ties to a changed file, so R-01 is the only closure claim I tested for G16 and its neighbours C34.

Review status: clean
COUNTS p0=0 p1=0 p2=4
