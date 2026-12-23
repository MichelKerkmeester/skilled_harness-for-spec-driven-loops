---
title: "Implementation Plan: Phase 3: step-recorder-and-follow"
description: "A pure module turns raw output into clean step records, a worker thread writes them during the run and bots show --follow prints them. Four units with their own files, built A, C and D beside each other and then B."
trigger_phrases:
  - "step recorder and follow plan"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 3: step-recorder-and-follow

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript in `runtime/lib`, CommonJS in `.skilled/bin/bots.cjs`, Node 22 or newer |
| **Framework** | None. `node:worker_threads` and the `tsx` loader the runtime already has |
| **Storage** | One JSON-lines file per run folder |
| **Testing** | Vitest 4.1.12 with stub executors. No model is called |

### Overview
The child still writes its raw `stdout.log` itself. A worker thread in the runner's process reads that log, turns each line into steps, removes secrets and writes `events.jsonl`. `bots show --follow` reads only that clean file. The stub executor proves the whole path, and three short paid runs prove the real CLIs.

Read `../shared-contract.md` first. It fixes every field. Then read `../scratch/live-view/proto/steps.mjs`, a throwaway that passes 25 checks. Its cleaning, cutting, tail and reader code may be used as a start. Where it differs from the contract, the contract wins. Three differences are known: the prototype writes `full` where the contract says `text`, it lets each reader emit the whole `run` record, and its `shares.cost` words are not the contract's.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] `rg -n 'export function createSecretRedactor' .skilled/skills/system-skilled-bots/runtime/lib/secret-matcher.ts` prints one line
- [ ] The baseline counts of T001 are written in `implementation-summary.md`
- [ ] No other builder works in the files of a unit

### Definition of Done
- [ ] All acceptance criteria met
- [ ] `npm test` in `runtime/` prints no failed test and `npm run typecheck` exits 0
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Tail, clean, append.

### Key Components
- **`run-steps.ts`**: pure. Turns one raw line into clean step records. Reads no file and no clock it is not given
- **`run-steps-recorder.ts`**: owns the worker and the file
- **`dispatch.ts`**: asks each runtime for its steps and reads the final answer
- **`run-follow.ts`**: follows the clean file and formats readable lines

### Data Flow
1. The runner creates `events.jsonl` and starts the worker, just before the control timer.
2. `dispatch.ts` adds the arguments. The child writes `stdout.log`.
3. The worker reads at most 256 KB every 250 ms, cleans each whole line and appends records.
4. The child ends. The runner stops the worker, which reads the rest for at most 2 seconds.
5. The end-of-run scan walks the folder as today. It may rename a new `events.jsonl` over the old one.
6. `writeTerminal` opens the file again, closes open steps, writes `end`, then writes the run record.

### Interfaces between the units

These names are fixed so that the units can be built beside each other.

Unit A, `runtime/lib/run-steps.ts`:

```ts
export type StepRecord = { v: 1; seq: number; at: string; type: string } & Record<string, unknown>;
export type LooseStep = { type: string } & Record<string, unknown>;
/** One raw event in, loose steps out. null means the event is not known. Made fresh per run, so it may keep state. */
export type StepReader = (event: unknown) => LooseStep[] | null;
export const STEP_CAPS: { title: 200; text: 16384; output: 16384; patch: 32768; line: 1048576; smallBody: 500; smallFrom: 4194304; file: 8388608 };
export const STEP_KINDS: Readonly<Record<string, { source: string; shares: object; reader: () => StepReader }>>;
export function cleanText(text: string): string;
export interface StepStream {
  first(run: { runId: string; model: string | null }, task: string): StepRecord[];
  line(raw: string): StepRecord[];
  tooLong(head: string, tail: string): StepRecord[];
  gap(why: string, count?: number): StepRecord[];
  addSecret(name: string, value: string): void;
  /** Lines and events no reader knew, for the one `unread` gap at the end. */
  unread(): number;
}
export function createStepStream(input: { kind: string; known: ReadonlyMap<string, string>; now?: () => string }): StepStream;
/** What closes a steps file: one `ended` per open tool, then `end`. Empty when the text already ends in `end`. */
export function closingRecords(fileText: string, outcome: string, reason: string | null, at: string): StepRecord[];
```

`shares` per kind: Codex `summary`, `true`, `paths`, `none`. Claude Code `summary`, `true`, `patch`, `end`. OpenCode `unknown`, `false`, `patch`, `step`. The order is `thinking`, `toolStart`, `diff`, `cost`.

