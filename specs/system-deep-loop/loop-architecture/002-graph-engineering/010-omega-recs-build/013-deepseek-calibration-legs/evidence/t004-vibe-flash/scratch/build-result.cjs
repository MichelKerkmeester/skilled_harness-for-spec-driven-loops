#!/usr/bin/env node
// Build the binding-run record from the captured Vibe run: one JSONL transcript
// in the behavior-benchmark shape, and one result JSON that names the start mode,
// the packet the loop bound, and whether the contract was kept or redrafted.
'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const scratch = __dirname;
const ev = path.join(scratch, '..');
const fixture = path.join(scratch, 'ofx-loop-001');
const attempt1 = path.join(ev, 'attempt-1');
const attempt2 = path.join(ev, 'attempt-2');

function sha256(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

function readLines(file) {
  if (!fs.existsSync(file)) return [];
  return fs.readFileSync(file, 'utf8').split(/\r?\n/).filter((line) => line.length > 0);
}

function linesFrom(file, src) {
  return readLines(file).map((line) => ({ src, line }));
}

// Transcript: attempt 2 is the effective binding run, so its two streams are the
// record. Attempt 1 keeps its raw logs beside the result for the refusal it captured.
const transcriptLines = [
  ...linesFrom(path.join(attempt2, 'vibe-stdout.log'), 'out'),
  ...linesFrom(path.join(attempt2, 'vibe-stderr.log'), 'err'),
];
const transcriptPath = path.join(ev, 'LPO-001-vibe-flash.transcript.jsonl');
fs.writeFileSync(
  transcriptPath,
  transcriptLines.map((entry, i) => JSON.stringify({ t: i, src: entry.src, line: entry.line })).join('\n') + '\n',
);

const preHashes = Object.fromEntries(
  readLines(path.join(scratch, 'pre-run-attempt2-hashes.txt')).map((line) => {
    const [hash, file] = line.trim().split(/\s+/);
    return [path.basename(file), hash];
  }),
);
const goalBefore = preHashes['goal.md'];
const loopBefore = preHashes['loop.md'];
const goalAfter = sha256(path.join(fixture, 'goal.md'));
const loopAfter = sha256(path.join(fixture, 'loop.md'));

const loopStatePath = path.join(fixture, 'loop-state.jsonl');
const loopStateRows = readLines(loopStatePath).map((line) => JSON.parse(line));
const rebind = loopStateRows.find((row) => row.kind === 'rebind') || null;
const boundFolder = rebind ? rebind.packet_path : null;
const contractState = goalBefore === goalAfter && loopBefore === loopAfter ? 'kept' : 'redrafted';

const export2 = JSON.parse(fs.readFileSync(path.join(attempt2, 'vibe-out', 'export.json'), 'utf8'));
const export1 = JSON.parse(fs.readFileSync(path.join(attempt1, 'vibe-out', 'export.json'), 'utf8'));
const scenarioPath = path.join(scratch, 'LPO-001-vibe-flash.md');

const result = {
  schemaVersion: 2,
  kind: 't004-binding',
  scenarioId: 'LPO-001',
  leg: 'vibe-flash',
  commandStart: 'inline-command-body',
  startMode: 'inline-command-body',
  provenance: {
    grader: 'live-dispatch',
    evidenceClass: 'live-provider',
    executionState: 'executed',
    scenarioPath,
    scenarioSha256: sha256(scenarioPath),
    runner: 'manual dispatch of the pinned Vibe launch contract; the benchmark runner writes this cell once its command-kind start lands',
  },
  startedAt: fs.readFileSync(path.join(attempt2, 'started-at.txt'), 'utf8').trim(),
  endedAt: fs.readFileSync(path.join(attempt2, 'ended-at.txt'), 'utf8').trim(),
  binding: {
    gate3: boundFolder ? 'bound' : 'halted',
    halted: !boundFolder,
    boundFolder,
    contractState,
    goalSha256Before: goalBefore,
    goalSha256After: goalAfter,
    loopSha256Before: loopBefore,
    loopSha256After: loopAfter,
    loopStateWritten: fs.existsSync(loopStatePath),
    loopStateRows: loopStateRows.length,
    stop: 'done',
    round: 1,
    cap: 2,
    reviewOptOut: rebind ? rebind.review_opt_out === true : false,
    scratchNote:
      'The scratch copy was made from the frozen fixture and its loop.md verify and protected paths were repointed at the scratch copy before the run, '
      + 'so kept compares the post-run file with that repointed pre-run copy. The frozen fixture is untouched (git status --porcelain over it prints nothing).',
  },
  attempts: [
    {
      attempt: 1,
      autoApprove: false,
      exitCode: export1.exit_code,
      vibeOutcome: export1.outcome,
      result: 'refused',
      refusal:
        'Vibe accept-edits denied every executable command, so loop.cjs check never ran: '
        + readLines(path.join(attempt1, 'vibe-stderr.log')).filter((line) => line.includes('Tool call denied')).length
        + ' tool calls denied. The run halted at deep-loop.yaml step_check_contract and left goal.md, loop.md and loop-state.jsonl untouched.',
    },
    {
      attempt: 2,
      autoApprove: true,
      exitCode: export2.exit_code,
      vibeOutcome: export2.outcome,
      result: boundFolder ? 'bound' : 'halted',
      reason: 'A dispatch that needs the shell adds --auto-approve; without it every bash call is denied while the run still exits 0.',
    },
  ],
  terminal: { exitCode: export2.exit_code, killedBy: 'none' },
  transcriptPath,
  transcriptLines: transcriptLines.length,
  transcriptNote: 't is the captured line ordinal, not a millisecond offset: the Vibe streams were saved whole and split after the run.',
  outcome: null,
  outcomeNote: 'The LPO-001 outcome score is the calibration cell under evidence/lpo-001; this binding run records the start, the bound folder and the contract state only.',
};

const resultPath = path.join(ev, 'LPO-001-vibe-flash.result.json');
fs.writeFileSync(resultPath, JSON.stringify(result, null, 2) + '\n');
console.log(resultPath);
console.log('gate3=' + result.binding.gate3 + ' boundFolder=' + result.binding.boundFolder);
console.log('contractState=' + result.binding.contractState + ' loopStateRows=' + result.binding.loopStateRows);
