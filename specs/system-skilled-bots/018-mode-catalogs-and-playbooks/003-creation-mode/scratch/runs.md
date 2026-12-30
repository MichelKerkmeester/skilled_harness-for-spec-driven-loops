# Runs - m-creation r1

One row per scenario run in the lane (block-lane), new and old. All run from the repository root.

| Id | Verdict | Proof line from the lane output |
|---|---|---|
| BOT-260 | PASS | `FAIL: acceptance-invalid: bots/pb-acc/acceptance.json: expect.outcome must be completed, awaiting-decision or refused` with `exit=1`, after a first run with `PASS: acceptance: bots/pb-acc/acceptance.json states what one run of pb-acc should produce` and `exit=0` |
| BOT-261 | PASS | `FAIL: workflow.needs-cycle: bots/pb-pair.workflow.yaml: needs-cycle (one -> two -> one)` with `exit=1`, after a first run with `PASS: workflow-chain: bots/pb-pair.workflow.yaml: the drain follows 2 step(s) from one under the step cap of 8, once an operator approves the file's sha256` and `exit=0` |
| BOT-262 | PASS | `PASS: definition: bots/note-digest/BOT.md parses as note-digest` with no `FAIL:` line and `exit=0`, after `tail` printed `Summarize the notes folder in five lines.` |
| BOT-009 | PASS | first check `FAIL: definition.id-invalid: bots/pb-digest/BOT.md: id-invalid` with `exit=1`, second check `PASS: definition: bots/pb-digest/BOT.md parses as pb-digest` with `exit=0` |
| BOT-010 | PASS | `FAIL: folder-id-mismatch: bots/pb-folder/BOT.md: folder pb-folder differs from id pb-other`, `FAIL: budget.timeoutSeconds-out-of-bounds: bots/pb-long/BOT.md: budget.timeoutSeconds-out-of-bounds (Too big: expected number to be <=3600)` and `FAIL: isolation-undeclared: bots/pb-noiso/BOT.md: declare isolation in BOT.md or defaultIsolation in bots/config.json`, each run `exit=1`, strict run identical |
| BOT-011 | PASS | `bots: pb-native refused before dispatch (posture-refused): executor-kind-native: a native child inherits the full environment` with `exit=4`, one records line for pb-native, `ls: cannot access '.../acct/stub-receipts': No such file or directory` |

Try-out blocks (not scenarios, under /srv/agents/lead/m-creation/try/):

| File | What it showed |
|---|---|
| try1.md | acceptance pass and bad-outcome refusal lines; workflow pass lines and needs-cycle refusal line (later became BOT-260 and BOT-261) |
| try2.md | a fill through a link whose name mismatches the recipe name refuses `recipe-name-mismatch` exit 2; the gate over a folder holding only a link prints `FAIL: recipes-missing` exit 2 |
| try3.md | `recipe-instantiate.cjs` FILLS through a linked recipe folder whose name matches: `WROTE: .../bots/nightly-report/BOT.md`, checker pass lines, `COMMAND:` lines, `exit=0` |
| try4.md | the BOT-262 end-state block: body line replaced, checker `exit=0` with no `FAIL:` line |