Unit C, `runtime/lib/dispatch.ts`:

```ts
export const FINAL_ANSWER_FILE = 'final-answer.txt';
// New on DispatchInput and on the sandbox dispatch input. Absent gives the command line of today.
liveSteps?: { finalAnswerPath: string; onRunSecret?: (name: string, value: string) => void };
// New on DispatchOutcome. Absent means the kind's own format.
outputFormat?: 'codex-json';
export function withLiveStepArgs(kind: string, built: BuiltCommand, finalAnswerPath: string): { built: BuiltCommand; outputFormat?: 'codex-json' };
/** The final answer. For codex-json: the answer file, else the last agent_message, else null. Any other run: finalAnswerText. */
export function runAnswerText(kind: ExecutorKind, outputFormat: 'codex-json' | undefined, output: string, finalAnswerPath: string): string | null;
```

Also from unit C: `createStuckJudge(repeats, { skipWarnings?: boolean })`, `scanToolResults('codex-json', stdout)`, `definition.liveSteps: boolean` (absent key reads `true`) and `config.liveSteps?: boolean` (absent reads as on).

Unit B, `runtime/lib/run-steps-recorder.ts`:

```ts
export const STEPS_FILE = 'events.jsonl';
export interface StepRecorder { addSecret(name: string, value: string): void; stop(maxMs: number): Promise<void> }
/** null when the kind has no reader or the file cannot be created. The run then goes on without steps. */
export function startStepRecorder(input: { runId: string; runFolder: string; stdoutLog: string; kind: string; model: string | null; task: string; known: ReadonlyMap<string, string> }): StepRecorder | null;
/** Stops a recorder that still runs, then appends closingRecords. Never throws. */
export async function endSteps(input: { runId: string; runFolder: string; outcome: string; reason: string | null }): Promise<void>;
```

Unit D imports nothing from B or C and only types from A.

### Rules a builder must know

- **Order of cleaning.** On every string of every record, ids, names and paths included: remove known secrets, remove escape codes and invisible characters, remove known secrets again, remove key shapes, then cut. A number field that holds no number is dropped.
- **Forms of a secret.** Every known value of 8 or more characters, environment values included, is searched as it is, in the forms of `encodedSecretForms`, JSON-escaped once and twice and percent-encoded with small letters. The password inside a stored address is a value too. `createSecretRedactor` adds the line-by-line forms itself. Key shapes are the list in `dispatch.ts` (`SECRET_PREFIXES`) plus private key blocks, signed tokens and bearer tokens. `run-steps.ts` keeps its own global expressions, because `dispatch.ts` pulls in half the runtime.
- **Loading the worker.** A plain `new Worker(url)` does not inherit the `tsx` loader. It fails on the first file that needs it. Tested on Node 26.13: `new Worker(new URL('./run-steps-recorder.ts', import.meta.url), { execArgv: ['--import', tsxUrl], workerData })` works, with `tsxUrl` from `createRequire(import.meta.url).resolve('tsx/esm')` through `pathToFileURL`. The same file is the worker entry and starts only when `workerData` carries its own marker.
- **What phase 001 gives.** `createSecretRedactor(forms)` takes a list of `{ name, value }` and returns a function that gives `{ text, names, stretches }`. The keys of the runner's `known` map start with `vault:` for vault values. Drop that prefix from the name, as `scanForms` in `runner.ts` does.
- **A late secret.** A run token is made after the worker starts and before the child does. The worker empties its message port with `receiveMessageOnPort` at the start of each tick, before it reads the log. So a token is known before any output that could hold it.
- **One place for `end`.** Every path that closes a run goes through `writeTerminal` in `runner.ts`: normal, refused, thrown, signalled, lease lost and the later close of a killed run. Call `endSteps` there, after the early return for `signalClosedRuns` and before `writeRunRecord`. `outcome` is `completed` for the converged reason, `awaiting-decision`, `refused` when `exit.refusal` is set, else `failed`. `reason` is the refusal cause or the exit reason for the last two and absent for the others. When the run folder has no `events.jsonl`, `endSteps` does nothing and creates no file. This is the normal case for a run with steps off, for a runtime without a reader and for a run refused before the file was made. It opens the file without following links and leaves a file that is not regular alone.
- **Arguments.** Codex: before the last argument `-`, add `--json`, `-o`, the answer path, `-c` and `model_reasoning_summary=auto`. Claude Code: add `--settings` with `{"showThinkingSummaries":true}` at the end, only when no `--settings` stands there. OpenCode: add `--thinking` before the last argument, the prompt. A Codex line that does not end in `-` is left alone and `outputFormat` stays absent, so a command line this code does not know keeps today's behaviour.
- **Sandboxes.** There the Codex path is `SANDBOX_LINEAGE_DIR/final-answer.txt`. After a clean run the file is downloaded and written to `finalAnswerPath`. A failed download is not an error, because the last message is the second source.
- **What must not change.** The builders in `system-deep-loop`, `EXECUTOR_ADAPTER_CAPABILITIES`, `finalAnswerText`, the login probe, `stdout.log` and who writes it, `RunProgress`, the payload contract number and every exit code of today.

