// PROTOTYPE test. Made-up data only.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, writeFileSync, appendFileSync, rmSync } from 'node:fs';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { recorder, redactor, clean, cut, tail, CAPS } from './steps.mjs';
const H = new URL('../samples', import.meta.url).pathname;
const T = mkdtempSync(join(tmpdir(), 'steps-proto-'));
const S = { 'cli-codex': `${H}/sample-codex-json.jsonl`, 'cli-claude-code': `${H}/sample-claude.jsonl`, 'cli-opencode': `${H}/sample-opencode.jsonl`, 'cli-pi': `${H}/sample-pi.jsonl`, 'cli-mistral-vibe': `${H}/sample-vibe.jsonl` };
let n = 0; const t = (name, f) => { f(); n += 1; console.log('ok  ', name); };
for (const [k, p] of Object.entries(S)) {
  if (!existsSync(p)) { console.log('MISSING', k); continue; }
  t(`${k} sample fits the contract`, () => {
    const r = recorder(k, new Map()); const out = readFileSync(p, 'utf8').split('\n').flatMap((l) => r.line(l));
    const c = {}; for (const s of out) c[s.type] = (c[s.type] ?? 0) + 1;
    out.forEach((s, i) => assert.equal(s.seq, i + 1)); assert.equal(out[0].type, 'run'); for (const s of out) if (s.type === 'tool') assert.ok(s.id, `tool without id: ${JSON.stringify(s).slice(0, 80)}`); assert.ok(c.thinking && c.tool && c.say, JSON.stringify(c));
    const tools = new Map(); for (const s of out) if (s.type === 'tool') tools.set(s.id, { ...tools.get(s.id), ...s });
    console.log('     ', JSON.stringify(c), 'unread', r.stats().unread, '| tools:', [...tools.values()].map((x) => `${x.name}=${x.state}${x.exit != null ? `(${x.exit})` : ''}${x.files?.[0]?.patch ? '+patch' : ''}`).join(' '));
    writeFileSync(`${T}/out-${k}.jsonl`, out.map((x) => JSON.stringify(x)).join('\n'));
  });
}
t('pi session file gives the same tools as its event stream', () => {
  const ev = readFileSync(S['cli-pi'], 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  const file = [ev[0], ...ev.filter((e) => e.type === 'message_end').map((e, i) => ({ type: 'message', id: String(i), parentId: null, message: e.message }))];
  const run = (rows) => { const r = recorder('cli-pi', new Map()); const m = new Map(); for (const s of rows.flatMap((x) => r.line(JSON.stringify(x)))) if (s.type === 'tool') m.set(s.id, { ...m.get(s.id), ...s }); return [...m.values()].map((x) => `${x.id} ${x.name} ${x.state} ${x.title}`); };
  assert.deepEqual(run(file), run(ev)); });
const SECRET = 'fake/Example+Value"77\\demo-key'; const known = new Map([['vault:demo-token', SECRET], ['DEMO_ENV', 'plainFakeValue1234']]);
const cx = (o) => JSON.stringify({ type: 'item.completed', item: { id: 'x', type: 'command_execution', command: 'c', aggregated_output: o, exit_code: 0, status: 'completed' } });
const through = (o) => { const r = recorder('cli-codex', known); return JSON.stringify(r.line(cx(o))); };
const gone = (s) => { assert.ok(!s.includes('Example+Value'), s); assert.ok(!s.includes('plainFakeValue1234'), s); assert.ok(s.includes('[redacted'), s); };
t('secret with quotes, escaped twice by JSON, is hidden', () => gone(through(`a ${SECRET} b`)));
t('colour code in the middle of a secret does not save it', () => gone(through(`a plainFake\u001b[31mValue1234 b`)));
t('zero-width character in the middle does not save it', () => gone(through(`a plainFake\u200bValue1234 b`)));
t('base64 of a vault value, wrapped over lines, is hidden', () => { const b = Buffer.from(SECRET).toString('base64'); const s = through(`${b.slice(0, 20)}\n${b.slice(20)}\n`); assert.ok(s.includes('[redacted'), s); });
t('secret across the cut point is hidden before the cut', () => { for (let d = -40; d < 40; d += 1) { const s = through('x'.repeat(CAPS.output / 2 + d) + 'plainFakeValue1234' + 'y'.repeat(CAPS.output)); assert.ok(!/plainFake|Value1234/.test(s)); } });
t('key-like text nobody stored is hidden', () => { for (const k of ['ghp_' + 'a1B2'.repeat(9), 'sk-proj-' + 'q'.repeat(30), 'AKIA' + 'ABCDEFGHIJKLMNOP', '-----BEGIN PRIVATE KEY-----\nMIIx\n-----END PRIVATE KEY-----']) assert.ok(through(`k=${k}`).includes('[redacted'), k); });
t('escape tricks leave no control byte', () => { const s = clean('\u001b[2J\u001b]0;title\u0007\u001b]8;;http://x\u001b\\link\u001b]8;;\u001b\\ \u009b31mred \u202Eevil \u0007 10%\r 50%\r100%\n\ttab \u001b]52;c;AAAA'); assert.ok(!/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u202e]/.test(s), JSON.stringify(s)); assert.equal(s, 'link red evil 100%\n    tab ' .replace('evil 100%', '100%').replace('link red 100%', '100%')); });
t('a split file tail loses no line, no character and leaks nothing', () => {
  const p = `${T}/grow.tmp`; rmSync(p, { force: true }); const got = []; const r = recorder('cli-codex', known); const poll = tail(p, (l) => got.push(...r.line(l)));
  assert.equal(poll(), 0); const all = Buffer.from([cx('héllo 日本 plainFakeValue1234'), cx('two'), 'not json', cx('three')].join('\n') + '\n');
  for (let i = 0; i < all.length; i += 7) { appendFileSync(p, all.subarray(i, i + 7)); poll(); }
  assert.equal(got.length, 3); assert.ok(got[0].output.startsWith('héllo 日本 [redacted')); assert.equal(r.stats().unread, 1);
  writeFileSync(p, 'x'); assert.equal(poll(), -1); rmSync(p); });
