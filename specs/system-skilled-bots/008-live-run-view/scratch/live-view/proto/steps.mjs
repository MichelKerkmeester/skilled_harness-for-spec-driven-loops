// PROTOTYPE, THROWAWAY. Not repo code. Proves that five runtimes' streams fit one step contract,
// that redaction works on decoded text before any cut, and that a growing file can be tailed.
// It imports the repo's real secret matcher (read-only) so the redaction result is the real one.
import { openSync, readSync, closeSync, fstatSync } from 'node:fs';
import { StringDecoder } from 'node:string_decoder';
import { createSecretMatcher, encodedSecretForms, unwrapEncodedRuns } from '../../../../../../.skilled/skills/system-skilled-bots/runtime/lib/secret-matcher.ts';

export const CAPS = { title: 200, thinking: 16_384, say: 16_384, output: 16_384, patch: 32_768, line: 1024 * 1024, chunk: 256 * 1024, file: 8 * 1024 * 1024 };

// ── 1. clean ─────────────────────────────────────────────────────────────────
// Whole escape sequences go, then a carriage return keeps the last overwrite, then every control and
// invisible format character goes. Tab becomes four spaces. Line feeds stay.
const ESC_SEQ = /(?:\u001b\]|\u009d|\u001b[P^_X]|[\u0090\u0098\u009e\u009f])[^\n\u0007\u001b\u009c]*(?:\u0007|\u001b\\|\u009c)?|(?:\u001b\[|\u009b)[0-?]*[ -/]*[@-~]?|\u001b[ -/]*[0-~]?/g;
const INVISIBLE = /[\u0000-\u0009\u000b-\u001f\u007f-\u009f]|\p{Cf}|\p{Variation_Selector}|[\u034f\u115f\u1160\u17b4\u17b5\u2028\u2029\u3164\uffa0]/gu;
const lastOverwrite = (l) => { let e = l.length; while (e > 0 && l[e - 1] === '\r') e -= 1; const at = l.lastIndexOf('\r', e - 1); return l.slice(e === 0 ? 0 : at + 1, e); };
export function clean(text) {
  return text.replace(ESC_SEQ, '').split('\n').map((l) => lastOverwrite(l).replace(/\t/g, '    ')).join('\n').replace(INVISIBLE, '').replace(/[\u00a0\u2000-\u200a\u202f\u205f\u3000]/g, ' ');
}
const oneLine = (t) => t.split('\n').map((x) => x.trim()).filter(Boolean).join(' ⏎ ');

// ── 2. redact ────────────────────────────────────────────────────────────────
const SHAPES = [/github_pat_[A-Za-z0-9_]{20,}/g, /gh[pousr]_[A-Za-z0-9]{20,}/g, /glpat-[A-Za-z0-9_-]{20,}/g, /sk-(?:ant|proj)-[A-Za-z0-9_-]{20,}/g, /\bsk-[A-Za-z0-9]{32,}/g, /xox[abprs]-[A-Za-z0-9-]{10,}/g, /AIza[A-Za-z0-9_-]{30,}/g, /\bAKIA[0-9A-Z]{16}\b/g,
  /-----BEGIN [A-Z ]{0,40}PRIVATE KEY(?: BLOCK)?-----(?:(?!-----END )[\s\S])*(?:-----END [A-Z ]{0,40}-----)?/g, /(\b(?:Bearer|Basic) )[A-Za-z0-9._~+/=-]{16,}/g];
// A signed token is looked for word by word, so a long run of letters costs one pass.
const TOKEN = /[A-Za-z0-9_.-]{40,}/g;
const isJwt = (w) => w.includes('eyJ') && w.slice(w.indexOf('eyJ')).split('.').length >= 3;
export function formsOf(name, value) {
  if (value.length < 8) return [];
  const json = JSON.stringify(value).slice(1, -1), uri = encodeURIComponent(value);
  const all = [value, ...encodedSecretForms(value), json, JSON.stringify(json).slice(1, -1), JSON.stringify(JSON.stringify(json).slice(1, -1)).slice(1, -1), uri, uri.replace(/%[0-9A-F]{2}/g, (x) => x.toLowerCase())];
  // A value of several lines is also looked for line by line, as a file viewer, a diff or a partial read prints it.
  if (value.includes('\n')) for (const l of value.split(/\r?\n/)) if (l.trim().length >= 16 && !l.startsWith('-----')) all.push(l.trim());
  // The password inside a stored address is a value of its own.
  const pw = /^[a-z][a-z0-9+.-]*:\/\/[^/\s:@]*:([^@\s]{8,})@/i.exec(value); if (pw) all.push(pw[1]);
  return [...new Set(all)].map((v) => [name, v]);
}
export function redactor(known) {
  const forms = [...known].flatMap(([n, v]) => formsOf(n, v));
  const m = createSecretMatcher(forms.map((f) => f[1]));
  let hits = 0;
  const pass = (text, view) => {
    const origin = (o) => (view.offsets === null ? o : view.offsets[o]);
    let out = '', at = 0;
    for (const [s, e] of m.ranges(view.text)) {
      const inside = view.text.slice(s, e); const f = forms.find((x) => inside.includes(x[1]));
      out += text.slice(at, origin(s)) + `[redacted: ${f ? f[0] : 'secret'}]`; at = origin(e - 1) + 1; hits += 1;
    }
    return out + text.slice(at);
  };
  const one = (text) => {
    // As it stands first, then with wrapped encoder output joined: a value with line breaks only shows in the first.
    let out = pass(text, { text, offsets: null }); out = pass(out, unwrapEncodedRuns(out));
    for (const re of SHAPES) out = out.replace(re, (...a) => { hits += 1; return (typeof a[1] === 'string' ? a[1] : '') + '[redacted: key-like text]'; });
    return out.replace(TOKEN, (w) => { if (!isJwt(w)) return w; hits += 1; return '[redacted: key-like text]'; });
  };
  const fn = (text) => one(clean(one(text)));
  fn.hits = () => hits;
  return fn;
}

// ── 3. cut, always after redaction ───────────────────────────────────────────
export function cut(text, max) {
  if (text.length <= max) return { text };
  const half = Math.floor(max / 2);
  const head = text.slice(0, half), tail = text.slice(-half);
  const h = head.lastIndexOf('\n') > 0 ? head.slice(0, head.lastIndexOf('\n')) : head;
  const t = tail.indexOf('\n') >= 0 ? tail.slice(tail.indexOf('\n') + 1) : tail;
  const mid = text.slice(h.length, text.length - t.length);
  return { text: `${h}\n${t}`, cut: { at: h.split('\n').length, lines: mid.split('\n').length - 2 < 0 ? 0 : mid.split('\n').length - 2, chars: mid.length } };
}

// ── 4. one reader per runtime: raw event → list of loose steps ───────────────
const KIND = { bash: 'command', shell: 'command', exec_command: 'command', read: 'read', read_file: 'read', write: 'edit', edit: 'edit', multiedit: 'edit', apply_patch: 'edit', patch: 'edit', file_edit: 'edit', write_file: 'edit', grep: 'search', glob: 'search', list: 'search', find: 'search', ls: 'search', webfetch: 'web', websearch: 'web', task: 'agent', agent: 'agent', todowrite: 'plan', skill: 'other' };
const kindOf = (n) => (n?.startsWith('mcp__') ? 'mcp' : KIND[String(n).toLowerCase()] ?? 'other');
const titleOf = (name, a = {}) => a.command ?? a.cmd ?? a.file_path ?? a.filePath ?? a.path ?? a.pattern ?? a.url ?? a.query ?? a.description ?? (Object.keys(a).length ? JSON.stringify(a) : '');
const textOf = (c) => (typeof c === 'string' ? c : Array.isArray(c) ? c.map((p) => (p.type === 'text' ? p.text : p.type === 'image' ? '(image, not shown)' : '')).join('') : c == null ? '' : JSON.stringify(c));
const str = (v) => (typeof v === 'string' ? v : v == null ? '' : typeof v === 'object' ? textOf(v) : String(v));
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
const ended = (ok) => (ok ? 'ok' : 'failed');

export const readers = {
  'cli-codex': () => (e) => {
    if (e.type === 'thread.started') return [{ type: 'run', source: 'codex exec --json', shares: { thinking: 'summary', toolStart: true, diff: 'paths', cost: 'tokens-at-end' } }];
    if (e.type === 'turn.completed') return [{ type: 'usage', in: e.usage.input_tokens, out: e.usage.output_tokens, thinkingTokens: e.usage.reasoning_output_tokens }];
    if (e.type === 'turn.failed') return [{ type: 'note', level: 'error', text: e.error?.message ?? 'turn failed' }];
    if (e.type === 'error') return [{ type: 'note', level: 'error', text: e.message }];
    if (!e.type?.startsWith('item.')) return null;
    const i = e.item, done = e.type === 'item.completed';
    switch (i.type) {
      case 'reasoning': return [{ type: 'thinking', id: i.id, form: 'summary', text: i.text }];
      case 'agent_message': return [{ type: 'say', id: i.id, text: i.text, final: i.phase === 'final_answer' }];
      case 'command_execution': return [{ type: 'tool', id: i.id, kind: 'command', name: 'command', title: i.command, state: !done ? 'running' : i.status === 'declined' ? 'denied' : ended(i.exit_code === 0), ...(done ? { exit: i.exit_code, output: i.aggregated_output } : {}) }];
      case 'file_change': return [{ type: 'tool', id: i.id, kind: 'edit', name: 'file change', title: i.changes.map((c) => c.path).join(', '), state: !done ? 'running' : ended(i.status === 'completed'), files: i.changes.map((c) => ({ path: c.path, change: c.kind })) }];
      case 'mcp_tool_call': return [{ type: 'tool', id: i.id, kind: 'mcp', name: `${i.server}.${i.tool}`, title: JSON.stringify(i.arguments), state: !done ? 'running' : ended(!i.error), ...(done ? { output: i.error?.message ?? textOf(i.result?.content) } : {}) }];
      case 'web_search': return [{ type: 'tool', id: i.id, kind: 'web', name: 'web search', title: i.query, state: done ? 'ok' : 'running' }];
      case 'todo_list': return [{ type: 'plan', id: i.id, items: i.items.map((t) => ({ text: t.text, state: t.completed ? 'done' : 'open' })) }];
      case 'error': return [{ type: 'note', level: 'warn', text: i.message }];
      default: return null;
    }
  },
  'cli-claude-code': () => {
    const names = new Map();
    return (e) => {
      if (e.type === 'system') return e.subtype === 'init' ? [{ type: 'run', source: 'claude stream-json', model: e.model, shares: { thinking: 'summary', toolStart: true, diff: 'patch', cost: 'at-end' } }] : e.subtype === 'api_retry' ? [{ type: 'note', level: 'warn', text: 'The provider asked to wait, retrying' }] : [];
      if (e.type === 'result') return [{ type: 'usage', in: e.usage?.input_tokens, out: e.usage?.output_tokens, costUsd: e.total_cost_usd }];
      const parent = e.parent_tool_use_id ?? undefined;
      if (e.type === 'assistant') return e.message.content.flatMap((b, n) => {
        const id = `${e.message.id}:${e.uuid ?? ''}:${n}`;
        if (b.type === 'thinking') return b.thinking ? [{ type: 'thinking', id, form: 'summary', text: b.thinking, parent }] : [{ type: 'thinking', id, form: 'withheld', parent }];
        if (b.type === 'redacted_thinking') return [{ type: 'thinking', id, form: 'withheld', parent }];
        if (b.type === 'text') return [{ type: 'say', id, text: b.text, parent }];
        if (b.type !== 'tool_use') return [];
        names.set(b.id, b.name);
        if (b.name === 'TodoWrite') return [{ type: 'plan', id: 'plan', items: (b.input.todos ?? []).map((t) => ({ text: t.content, state: t.status === 'completed' ? 'done' : t.status === 'in_progress' ? 'now' : 'open' })) }];
        return [{ type: 'tool', id: b.id, kind: kindOf(b.name), name: b.name, title: titleOf(b.name, b.input), state: 'running', parent }];
      });
      if (e.type === 'user' && Array.isArray(e.message?.content)) return e.message.content.filter((b) => b.type === 'tool_result' && names.get(b.tool_use_id) !== 'TodoWrite').map((b) => {
        const p = e.tool_use_result?.structuredPatch;
        const patch = Array.isArray(p) && p.length ? p.map((h) => `@@ -${h.oldStart},${h.oldLines} +${h.newStart},${h.newLines} @@\n${h.lines.join('\n')}`).join('\n') : undefined;
        const own = e.tool_use_result?.stdout, short = textOf(b.content), code = /^Exit code (\d+)/.exec(short); const text = typeof own === 'string' && own.length > short.length ? own : short;
        return { type: 'tool', id: b.tool_use_id, state: ended(!b.is_error), ...(code ? { exit: Number(code[1]) } : {}), ...(patch ? { files: [{ path: e.tool_use_result.filePath, change: 'update', patch }] } : { output: text }) };
      });
      return null;
    };
  },
  'cli-opencode': () => {
    let first = true;
    return (e) => {
      const head = first ? [{ type: 'run', source: 'opencode run --format json', shares: { thinking: 'full', toolStart: false, diff: 'patch', cost: 'live' } }] : []; first = false;
      const p = e.part ?? {};
      if (e.type === 'text') return [...head, { type: 'say', id: p.id, text: p.text }];
      if (e.type === 'reasoning') return [...head, { type: 'thinking', id: p.id, form: 'full', text: p.text }];
      if (e.type === 'step_start') return head;
      if (e.type === 'step_finish') return [...head, { type: 'usage', in: p.tokens?.input, out: p.tokens?.output, thinkingTokens: p.tokens?.reasoning, costUsd: p.cost, scope: 'step' }];
      if (e.type === 'error') return [...head, { type: 'note', level: 'error', text: e.error?.data?.message ?? e.error?.name ?? 'error' }];
      if (e.type !== 'tool_use') return head.length ? head : null;
      const s = p.state ?? {}, m = s.metadata?.metadata ?? s.metadata ?? {}, exit = m.exit;
      const patch = m.diff ?? m.files?.map((f) => f.patch).filter(Boolean).join('\n');
      if (p.tool === 'todowrite') return [...head, { type: 'plan', id: 'plan', items: (s.input?.todos ?? []).map((t) => ({ text: t.content, state: t.status === 'completed' ? 'done' : t.status === 'in_progress' ? 'now' : 'open' })) }];
      return [...head, { type: 'tool', id: p.callID ?? p.id, kind: kindOf(p.tool), name: p.tool, title: titleOf(p.tool, s.input), state: s.status === 'running' || s.status === 'pending' ? 'running' : ended(s.status === 'completed' && !exit), ...(exit != null ? { exit } : {}), ...(patch ? { files: [{ path: s.input?.filePath ?? s.input?.path, change: 'update', patch }] } : { output: s.output ?? s.error ?? '' }) }];
    };
  },
  'cli-pi': () => (e) => {
    // The session file (documented v3) holds the same message objects as the event stream, under type "message".
    if (e.type === 'message' && e.message?.role === 'toolResult') { const m = e.message, d = m.details; return [{ type: 'tool', id: m.toolCallId, state: ended(!m.isError), ms: m.durationMs, ...(d?.patch ? { files: [{ path: /^\+\+\+ (.*)$/m.exec(d.patch)?.[1], change: 'update', patch: d.patch }] } : { output: textOf(m.content) }) }]; }
    if (e.type === 'message' && e.message?.role === 'assistant') return [...readers['cli-pi']()({ type: 'message_end', message: e.message }), ...e.message.content.filter((b) => b.type === 'toolCall').map((b) => ({ type: 'tool', id: b.id, kind: kindOf(b.name), name: b.name, title: titleOf(b.name, b.arguments), state: 'running' }))];
    if (e.type === 'message') return [];
    if (e.type === 'session') return [{ type: 'run', source: 'pi event stream', shares: { thinking: 'full', toolStart: true, diff: 'patch', cost: 'live' } }];
    if (e.type === 'message_end' && e.message.role === 'assistant') return [...e.message.content.flatMap((b, n) => (b.type === 'thinking' ? [{ type: 'thinking', id: `${e.message.timestamp}:${n}`, form: 'full', text: b.thinking }] : b.type === 'text' ? [{ type: 'say', id: `${e.message.timestamp}:${n}`, text: b.text }] : [])), { type: 'usage', in: e.message.usage?.input, out: e.message.usage?.output, costUsd: e.message.usage?.cost?.total, scope: 'step' }];
    if (e.type === 'tool_execution_start') return [{ type: 'tool', id: e.toolCallId, kind: kindOf(e.toolName), name: e.toolName, title: titleOf(e.toolName, e.args), state: 'running' }];
    if (e.type === 'tool_execution_end') { const d = e.result.details, x = e.result.structuredContent?.exit_code; return [{ type: 'tool', id: e.toolCallId, state: ended(!e.isError), ms: e.durationMs, ...(x != null ? { exit: x } : {}), ...(d?.patch ? { files: [{ path: /^\+\+\+ (.*)$/m.exec(d.patch)?.[1], change: 'update', patch: d.patch }] } : { output: textOf(e.result.content) }) }]; }
    return /^(agent|turn|message)_|_update$/.test(e.type) ? [] : null;
  },
  'cli-mistral-vibe': () => {
    let first = true;
    return (e) => {
      const head = first ? [{ type: 'run', source: 'vibe --output streaming', shares: { thinking: 'full', toolStart: false, diff: 'text', cost: 'none' } }] : []; first = false;
      if (e.type === 'message') return [...head, ...(e.role === 'assistant' ? [{ type: 'say', id: e.id, text: textOf(e.content) }] : [])];
      if (e.type === 'reasoning') return [...head, e.text ? { type: 'thinking', id: e.id, form: 'full', text: e.text } : { type: 'thinking', id: e.id, form: 'withheld' }];
      if (e.type !== 'effect') return head.length ? head : null;
      const d = e.detail, i = d.input ?? {}, ok = e.state.status === 'completed' && e.state.display?.success !== false;
      const files = d.kind === 'file_edit' ? [{ path: i.filePath, change: 'update', patch: [...String(i.oldString ?? '').split('\n').map((l) => `-${l}`), ...String(i.newString ?? '').split('\n').map((l) => `+${l}`)].join('\n') }] : undefined;
      return [...head, { type: 'tool', id: e.id, kind: kindOf(d.toolName), name: d.toolName, title: titleOf(d.toolName, i), state: ended(ok), ms: e.updatedAt - e.createdAt, ...(files ? { files } : { output: e.state.output?.output ?? e.state.outputText ?? '' }) }];
    };
  },
};

// ── 5. steps: number, stamp, redact every string, cut ────────────────────────
const NUMS = ['exit', 'ms', 'in', 'out', 'thinkingTokens', 'costUsd', 'chars', 'count'];
export function recorder(runtime, known, now = () => new Date().toISOString()) {
  const read = readers[runtime](), hide = redactor(known), open = new Map();
  let seq = 0, bytes = 0, unread = 0;
  const line = (max) => (t) => cut(oneLine(hide(str(t))), max).text;
  const body = (o, k, max) => { if (o[k] === undefined) return; const c = cut(hide(str(o[k])), max); o[k] = c.text; if (c.cut) o.cut = c.cut; };
  const emit = (s) => {
    const o = { v: 1, seq: seq + 1, at: now(), ...s };
    for (const k of NUMS) if (k in o) { o[k] = num(o[k]); if (o[k] === undefined) delete o[k]; }
    body(o, 'text', o.type === 'thinking' ? CAPS.thinking : CAPS.say); body(o, 'output', CAPS.output);
    if (o.files) o.files = o.files.map((f) => { const n = { path: line(CAPS.title)(f.path), change: line(20)(f.change) }; if (f.patch !== undefined) { const c = cut(hide(str(f.patch)), CAPS.patch); n.patch = c.text; if (c.cut) n.cut = c.cut; } return n; });
    if (o.items) o.items = o.items.slice(0, 100).map((i) => ({ state: i.state, text: line(CAPS.title)(i.text) }));
    // Whatever string is left, ids and model names included, takes the same road as a one-line text.
    for (const [k, v] of Object.entries(o)) if (typeof v === 'string' && !['at', 'type', 'text', 'output'].includes(k)) o[k] = line(CAPS.title)(v);
    seq += 1; if (o.type === 'tool') { if (o.state === 'running') open.set(o.id, 1); else open.delete(o.id); }
    bytes += JSON.stringify(o).length; return o;
  };
  const safe = (steps) => steps.flatMap((s) => { try { return [emit(s)]; } catch { unread += 1; return []; } });
  return {
    line(raw) {
      if (raw.trim() === '') return [];
      // A line too large to read still names the call it closes, so no step stays running for ever.
      if (raw.length > CAPS.line) { const ids = [...open.keys()].filter((id) => raw.slice(0, 4096).includes(`"${id}"`) || raw.slice(-4096).includes(`"${id}"`)); return safe(ids.length ? ids.map((id) => ({ type: 'tool', id, state: 'ended', why: 'result too large to show' })) : [{ type: 'gap', why: 'line-too-long', chars: raw.length }]); }
      let steps; try { steps = read(JSON.parse(raw)); } catch { steps = null; }
      if (steps === null) { unread += 1; return []; }
      return safe(steps);
    },
    end: (outcome) => safe([...[...open.keys()].map((id) => ({ type: 'tool', id, state: 'ended', why: 'the run ended first' })), { type: 'end', outcome }]),
    stats: () => ({ seq, bytes, unread, hidden: hide.hits() }),
  };
}

// ── 6. bounded tail of a growing file, one call per tick ─────────────────────
export function tail(path, onLine) {
  const dec = new StringDecoder('utf8'); let off = 0, rest = '', skipping = null;
  return () => {
    let fd; try { fd = openSync(path, 'r'); } catch { return 0; }
    try {
      if (fstatSync(fd).size < off) return -1; // The file was replaced or shortened: the caller stops reading.
      const b = Buffer.alloc(CAPS.chunk), n = readSync(fd, b, 0, b.length, off); off += n;
      rest += dec.write(b.subarray(0, n));
      const parts = rest.split('\n'); rest = parts.pop();
      for (const p of parts) { if (skipping !== null) { onLine(skipping + 'x'.repeat(CAPS.line) + p.slice(-4096)); skipping = null; } else onLine(p); }
      if (skipping !== null) rest = rest.slice(-4096); else if (rest.length > CAPS.line) { skipping = rest.slice(0, 4096); rest = ''; }
      return n;
    } finally { closeSync(fd); }
  };
}
