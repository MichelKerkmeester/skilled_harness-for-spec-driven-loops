// Research test, not app code. It checks one rule for live thoughts: text is held back while it may still
// become a secret, so the live text is always the beginning of what today's whole-text cleaning would show.
// All secret values are made up here. To run it, copy it beside runtime/lib/run-steps.ts and secret-matcher.ts,
// export bareText, secretForms and withoutLineStarts from that copy of run-steps.ts, and start it with node
// and a resolver that reads './x.js' as './x.ts'. The rule itself is the function `full`.
import { randomBytes } from 'node:crypto';
import { bareText, createStepStream, secretForms, withoutLineStarts } from './run-steps.js';
import { severalLineForms } from './secret-matcher.js';
let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648; const pick = (n: number) => Math.floor(rnd() * n);
// A test value is made here and is no real secret.
const pem = (n: number) => `line-one-of-a-made-up-value\n${Array.from({ length: n }, () => randomBytes(36).toString('base64')).join('\n')}\nlast-line-of-it`;
const known = new Map([['TOKEN', 'zq7' + randomBytes(18).toString('hex')], ['PASS', 'correct horse battery staple nine'], ['PEM', pem(24)]]);
const raw = [...known].flatMap(([n, v]) => secretForms(n, v)).map((f) => f.value);
const forms = [...new Set([...raw, ...raw.filter((f) => f.includes('\n')).flatMap(severalLineForms)])].filter((f) => f.length >= 8);
// Prefix automaton: the state's depth is the longest tail that may begin a form.
const kids = new Map<string, number>(); const depth = [0]; const fail = [0]; const by: Array<Map<string, number>> = [new Map()];
for (const f of forms) { let s = 0; for (const c of f) for (const u of c.split('')) { let k = by[s]!.get(u); if (k === undefined) { k = depth.length; depth.push(depth[s]! + 1); fail.push(0); by.push(new Map()); by[s]!.set(u, k); } s = k; } }
const q = [0]; for (let h = 0; h < q.length; h++) { const s = q[h]!; for (const [u, k] of by[s]!) { if (s !== 0) { let f = fail[s]!; while (f && !by[f]!.has(u)) f = fail[f]!; fail[k] = by[f]!.get(u) ?? 0; } q.push(k); } }
const tail = (t: string) => { let s = 0; for (const u of t.split('')) { while (s && !by[s]!.has(u)) s = fail[s]!; s = by[s]!.get(u) ?? 0; } return depth[s]!; };
const clean = (t: string) => {
 const s = createStepStream({ kind: 'cli-claude-code', known }); return String(s.line(JSON.stringify({ type: 'assistant', message: { id: 'm', content: [{ type: 'thinking', thinking: t }] } }))[0]?.text ?? "");
};
/** The raw length that is safe to clean and show. */
const safe = (t: string) => {
  let end = t.length - tail(t);
  const bare = bareText(t); let d = Math.max(tail(bare), tail(withoutLineStarts(bare)));
  let i = t.length; while (d > 0 && i > 0) { i -= 1; if (bareText(t[i]!) !== '') d -= 1; }
  end = Math.min(end, i);
  // Key shapes and signed tokens are one word, so a word still growing is never shown.
  while (end > 0 && !/\s/.test(t[end - 1]!)) end -= 1;
  return end;
};
const longest = (shown: string, value: string) => { let best = 0; for (let a = 0; a + best < value.length; a++) while (a + best < value.length && shown.includes(value.slice(a, a + best + 1))) best += 1; return best; };
// Stricter rule: also look at the text with its line breaks, and what stands at the start of a line, taken out.
const LS = /^ *(?:\d+[ :|→-]+|[+-]|(?:> ?)+)? */;
const joined = (t: string, strip: RegExp) => { const keep: number[] = []; let s = ''; let i = 0; for (const [n, line] of t.split('\n').entries()) { const skip = n === 0 ? 0 : strip.exec(line)![0].length; for (let k = skip; k < line.length; k++) { const c = bareText(line[k]!); if (c !== '') { s += c; for (let q = 0; q < c.length; q++) keep.push(i + k); } } i += line.length + 1; } return { s, keep }; };
// A last line that may still be only a line number or a mark says nothing yet, so the text before it is judged too.
const strict = (t: string) => { let end = safe(t); const br = t.lastIndexOf('\n'); const views = [t]; if (br > 0 && /^[ \d:|→>+-]*$/.test(t.slice(br + 1).replace(/\r/g, ''))) views.push(t.slice(0, br));
  for (const v of views) for (const strip of [LS, /^ */]) { const { s, keep } = joined(v, strip); const d = tail(s); if (d > 0) end = Math.min(end, keep[s.length - d]!); }
  while (end > 0 && !/\s/.test(t[end - 1]!)) end -= 1; return end; };