### The follow command

`bots show <bot> --follow [--run <run-id>] [--after <seq>] [--jsonl] [--repo <path>] [--skilled-tree <path>]`

Which run: `--run`, else the run in flight, else the newest record of this bot in this repository. The choice is made once. The command does not move to a later run.

While the run lives and neither `stdout.log` nor `events.jsonl` is there, it waits. When `stdout.log` is there and `events.jsonl` is not, no steps are kept and it stops.

**With `--jsonl`**, stdout carries the lines of the file and nothing else. Each line is byte for byte the line in the file, printed only when it is whole and parses. `--after <seq>` prints records with a higher `seq` only. Every other word goes to stderr.

**Without `--jsonl`**, stdout starts with `run <run-id> of <bot>: <kind>, <model>`, the model only when known. Then each record prints one block. A row is the local time as `HH:MM:SS`, two spaces, a word padded to 9 characters and the text. A further line is indented 19 spaces. No colour.

| Record | Word | Text |
|--------|------|------|
| `task` | `task` | the first 5 lines |
| `thinking` | `thinking` | the text. For `withheld`, once per run: `this model does not share its thinking` |
| `say` | `says` | the text |
| `tool`, `running` | `start` | `<kind>: <title>` |
| `tool`, ended | its state | `<kind>: <title>`, then ` (exit 1, 4.2s, <why>)` with the parts that exist. Then the last 10 lines of output. Then per file `<change> <path>` and the first 40 lines of its patch. A cut names its size: `(12 more lines)` |
| `plan` | `plan` | `1 of 3 done, now: <item>`. The second part only when one item is `now` |
| `usage` | `usage` | `in 1200, out 300, thinking 40, $0.0021` with the parts that exist |
| `note` | `note` | `<level>: <text>` |
| `gap` | `gap` | `line-too-long`: `a line was too long to read`. `file-full`: `the steps file is full`. `recorder-behind`: `the recorder fell behind`. `recorder-stopped`: `the recorder stopped`. `unread`: `some output could not be read`. With `(<count>)` when there is one |
| `end` | `end` | `completed` or `awaiting-decision`, else `<outcome>: <reason>` |

A type the reader does not know prints nothing. A later record of a tool that lacks its title uses the title of the first.

| Exit | When | First line on stderr |
|------|------|----------------------|
| 0 | The `end` record was read, whatever the outcome of the run. Also on SIGINT, on SIGTERM and when the reader of stdout goes away | none |
| 1 | The runner is gone and the file has no `end` | `bots: follow-incomplete: run <run-id> has no end and its runner is gone` |
| 1 | The file cannot be read any more after the start | `bots: steps-unreadable: <error code>` |
| 2 | Wrong use, as listed below | `bots: <message>`, then the short help |
| 2 | No such bot | `bots: no bot named <name>` |
| 2 | Inside a bot run | `bots: child-read-refused: show --follow prints the steps of a run and runs no form inside a bot run` |
| 4 | The bot never ran | `bots: no-runs: <bot>` |
| 4 | `--run` names no run of this bot | `bots: run-unknown: <run-id>` |
| 4 | An old run, a run with steps off or a runtime without steps | `bots: steps-not-kept: No steps were kept for this run.` |
| 4 | The file is a link or not a regular file | `bots: steps-file-refused: <run-id>` |
| 4 | The first record has a higher `v` | `bots: steps-version-unsupported: <v>` |
| 4 | Any refusal `bots show` gives today for the repository | as today |
| 70 | An internal error | `bots: <message>` |

