// A model server that knows one plan: open the allowed page, read its title, answer.
import http from 'node:http'; import { appendFileSync, writeFileSync } from 'node:fs';
const log = (t) => appendFileSync('/home/bots/fake-model.log', t + '\n');
const plan = [['agent_browser_open', { url: 'https://example.com/' }], ['agent_browser_get_title', {}], ['agent_browser_open', { url: 'https://www.iana.org/' }]];
const sse = (res, evs) => { res.writeHead(200, { 'content-type': 'text/event-stream' }); for (const e of evs) res.write(`event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`); res.end(); };
http.createServer((req, res) => { let b = ''; req.on('data', (d) => b += d); req.on('end', () => {
  let q = {}; try { q = JSON.parse(b); } catch {}
  if (req.url.includes('/responses')) writeFileSync('/home/bots/last-codex.json', b);
  if (req.url.includes('/responses')) {
    const outs = (q.input ?? []).filter((i) => i.type === 'function_call_output');
    if (outs.length) log(`codex result ${outs.length}: ${JSON.stringify(outs.at(-1).output).slice(0, 260)}`);
    else log('codex tools: ' + JSON.stringify((q.tools ?? []).map((t) => t.tools ? `${t.type}:${t.name}[${t.tools.length}]` : t.name ?? t.type)).slice(0, 600));
    const step = plan[outs.length]; let item;
    if (step) { item = { type: 'function_call', id: 'fc_' + outs.length, call_id: 'call_' + outs.length, name: step[0], arguments: JSON.stringify(step[1]), status: 'completed' };
      const ns = (q.tools ?? []).find((t) => t.tools?.some((x) => x.name === step[0])); item.namespace = ns ? ns.name : 'mcp__agent_browser'; }
    else item = { type: 'message', id: 'm1', role: 'assistant', status: 'completed', content: [{ type: 'output_text', text: 'TITLE done', annotations: [] }] };
    const id = 'resp_' + outs.length;
    return sse(res, [{ type: 'response.created', response: { id } }, { type: 'response.output_item.done', output_index: 0, item }, { type: 'response.completed', response: { id, status: 'completed', output: [item], usage: { input_tokens: 1, output_tokens: 1, total_tokens: 2 } } }]);
  }
  if (req.url.includes('/messages') && !req.url.includes('count_tokens')) {
    const outs = (q.messages ?? []).flatMap((m) => Array.isArray(m.content) ? m.content : []).filter((c) => c.type === 'tool_result');
    const names = (q.tools ?? []).map((t) => t.name); const has = names.filter((n) => /agent.browser/.test(n));
    if (outs.length) log(`claude result ${outs.length} error=${outs.at(-1).is_error ?? false}: ${JSON.stringify(outs.at(-1).content).slice(0, 260)}`); else log(`claude tools ${names.length}, browser ${has.length}, search ${names.includes('ToolSearch')}`);
    const step = names.length ? plan[outs.length] : null;
    const block = step ? { type: 'tool_use', id: 'toolu_' + outs.length, name: 'mcp__agent-browser__' + step[0], input: {} } : { type: 'text', text: '' };
    const delta = step ? { type: 'input_json_delta', partial_json: JSON.stringify(step[1]) } : { type: 'text_delta', text: 'TITLE done' };
    return sse(res, [{ type: 'message_start', message: { id: 'msg_' + Date.now(), type: 'message', role: 'assistant', model: q.model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } } }, { type: 'content_block_start', index: 0, content_block: block }, { type: 'content_block_delta', index: 0, delta }, { type: 'content_block_stop', index: 0 }, { type: 'message_delta', delta: { stop_reason: step ? 'tool_use' : 'end_turn', stop_sequence: null }, usage: { output_tokens: 1 } }, { type: 'message_stop' }]);
  }
  log(`other ${req.method} ${req.url}`); res.writeHead(200, { 'content-type': 'application/json' }); res.end('{"input_tokens":1,"data":[],"models":[]}');
}); }).listen(9099, '127.0.0.1');