// The strict rule plus the views without escape codes, and a loop over hard cases for all three invented values.
const ESC = /(?:\u001b\]|\u009d|\u001b[P^_X])[^\n\u0007\u001b\u009c]*(?:\u0007|\u001b\\|\u009c)?|(?:\u001b\[|\u009b)[0-?]*[ -/]*[@-~]?|\u001b[ -/]*[0-~]?/g;
/** The text without escape codes, and where each letter came from. */
const noEsc = (t: string) => { let s = ''; const at: number[] = []; let i = 0; for (const m of t.matchAll(ESC)) { for (; i < m.index!; i++) { s += t[i]; at.push(i); } i += m[0].length; } for (; i < t.length; i++) { s += t[i]; at.push(i); } return { s, at }; };
const once = (t: string) => { const { s, at } = noEsc(t); const e = strict(s); let end = Math.min(strict(t), e >= s.length ? t.length : at[e]!); 
  // An escape code that is still open can end up inside a value, so nothing behind its start is shown.
  const open = /(?:\u001b\[|\u009b)[0-?]*[ -/]*$|\u001b$/.exec(t); if (open) end = Math.min(end, open.index);
  // The first line of a private key block is shown whole or not at all, so its words do not flash by.
  const dash = /-{5}[A-Z0-9 ]*-{0,4}$/.exec(t); if (dash) end = Math.min(end, dash.index); return end; };
// The cut itself may fall inside a value that was already whole, so the rule is asked again of the cut text until it stays.
const full = (t: string) => { let end = once(t); for (;;) { const next = once(t.slice(0, end)); if (next >= end) return end; end = next; } };
let r = 77; const R = (n: number) => (r = (r * 1103515245 + 12345) % 2147483648) % n;
const W2 = 'the lookup client reports a timeout before the form changes so check the field and run the tests'.split(' '); const say = (n: number) => Array.from({ length: n }, () => W2[R(W2.length)]).join(' ');
const put = (v: string, x: string, k: number) => { let s = v; for (let i = 0; i < k; i++) { const p = 1 + R(s.length - 2); s = s.slice(0, p) + x + s.slice(p); } return s; };
const [T, PW, PEM] = [known.get('TOKEN')!, known.get('PASS')!, known.get('PEM')!];
const wrap = (s: string, n: number) => s.match(new RegExp(`.{1,${n}}`, 'g'))!.join('\n');
const cases: Record<string, () => [string, string]> = {
  'token, colour code inside': () => [T, put(T, '\u001b[31m', 1 + R(3))],
  'password of words, colour code inside': () => [PW, put(PW, '\u001b[31m', 1 + R(3))],
  'password of words, zero width inside': () => [PW, put(PW, '\u200b', 1 + R(4))],
  'password of words, plain': () => [PW, PW],
  'token as wrapped base64': () => { const b = Buffer.from(T).toString('base64'); return [b, wrap(b, 16 + R(20))]; },
  'long key as wrapped base64': () => { const b = Buffer.from(PEM).toString('base64'); return [b.slice(0, 400), wrap(b, 76)]; },
  'token as hex': () => { const b = Buffer.from(T).toString('hex'); return [b, b]; },
  'long key, numbered lines': () => [PEM, PEM.split('\n').map((l, i) => `${i + 1}: ${l}`).join('\n')],
};
const seps = ['\n', '\n  ', '\n> ', '\n + ', '\n12: ', '\r\n'];
cases['token broken over lines'] = () => { const w = Math.ceil(T.length / (2 + R(3))) + R(4); return [T, T.match(new RegExp(`.{1,${w}}`, 'g'))!.join(seps[R(6)]!)]; };
cases['key shape nobody stored'] = () => { const v = 'ghp_' + randomBytes(18).toString('hex'); return [v, v]; };
cases['bearer token nobody stored'] = () => { const v = randomBytes(20).toString('hex'); return [v, `Bearer ${v}`]; };
cases['private key nobody stored'] = () => { const v = `-----BEGIN RSA PRIVATE KEY-----\n${Array.from({ length: 8 }, () => randomBytes(36).toString('base64')).join('\n')}\n-----END RSA PRIVATE KEY-----`; return [v, v]; };
const N = 40; const out: Record<string, any> = {}; let sample = '';
for (const [name, make] of Object.entries(cases)) { const o = out[name] = { rounds: N, 'rounds with a live text that the finished text does not begin with': 0, 'most secret letters in such a text': 0 };
  for (let k = 0; k < N; k++) { const [v, shown] = make(); const all = `${say(5)} ${shown} ${say(8)}`; const whole = clean(all); let bad = false; const step = all.length > 600 ? 5 : 1;
    for (let i = 1; i <= all.length; i += step) { const s = clean(all.slice(0, full(all.slice(0, i)))).trimEnd(); if (!whole.startsWith(s)) { bad = true; o['most secret letters in such a text'] = Math.max(o['most secret letters in such a text'], longest(s, v)); if (longest(s, v) > longest(whole, v) && !sample) sample = `${name}: ${JSON.stringify(s.slice(-70))} vs ${JSON.stringify(whole.slice(0, 160))}`; } } if (bad) o['rounds with a live text that the finished text does not begin with']++; } }
for (const [n, o] of Object.entries(out)) console.log(n.padEnd(40), JSON.stringify(Object.values(o))); console.log(sample);