Wrong use: `--run`, `--after` and `--jsonl` without `--follow` say `--<name> needs --follow`. `--follow` with `--json` or `--answered` says `--follow takes no --<name>`. A bad value says `--run takes a run id` or `--after takes a whole number`. With `--json` on the line the answer is the usage object on stdout, as for every verb.

An older `bots` answers `bots: unknown option: --follow` with exit 2. That first line is how phase 005 knows a runtime without a live view.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `finalAnswerText` in `dispatch.ts` | Reads the answer in the run, in `readRunAnswer` and in the login probe | Unchanged for the probe. The other two call `runAnswerText` | `rg -n 'finalAnswerText\(' lib` prints the definition, the probe and `runAnswerText` |
| `scanRunOutput` in `runner.ts` | Cleans every file in the run folder | Its walk is unchanged and now also meets `events.jsonl` and `final-answer.txt`. `scanForms` adds the JSON-escaped form of every value | Runner test 3 and T059 |
| `writeTerminal` in `runner.ts` | Writes the one record of a run | Calls `endSteps` first | Runner tests 1, 2 and 8 |
| `NO_RETRY_FAILURES` in `request-drain.ts` | Failures that are never run again | Add `answer-unreadable` | The quarantine table test |
| `run-cost.ts` | Prices the Codex `turn.completed` event | Unchanged. It starts to see such events | Runner test 9 |
| `posture.ts` | Refuses a kind whose format is not readable | Not a consumer. The table keeps `text` for Codex | `posture.vitest.ts` stays green |
| Delivery, chat and memory | Read the answer text | Not a consumer of steps | Runner test 7 |

Invariant for secrets: a value the runner knows never stands in `events.jsonl` in any form listed above. Adversarial cases: a colour code inside, an invisible character inside, the cut point inside, wrapped base64, several lines, line numbers before each line, a value in an id, a path, a model name or a number field, and a token made after the start.
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup takes the baseline. Implementation builds units A, C and D beside each other, then unit B. Verification runs the whole gate and then the three paid runs. `tasks.md` owns the ordered work and its state.

### Units and their files

A unit changes only its own files. A builder who needs another unit's file stops and says so.

| Unit | Content | It alone may change | Starts |
|------|---------|---------------------|--------|
| A | Readers and cleaning | `lib/run-steps.ts`, `tests/run-steps.vitest.ts`, `tests/fixtures/run-steps/`, `vitest.config.ts` | After phase 001 |
| B | Recorder and runner | `lib/run-steps-recorder.ts`, `lib/runner.ts`, `lib/run-record.ts`, `lib/request-drain.ts`, `tests/run-steps-recorder.vitest.ts`, `tests/run-steps-runner.vitest.ts`, `tests/request-queue.vitest.ts`, `tests/secrets.vitest.ts` | After A and C |
| C | Arguments, answer, side effects, switch | `lib/dispatch.ts`, `lib/sandbox.ts`, `lib/gateway.ts`, `lib/stuck-judge.ts`, `lib/tool-result-scan.ts`, `lib/definition.ts`, `lib/repo-config.ts`, the Codex stub, the new tool-result fixture and the six test files named in `spec.md` | At once |
| D | The command, contracts and documents | `.skilled/bin/bots.cjs`, `lib/run-follow.ts`, the header comment of `lib/run-control.ts`, `tests/run-follow.vitest.ts`, `tests/cli-follow.vitest.ts`, the golden file, the four contracts, the two closed spec lines and the documents of T039 and T040 | At once. Its type import needs A for the typecheck |

Paths in this table start at `runtime/` unless they start with a dot. Phase 002 edits `USER-GUIDE.md` and `ARCHITECTURE.md` too, so `../shared-contract.md` section 5 holds for T039 and T040.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | `run-steps` 13 tests, `run-follow` 7 tests, 13 `live steps` tests in six files | Vitest |
| Integration | `run-steps-recorder` 6 tests, `run-steps-runner` 10 tests, `cli-follow` 8 tests, all with stubs and temp folders | Vitest |
| Live | One short paid run each for Codex, Claude Code and OpenCode | The real CLIs, by the lead only |

Each new test name stands in `tasks.md`. A test beyond that list needs a real risk no listed test catches.

### Paid test runs

The operator approved one run per runtime (`../decision-record.md`, Q003). Only the lead starts them. A builder never does. A second run of the same runtime needs a new yes.