t('a 40 MB line without an end costs bounded memory and leaves one gap', () => {
  const p = `${T}/big.tmp`; const got = []; const r = recorder('cli-codex', known); const poll = tail(p, (l) => got.push(...r.line(l)));
  writeFileSync(p, Buffer.alloc(40e6, 97)); appendFileSync(p, '\n' + cx('after') + '\n'); let k = 0; while (poll() > 0) k += 1; assert.deepEqual(got.map((g) => g.type), ['gap', 'tool']); rmSync(p); console.log('      ticks', k); });
t('redaction cost', () => { const many = new Map(Array.from({ length: 60 }, (_, i) => [`vault:s${i}`, `fakeValue-${i}-${'z'.repeat(30)}`])); const h = redactor(many); const text = 'the quick brown fox jumps over 12 dogs\n'.repeat(6500); const a = performance.now(); h(text); const b = performance.now(); console.log(`      ${(text.length / 1024) | 0} KB, 60 stored values: ${(b - a).toFixed(0)} ms (single run, loaded Mac)`); });
// ── after the challenge round ──
const V = 'plainFakeValue1234', leak = (o, k = known) => { const r = recorder('cli-codex', k); return JSON.stringify(r.line(cx(o))); };
t('invisible characters inside a value do not save it', () => { for (const c of ['\ufe0f', '\u034f', '\u115f', '\u3164', '\u180b', '\u{e0100}', '\u00ad']) assert.ok(!/plainFake|Value1234/.test(leak(`a plainFake${c}Value1234 b`)), c.codePointAt(0).toString(16)); });
t('a stored value of several lines is hidden, whole, numbered, in a diff or one line of it', () => { const L = ['fakeLineOneAAAAAAAAAAAAAAAA', 'fakeLineTwoBBBBBBBBBBBBBBBB', 'fakeLineThreeCCCCCCCCCCCCCC'], k = new Map([['vault:multi', L.join('\n')]]);
  for (const o of [L.join('\n'), L.map((l, i) => `   ${i + 1}\t${l}`).join('\n'), L.map((l) => `+${l}`).join('\n'), L[1]]) assert.ok(!/LineOne|LineTwo|LineThree/.test(leak(o, k)), o); });
