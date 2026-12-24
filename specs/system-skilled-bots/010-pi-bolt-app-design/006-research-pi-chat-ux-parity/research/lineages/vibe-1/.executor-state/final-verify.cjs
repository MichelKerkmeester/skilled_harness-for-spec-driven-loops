const fs = require('fs');
const path = require('path');
const L = process.argv[2];
const results = [];
function check(name, ok, detail) { results.push({ name, ok: !!ok, detail: detail === undefined ? '' : String(detail) }); }

const statePath = path.join(L, 'deep-research-state.jsonl');
const lines = fs.readFileSync(statePath, 'utf8').split(/\r?\n/).filter((l) => l.trim());
const records = [];
let parseError = null;
lines.forEach((l, i) => { try { records.push(JSON.parse(l)); } catch (e) { parseError = `line ${i + 1}: ${e.message}`; } });
check('state projection parses', !parseError, parseError || `${records.length} rows`);

const iterations = records.filter((r) => r && r.type === 'iteration');
check('exactly 2 iteration records', iterations.length === 2, `count=${iterations.length}`);
const iterNums = iterations.map((r) => r.iteration).sort((a, b) => a - b);
check('iteration values are {1,2}', JSON.stringify(iterNums) === '[1,2]', JSON.stringify(iterNums));
check('iteration values are integers', iterations.every((r) => Number.isInteger(r.iteration)), '');
const routeProof = ['target_agent', 'resolved_route', 'agent_definition_loaded', 'mode'];
check('route proof fields on every iteration record', iterations.every((r) => routeProof.every((f) => r[f] !== undefined)), '');

const SYNTH = new Set(['synthesis_complete', 'phase_synthesis_complete', 'synthesis']);
let terminalIndex = -1;
records.forEach((r, i) => { if (r && r.type === 'event' && typeof r.event === 'string' && SYNTH.has(r.event)) terminalIndex = i; });
check('terminal synthesis row exists', terminalIndex >= 0, `index=${terminalIndex}`);
const terminal = terminalIndex >= 0 ? records[terminalIndex] : null;
check('terminal event is synthesis_complete', terminal && terminal.event === 'synthesis_complete', terminal && terminal.event);
const sr = terminal && terminal.stopReason;
check('stopReason is maxIterationsReached', sr === 'maxIterationsReached', String(sr));
const letters = String(sr || '').toLowerCase().replace(/[^a-z]/g, '');
check('isMaxIterationsStopReason (letters start with maxiteration)', letters.startsWith('maxiteration'), letters);
const STOP_REASONS = ['converged', 'maxIterationsReached', 'blockedStop', 'manualStop', 'error', 'stuckRecovery', 'userPaused', 'maxDurationReached'];
check('stopReason in workflow enum', STOP_REASONS.includes(sr), '');

const config = JSON.parse(fs.readFileSync(path.join(L, 'deep-research-config.json'), 'utf8'));
const cap = config.maxIterations;
const distinct = new Set(iterations.map((r) => (Number.isInteger(r.iteration) ? r.iteration : Number(r.run))).filter((n) => Number.isInteger(n)));
check('cap stop proven: distinct iterations >= config cap', Number.isInteger(cap) && cap > 0 && distinct.size >= cap, `distinct=${distinct.size} cap=${cap}`);
const afterTerminal = records.slice(terminalIndex + 1).filter((r) => r && r.type === 'iteration');
check('no iteration row after the terminal row', afterTerminal.length === 0, `after=${afterTerminal.length}`);
check('terminal row carries a parseable timestamp', terminal && typeof terminal.timestamp === 'string' && !isNaN(Date.parse(terminal.timestamp)), terminal && terminal.timestamp);
check('last synthesis outcome is not synthesis_incomplete', !(terminal && terminal.event === 'synthesis_incomplete'), '');