Cost bound: 180 seconds and one short prompt per run. Expected cost is under $0.05 for Codex, under $0.50 for Claude Code and under $0.05 for OpenCode. These are estimates. Only the time is enforced. Under a subscription login no money is charged.

Start them in a plain terminal. A bot run started from a session of the same CLI is refused by the recursion guard, so the Claude Code run cannot start from inside Claude Code. The scratch folder keeps all state away from the operator's bots.

Run this block once. The tasks then call `live_run` with one line each.

```bash
W=/Users/michelkerkmeester/worktrees/public/795-live-run-view
S=$(mktemp -d)
mkdir -p "$S/skilled/.skilled/skills/.state" "$S/checkout/bots"
git init -q "$S/skilled" && git init -q "$S/checkout"
printf '.skilled/skills/.state/*/*\n' > "$S/skilled/.gitignore"
printf 'one\ntwo\nthree\n' > "$S/checkout/notes.txt"
printf '{"identity":"acme/live-steps","stateRoot":"%s/state"}\n' "$S" > "$S/checkout/bots/config.json"
live_bot() { mkdir -p "$S/checkout/bots/$1"; printf -- '---\nid: %s\ntrigger: {kind: manual}\nruntime: {kind: %s, model: %s}\nisolation: shared\nsandbox: read-only\nmemory: false\ndelivery: local-only\nbudget: {maxDurationMinutes: 3, timeoutSeconds: 180}\n---\nThink first about how to count lines. Then read notes.txt with one tool call and count its lines.\nEnd with exactly this line and nothing after it:\n[NEEDS-DECISION] The file has N lines. Keep it?\nPut the real number in place of N.\n' "$1" "$2" "$3" > "$S/checkout/bots/$1/BOT.md"; }
live_bot live-codex cli-codex gpt-6-luna
live_bot live-claude cli-claude-code claude-sonnet-5-5
live_bot live-opencode cli-opencode opencode-go/deepseek-v4.1-flash
git -C "$S/checkout" add -A && git -C "$S/checkout" -c user.name=live -c user.email=live@example.invalid commit -q --no-verify -m scratch
bots() { (cd "$S/checkout" && node "$W/.skilled/bin/bots.cjs" "$@" --repo "$S/checkout" --skilled-tree "$S/skilled"); }
live_run() {
  bots run "$1" --json > "$S/$1.run.json" & pid=$!
  until bots show "$1" --follow --jsonl > "$S/$1.steps.jsonl" 2> "$S/$1.err"; do kill -0 $pid 2>/dev/null || break; sleep 1; done
  wait $pid; echo "run exit $?"; tail -1 "$S/$1.steps.jsonl"
  node -e 'const c={};for(const l of require("fs").readFileSync(process.argv[1],"utf8").split("\n").filter(Boolean)){const r=JSON.parse(l);const k=r.type+(r.form?":"+r.form:"");c[k]=(c[k]||0)+1}console.log(JSON.stringify(c))' "$S/$1.steps.jsonl"
}
```

What each run must show: `run exit 5`, which means the question parked the run. The last line is an `end` record with the outcome `awaiting-decision`. The counts hold at least one `tool` and one `say`. The counts also say whether thinking came as `summary`, as `text`, as `withheld` or not at all. That answer goes into `../spec.md` section 4 by the lead. Any thinking answer passes, because it is a finding and not a target.

Afterwards run `rm -rf "$S"`.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Phase 001, `createSecretRedactor` | Internal | Yellow, planned | Units A and B wait |
| `tsx` 4.22.4 | Internal, already installed | Green | The worker cannot load a `.ts` file |
| Logins of `codex`, `claude` and `opencode` on this Mac | External | Yellow, not checked | Only the paid runs wait. An empty provider account ends as `provider-unavailable`. Report it and do not run again |

No new package.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: a real Codex run ends `answer-unreadable`, or a run ends otherwise than it did before
- **Procedure**: for one repository at once, set `"live_steps": false` in `bots/config.json`. For good, revert the commits of this phase. Old `events.jsonl` files are ignored and leave with their run folders. A run record with `outputFormat` stays readable for older code, which keeps keys it does not know
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
001 ──► A ──┐
        C ──┼──► B ──► Verification ──► paid runs
        D ──┴────────► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | 001 for units A and B | A, B, C, D |
| Units A, C and D | Setup | B and Verification |
| Unit B | A and C | Verification |
| Verification | All units | The paid runs, then phases 004 and 005 |
<!-- /ANCHOR:phase-deps -->