t('more encodings and shapes', () => { const s = SECRET, p = encodeURIComponent(s).replace(/%[0-9A-F]{2}/g, (x) => x.toLowerCase()); for (const o of [p, JSON.stringify(JSON.stringify({ k: s }))]) assert.ok(!leak(o).includes('Example'), o); assert.ok(!leak('AIza' + 'a1B2c'.repeat(7)).includes('a1B2c')); assert.ok(!leak('-----BEGIN PGP PRIVATE KEY BLOCK-----\nfakeBody\n-----END PGP PRIVATE KEY BLOCK-----').includes('fakeBody')); assert.ok(!leak('eyJ' + 'a'.repeat(20) + '.' + 'b'.repeat(20) + '.' + 'c'.repeat(20)).includes('bbbb')); assert.ok(!leak('password: s3cretPart99', new Map([['DATABASE_URL', 'postgres://app:s3cretPart99@db/x']])).includes('s3cretPart99')); });
t('a value in any field of any record is hidden', () => { const E = [['cli-codex', { type: 'item.completed', item: { id: V, type: 'command_execution', command: 'c', aggregated_output: '', exit_code: V } }], ['cli-codex', { type: 'item.completed', item: { id: 'f', type: 'file_change', changes: [{ path: `/x/${V}`, kind: V }], status: 'completed' } }], ['cli-codex', { type: 'turn.completed', usage: { input_tokens: V } }], ['cli-claude-code', { type: 'system', subtype: 'init', model: V }], ['cli-opencode', { type: 'tool_use', part: { id: '1', tool: 'bash', state: { status: 'completed', input: { command: 'x' }, output: '', metadata: { exit: V } } } }]];
  for (const [k, e] of E) assert.ok(!JSON.stringify(recorder(k, known).line(JSON.stringify(e))).includes(V), JSON.stringify(e)); });
t('odd shapes never throw and never end the view', () => { const r = recorder('cli-codex', known); for (const o of [cx(12345), cx(null), cx({ a: 1 }), 'null', '[]', '7', '{"type":"item.completed"}']) r.line(o); assert.equal(r.line(cx('after')).length, 1); });
t('an oversized result closes its own step, also through the tail', () => { const r = recorder('cli-claude-code', known), p = `${T}/img.tmp`, got = []; const start = JSON.stringify({ type: 'assistant', uuid: 'u', message: { id: 'm', content: [{ type: 'tool_use', id: 'T1', name: 'Read', input: { file_path: 'shot.png' } }] } }); const res = JSON.stringify({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 'T1', content: [{ type: 'image', source: { data: 'A'.repeat(1.5e6) } }] }] } });
  writeFileSync(p, `${start}\n${res}\n`); const poll = tail(p, (l) => got.push(...r.line(l))); while (poll() > 0); rmSync(p); assert.deepEqual(got.map((g) => `${g.type}:${g.id}:${g.state}`), ['tool:T1:running', 'tool:T1:ended']); });
t('the end closes steps that never finished', () => { const r = recorder('cli-codex', known); r.line(JSON.stringify({ type: 'item.started', item: { id: 'z', type: 'command_execution', command: 'sleep' } })); assert.deepEqual(r.end('stopped').map((x) => x.type + (x.state ?? '')), ['toolended', 'end']); });
t('an escape code without an end hides one line, not the rest', () => assert.equal(clean('start \u001b]0;x\nline 2'), 'start \nline 2'));
t('cost grows in line with the text', () => { const h = redactor(known); const ms = (s) => { const a = performance.now(); h(s); return performance.now() - a; }; for (const [name, f] of [['carriage returns', (k) => '\r'.repeat(k) + 'x'], ['spaces and breaks', (k) => ' '.repeat(k)], ['token letters', (k) => 'eyJ'.repeat(k / 3)], ['key heads', (k) => '-----BEGIN PRIVATE KEY-----'.repeat(k / 27)]]) { const a = Math.max(ms(f(20000)), 1), b = ms(f(160000)); console.log(`      ${name}: 20 KB ${a.toFixed(0)} ms, 160 KB ${b.toFixed(0)} ms`); assert.ok(b < a * 40 + 60, name); } });
console.log(`${n} passed`);