const iterDir = path.join(L, 'iterations');
const diskNumbers = fs.readdirSync(iterDir).map((n) => /^iteration-(\d+)\.md$/.exec(n)).filter(Boolean).map((m) => parseInt(m[1], 10)).sort((a, b) => a - b);
check('iteration files on disk are exactly [1,2]', JSON.stringify(diskNumbers) === '[1,2]', JSON.stringify(diskNumbers));
check('no duplicate iteration files', diskNumbers.length === new Set(diskNumbers).size, '');

const research = fs.readFileSync(path.join(L, 'research.md'), 'utf8');
check('research.md non-empty', research.trim().length > 0, `${research.length} bytes`);
check('research.md has ## Supported Claims heading', /^## Supported Claims\s*$/m.test(research), '');
check('research.md has ## Non-Claims heading', /^## Non-Claims\s*$/m.test(research), '');

check('config status is complete', config.status === 'complete', config.status);
check('config sessionId matches lineage', (config.lineage && config.lineage.sessionId) === 'fanout-vibe-1-1798060095932-6ve8hx' || config.sessionId === 'fanout-vibe-1-1798060095932-6ve8hx', JSON.stringify(config.lineage || config.sessionId));

for (const f of ['findings-registry.json', 'deep-research-dashboard.md', 'deep-research-strategy.md']) {
  const p = path.join(L, f);
  check(`${f} exists and is non-empty`, fs.existsSync(p) && fs.statSync(p).size > 0, fs.existsSync(p) ? `${fs.statSync(p).size} bytes` : 'missing');
}

for (const [n, expected] of [[1, 15], [2, 14]]) {
  const p = path.join(L, 'deltas', `iter-00${n}.jsonl`);
  const content = fs.readFileSync(p, 'utf8');
  const dlines = content.split(/\r?\n/).filter((l) => l.trim());
  let ok = true; let err = '';
  const parsed = [];
  dlines.forEach((l, i) => { try { parsed.push(JSON.parse(l)); } catch (e) { ok = false; err = `line ${i + 1}: ${e.message}`; } });
  const findings = parsed.filter((r) => r.type === 'finding').length;
  const first = parsed[0] || {};
  check(`delta iter-00${n}: ${expected} lines, all valid JSON, no placeholders`, ok && dlines.length === expected && !content.includes('@@PI@@'), `lines=${dlines.length} findings=${findings} ${err}`);
  check(`delta iter-00${n} line 1 is the iteration record`, first.type === 'iteration' && first.iteration === n, `type=${first.type} iteration=${first.iteration}`);
  check(`delta iter-00${n} findingsCount matches finding rows`, first.findingsCount === findings, `findingsCount=${first.findingsCount} rows=${findings}`);
}

for (const n of [1, 2]) {
  const p = path.join(L, 'evidence', `iter-00${n}.json`);
  check(`evidence iter-00${n}.json exists and is non-empty`, fs.existsSync(p) && fs.statSync(p).size > 0, fs.existsSync(p) ? `${fs.statSync(p).size} bytes` : 'missing');
}

const registry = JSON.parse(fs.readFileSync(path.join(L, 'findings-registry.json'), 'utf8'));
const regKeys = Object.keys(registry);
let regFindingCount = 0;
for (const k of regKeys) { const v = registry[k]; if (Array.isArray(v)) regFindingCount += v.length; else if (v && typeof v === 'object') regFindingCount += Object.keys(v).length; }
check('findings registry reflects recorded findings', regFindingCount > 0, `top-level keys=${regKeys.join(',')} entries~${regFindingCount}`);

for (const f of ['iterations/iteration-001.md', 'iterations/iteration-002.md', 'research.md', 'deltas/iter-001.jsonl', 'deltas/iter-002.jsonl', 'frontier-focus.txt']) {
  const c = fs.readFileSync(path.join(L, f), 'utf8');
  const count = (c.match(/\u2014/g) || []).length;
  check(`no em dash in ${f}`, count === 0, `count=${count}`);
}

let fail = 0;
for (const r of results) { if (!r.ok) fail += 1; console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.detail ? '  [' + r.detail + ']' : ''}`); }
console.log(`\n${results.length - fail}/${results.length} checks passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);
