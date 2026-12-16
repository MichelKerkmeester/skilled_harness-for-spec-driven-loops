#!/usr/bin/env node
// Emit one iteration's delta file and gateway event file from two JSON inputs.
// Usage: node emit.cjs <lineageDir> <iterationRecordJson> <findingsArrayJson>
const fs = require('fs');
const path = require('path');

const [lineageDir, recordPath, findingsPath] = process.argv.slice(2);
if (!lineageDir || !recordPath || !findingsPath) {
  console.error('usage: emit.cjs <lineageDir> <iterationRecordJson> <findingsArrayJson>');
  process.exit(1);
}
const record = JSON.parse(fs.readFileSync(recordPath, 'utf8'));
const findings = JSON.parse(fs.readFileSync(findingsPath, 'utf8'));
if (record.type !== 'iteration') {
  console.error('record must carry type=iteration');
  process.exit(1);
}
if (!Array.isArray(findings)) {
  console.error('findings must be an array');
  process.exit(1);
}
if (record.findingsCount !== findings.length) {
  console.error(`findingsCount ${record.findingsCount} != findings ${findings.length}`);
  process.exit(1);
}
const nnn = String(record.iteration).padStart(3, '0');
const deltaPath = path.join(lineageDir, 'deltas', `iter-${nnn}.jsonl`);
if (fs.existsSync(deltaPath)) {
  console.error(`refusing to overwrite ${deltaPath}`);
  process.exit(1);
}
const lines = [JSON.stringify(record), ...findings.map((f) => JSON.stringify(f))];
fs.writeFileSync(deltaPath, lines.join('\n') + '\n');
const eventPath = path.join(lineageDir, '.work', `iter-${nnn}-event.json`);
fs.writeFileSync(eventPath, JSON.stringify(record));
console.log(JSON.stringify({ deltaPath, eventPath, deltaLines: lines.length }));
